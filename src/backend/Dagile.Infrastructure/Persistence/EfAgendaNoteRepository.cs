using Dagile.Application.Abstractions;
using Dagile.Application.Models;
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
        var range = context.AgendaNotes.AsNoTracking()
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenBy(note => note.SortOrder == 0)
            .ThenBy(note => note.SortOrder)
            .ThenBy(note => note.CreatedAt)
            .ThenBy(note => note.Id);

        return await range.ReadSummariesAsync(cancellationToken);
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
