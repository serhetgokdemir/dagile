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

    private void Seed()
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var samples = new[]
        {
            AgendaNote.Create(today, "Sprint Planning", "Bu gün sprint hedeflerini, bağımlılıkları ve riskleri gözden geçirdik.", "Agile Office", now.AddDays(-2)),
            AgendaNote.Create(today, "Retro Notları", "İletişim akışını sadeleştirme, sprint içinde erken görünürlük ve WIP limiti önerildi.", "Agile Office", now.AddDays(-1)),
            AgendaNote.Create(today.AddDays(3), "Stakeholder Check-in", "Paydaşlarla teslimat kapsamı ve öncelik değişikliklerini netleştirdik.", "Product", now),
            AgendaNote.Create(today.AddDays(-5), "Risk Review", "Bağımlı ekip gecikmesi için alternatif plan hazırlandı.", "PMO", now.AddDays(-3))
        };

        foreach (var note in samples)
        {
            notes[note.Id] = note;
        }
    }
}