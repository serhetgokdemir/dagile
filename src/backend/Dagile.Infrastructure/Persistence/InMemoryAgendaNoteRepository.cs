using Microsoft.EntityFrameworkCore;
using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaNoteRepository : IAgendaNoteRepository
{
    private readonly InMemoryAgendaDataStore store;

    public InMemoryAgendaNoteRepository(InMemoryAgendaDataStore store)
    {
        this.store = store;
    }

    public Task<IReadOnlyList<DatedNoteSummary>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var result = store.Notes.Values
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenBy(note => note.SortOrder == 0)
            .ThenBy(note => note.SortOrder)
            .ThenBy(note => note.CreatedAt)
            .ThenBy(note => note.Id)
            .Select(note => new DatedNoteSummary(note.NoteDate, AgendaCalendarService.ToSummary(note)))
            .ToList();

        return Task.FromResult<IReadOnlyList<DatedNoteSummary>>(result);
    }

    public Task<AgendaNoteDetailsDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        store.Notes.TryGetValue(id, out var note);
        return Task.FromResult(note is null ? null : AgendaCalendarService.ToDetails(note));
    }

    public Task<bool> TryAddAsync(AgendaNote note, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(store.Notes.TryAdd(note.Id, note));
    }

    public Task<AgendaNote?> UpdateAsync(Guid id, Guid version, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!store.Notes.TryGetValue(id, out var note))
        {
            return Task.FromResult<AgendaNote?>(null);
        }

        if (note.Version != version) throw new DbUpdateConcurrencyException();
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

    public Task<bool> DeleteAsync(Guid id, Guid version, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!store.Notes.TryGetValue(id, out var note)) return Task.FromResult(false);
        if (note.Version != version) throw new DbUpdateConcurrencyException();
        return Task.FromResult(store.Notes.Remove(id));
    }
}