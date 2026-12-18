using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Dagile.Infrastructure.Persistence;

public sealed class EfAgendaTagRepository : IAgendaTagRepository
{
    private readonly DagileDbContext context;

    public EfAgendaTagRepository(DagileDbContext context)
    {
        this.context = context;
    }

    public async Task<IReadOnlyList<AgendaTagDto>> GetAllAsync(CancellationToken cancellationToken)
    {
        return await context.AgendaTags
            .AsNoTracking()
            .OrderBy(tag => tag.Name)
            .Select(tag => new AgendaTagDto(tag.Id, tag.Name, tag.Color))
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
        await SaveTagsAsync(cancellationToken, transaction);
        return true;
    }

    public async Task<AgendaTag> AddAsync(AgendaTag tag, CancellationToken cancellationToken)
    {
        await context.AgendaTags.AddAsync(tag, cancellationToken);
        await SaveTagsAsync(cancellationToken);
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
        await SaveTagsAsync(cancellationToken);
        return tag;
    }

    private async Task SaveTagsAsync(CancellationToken cancellationToken, Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
            if (transaction is not null) await transaction.CommitAsync(cancellationToken);
        }
        catch (Exception ex) when (ex.GetBaseException() is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "UQ_agenda_tags_NameKey" })
        {
            throw new ArgumentException("Etiket adları benzersiz olmalı.", ex);
        }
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