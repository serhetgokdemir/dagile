using Dagile.Application.Abstractions;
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

    public async Task<IReadOnlyList<AgendaNote>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken)
    {
        return await context.AgendaNotes
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenBy(note => note.SortOrder == 0)
            .ThenBy(note => note.SortOrder)
            .ThenBy(note => note.CreatedAt)
            .ThenBy(note => note.Id)
            .Include(note => note.Tags)
            .AsNoTracking()
            .ToListAsync(cancellationToken);
    }

    public async Task<AgendaNote?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return await context.AgendaNotes
            .Include(note => note.Tags)
            .AsNoTracking()
            .FirstOrDefaultAsync(note => note.Id == id, cancellationToken);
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
        var note = await context.AgendaNotes.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (note is null)
        {
            return false;
        }

        if (note.Version != version) throw new DbUpdateConcurrencyException();
        context.AgendaNotes.Remove(note);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }
}