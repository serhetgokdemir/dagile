using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public static class DagileDatabaseSeeder
{
    public static async Task SeedAsync(DagileDbContext context, CancellationToken cancellationToken)
    {
        if (!await context.AgendaTags.AnyAsync(cancellationToken))
        {
            var tags = DefaultAgendaTags.Items
                .Select(item => AgendaTag.Create(item.Name, item.Color))
                .ToList();

            await context.AgendaTags.AddRangeAsync(tags, cancellationToken);
            await context.SaveChangesAsync(cancellationToken);
        }

        var tagsByName = await context.AgendaTags
            .ToDictionaryAsync(tag => tag.Name, StringComparer.OrdinalIgnoreCase, cancellationToken);

        if (await context.AgendaNotes.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var samples = new[]
        {
            AgendaNote.Create(today, "Sprint Planning", "Bu gün sprint hedeflerini, bağımlılıkları ve riskleri gözden geçirdik.", now.AddDays(-2), [tagsByName["Toplantı"], tagsByName["Task"]]),
            AgendaNote.Create(today, "Retro Notları", "İletişim akışını sadeleştirme, sprint içinde erken görünürlük ve WIP limiti önerildi.", now.AddDays(-1), [tagsByName["Hatırlatma"]]),
            AgendaNote.Create(today.AddDays(3), "Stakeholder Check-in", "Paydaşlarla teslimat kapsamı ve öncelik değişikliklerini netleştirdik.", now, [tagsByName["Toplantı"], tagsByName["Mail"]]),
            AgendaNote.Create(today.AddDays(-5), "Risk Review", "Bağımlı ekip gecikmesi için alternatif plan hazırlandı.", now.AddDays(-3), [tagsByName["Task"], tagsByName["To Do"]])
        };

        await context.AgendaNotes.AddRangeAsync(samples, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
    }
}