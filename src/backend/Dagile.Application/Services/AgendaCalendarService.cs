using System.Globalization;
using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Domain;

namespace Dagile.Application.Services;

public sealed class AgendaCalendarService
{
    public const int PreviewLength = 96;
    private static readonly CultureInfo Turkish = CultureInfo.GetCultureInfo("tr-TR");
    private static readonly string[] Weekdays = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

    private readonly IAgendaNoteRepository repository;

    public AgendaCalendarService(IAgendaNoteRepository repository)
    {
        this.repository = repository;
    }

    public async Task<CalendarMonthDto> GetMonthAsync(int year, int month, CancellationToken cancellationToken)
    {
        var firstDay = new DateOnly(year, month, 1);
        var lastDay = firstDay.AddMonths(1).AddDays(-1);
        var gridStart = firstDay.AddDays(-GetMondayIndex(firstDay.DayOfWeek));
        var gridEnd = lastDay.AddDays(6 - GetMondayIndex(lastDay.DayOfWeek));

        var notes = await repository.GetByRangeAsync(gridStart, gridEnd, cancellationToken);
        var notesByDate = notes
            .GroupBy(row => row.Date, row => row.Summary)
            .ToDictionary(group => group.Key, group => group.ToList());

        var weeks = new List<CalendarWeekDto>();
        var cursor = gridStart;

        while (cursor <= gridEnd)
        {
            var days = new List<CalendarDayDto>(7);

            for (var i = 0; i < 7 && cursor <= gridEnd; i++)
            {
                notesByDate.TryGetValue(cursor, out var dayNotes);

                days.Add(new CalendarDayDto(
                    cursor,
                    cursor.ToString("dddd", Turkish),
                    cursor.Day,
                    cursor.Month == month,
                    dayNotes ?? []));

                cursor = cursor.AddDays(1);
            }

            weeks.Add(new CalendarWeekDto(days));
        }

        return new CalendarMonthDto(year, month, firstDay.ToString("MMMM yyyy", Turkish), Weekdays, weeks);
    }

    public static AgendaNoteDetailsDto ToDetails(AgendaNote note) => new(
        note.Id,
        note.NoteDate,
        note.Title,
        note.Content,
        note.Tags.Select(ToTagDto).ToList(),
        note.CreatedAt,
        note.UpdatedAt,
        note.Version);

    public static AgendaNoteSummaryDto ToSummary(AgendaNote note) => new(
        note.Id,
        note.Title,
        CreatePreview(note.Content, out _),
        note.Tags.Select(ToTagDto).ToList(),
        note.UpdatedAt);

    public static AgendaTagDto ToTagDto(AgendaTag tag) => new(
        tag.Id,
        tag.Name,
        tag.Color);

    private static int GetMondayIndex(DayOfWeek dayOfWeek) => ((int)dayOfWeek + 6) % 7;

    public static string CreatePreview(string content, out bool truncated)
    {
        truncated = false;
        if (content.Length <= PreviewLength)
        {
            return content;
        }

        var elements = StringInfo.GetTextElementEnumerator(content);
        for (var count = 0; elements.MoveNext(); count++)
        {
            if (count == PreviewLength)
            {
                truncated = true;
                return content[..elements.ElementIndex].TrimEnd() + "...";
            }
        }

        return content;
    }
}
