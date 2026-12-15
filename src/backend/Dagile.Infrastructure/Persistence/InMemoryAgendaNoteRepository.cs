using System.Collections.Concurrent;
using Dagile.Application.Abstractions;
using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaNoteRepository : IAgendaNoteRepository
{
    private readonly InMemoryAgendaDataStore store;

    public InMemoryAgendaNoteRepository(InMemoryAgendaDataStore store)
    {
        this.store = store;
    }

    public Task<IReadOnlyList<AgendaNote>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var result = store.Notes.Values
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenBy(note => note.SortOrder == 0)
            .ThenBy(note => note.SortOrder)
            .ThenBy(note => note.CreatedAt)
            .ThenBy(note => note.Id)
            .Select(note => note)
            .ToList();

        return Task.FromResult<IReadOnlyList<AgendaNote>>(result);
    }

    public Task<AgendaNote?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        store.Notes.TryGetValue(id, out var note);
        return Task.FromResult(note);
    }

    public Task<AgendaNote> AddAsync(AgendaNote note, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        note.SetTags(tags);
        store.Notes[note.Id] = note;
        return Task.FromResult(note);
    }

    public Task<AgendaNote?> UpdateAsync(Guid id, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!store.Notes.TryGetValue(id, out var note))
        {
            return Task.FromResult<AgendaNote?>(null);
        }

        note.Update(note.NoteDate, title, content, timestamp, tags);
        store.Notes[id] = note;
        return Task.FromResult<AgendaNote?>(note);
    }

    public Task<bool> ReorderAsync(DateOnly date, Guid[] ids, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var notes = store.Notes.Values.Where(note => note.NoteDate == date).ToList();
        return Task.FromResult(AgendaNote.TryReorder(notes, ids));
    }

    public Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(store.Notes.Remove(id));
    }
}