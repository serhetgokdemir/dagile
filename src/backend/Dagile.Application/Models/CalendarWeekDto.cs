namespace Dagile.Application.Models;

public sealed record CalendarWeekDto(IReadOnlyList<CalendarDayDto> Days);
