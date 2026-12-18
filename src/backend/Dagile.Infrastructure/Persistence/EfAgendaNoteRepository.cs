using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Dagile.Infrastructure.Persistence;

public sealed class EfAgendaNoteRepository : IAgendaNoteRepository
{
    private readonly DagileDbContext context;

    public EfAgendaNoteRepository(DagileDbContext context)
    {
        this.context = context;
    }

    public async Task<IReadOnlyList<DatedNoteSummary>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken)
    {
        const int prefixLength = 4 * AgendaCalendarService.PreviewLength;
        var range = context.AgendaNotes.AsNoTracking()
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenBy(note => note.SortOrder == 0)
            .ThenBy(note => note.SortOrder)
            .ThenBy(note => note.CreatedAt)
            .ThenBy(note => note.Id);

        IQueryable<SummaryRow> Project(IQueryable<AgendaNote> notes, bool limitContent) =>
            notes.Select(note => new SummaryRow(
                note.NoteDate, note.Id, note.Title,
                limitContent ? note.Content.Substring(0, prefixLength) : note.Content,
                note.Tags.Select(tag => new AgendaTagDto(tag.Id, tag.Name, tag.Color)).ToList(),
                note.UpdatedAt));

        var rows = await Project(range, true).ToListAsync(cancellationToken);
        var summaries = new DatedNoteSummary?[rows.Count];
        Dictionary<Guid, int>? incomplete = null;
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            var preview = AgendaCalendarService.CreatePreview(row.Content, out var truncated);
            // PostgreSQL counts code points. Even 384 can represent fewer than 97 graphemes.
            if (!truncated && row.Content.Length >= prefixLength)
                (incomplete ??= new())[row.Id] = i;
            else
                summaries[i] = row.ToSummary(preview);
        }

        if (incomplete is null) return summaries!;

        // Fetch exceptional rows in one batch. Omit any notes deleted between the two reads.
        var ids = incomplete.Keys.ToList();
        var fullRows = await Project(range.Where(n => ids.Contains(n.Id)), false).ToListAsync(cancellationToken);
        foreach (var row in fullRows)
            summaries[incomplete[row.Id]] = row.ToSummary(AgendaCalendarService.CreatePreview(row.Content, out _));

        return summaries.OfType<DatedNoteSummary>().ToList();
    }

    private sealed record SummaryRow(DateOnly Date, Guid Id, string Title, string Content,
        IReadOnlyList<AgendaTagDto> Tags, DateTimeOffset UpdatedAt)
    {
        public DatedNoteSummary ToSummary(string preview) =>
            new(Date, new AgendaNoteSummaryDto(Id, Title, preview, Tags, UpdatedAt));
    }

    public Task<AgendaNoteDetailsDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return context.AgendaNotes.AsNoTracking()
            .Where(note => note.Id == id)
            .Select(note => new AgendaNoteDetailsDto(
                note.Id, note.NoteDate, note.Title, note.Content,
                note.Tags.Select(tag => new AgendaTagDto(tag.Id, tag.Name, tag.Color)).ToList(),
                note.CreatedAt, note.UpdatedAt, note.Version))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> TryAddAsync(AgendaNote note, CancellationToken cancellationToken)
    {
        context.AgendaNotes.Add(note);
        try
        {
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "PK_agenda_notes" })
        {
            // A concurrent retry may have committed first. Read its result without tracking.
            context.ChangeTracker.Clear();
            return false;
        }
    }

    public async Task<AgendaNote?> UpdateAsync(Guid id, Guid version, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        var note = await context.AgendaNotes
            .Include(item => item.Tags)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (note is null)
        {
            return null;
        }

        if (note.Version != version) throw new DbUpdateConcurrencyException();
        note.Update(note.NoteDate, title, content, timestamp, tags);
        await context.SaveChangesAsync(cancellationToken);
        return note;
    }

    public async Task<bool> ReorderAsync(DateOnly date, Guid[] ids, CancellationToken cancellationToken)
    {
        var notes = await context.AgendaNotes.Where(note => note.NoteDate == date).ToListAsync(cancellationToken);
        if (!AgendaNote.TryReorder(notes, ids))
        {
            return false;
        }

        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteAsync(Guid id, Guid version, CancellationToken cancellationToken)
    {
        var note = context.AgendaNotes.Where(item => item.Id == id);
        if (await note.Where(item => item.Version == version).ExecuteDeleteAsync(cancellationToken) == 1)
            return true;

        if (await note.AnyAsync(cancellationToken)) throw new DbUpdateConcurrencyException();
        return false;
    }
}
