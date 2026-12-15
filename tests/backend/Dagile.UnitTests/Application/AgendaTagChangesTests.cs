using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;

namespace Dagile.UnitTests.Application;

public class AgendaTagChangesTests
{
    private readonly AgendaTag plan = AgendaTag.Create("Plan", "#112233");
    private readonly AgendaTag work = AgendaTag.Create("İş", "#445566");

    private static AgendaTagDto Snapshot(AgendaTag tag) => new(tag.Id, tag.Name, tag.Color);

    [Fact]
    public void Apply_MatchesByIdAndCombinesEditsAdditionsAndRemovals()
    {
        var request = new SaveAgendaTagsRequest(
            [Snapshot(work), Snapshot(plan)],
            [new(plan.Id, " Sprint ", "abcdef"), new(null, "Ev", "#123456")]);

        var changes = AgendaTagChanges.Apply([plan, work], request);

        Assert.NotNull(changes);
        Assert.Equal(new AgendaTagDto(request.Original[1].Id, "Sprint", "#abcdef"), Snapshot(plan));
        Assert.Same(work, Assert.Single(changes.Removed));
        var added = Assert.Single(changes.Added);
        Assert.Equal("Ev", added.Name);
        Assert.NotEqual(Guid.Empty, added.Id);
        Assert.DoesNotContain(added.Id, request.Original.Select(tag => tag.Id));
    }

    [Fact]
    public void Apply_RejectsAStaleEditEvenWhenTheIdsAreUnchanged()
    {
        var original = Snapshot(plan);
        plan.Update("Plan", "#abcdef");

        var changes = AgendaTagChanges.Apply([plan], new([original], []));

        Assert.Null(changes);
        Assert.Equal(original with { Color = "#abcdef" }, Snapshot(plan));
    }

    [Fact]
    public void Apply_RejectsClearingACatalogWithANewTag()
    {
        var changes = AgendaTagChanges.Apply([plan, work], new([Snapshot(plan)], []));

        Assert.Null(changes);
    }

    [Theory]
    [InlineData("duplicate name")]
    [InlineData("duplicate id")]
    [InlineData("unknown id")]
    [InlineData("blank name")]
    [InlineData("missing draft")]
    public void Apply_InvalidLastDraftLeavesEarlierEditsUntouched(string failure)
    {
        AgendaTagDraft invalid = failure switch
        {
            "duplicate name" => new(null, " sPrInT ", "#abcdef"),
            "duplicate id" => new(plan.Id, "Ev", "#abcdef"),
            "unknown id" => new(Guid.NewGuid(), "Ev", "#abcdef"),
            "blank name" => new(work.Id, " ", "#abcdef"),
            "missing draft" => null!,
            _ => throw new ArgumentOutOfRangeException(nameof(failure))
        };
        var request = new SaveAgendaTagsRequest(
            [Snapshot(plan), Snapshot(work)],
            [new(plan.Id, "Sprint", "#abcdef"), invalid]);

        Assert.ThrowsAny<ArgumentException>(() => AgendaTagChanges.Apply([plan, work], request));

        Assert.Equal(request.Original, new[] { Snapshot(plan), Snapshot(work) });
    }
}
