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
                return ApiErrors.Invalid("Etiket adı benzersiz ve en fazla 100 karakter olmalı. Renk zorunlu ve en fazla 32 karakter olabilir.");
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
                return ApiErrors.Invalid("Etiket adı benzersiz ve en fazla 100 karakter olmalı. Renk zorunlu ve en fazla 32 karakter olabilir.");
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

            if (!CalendarRange.Includes(year))
            {
                return ApiErrors.Invalid(CalendarRange.Error);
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

        group.MapGet("/dates/{date}/notes", async (string date, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            if (!CalendarRange.TryParse(date, out var day)) return ApiErrors.Invalid(CalendarRange.DateError);

            var notes = await repository.GetByRangeAsync(day, day, cancellationToken);
            var result = notes.Select(AgendaCalendarService.ToSummary).ToList();

            return Results.Ok(result);
        });

        group.MapPut("/dates/{date}/notes/order", async (string date, Guid[] ids, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            if (!CalendarRange.TryParse(date, out var day)) return ApiErrors.Invalid(CalendarRange.DateError);

            if (!await repository.ReorderAsync(day, ids, cancellationToken))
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

            if (!CalendarRange.Includes(request.Date.Year)) return ApiErrors.Invalid(CalendarRange.Error);
            if (request.RequestId == Guid.Empty) return ApiErrors.Invalid("Yeni not için bir istek kimliği gönder.");

            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return ApiErrors.Invalid("Seçilen etiketlerden biri artık mevcut değil. Etiketleri kontrol et.");
            }

            var note = AgendaNote.Create(request.Date, request.Title, request.Content, DateTimeOffset.UtcNow, tags, request.RequestId);
            if (await noteRepository.TryAddAsync(note, cancellationToken))
            {
                return Results.Created($"/api/notes/{note.Id}", AgendaCalendarService.ToDetails(note));
            }

            var existing = await noteRepository.GetByIdAsync(note.Id, cancellationToken);
            if (existing is null || existing.NoteDate != note.NoteDate || existing.Title != note.Title ||
                existing.Content != note.Content || !existing.Tags.Select(t => t.Id).ToHashSet().SetEquals(tags.Select(t => t.Id)))
            {
                return ApiErrors.Conflict("Bu taslak daha önce farklı içerikle kaydedilmiş. Günün notlarını kontrol et.");
            }

            return Results.Ok(AgendaCalendarService.ToDetails(existing));
        });

        group.MapPut("/notes/{id:guid}", async (Guid id, UpdateAgendaNoteRequest request, IAgendaNoteRepository noteRepository, IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            if (ValidateNote(request.Title, request.Content) is { } error)
            {
                return error;
            }

            if (request.Version == Guid.Empty) return ApiErrors.Invalid("Not sürümü gerekli.");

            var tags = await ResolveTagsAsync(request.TagIds, tagRepository, cancellationToken);

            if (tags is null)
            {
                return ApiErrors.Invalid("Seçilen etiketlerden biri artık mevcut değil. Etiketleri kontrol et.");
            }

            var updated = await noteRepository.UpdateAsync(id, request.Version, request.Title, request.Content, DateTimeOffset.UtcNow, tags, cancellationToken);

            return updated is null
                ? Results.NotFound()
                : Results.Ok(AgendaCalendarService.ToDetails(updated));
        });

        group.MapDelete("/notes/{id:guid}", async (Guid id, Guid version, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            if (version == Guid.Empty) return ApiErrors.Invalid("Not sürümü gerekli.");

            var deleted = await repository.DeleteAsync(id, version, cancellationToken);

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

        if (title.Contains('\0') || content?.Contains('\0') == true)
            return ApiErrors.Invalid("Başlık ve içerik boş karakter (U+0000) içeremez.");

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
