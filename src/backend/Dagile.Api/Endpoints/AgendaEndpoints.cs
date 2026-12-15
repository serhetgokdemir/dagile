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
                return ApiErrors.Invalid("Başlangıç ve son etiket listelerini gönder.");
            }

            try
            {
                var saved = await repository.ReplaceAsync(request, cancellationToken);
                return saved ? Results.NoContent() : ApiErrors.Conflict("Etiket listesi değişmiş. Güncel liste için pencereyi kapatıp yeniden aç.");
            }
            catch (ArgumentException)
            {
                return ApiErrors.Invalid("Etiket adlarını, renklerini ve kimliklerini kontrol et. Etiket adları benzersiz olmalı.");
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
            catch (ArgumentException)
            {
                return ApiErrors.Invalid("Etiket adı ve rengi zorunludur. Ad en fazla 100, renk en fazla 32 karakter olabilir.");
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
            catch (ArgumentException)
            {
                return ApiErrors.Invalid("Etiket adı ve rengi zorunludur. Ad en fazla 100, renk en fazla 32 karakter olabilir.");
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
                return ApiErrors.Invalid("Ay 1 ile 12 arasında olmalı.");
            }

            if (year is < 1900 or > 2100)
            {
                return ApiErrors.Invalid("Yıl 1900 ile 2100 arasında olmalı.");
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
                return ApiErrors.Conflict("Günün notları değişmiş. Sıralamadan önce listeyi yenile.");
            }

            return Results.Ok(true);
        });

        group.MapPost("/notes", async (CreateAgendaNoteRequest request, IAgendaNoteRepository noteRepository, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            if (ValidateNote(request.Title, request.Content) is { } error)
            {
                return error;
            }

            if (request.Date == default)
            {
                return ApiErrors.Invalid("Geçerli bir not tarihi gir.");
            }

            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return ApiErrors.Invalid("Seçilen etiketlerden biri artık mevcut değil. Etiketleri kontrol et.");
            }

            var now = DateTimeOffset.UtcNow;
            var note = AgendaNote.Create(request.Date, request.Title, request.Content, now, tags);
            var created = await noteRepository.AddAsync(note, tags, cancellationToken);

            return Results.Created($"/api/notes/{created.Id}", AgendaCalendarService.ToDetails(created));
        });

        group.MapPut("/notes/{id:guid}", async (Guid id, UpdateAgendaNoteRequest request, IAgendaNoteRepository noteRepository, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            if (ValidateNote(request.Title, request.Content) is { } error)
            {
                return error;
            }

            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return ApiErrors.Invalid("Seçilen etiketlerden biri artık mevcut değil. Etiketleri kontrol et.");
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

    private static IResult? ValidateNote(string title, string content)
    {
        if (string.IsNullOrWhiteSpace(title) || title.Trim().Length > 200)
        {
            return ApiErrors.Invalid("Not başlığı 1 ile 200 karakter arasında olmalı.");
        }

        return string.IsNullOrWhiteSpace(content) ? ApiErrors.Invalid("Not içeriği boş olamaz.") : null;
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
