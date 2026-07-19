using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaDataStore
{
    public Dictionary<Guid, AgendaNote> Notes { get; } = new();

    public Dictionary<Guid, AgendaTag> Tags { get; } = new();

    public InMemoryAgendaDataStore()
    {
        Seed();
    }

    private void Seed()
    {
        var tags = DefaultAgendaTags.Items
            .Select(item => AgendaTag.Create(item.Name, item.Color))
            .ToList();

        foreach (var tag in tags)
        {
            Tags[tag.Id] = tag;
        }

        var tagLookup = tags.ToDictionary(tag => tag.Name, StringComparer.OrdinalIgnoreCase);
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var samples = new[]
        {
            AgendaNote.Create(today, "Sprint Planning", "Bu gün sprint hedeflerini, bağımlılıkları ve riskleri gözden geçirdik.", now.AddDays(-2), [tagLookup["Toplantı"], tagLookup["Task"]]),
            AgendaNote.Create(today, "Retro Notları", "İletişim akışını sadeleştirme, sprint içinde erken görünürlük ve WIP limiti önerildi.", now.AddDays(-1), [tagLookup["Hatırlatma"]]),
            AgendaNote.Create(today.AddDays(3), "Stakeholder Check-in", "Paydaşlarla teslimat kapsamı ve öncelik değişikliklerini netleştirdik.", now, [tagLookup["Toplantı"], tagLookup["Mail"]]),
            AgendaNote.Create(today.AddDays(-5), "Risk Review", "Bağımlı ekip gecikmesi için alternatif plan hazırlandı.", now.AddDays(-3), [tagLookup["Task"], tagLookup["To Do"]])
        };

        foreach (var note in samples)
        {
            Notes[note.Id] = note;
        }
    }
}