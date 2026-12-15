using Dagile.Domain;

namespace Dagile.Application.Abstractions;

public interface IAgendaNoteRepository
{
    Task<IReadOnlyList<AgendaNote>> GetByRangeAsync(DateOnly startInclusive, DateOnly endInclusive, CancellationToken cancellationToken);

    Task<AgendaNote?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<AgendaNote> AddAsync(AgendaNote note, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken);

    Task<AgendaNote?> UpdateAsync(Guid id, string title, string content, DateTimeOffset timestamp, IReadOnlyCollection<AgendaTag> tags, CancellationToken cancellationToken);

    Task<bool> ReorderAsync(DateOnly date, Guid[] ids, CancellationToken cancellationToken);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken);
}
