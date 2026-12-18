namespace Dagile.Application.Models;

public sealed record AgendaNoteSearchResultDto(
    IReadOnlyList<AgendaNoteSearchItemDto> Items,
    int TotalCount,
    int Page,
    int PageSize);
