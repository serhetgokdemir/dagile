using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dagile.Application.Models;
using Dagile.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Dagile.IntegrationTests;

public class NoteSearchTests(TemporaryPostgres postgres) : IClassFixture<TemporaryPostgres>
{
    private readonly string database = postgres.NewDatabase();
    private const string Path = "/api/notes/search";
    private static readonly DateOnly Day = new(2026, 12, 16);

    private static async Task<Guid> Add(HttpClient client, int dayOffset, string title, string content, params Guid[] tags)
    {
        var request = new CreateAgendaNoteRequest(Day.AddDays(dayOffset), title, content, tags, Guid.NewGuid());
        using var response = await client.PostAsJsonAsync("/api/notes", request);
        response.EnsureSuccessStatusCode();
        return request.RequestId;
    }

    private static async Task<AgendaNoteSearchResultDto> Search(HttpClient client, string query = "") =>
        (await client.GetFromJsonAsync<AgendaNoteSearchResultDto>(Path + query))!;

    [Fact]
    public async Task CombinesDatesAndTextWithAnyTagWithoutDuplicatingNotes()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var tags = (await client.GetFromJsonAsync<AgendaTagDto[]>("/api/tags"))!;
        var a = tags[0].Id;
        var b = tags[1].Id;
        var other = tags[2].Id;
        var first = await Add(client, 0, "SPRINT başlığı", "Metin", a, b, other);
        var last = await Add(client, 1, "Detay", new string('x', 2000) + " **sprint**", b);
        await Add(client, -1, "Sprint", "Aralıktan önce", a);
        await Add(client, 2, "Sprint", "Aralıktan sonra", b);
        await Add(client, 0, "Sprint", "Başka etiket", other);
        await Add(client, 0, "Sprint", "Etiketsiz");
        await Add(client, 0, "Diğer", "Alakasız", a);

        var query = $"?from=2026-12-16&to=2026-12-17&q=%20Sprint%20&tagIds={a}&tagIds={b}&tagIds={a}";
        var result = await Search(client, query);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(new[] { last, first }, result.Items.Select(n => n.Id));
        Assert.Equal(Day.AddDays(1), result.Items[0].Date);
        Assert.Equal("..." + new string('x', 85) + " **sprint**", result.Items[0].ContentPreview);
        Assert.Equal(3, result.Items[1].Tags.Count);
        Assert.Contains(result.Items[1].Tags, t => t.Id == other);
        Assert.Equal(2, (await Search(client, "?from=2026-12-17")).TotalCount);
        Assert.Equal(1, (await Search(client, "?to=2026-12-15")).TotalCount);
        Assert.Equal(4, (await Search(client, "?from=2026-12-16&to=2026-12-16")).TotalCount);
        Assert.Empty((await Search(client, $"?tagIds={Guid.NewGuid()}")).Items);

        using var page = await client.GetFromJsonAsync<JsonDocument>(Path + query + "&page=2&pageSize=1");
        var root = page!.RootElement;
        Assert.Equal(2, root.GetProperty("totalCount").GetInt32());
        var item = Assert.Single(root.GetProperty("items").EnumerateArray());
        Assert.Equal(first, item.GetProperty("id").GetGuid());
        Assert.False(item.TryGetProperty("content", out _));
        Assert.False(item.TryGetProperty("version", out _));
    }

    [Fact]
    public async Task SnippetsKeepUnicodeMatchesOnTheRequestedPageAndLeaveDailyPreviewsIntact()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var emoji = "👩‍💻";
        var prefix = string.Concat(Enumerable.Repeat(emoji, 200));
        await Add(client, 1, "First", "İŞ");
        var target = await Add(client, 0, "Second", prefix + "I\u0307Ş" + prefix);
        var page = await Search(client, "?q=" + Uri.EscapeDataString("ış") + "&pageSize=1&page=2");
        var item = Assert.Single(page.Items);
        Assert.Equal(target, item.Id);
        var side = string.Concat(Enumerable.Repeat(emoji, 47));
        Assert.Equal("..." + side + "İŞ" + side + "...", item.ContentPreview);
        var daily = await client.GetFromJsonAsync<AgendaNoteSummaryDto[]>("/api/dates/2026-12-16/notes");
        Assert.Equal(string.Concat(Enumerable.Repeat(emoji, 96)) + "...", Assert.Single(daily!).ContentPreview);
    }

    [Fact]
    public async Task MatchesTurkishCaseCanonicalUnicodeAndLiteralWildcards()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var id = await Add(client, 0, "İŞ IĞDIR", "Cafe\u0301 AŞAMA %_!\\ *ÖZET*");
        await Add(client, 0, "Diğer", "Rapor AAAX");
        await Add(client, 0, "Düz metin", "Rapor");

        foreach (var text in new[] { "iş", "IŞ", "ış", "İŞ", "iğdir", "ığdır", "café", "aşama", "özet", "%", "_", "!", "\\", "%_!\\" })
        {
            var result = await Search(client, "?q=" + Uri.EscapeDataString(text));
            Assert.Equal(id, Assert.Single(result.Items).Id);
        }
        Assert.Equal(3, (await Search(client, "?q=%20%20")).TotalCount);
        Assert.Empty((await Search(client, "?q=absent")).Items);
    }

    [Fact]
    public async Task DefaultsTo25AndPaginatesByDateCreationAndId()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var empty = await Search(client);
        Assert.Empty(empty.Items);
        Assert.Equal(0, empty.TotalCount);
        Assert.Equal(1, empty.Page);
        Assert.Equal(25, empty.PageSize);

        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database).Options;
        await using var db = new DagileDbContext(options);
        await db.Database.ExecuteSqlRawAsync("""
            INSERT INTO agenda_notes ("Id", "NoteDate", "Title", "Content", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), DATE '2026-12-16', 'Plan ' || i, 'Metin',
                TIMESTAMPTZ '2000-01-01 09:00:00+00', TIMESTAMPTZ '2000-01-01 09:00:00+00'
            FROM generate_series(1, 26) AS i
            """);
        var later = await Add(client, 0, "Newer", "Metin");
        var oldest = await Add(client, -1, "Previous", "Metin");
        var first = await Search(client);
        var next = await Search(client, "?page=2&sort=newest");
        Assert.Equal(28, first.TotalCount);
        Assert.Equal(25, first.Items.Count);
        Assert.Equal(3, next.Items.Count);
        Assert.Equal(2, next.Page);
        var all = first.Items.Concat(next.Items).Select(n => n.Id).ToList();
        Assert.Equal(28, all.Distinct().Count());
        Assert.Equal(later, all.First());
        Assert.Equal(oldest, all.Last());
        var ascending = await Search(client, "?pageSize=100&sort=oldest");
        Assert.Equal(all.AsEnumerable().Reverse(), ascending.Items.Select(n => n.Id));
        var beyond = await Search(client, "?page=3");
        Assert.Equal(28, beyond.TotalCount);
        Assert.Empty(beyond.Items);
    }

    [Fact]
    public async Task UnicodeFallbackPreservesTheRequestedPage()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var prefix = new string('x', 95) + "e" + new string('\u0301', 500);
        await Add(client, 1, "First", "A");
        var target = await Add(client, 0, "Second", prefix + "end");
        await Add(client, -1, "Third", "B");

        var result = await Search(client, "?pageSize=1&page=2");
        Assert.Equal(3, result.TotalCount);
        var item = Assert.Single(result.Items);
        Assert.Equal(target, item.Id);
        Assert.Equal(prefix + "...", item.ContentPreview);
    }

    [Fact]
    public async Task RejectsInvalidFiltersWithProblemDetails()
    {
        await using var api = await TestApi.StartAsync(database);
        foreach (var query in new[] {
            "from=2026-02-29", "to=2101-01-01", "from=1899-12-31", "from=2026-1-1",
            "from=2026-12-17&to=2026-12-16", "page=0", "page=abc", "page=2147483647",
            "pageSize=0", "pageSize=101", "sort=unknown", "tagIds=invalid", $"tagIds={Guid.Empty}", "q=%00"
        })
        {
            using var response = await api.Client.GetAsync(Path + "?" + query);
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{query} returned {response.StatusCode}");
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("detail").GetString()));
        }
    }

    [Fact]
    public async Task LoadsLateMatchesInOneBatchWithoutRepeatingTheSearch()
    {
        await using var api = await TestApi.StartAsync(database);
        var content = new string('x', 1500) + "Hedef" + new string('y', 300);
        await Add(api.Client, 0, "A", content);
        await Add(api.Client, 1, "B", content);
        var sql = new List<string>();
        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database)
            .LogTo(sql.Add, [RelationalEventId.CommandExecuted]).Options;
        await using var db = new DagileDbContext(options);
        var search = new EfAgendaNoteSearchRepository(db);
        var result = await search.SearchAsync(new AgendaNoteSearchQuery("hedef", null, null, [], false, 0, 25), default);
        Assert.Equal(2, result.Items.Count);
        Assert.All(result.Items, item => Assert.Contains("Hedef", item.Summary.ContentPreview));
        Assert.Equal(3, sql.Count);
        Assert.DoesNotContain("ILIKE", sql[2]);
    }

    [Fact]
    public async Task FiltersCountsAndLimitsInPostgresWithoutTrackingEntities()
    {
        await using var api = await TestApi.StartAsync(database);
        var tag = (await api.Client.GetFromJsonAsync<AgendaTagDto[]>("/api/tags"))![0].Id;
        await Add(api.Client, 0, "Hedef", "A", tag);
        await Add(api.Client, 1, "Hedef", "B", tag);
        var sql = new List<string>();
        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database)
            .LogTo(sql.Add, [RelationalEventId.CommandExecuted]).Options;
        await using var db = new DagileDbContext(options);
        var search = new EfAgendaNoteSearchRepository(db);
        var result = await search.SearchAsync(new AgendaNoteSearchQuery("hedef", Day, null, [tag], false, 1, 1), default);
        Assert.Equal(2, result.TotalCount);
        Assert.Single(result.Items);
        Assert.Equal(2, sql.Count);
        Assert.All(sql, command =>
        {
            Assert.Contains("ILIKE", command);
            Assert.Contains("EXISTS", command);
        });
        Assert.Contains("count(", sql[0], StringComparison.OrdinalIgnoreCase);
        Assert.Contains("LIMIT", sql[1]);
        Assert.Contains("OFFSET", sql[1]);
        Assert.Contains("substring(", sql[1], StringComparison.OrdinalIgnoreCase);
        Assert.Empty(db.ChangeTracker.Entries());
    }
}
