namespace Dagile.Application.Models;

public sealed record CreateAgendaNoteRequest(
    DateOnly Date,
    string Title,
    string Content,
    string? Author);
