using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.Api.Endpoints;

public static class AgendaEndpoints
{
    public static IEndpointRouteBuilder MapAgendaEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api");

        group.MapGet("/calendar/month", async (int year, int month, AgendaCalendarService service, CancellationToken cancellationToken) =>
        {
            if (month is < 1 or > 12)
            {
                return Results.BadRequest(new { message = "month must be between 1 and 12." });
            }

            if (year is < 1900 or > 2100)
            {
                return Results.BadRequest(new { message = "year is out of supported range." });
            }

            var calendar = await service.GetMonthAsync(year, month, cancellationToken);
            return Results.Ok(calendar);
        });

        group.MapGet("/notes/{id:guid}", async (Guid id, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var note = await repository.GetByIdAsync(id, cancellationToken);

            return note is null
                ? Results.NotFound()
                : Results.Ok(AgendaCalendarService.ToDetails(note));
        });

        group.MapGet("/dates/{date}/notes", async (DateOnly date, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var notes = await repository.GetByRangeAsync(date, date, cancellationToken);
            var result = notes.Select(AgendaCalendarService.ToSummary).ToList();

            return Results.Ok(result);
        });

        group.MapPost("/notes", async (CreateAgendaNoteRequest request, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var now = DateTimeOffset.UtcNow;
            var note = AgendaNote.Create(request.Date, request.Title, request.Content, now);
            var created = await repository.AddAsync(note, cancellationToken);

            return Results.Created($"/api/notes/{created.Id}", AgendaCalendarService.ToDetails(created));
        });

        group.MapPut("/notes/{id:guid}", async (Guid id, UpdateAgendaNoteRequest request, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var updated = await repository.UpdateAsync(id, request.Title, request.Content, DateTimeOffset.UtcNow, cancellationToken);

            return updated is null
                ? Results.NotFound()
                : Results.Ok(AgendaCalendarService.ToDetails(updated));
        });

        group.MapDelete("/notes/{id:guid}", async (Guid id, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var deleted = await repository.DeleteAsync(id, cancellationToken);

            return deleted
                ? Results.NoContent()
                : Results.NotFound();
        });

        return app;
    }
}
