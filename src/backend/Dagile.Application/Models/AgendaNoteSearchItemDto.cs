namespace Dagile.Application.Models;

public sealed record AgendaNoteSearchItemDto(
    Guid Id,
    DateOnly Date,
    string Title,
    string ContentPreview,
    IReadOnlyList<AgendaTagDto> Tags,
    DateTimeOffset UpdatedAt);
