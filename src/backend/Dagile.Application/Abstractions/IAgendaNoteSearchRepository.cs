using Dagile.Application.Models;

namespace Dagile.Application.Abstractions;

public interface IAgendaNoteSearchRepository
{
    Task<(IReadOnlyList<DatedNoteSummary> Items, int TotalCount)> SearchAsync(
        AgendaNoteSearchQuery query, CancellationToken cancellationToken);
}
