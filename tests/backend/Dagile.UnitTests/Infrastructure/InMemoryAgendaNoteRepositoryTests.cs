using Dagile.Domain;
using Dagile.Infrastructure.Persistence;

namespace Dagile.UnitTests.Infrastructure;

public class InMemoryAgendaNoteRepositoryTests
{
    private static readonly DateOnly Day = new(2026, 12, 16);
    private readonly InMemoryAgendaNoteRepository repository;

    public InMemoryAgendaNoteRepositoryTests()
    {
        var store = new InMemoryAgendaDataStore();
        store.Notes.Clear();
        repository = new InMemoryAgendaNoteRepository(store);
    }

    private async Task<AgendaNote> Add(string title, int minute, int dayOffset = 0)
    {
        var note = AgendaNote.Create(Day.AddDays(dayOffset), title, "Metin", DateTimeOffset.UnixEpoch.AddMinutes(minute));
        Assert.True(await repository.TryAddAsync(note, default));
        return note;
    }

    [Fact]
    public async Task GetByRange_UsesCreationTimeEvenAfterAnOlderNoteIsEdited()
    {
        var later = await Add("B", 2);
        var earlier = await Add("A", 1);
        await repository.UpdateAsync(earlier.Id, earlier.Version, "Yeni başlık", "Düzenlendi", DateTimeOffset.UnixEpoch.AddHours(1), [], default);

        var notes = await repository.GetByRangeAsync(Day, Day, default);

        Assert.Equal(new[] { earlier.Id, later.Id }, notes.Select(row => row.Summary.Id));
    }

    [Fact]
    public async Task Reorder_NewNotesFollowManuallyOrderedNotesAndEditsKeepTheirPositions()
    {
        var a = await Add("A", 1);
        var b = await Add("B", 2);
        Assert.True(await repository.ReorderAsync(Day, [b.Id, a.Id], default));
        await Add("C", 3);
        await Add("D", 4);
        await repository.UpdateAsync(b.Id, b.Version, "B2", "Düzenlendi", DateTimeOffset.UnixEpoch.AddHours(1), [], default);

        var notes = await repository.GetByRangeAsync(Day, Day, default);

        Assert.Equal(new[] { "B2", "A", "C", "D" }, notes.Select(row => row.Summary.Title));
    }

    [Fact]
    public async Task Reorder_RejectsAnIdFromAnotherDayAndLeavesBothDaysUnchanged()
    {
        var a = await Add("A", 1);
        var b = await Add("B", 2);
        var c = await Add("C", 3, dayOffset: 1);
        Assert.True(await repository.ReorderAsync(Day, [b.Id, a.Id], default));

        Assert.False(await repository.ReorderAsync(Day, [a.Id, c.Id], default));

        var notes = await repository.GetByRangeAsync(Day, Day.AddDays(1), default);
        Assert.Equal(new[] { b.Id, a.Id, c.Id }, notes.Select(row => row.Summary.Id));
        Assert.Equal(0, c.SortOrder);
    }
}
