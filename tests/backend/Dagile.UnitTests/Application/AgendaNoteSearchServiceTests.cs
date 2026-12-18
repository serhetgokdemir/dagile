using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Dagile.Infrastructure.Persistence;
using Moq;

namespace Dagile.UnitTests.Application;

public class AgendaNoteSearchServiceTests
{
    [Fact]
    public async Task NormalizesFiltersAndPropagatesCancellationToken()
    {
        var tag = Guid.NewGuid();
        var request = new SearchAgendaNotesRequest("  İş  ", "1900-01-01", "2100-12-31",
            [tag, tag], Page: 3, PageSize: 10, Sort: "Oldest");
        using var cancellation = new CancellationTokenSource();
        var repository = new Mock<IAgendaNoteSearchRepository>(MockBehavior.Strict);
        repository.Setup(r => r.SearchAsync(It.Is<AgendaNoteSearchQuery>(query =>
                query.Text == "İş" && query.From == new DateOnly(1900, 1, 1) && query.To == new DateOnly(2100, 12, 31) &&
                query.TagIds.Count == 1 && query.TagIds[0] == tag && query.OldestFirst &&
                query.Offset == 20 && query.Limit == 10), cancellation.Token))
            .ReturnsAsync((Array.Empty<DatedNoteSummary>(), 12));

        var result = await new AgendaNoteSearchService(repository.Object).SearchAsync(request, cancellation.Token);

        repository.VerifyAll();
        Assert.Empty(result.Items);
        Assert.Equal(12, result.TotalCount);
        Assert.Equal(3, result.Page);
        Assert.Equal(10, result.PageSize);
    }

    [Fact]
    public async Task RejectsInvalidRangesAndOffsetsBeforeQuerying()
    {
        var repository = new Mock<IAgendaNoteSearchRepository>(MockBehavior.Strict);
        var service = new AgendaNoteSearchService(repository.Object);
        SearchAgendaNotesRequest[] invalid =
        [
            new(From: "2026-12-02", To: "2026-12-01"), new(To: "2025-02-29"),
            new(Page: int.MinValue), new(Page: int.MaxValue, PageSize: 100),
            new(PageSize: -1), new(Sort: "title"), new(TagIds: [Guid.Empty]), new(Q: "a\0b")
        ];
        foreach (var request in invalid)
            await Assert.ThrowsAsync<SearchValidationException>(() => service.SearchAsync(request, default));

        repository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task InMemorySearchCombinesFiltersAndKeepsAStableOrderForTies()
    {
        var store = new InMemoryAgendaDataStore();
        store.Notes.Clear();
        var tags = store.Tags.Values.ToArray();
        var date = new DateOnly(2026, 12, 16);
        var time = DateTimeOffset.UnixEpoch;
        var first = AgendaNote.Create(date, "İŞ_100%", "A", time, [tags[0], tags[1]]);
        var second = AgendaNote.Create(date, "B", "I\u0307Ş_100%", time, [tags[1]]);
        var notes = new[] {
            first, second,
            AgendaNote.Create(date, "İş_100%", "C", time, [tags[2]]),
            AgendaNote.Create(date, "İşA100X", "D", time, [tags[0]]),
            AgendaNote.Create(date.AddDays(-1), "İş_100%", "E", time, [tags[0]])
        };
        foreach (var note in notes) store.Notes.Add(note.Id, note);
        var service = new AgendaNoteSearchService(new InMemoryAgendaNoteSearchRepository(store));
        var request = new SearchAgendaNotesRequest("ış_100%", From: "2026-12-16",
            TagIds: [tags[0].Id, tags[1].Id], PageSize: 1);

        var page1 = await service.SearchAsync(request, default);
        var page2 = await service.SearchAsync(request with { Page = 2 }, default);
        Assert.Equal(2, page1.TotalCount);
        Assert.Equal(new[] { first.Id, second.Id }.OrderDescending(),
            new[] { Assert.Single(page1.Items).Id, Assert.Single(page2.Items).Id });

        using var cancellation = new CancellationTokenSource();
        cancellation.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.SearchAsync(request, cancellation.Token));
    }
}
