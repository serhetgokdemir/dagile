using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaTagRepository : IAgendaTagRepository
{
    private readonly InMemoryAgendaDataStore store;

    public InMemoryAgendaTagRepository(InMemoryAgendaDataStore store)
    {
        this.store = store;
    }

    public Task<IReadOnlyList<AgendaTagDto>> GetAllAsync(CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var result = store.Tags.Values
            .OrderBy(tag => tag.Name)
            .Select(AgendaCalendarService.ToTagDto)
            .ToList();

        return Task.FromResult<IReadOnlyList<AgendaTagDto>>(result);
    }

    public Task<IReadOnlyList<AgendaTag>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var result = ids
            .Distinct()
            .Select(id => store.Tags.TryGetValue(id, out var tag) ? tag : null)
            .Where(tag => tag is not null)
            .Select(tag => tag!)
            .ToList();

        return Task.FromResult<IReadOnlyList<AgendaTag>>(result);
    }

    public Task<AgendaTag?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        store.Tags.TryGetValue(id, out var tag);
        return Task.FromResult(tag);
    }

    public Task<bool> ReplaceAsync(SaveAgendaTagsRequest request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var changes = AgendaTagChanges.Apply(store.Tags.Values, request);
        if (changes is null) return Task.FromResult(false);

        foreach (var tag in changes.Removed) RemoveTag(tag.Id);
        foreach (var tag in changes.Added) store.Tags.Add(tag.Id, tag);
        return Task.FromResult(true);
    }

    public Task<AgendaTag> AddAsync(AgendaTag tag, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        EnsureUniqueName(tag.Name, tag.Id);
        store.Tags[tag.Id] = tag;
        return Task.FromResult(tag);
    }

    public Task<AgendaTag?> UpdateAsync(Guid id, string name, string color, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!store.Tags.TryGetValue(id, out var tag))
        {
            return Task.FromResult<AgendaTag?>(null);
        }

        EnsureUniqueName(name, id);
        tag.Update(name, color);
        store.Tags[id] = tag;
        return Task.FromResult<AgendaTag?>(tag);
    }

    public Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(RemoveTag(id));
    }

    private void EnsureUniqueName(string name, Guid id)
    {
        var key = AgendaTag.NameKey(name);
        if (store.Tags.Values.Any(tag => tag.Id != id && AgendaTag.NameKey(tag.Name) == key))
            throw new ArgumentException("Etiket adları benzersiz olmalı.");
    }

    private bool RemoveTag(Guid id)
    {
        if (!store.Tags.ContainsKey(id))
        {
            return false;
        }

        foreach (var note in store.Notes.Values)
        {
            var tagsToRemove = note.Tags.Where(existingTag => existingTag.Id == id).ToList();

            foreach (var tagToRemove in tagsToRemove)
            {
                note.Tags.Remove(tagToRemove);
            }
        }

        return store.Tags.Remove(id);
    }
}