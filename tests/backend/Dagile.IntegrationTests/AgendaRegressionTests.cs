using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dagile.Application.Models;
using Dagile.Domain;
using Dagile.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Dagile.IntegrationTests;

public class AgendaRegressionTests(TemporaryPostgres postgres) : IClassFixture<TemporaryPostgres>
{
    private readonly string database = postgres.NewDatabase();
    private static readonly DateOnly Day = new(2026, 12, 16);

    private static async Task<AgendaTagDto[]> Tags(HttpClient client) =>
        (await client.GetFromJsonAsync<AgendaTagDto[]>("/api/tags"))!;

    private static async Task<AgendaNoteDetailsDto> CreateNote(HttpClient client, string title, Guid tagId)
    {
        var request = new CreateAgendaNoteRequest(Day, title, new string('x', 200), [tagId], Guid.NewGuid());
        using var response = await client.PostAsJsonAsync("/api/notes", request);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AgendaNoteDetailsDto>())!;
    }

    private static async Task AssertProblem(HttpResponseMessage response, HttpStatusCode status)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("detail").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
    }

    [Fact]
    public async Task InvalidRequests_ReturnProblemsAndLeaveTheFullNoteIntact()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var note = await CreateNote(client, "Plan", (await Tags(client))[0].Id);
        var path = $"/api/notes/{note.Id}";

        using var invalid = await client.PutAsJsonAsync(path, new UpdateAgendaNoteRequest("Plan", " ", [], note.Version));
        await AssertProblem(invalid, HttpStatusCode.BadRequest);
        using var missing = await client.GetAsync($"/api/notes/{Guid.NewGuid()}");
        await AssertProblem(missing, HttpStatusCode.NotFound);
        using var malformed = await client.GetAsync("/api/calendar/month?year=2026&month=abc");
        await AssertProblem(malformed, HttpStatusCode.BadRequest);

        var stored = await client.GetFromJsonAsync<AgendaNoteDetailsDto>(path);
        Assert.Equal(note.Content, stored!.Content);
        Assert.Equal(note.Tags, stored.Tags);
    }

    [Fact]
    public async Task CommitFailure_RollsBackTheWholeBatchIncludingNoteLinks()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var original = await Tags(client);
        var note = await CreateNote(client, "Plan", original[1].Id);

        // Fail only at commit, after the inserts, updates and deletes have all run.
        await using var connection = new NpgsqlConnection(database);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand("""
            CREATE FUNCTION fail_commit() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'intentional commit failure'; END; $$;
            CREATE CONSTRAINT TRIGGER fail_insert AFTER INSERT ON agenda_tags
            DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fail_commit();
            """, connection);
        await command.ExecuteNonQueryAsync();

        var batch = new SaveAgendaTagsRequest(original,
            [new(original[0].Id, "Sprint", "#abcdef"), new(null, "Yeni", "#112233")]);
        using var result = await client.PutAsJsonAsync("/api/tags", batch);

        await AssertProblem(result, HttpStatusCode.InternalServerError);
        Assert.DoesNotContain("intentional commit failure", await result.Content.ReadAsStringAsync());
        Assert.Equal(original, await Tags(client));
        var stored = await client.GetFromJsonAsync<AgendaNoteDetailsDto>($"/api/notes/{note.Id}");
        Assert.Equal(original[1], Assert.Single(stored!.Tags));
        Assert.Equal(note.Content, stored.Content);
    }

    [Fact]
    public async Task ConcurrentSavesOfAnEmptyCatalog_AcceptOnlyOneWriter()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        using var cleared = await client.PutAsJsonAsync("/api/tags", new SaveAgendaTagsRequest(await Tags(client), []));
        Assert.Equal(HttpStatusCode.NoContent, cleared.StatusCode);
        var batch = new SaveAgendaTagsRequest([], [new(null, "Sprint", "#112233")]);

        var results = await Task.WhenAll(client.PutAsJsonAsync("/api/tags", batch), client.PutAsJsonAsync("/api/tags", batch));
        using var first = results[0];
        using var second = results[1];

        var ordered = results.OrderBy(r => r.StatusCode).ToArray();
        Assert.Equal(HttpStatusCode.NoContent, ordered[0].StatusCode);
        await AssertProblem(ordered[1], HttpStatusCode.Conflict);
        Assert.Equal("Sprint", Assert.Single(await Tags(client)).Name);
    }

    [Fact]
    public async Task Restart_PreservesUserNotesAndNeverReseedsAnEditedOrEmptyCatalog()
    {
        var titles = new[] { "Sprint Planning", "Retro Notları", "Stakeholder Check-in", "Risk Review" };
        var notes = new List<AgendaNoteDetailsDto>();
        AgendaTagDto[] saved;
        await using (var api = await TestApi.StartAsync(database))
        {
            var original = await Tags(api.Client);
            Assert.Equal(DefaultAgendaTags.Items.OrderBy(t => t.Name), original.Select(t => (t.Name, t.Color)).OrderBy(t => t.Name));
            foreach (var title in titles) notes.Add(await CreateNote(api.Client, title, original[0].Id));
            var batch = new SaveAgendaTagsRequest(original,
                [new(original[0].Id, "Sprint", "#abcdef"), new(null, "Yeni", "#112233")]);
            using var response = await api.Client.PutAsJsonAsync("/api/tags", batch);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            saved = await Tags(api.Client);
            Assert.Equal(2, saved.Length);
            Assert.Contains(new AgendaTagDto(original[0].Id, "Sprint", "#abcdef"), saved);
            Assert.Contains(saved, t => t.Name == "Yeni");
        }

        await using (var api = await TestApi.StartAsync(database))
        {
            Assert.Equal(saved, await Tags(api.Client));
            using var response = await api.Client.PutAsJsonAsync("/api/tags", new SaveAgendaTagsRequest(saved, []));
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        await using var restarted = await TestApi.StartAsync(database);
        Assert.Empty(await Tags(restarted.Client));
        foreach (var note in notes)
        {
            var stored = await restarted.Client.GetFromJsonAsync<AgendaNoteDetailsDto>($"/api/notes/{note.Id}");
            Assert.Equal(note.Title, stored!.Title);
            Assert.Equal(note.Content, stored.Content);
            Assert.Empty(stored.Tags);
        }
    }

    [Fact]
    public async Task RetriedCreate_CreatesOneNoteAndNeverReplacesDifferentContent()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var request = new CreateAgendaNoteRequest(Day, "Plan", "Metin", [(await Tags(client))[0].Id], Guid.NewGuid());
        var results = await Task.WhenAll(client.PostAsJsonAsync("/api/notes", request), client.PostAsJsonAsync("/api/notes", request));
        using var created = Assert.Single(results, result => result.StatusCode == HttpStatusCode.Created);
        using var replay = Assert.Single(results, result => result.StatusCode == HttpStatusCode.OK);
        var note = (await created.Content.ReadFromJsonAsync<AgendaNoteDetailsDto>())!;
        Assert.Equal(note.Version, (await replay.Content.ReadFromJsonAsync<AgendaNoteDetailsDto>())!.Version);
        using var conflict = await client.PostAsJsonAsync("/api/notes", request with { Title = "Farklı" });
        await AssertProblem(conflict, HttpStatusCode.Conflict);
        var saved = Assert.Single((await client.GetFromJsonAsync<AgendaNoteSummaryDto[]>($"/api/dates/{Day:yyyy-MM-dd}/notes"))!);
        Assert.Equal(note.Id, saved.Id);
        Assert.Equal(request.Title, saved.Title);
        Assert.Single(saved.Tags);
    }

    [Fact]
    public async Task TwoEditors_OnlyOneCanSaveAndStaleDeleteIsRejected()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var note = await CreateNote(client, "Plan", (await Tags(client))[0].Id);
        var path = $"/api/notes/{note.Id}";
        var edit = new UpdateAgendaNoteRequest("Plan", "Yeni içerik", [], note.Version);
        using var noVersion = await client.PutAsJsonAsync(path, edit with { Version = Guid.Empty });
        await AssertProblem(noVersion, HttpStatusCode.BadRequest);
        using var blindDelete = await client.DeleteAsync(path);
        await AssertProblem(blindDelete, HttpStatusCode.BadRequest);
        var results = await Task.WhenAll(client.PutAsJsonAsync(path, edit), client.PutAsJsonAsync(path, edit with { Title = "Diğer" }));
        using var success = Assert.Single(results, result => result.StatusCode == HttpStatusCode.OK);
        using var stale = Assert.Single(results, result => result.StatusCode != HttpStatusCode.OK);
        await AssertProblem(stale, HttpStatusCode.Conflict);
        var current = (await success.Content.ReadFromJsonAsync<AgendaNoteDetailsDto>())!;
        Assert.NotEqual(note.Version, current.Version);
        using var overwrite = await client.PutAsJsonAsync(path, edit with { Content = "Eski" });
        await AssertProblem(overwrite, HttpStatusCode.Conflict);
        using var rejected = await client.DeleteAsync($"{path}?version={note.Version}");
        await AssertProblem(rejected, HttpStatusCode.Conflict);
        var stored = (await client.GetFromJsonAsync<AgendaNoteDetailsDto>(path))!;
        Assert.Equal(current.Title, stored.Title);
        Assert.Equal(edit.Content, stored.Content);
        Assert.Empty(stored.Tags);
        using var deleted = await client.DeleteAsync($"{path}?version={current.Version}");
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
    }

    [Fact]
    public async Task TagNames_RejectDuplicatesAcrossAllWritesButAllowSwaps()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var tag = new CreateAgendaTagRequest("İŞ", "#112233");
        using var created = await client.PostAsJsonAsync("/api/tags", tag);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var all = await Tags(client);
        var other = all.First(t => t.Name != tag.Name);
        var duplicate = tag with { Name = " iş " };
        using var post = await client.PostAsJsonAsync("/api/tags", duplicate);
        await AssertProblem(post, HttpStatusCode.BadRequest);
        using var put = await client.PutAsJsonAsync($"/api/tags/{other.Id}", duplicate);
        await AssertProblem(put, HttpStatusCode.BadRequest);
        var drafts = all.Select(t => new AgendaTagDraft(t.Id, t.Name, t.Color)).ToArray();
        using var batch = await client.PutAsJsonAsync("/api/tags", new SaveAgendaTagsRequest(all,
            [.. drafts, new(null, duplicate.Name, duplicate.Color)]));
        await AssertProblem(batch, HttpStatusCode.BadRequest);
        Assert.Equal(all, await Tags(client));
        drafts[0] = drafts[0] with { Name = all[1].Name };
        drafts[1] = drafts[1] with { Name = all[0].Name };
        using var swap = await client.PutAsJsonAsync("/api/tags", new SaveAgendaTagsRequest(all, drafts));
        Assert.Equal(HttpStatusCode.NoContent, swap.StatusCode);
        Assert.Contains(await Tags(client), t => t.Id == all[0].Id && t.Name == all[1].Name);
    }

    [Fact]
    public async Task Upgrade_KeepsLegacyDuplicateTagsAndTheirNoteLinks()
    {
        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database).Options;
        await using (var db = new DagileDbContext(options))
        {
            await db.Database.MigrateAsync("20261215194140_InitialCreate");
            await db.Database.ExecuteSqlRawAsync("""
                INSERT INTO agenda_tags ("Id", "Name", "Color") VALUES
                    ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'MAİL', '#112233'),
                    (gen_random_uuid(), 'Mail (2)', '#abcdef'),
                    (gen_random_uuid(), repeat('😀', 50), '#abcdef'),
                    (gen_random_uuid(), repeat('😀', 50), '#abcdef');
                INSERT INTO agenda_notes ("Id", "NoteDate", "Title", "Content", "CreatedAt", "UpdatedAt")
                    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-16', 'A', 'B', now(), now());
                INSERT INTO agenda_note_tags ("NoteId", "TagId") VALUES
                    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ffffffff-ffff-ffff-ffff-ffffffffffff');
                """);
        }

        await using var api = await TestApi.StartAsync(database);
        var tags = await Tags(api.Client);
        Assert.Equal(9, tags.Length);
        Assert.Contains(tags, tag => tag.Name == string.Concat(Enumerable.Repeat("😀", 48)) + " (2)");
        var note = await api.Client.GetFromJsonAsync<AgendaNoteDetailsDto>("/api/notes/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        Assert.NotEqual(Guid.Empty, note!.Version);
        var linked = Assert.Single(note.Tags);
        Assert.Equal("MAİL (3)", linked.Name);
        Assert.Equal("#112233", linked.Color);
    }

    [Fact]
    public async Task InvalidCharactersAndMalformedDates_ReturnBadRequest()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var request = new CreateAgendaNoteRequest(Day, "A", "B", [], Guid.NewGuid());
        foreach (var invalid in new[] { request with { Content = "x\0" }, request with { Title = "x\0" }, request with { RequestId = Guid.Empty } })
        {
            using var result = await client.PostAsJsonAsync("/api/notes", invalid);
            await AssertProblem(result, HttpStatusCode.BadRequest);
        }
        using var tag = await client.PostAsJsonAsync("/api/tags", new CreateAgendaTagRequest("İş\0", "#123456"));
        await AssertProblem(tag, HttpStatusCode.BadRequest);
        foreach (var value in new[] { "2026-02-29", "2026-1-1", "01-12-2026" })
        {
            var path = $"/api/dates/{value}/notes";
            using var read = await client.GetAsync(path);
            using var reorder = await client.PutAsJsonAsync(path + "/order", Array.Empty<Guid>());
            await AssertProblem(read, HttpStatusCode.BadRequest);
            await AssertProblem(reorder, HttpStatusCode.BadRequest);
        }
    }

    [Fact]
    public async Task CalendarAndNoteEndpoints_EnforceTheSameYearRange()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        foreach (var year in new[] { 1899, 2101 })
        {
            var path = $"/api/dates/{year}-01-01/notes";
            using var month = await client.GetAsync($"/api/calendar/month?year={year}&month=1");
            using var day = await client.GetAsync(path);
            using var order = await client.PutAsJsonAsync(path + "/order", Array.Empty<Guid>());
            using var create = await client.PostAsJsonAsync("/api/notes",
                new CreateAgendaNoteRequest(new DateOnly(year, 1, 1), "A", "B", [], Guid.NewGuid()));
            foreach (var response in new[] { month, day, order, create })
                await AssertProblem(response, HttpStatusCode.BadRequest);
        }
        foreach (var date in new[] { new DateOnly(1900, 1, 1), new DateOnly(2100, 12, 31) })
        {
            using var created = await client.PostAsJsonAsync("/api/notes", new CreateAgendaNoteRequest(date, "A", "B", [], Guid.NewGuid()));
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }
    }
}
