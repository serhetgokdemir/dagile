using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public static class DagileDatabaseSeeder
{
    private static readonly string[] LegacyDemoNoteTitles =
    [
        "Sprint Planning",
        "Retro Notları",
        "Stakeholder Check-in",
        "Risk Review"
    ];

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

        var legacyNotes = (await context.AgendaNotes
                .Include(note => note.Tags)
                .ToListAsync(cancellationToken))
            .Where(note => LegacyDemoNoteTitles.Contains(note.Title))
            .ToList();

        if (legacyNotes.Count > 0)
        {
            context.AgendaNotes.RemoveRange(legacyNotes);
            await context.SaveChangesAsync(cancellationToken);
        }
    }
}