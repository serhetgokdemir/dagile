namespace Dagile.Application.Models;

public sealed record AgendaNoteDetailsDto(
    Guid Id,
    DateOnly Date,
    string Title,
    string Content,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
