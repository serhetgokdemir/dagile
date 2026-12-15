using Dagile.Domain;

namespace Dagile.UnitTests.Domain;

public class AgendaNoteTests
{
    private static readonly DateOnly Day = new(2026, 12, 16);
    private static readonly DateTimeOffset Created = new(2026, 12, 16, 9, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(" ", "Metin", "title")]
    [InlineData("Başlık", "\n\t", "content")]
    public void Create_RejectsBlankFields(string title, string content, string field)
    {
        Assert.Throws<ArgumentException>(field, () => AgendaNote.Create(Day, title, content, Created));
    }

    [Fact]
    public void Create_TrimsOuterWhitespaceAndPreservesMarkdownLines()
    {
        var note = AgendaNote.Create(Day, "  Günlük  ", "\n# Başlık\n\n- Bir\n- İki\n", Created);

        Assert.Equal("Günlük", note.Title);
        Assert.Equal("# Başlık\n\n- Bir\n- İki", note.Content);
    }

    [Fact]
    public void Create_DeduplicatesTagsByIdAcrossDifferentInstances()
    {
        var tag = AgendaTag.Create("İş", "#abc");
        var copy = AgendaTag.Rehydrate(tag.Id, tag.Name, tag.Color);

        var note = AgendaNote.Create(Day, "A", "Metin", Created, [tag, copy]);

        Assert.Equal(tag.Id, Assert.Single(note.Tags).Id);
    }

    [Fact]
    public void Update_ReplacesOldTagsAndPreservesCreationTime()
    {
        var oldTag = AgendaTag.Create("Eski", "#111");
        var newTag = AgendaTag.Create("Yeni", "#222");
        var note = AgendaNote.Create(Day, "A", "Metin", Created, [oldTag]);

        note.Update(Day, " B ", " Yeni içerik ", Created.AddHours(1), [newTag]);

        Assert.Equal("B", note.Title);
        Assert.Equal("Yeni içerik", note.Content);
        Assert.Equal(newTag.Id, Assert.Single(note.Tags).Id);
        Assert.Equal(Created, note.CreatedAt);
        Assert.Equal(Created.AddHours(1), note.UpdatedAt);
    }

    [Fact]
    public void Update_InvalidContentLeavesOriginalNoteIntact()
    {
        var tag = AgendaTag.Create("İş", "#abc");
        var note = AgendaNote.Create(Day, "A", "Metin", Created, [tag]);

        Assert.Throws<ArgumentException>("content", () =>
            note.Update(Day.AddDays(1), "B", " ", Created.AddDays(1), []));

        Assert.Equal(Day, note.NoteDate);
        Assert.Equal("A", note.Title);
        Assert.Equal("Metin", note.Content);
        Assert.Equal(Created, note.UpdatedAt);
        Assert.Equal(tag.Id, Assert.Single(note.Tags).Id);
    }
}
