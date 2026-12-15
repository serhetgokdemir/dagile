using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dagile.Application.Models;
using Dagile.Domain;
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
        var request = new CreateAgendaNoteRequest(Day, title, new string('x', 200), [tagId]);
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

        using var invalid = await client.PutAsJsonAsync(path, new UpdateAgendaNoteRequest("Plan", " ", []));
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
}
