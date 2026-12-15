using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public sealed class EfAgendaTagRepository : IAgendaTagRepository
{
    private readonly DagileDbContext context;

    public EfAgendaTagRepository(DagileDbContext context)
    {
        this.context = context;
    }

    public async Task<IReadOnlyList<AgendaTag>> GetAllAsync(CancellationToken cancellationToken)
    {
        return await context.AgendaTags
            .AsNoTracking()
            .OrderBy(tag => tag.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AgendaTag>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        var normalizedIds = ids.Distinct().ToList();

        return await context.AgendaTags
            .Where(tag => normalizedIds.Contains(tag.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<AgendaTag?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return await context.AgendaTags
            .FirstOrDefaultAsync(tag => tag.Id == id, cancellationToken);
    }

    public async Task<bool> ReplaceAsync(SaveAgendaTagsRequest request, CancellationToken cancellationToken)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(cancellationToken);
        // Serialize catalog writes, including simultaneous saves of an empty catalog.
        await context.Database.ExecuteSqlRawAsync("LOCK TABLE agenda_tags IN SHARE ROW EXCLUSIVE MODE", cancellationToken);
        var current = await context.AgendaTags.ToListAsync(cancellationToken);
        var changes = AgendaTagChanges.Apply(current, request);
        if (changes is null) return false;

        context.AgendaTags.RemoveRange(changes.Removed);
        context.AgendaTags.AddRange(changes.Added);
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<AgendaTag> AddAsync(AgendaTag tag, CancellationToken cancellationToken)
    {
        await context.AgendaTags.AddAsync(tag, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
        return tag;
    }

    public async Task<AgendaTag?> UpdateAsync(Guid id, string name, string color, CancellationToken cancellationToken)
    {
        var tag = await context.AgendaTags.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (tag is null)
        {
            return null;
        }

        tag.Update(name, color);
        await context.SaveChangesAsync(cancellationToken);
        return tag;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var tag = await context.AgendaTags.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (tag is null)
        {
            return false;
        }

        context.AgendaTags.Remove(tag);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }
}