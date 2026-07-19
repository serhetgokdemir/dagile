using Dagile.Domain;

namespace Dagile.Application.Abstractions;

public interface IAgendaTagRepository
{
    Task<IReadOnlyList<AgendaTag>> GetAllAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<AgendaTag>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    Task<AgendaTag?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<AgendaTag> AddAsync(AgendaTag tag, CancellationToken cancellationToken);

    Task<AgendaTag?> UpdateAsync(Guid id, string name, string color, CancellationToken cancellationToken);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken);
}