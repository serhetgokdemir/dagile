namespace Dagile.Api.Endpoints;

public static class AgendaEndpoints
{
    public static IEndpointRouteBuilder MapAgendaEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api");
        group.MapCalendarEndpoints();
        group.MapNoteEndpoints();
        group.MapSearchEndpoints();
        group.MapTagEndpoints();
        return app;
    }
}
