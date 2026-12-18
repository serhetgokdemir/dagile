namespace Dagile.Application.Models;

public sealed record UpdateAgendaNoteRequest(
    string Title,
    string Content,
    IReadOnlyList<Guid>? TagIds,
    Guid Version);