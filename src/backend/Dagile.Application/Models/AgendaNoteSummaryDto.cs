namespace Dagile.Application.Models;

public sealed record AgendaNoteSummaryDto(
    Guid Id,
    string Title,
    string ContentPreview,
    IReadOnlyList<AgendaTagDto> Tags,
    DateTimeOffset UpdatedAt);
