using Dagile.Application.Models;
using Dagile.Application.Services;

namespace Dagile.Api.Endpoints;

internal static class SearchEndpoints
{
    public static void MapSearchEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("/notes/search", async ([AsParameters] SearchAgendaNotesRequest request,
            AgendaNoteSearchService service, CancellationToken cancellationToken) =>
        {
            try
            {
                return Results.Ok(await service.SearchAsync(request, cancellationToken));
            }
            catch (SearchValidationException error)
            {
                return ApiErrors.Invalid(error.Message);
            }
        });
    }
}
