using System.Data;
using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public sealed class EfAgendaNoteSearchRepository(DagileDbContext context) : IAgendaNoteSearchRepository
{
    public async Task<(IReadOnlyList<DatedNoteSummary> Items, int TotalCount)> SearchAsync(
        AgendaNoteSearchQuery query, CancellationToken cancellationToken)
    {
        var source = context.AgendaNotes.AsNoTracking();
        var notes = source.FilterDatesAndTags(query);
        if (query.Text.Length > 0)
        {
            var literal = NoteSearchFilters.NormalizeText(query.Text)
                .Replace("!", "!!").Replace("%", "!%").Replace("_", "!_");
            var pattern = $"%{literal}%";

            // Match the Turkish I folding used by tags, independent of the database locale.
            notes = notes.Where(n =>
                EF.Functions.ILike(EF.Functions.Collate(
                    DagileDbContext.NormalizeText(n.Title).Replace("İ", "i").Replace("ı", "i"), "und-x-icu"), pattern, "!") ||
                EF.Functions.ILike(EF.Functions.Collate(
                    DagileDbContext.NormalizeText(n.Content).Replace("İ", "i").Replace("ı", "i"), "und-x-icu"), pattern, "!"));
        }

        // Count, page and rare Unicode fallback reads must see the same committed notes.
        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken);
        var count = await notes.CountAsync(cancellationToken);
        IReadOnlyList<DatedNoteSummary> items = query.Offset >= count
            ? []
            : await notes.SearchPage(query).ReadSummariesAsync(cancellationToken, query.Text, source);
        await transaction.CommitAsync(cancellationToken);
        return (items, count);
    }
}
