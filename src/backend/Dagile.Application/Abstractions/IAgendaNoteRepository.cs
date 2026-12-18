using Dagile.Application.Models;
using Dagile.Domain;

namespace Dagile.Application.Abstractions;

public interface IAgendaNoteRepository
{
    Task<IReadOnlyList<DatedNoteSummary>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken);

    Task<AgendaNoteDetailsDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<bool> TryAddAsync(AgendaNote note, CancellationToken cancellationToken);

    Task<AgendaNote?> UpdateAsync(Guid id, Guid version, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken);

    Task<bool> ReorderAsync(DateOnly date, Guid[] ids, CancellationToken cancellationToken);

    Task<bool> DeleteAsync(Guid id, Guid version, CancellationToken cancellationToken);
}
