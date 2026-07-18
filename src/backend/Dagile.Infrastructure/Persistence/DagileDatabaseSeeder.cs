using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public static class DagileDatabaseSeeder
{
    public static async Task SeedAsync(DagileDbContext context, CancellationToken cancellationToken)
    {
        if (await context.AgendaNotes.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var samples = new[]
        {
            AgendaNote.Create(today, "Sprint Planning", "Bu gün sprint hedeflerini, bağımlılıkları ve riskleri gözden geçirdik.", "Agile Office", now.AddDays(-2)),
            AgendaNote.Create(today, "Retro Notları", "İletişim akışını sadeleştirme, sprint içinde erken görünürlük ve WIP limiti önerildi.", "Agile Office", now.AddDays(-1)),
            AgendaNote.Create(today.AddDays(3), "Stakeholder Check-in", "Paydaşlarla teslimat kapsamı ve öncelik değişikliklerini netleştirdik.", "Product", now),
            AgendaNote.Create(today.AddDays(-5), "Risk Review", "Bağımlı ekip gecikmesi için alternatif plan hazırlandı.", "PMO", now.AddDays(-3))
        };

        await context.AgendaNotes.AddRangeAsync(samples, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
    }
}