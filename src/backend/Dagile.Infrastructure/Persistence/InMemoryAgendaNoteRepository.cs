using System.Collections.Concurrent;
using Dagile.Application.Abstractions;
using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaNoteRepository : IAgendaNoteRepository
{
    private readonly ConcurrentDictionary<Guid, AgendaNote> notes = new();

    public InMemoryAgendaNoteRepository()
    {
        Seed();
    }

    public Task<IReadOnlyList<AgendaNote>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var result = notes.Values
            .Where(note => note.NoteDate >= startInclusive && note.NoteDate <= endInclusive)
            .OrderBy(note => note.NoteDate)
            .ThenByDescending(note => note.UpdatedAt)
            .ToList();

        return Task.FromResult<IReadOnlyList<AgendaNote>>(result);
    }

    public Task<AgendaNote?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        notes.TryGetValue(id, out var note);
        return Task.FromResult(note);
    }

    public Task<AgendaNote> AddAsync(AgendaNote note, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        notes[note.Id] = note;
        return Task.FromResult(note);
    }

    public Task<AgendaNote?> UpdateAsync(Guid id, string title, string content, DateTimeOffset timestamp, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!notes.TryGetValue(id, out var note))
        {
            return Task.FromResult<AgendaNote?>(null);
        }

        note.Update(note.NoteDate, title, content, timestamp);
        notes[id] = note;
        return Task.FromResult<AgendaNote?>(note);
    }

    public Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(notes.TryRemove(id, out _));
    }

    private void Seed()
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var samples = new[]
        {
            AgendaNote.Create(today, "Sprint Planning", "Bu gün sprint hedeflerini, bağımlılıkları ve riskleri gözden geçirdik.", now.AddDays(-2)),
            AgendaNote.Create(today, "Retro Notları", "İletişim akışını sadeleştirme, sprint içinde erken görünürlük ve WIP limiti önerildi.", now.AddDays(-1)),
            AgendaNote.Create(today.AddDays(3), "Stakeholder Check-in", "Paydaşlarla teslimat kapsamı ve öncelik değişikliklerini netleştirdik.", now),
            AgendaNote.Create(today.AddDays(-5), "Risk Review", "Bağımlı ekip gecikmesi için alternatif plan hazırlandı.", now.AddDays(-3))
        };

        foreach (var note in samples)
        {
            notes[note.Id] = note;
        }
    }
}