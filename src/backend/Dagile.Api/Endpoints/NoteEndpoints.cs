using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.Api.Endpoints;

internal static class NoteEndpoints
{
    public static void MapNoteEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("/notes/{id:guid}", async (Guid id, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            var note = await repository.GetByIdAsync(id, cancellationToken);

            return note is null
                ? Results.NotFound()
                : Results.Ok(note);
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
            if (existing is null || existing.Date != note.NoteDate || existing.Title != note.Title ||
                existing.Content != note.Content || !existing.Tags.Select(t => t.Id).ToHashSet().SetEquals(tags.Select(t => t.Id)))
            {
                return ApiErrors.Conflict("Bu taslak daha önce farklı içerikle kaydedilmiş. Günün notlarını kontrol et.");
            }

            return Results.Ok(existing);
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
