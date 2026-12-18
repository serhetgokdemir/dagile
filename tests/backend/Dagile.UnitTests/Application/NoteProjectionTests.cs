using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.UnitTests.Application;

public class NoteProjectionTests
{
    [Theory]
    [InlineData(96, "")]
    [InlineData(97, "...")]
    public void ToSummary_TruncatesOnlyBeyondThePreviewLimit(int length, string suffix)
    {
        var note = AgendaNote.Create(new DateOnly(2026, 12, 16), "A", new string('a', length), DateTimeOffset.UnixEpoch);

        var summary = AgendaCalendarService.ToSummary(note);

        Assert.Equal(new string('a', 96) + suffix, summary.ContentPreview);
    }

    [Theory]
    [InlineData("😀")]
    [InlineData("e\u0301")]
    [InlineData("👩‍💻")]
    public void Preview_PreservesTheLastGrapheme(string grapheme)
    {
        var text = new string('x', 95) + grapheme;
        var note = AgendaNote.Create(new DateOnly(2026, 12, 16), "A", text, DateTimeOffset.UnixEpoch);
        Assert.Equal(text, AgendaCalendarService.ToSummary(note).ContentPreview);
        note.Update(note.NoteDate, "A", text + "!", DateTimeOffset.UnixEpoch);
        Assert.Equal(text + "...", AgendaCalendarService.ToSummary(note).ContentPreview);
    }

    [Fact]
    public void ToDetails_PreservesFullMarkdownAndTagsWhenSummaryIsShortened()
    {
        var tag = AgendaTag.Create("İş", "#112233");
        var markdown = "# " + new string('a', 93) + "\n\n- **Toplantı**";
        var note = AgendaNote.Create(new DateOnly(2026, 12, 16), "A", markdown, DateTimeOffset.UnixEpoch, [tag]);

        var summary = AgendaCalendarService.ToSummary(note);
        var details = AgendaCalendarService.ToDetails(note);

        Assert.Equal("# " + new string('a', 93) + "...", summary.ContentPreview);
        Assert.Equal(markdown, details.Content);
        var expectedTag = new AgendaTagDto(tag.Id, tag.Name, tag.Color);
        Assert.Equal(expectedTag, Assert.Single(details.Tags));
        Assert.Equal(expectedTag, Assert.Single(summary.Tags));
    }
}
