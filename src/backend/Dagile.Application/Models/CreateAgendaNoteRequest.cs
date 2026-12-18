namespace Dagile.Application.Models;

public sealed record CreateAgendaNoteRequest(
    DateOnly Date,
    string Title,
    string Content,
    IReadOnlyList<Guid>? TagIds,
    Guid RequestId);
