namespace Dagile.Application.Models;

public sealed record CalendarMonthDto(
    int Year,
    int Month,
    string MonthName,
    IReadOnlyList<string> WeekdayNames,
    IReadOnlyList<CalendarWeekDto> Weeks);
