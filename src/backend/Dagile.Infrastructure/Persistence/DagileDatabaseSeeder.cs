using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

public static class DagileDatabaseSeeder
{
    public static async Task SeedDefaultTagsAsync(DagileDbContext context, CancellationToken cancellationToken)
    {
        var tags = DefaultAgendaTags.Items
            .Select(item => AgendaTag.Create(item.Name, item.Color));

        context.AgendaTags.AddRange(tags);
        await context.SaveChangesAsync(cancellationToken);
    }
}
