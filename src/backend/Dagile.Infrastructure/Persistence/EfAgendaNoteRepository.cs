using Dagile.Application.Abstractions;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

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

    public async Task<AgendaNote> AddAsync(AgendaNote note, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        note.SetTags(tags);
        await context.AgendaNotes.AddAsync(note, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
        return note;
    }

    public async Task<AgendaNote?> UpdateAsync(Guid id, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        var note = await context.AgendaNotes
            .Include(item => item.Tags)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (note is null)
        {
            return null;
        }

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

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var note = await context.AgendaNotes.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (note is null)
        {
            return false;
        }

        context.AgendaNotes.Remove(note);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }
}