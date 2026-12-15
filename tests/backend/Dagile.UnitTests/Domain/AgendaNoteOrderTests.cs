using Dagile.Domain;

namespace Dagile.UnitTests.Domain;

public class AgendaNoteOrderTests
{
    private readonly AgendaNote first = CreateNote("A");
    private readonly AgendaNote second = CreateNote("B");

    private static AgendaNote CreateNote(string title) =>
        AgendaNote.Create(new DateOnly(2026, 12, 16), title, "Metin", DateTimeOffset.UnixEpoch);

    [Fact]
    public void TryReorder_AssignsOneBasedPositionsWithoutEditingTheNotes()
    {
        var accepted = AgendaNote.TryReorder([first, second], [second.Id, first.Id]);

        Assert.True(accepted);
        Assert.Equal(1, second.SortOrder);
        Assert.Equal(2, first.SortOrder);
        Assert.Equal(first.CreatedAt, first.UpdatedAt);
        Assert.Equal(second.CreatedAt, second.UpdatedAt);
    }

    [Fact]
    public void TryReorder_RejectsMissingNote() => AssertRejected([first.Id]);

    [Fact]
    public void TryReorder_RejectsDuplicateId() => AssertRejected([first.Id, first.Id]);

    [Fact]
    public void TryReorder_RejectsUnknownId() => AssertRejected([first.Id, Guid.Empty]);

    private void AssertRejected(Guid[] ids)
    {
        AgendaNote[] notes = [first, second];
        Assert.True(AgendaNote.TryReorder(notes, [second.Id, first.Id]));

        Assert.False(AgendaNote.TryReorder(notes, ids));

        Assert.Equal(2, first.SortOrder);
        Assert.Equal(1, second.SortOrder);
    }
}
