using Dagile.Application.Models;
using Dagile.Application.Abstractions;
using Dagile.Application.Services;
using Dagile.Domain;
using Moq;

namespace Dagile.UnitTests.Application;

public class AgendaCalendarServiceTests
{
    [Theory]
    [InlineData(2021, 2, "2021-02-01", "2021-02-28", 4, 28)]
    [InlineData(2024, 2, "2024-01-29", "2024-03-03", 5, 29)]
    [InlineData(2026, 3, "2026-02-23", "2026-04-05", 6, 31)]
    [InlineData(2026, 12, "2026-11-30", "2027-01-03", 5, 31)]
    public async Task GetMonth_CoversWholeWeeksAndMarksAdjacentDays(
        int year, int month, string start, string end, int weekCount, int daysInMonth)
    {
        var first = DateOnly.ParseExact(start, "yyyy-MM-dd");
        var last = DateOnly.ParseExact(end, "yyyy-MM-dd");
        var repository = new Mock<IAgendaNoteRepository>(MockBehavior.Strict);
        using var cancellation = new CancellationTokenSource();
        repository.Setup(r => r.GetByRangeAsync(first, last, cancellation.Token))
            .ReturnsAsync(Array.Empty<DatedNoteSummary>());
        var service = new AgendaCalendarService(repository.Object);

        var calendar = await service.GetMonthAsync(year, month, cancellation.Token);

        repository.VerifyAll();
        Assert.Equal(weekCount, calendar.Weeks.Count);
        Assert.All(calendar.Weeks, week =>
        {
            Assert.Equal(7, week.Days.Count);
            Assert.Equal(DayOfWeek.Monday, week.Days[0].Date.DayOfWeek);
            Assert.Equal(DayOfWeek.Sunday, week.Days[^1].Date.DayOfWeek);
        });
        var days = calendar.Weeks.SelectMany(week => week.Days).ToArray();
        Assert.Equal(Enumerable.Range(0, last.DayNumber - first.DayNumber + 1).Select(first.AddDays),
            days.Select(day => day.Date));
        Assert.Equal(Enumerable.Range(1, daysInMonth).Select(day => new DateOnly(year, month, day)),
            days.Where(day => day.IsCurrentMonth).Select(day => day.Date));
    }

    [Fact]
    public async Task GetMonth_GroupsByDayAndPreservesManualOrderInsteadOfSortingByLastEdit()
    {
        var date = new DateOnly(2026, 12, 16);
        var time = DateTimeOffset.UnixEpoch;
        var first = AgendaNote.Create(date, "Plan", "A", time.AddMinutes(1));
        var second = AgendaNote.Create(date, "Toplantı", "B", time);
        var adjacent = AgendaNote.Create(new DateOnly(2027, 1, 1), "Tatil", "C", time);
        Assert.True(AgendaNote.TryReorder([first, second], [first.Id, second.Id]));
        second.Update(date, "Toplantı", "B2", time.AddHours(1));

        var repository = new Mock<IAgendaNoteRepository>();
        repository.Setup(r => r.GetByRangeAsync(new DateOnly(2026, 11, 30), new DateOnly(2027, 1, 3), default))
            .ReturnsAsync(new[] { first, second, adjacent }
                .Select(n => new DatedNoteSummary(n.NoteDate, AgendaCalendarService.ToSummary(n))).ToArray());
        var service = new AgendaCalendarService(repository.Object);

        var calendar = await service.GetMonthAsync(2026, 12, default);

        var days = calendar.Weeks.SelectMany(week => week.Days).ToDictionary(day => day.Date);
        Assert.Equal("Aralık 2026", calendar.MonthName);
        Assert.Equal("Çarşamba", days[date].DayName);
        Assert.Equal(new[] { first.Id, second.Id }, days[date].Notes.Select(note => note.Id));
        Assert.Empty(days[date.AddDays(1)].Notes);
        Assert.Equal(adjacent.Id, Assert.Single(days[adjacent.NoteDate].Notes).Id);
    }
}
