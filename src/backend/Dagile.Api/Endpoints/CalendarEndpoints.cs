using Dagile.Application.Abstractions;
using Dagile.Application.Services;

namespace Dagile.Api.Endpoints;

internal static class CalendarEndpoints
{
    public static void MapCalendarEndpoints(this RouteGroupBuilder group)
    {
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

        group.MapGet("/dates/{date}/notes", async (string date, IAgendaNoteRepository repository, CancellationToken cancellationToken) =>
        {
            if (!CalendarRange.TryParse(date, out var day)) return ApiErrors.Invalid(CalendarRange.DateError);

            var notes = await repository.GetByRangeAsync(day, day, cancellationToken);
            return Results.Ok(notes.Select(row => row.Summary));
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
    }
}
