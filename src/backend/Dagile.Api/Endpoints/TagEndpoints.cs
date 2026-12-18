using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.Api.Endpoints;

internal static class TagEndpoints
{
    public static void MapTagEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("/tags", async (IAgendaTagRepository tagRepository, CancellationToken cancellationToken) =>
        {
            var tags = await tagRepository.GetAllAsync(cancellationToken);
            return Results.Ok(tags);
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
    }
}
