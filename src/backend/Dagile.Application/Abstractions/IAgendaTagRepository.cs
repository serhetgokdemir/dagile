using Dagile.Application.Models;
using Dagile.Domain;

namespace Dagile.Application.Abstractions;

public interface IAgendaTagRepository
{
    Task<IReadOnlyList<AgendaTagDto>> GetAllAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<AgendaTag>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    Task<AgendaTag?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<bool> ReplaceAsync(SaveAgendaTagsRequest request, CancellationToken cancellationToken);

    Task<AgendaTag> AddAsync(AgendaTag tag, CancellationToken cancellationToken);

    Task<AgendaTag?> UpdateAsync(Guid id, string name, string color, CancellationToken cancellationToken);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken);
}