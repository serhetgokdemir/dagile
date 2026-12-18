namespace Dagile.Application.Models;

public sealed record AgendaNoteDetailsDto(
    Guid Id,
    DateOnly Date,
    string Title,
    string Content,
    IReadOnlyList<AgendaTagDto> Tags,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    Guid Version);
