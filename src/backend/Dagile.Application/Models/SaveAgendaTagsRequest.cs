namespace Dagile.Application.Models;

public sealed record SaveAgendaTagsRequest(
    IReadOnlyList<AgendaTagDto> Original,
    IReadOnlyList<AgendaTagDraft> Tags);

public sealed record AgendaTagDraft(Guid? Id, string Name, string Color);
