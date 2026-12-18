namespace Dagile.Application.Models;

public sealed record SearchAgendaNotesRequest(
    string? Q = null,
    string? From = null,
    string? To = null,
    Guid[]? TagIds = null,
    int? Page = null,
    int? PageSize = null,
    string? Sort = null);

public sealed record AgendaNoteSearchQuery(
    string Text,
    DateOnly? From,
    DateOnly? To,
    IReadOnlyList<Guid> TagIds,
    bool OldestFirst,
    int Offset,
    int Limit);
