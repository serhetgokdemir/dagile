namespace Dagile.Application.Models;

public sealed record CalendarDayDto(
    DateOnly Date,
    string DayName,
    int DayNumber,
    bool IsCurrentMonth,
    IReadOnlyList<AgendaNoteSummaryDto> Notes);
