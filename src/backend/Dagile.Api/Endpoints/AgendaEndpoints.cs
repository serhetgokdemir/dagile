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

        group.MapGet("/tags", async (IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            var tags = await tagRepository.GetAllAsync(cancellationToken);
            return Results.Ok(tags.Select(AgendaCalendarService.ToTagDto).ToList());
        });

        group.MapPut("/tags", async (SaveAgendaTagsRequest request, IAgendaTagRepository repository, CancellationToken cancellationToken) =>
        {
            if (request.Original is null || request.Tags is null)
            {
                return Results.BadRequest();
            }

            try
            {
                var saved = await repository.ReplaceAsync(request, cancellationToken);
                return saved ? Results.NoContent() : Results.Conflict();
            }
            catch (ArgumentException)
            {
                return Results.BadRequest();
            }
        });

        group.MapPost("/tags", async (CreateAgendaTagRequest request, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            try
            {
                var tag = AgendaTag.Create(request.Name, request.Color);
                var created = await tagRepository.AddAsync(tag, cancellationToken);
                return Results.Created($"/api/tags/{created.Id}", AgendaCalendarService.ToTagDto(created));
            }
            catch (ArgumentException exception)
            {
                return Results.BadRequest(new { message = exception.Message });
            }
        });

        group.MapPut("/tags/{id:guid}", async (Guid id, UpdateAgendaTagRequest request, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            try
            {
                var updated = await tagRepository.UpdateAsync(id, request.Name, request.Color, cancellationToken);

                return updated is null
                    ? Results.NotFound()
                    : Results.Ok(AgendaCalendarService.ToTagDto(updated));
            }
            catch (ArgumentException exception)
            {
                return Results.BadRequest(new { message = exception.Message });
            }
        });

        group.MapDelete("/tags/{id:guid}", async (Guid id, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            var deleted = await tagRepository.DeleteAsync(id, cancellationToken);

            return deleted
                ? Results.NoContent()
                : Results.NotFound();
        });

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

        group.MapPut("/dates/{date}/notes/order", async (DateOnly date, Guid[] ids, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            if (!await repository.ReorderAsync(date, ids, cancellationToken))
            {
                return Results.Conflict();
            }

            return Results.Ok(true);
        });

        group.MapPost("/notes", async (CreateAgendaNoteRequest request, IAgendaNoteRepository noteRepository, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return Results.BadRequest(new { message = "One or more tags were not found." });
            }

            var now = DateTimeOffset.UtcNow;
            var note = AgendaNote.Create(request.Date, request.Title, request.Content, now, tags);
            var created = await noteRepository.AddAsync(note, tags, cancellationToken);

            return Results.Created($"/api/notes/{created.Id}", AgendaCalendarService.ToDetails(created));
        });

        group.MapPut("/notes/{id:guid}", async (Guid id, UpdateAgendaNoteRequest request, IAgendaNoteRepository noteRepository, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return Results.BadRequest(new { message = "One or more tags were not found." });
            }

            var updated = await noteRepository.UpdateAsync(id, request.Title, request.Content, DateTimeOffset.UtcNow, tags, cancellationToken);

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

    private static async Task<IReadOnlyList<AgendaTag>?> ResolveTagsAsync(IReadOnlyList<Guid>? tagIds, IAgendaTagRepository tagRepository, CancellationToken cancellationToken)
    {
        var requestedIds = (tagIds ?? Array.Empty<Guid>())
            .Distinct()
            .ToList();

        if (requestedIds.Count == 0)
        {
            return [];
        }

        var tags = await tagRepository.GetByIdsAsync(requestedIds, cancellationToken);
        return tags.Count == requestedIds.Count ? tags : null;
    }
}
