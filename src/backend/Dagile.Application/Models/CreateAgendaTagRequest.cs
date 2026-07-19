namespace Dagile.Application.Models;

public sealed record CreateAgendaTagRequest(
    string Name,
    string Color);