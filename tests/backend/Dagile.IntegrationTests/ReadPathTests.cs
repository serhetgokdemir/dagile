using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dagile.Application.Models;
using Dagile.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Npgsql;

namespace Dagile.IntegrationTests;

public class ReadPathTests(TemporaryPostgres postgres) : IClassFixture<TemporaryPostgres>
{
    private readonly string database = postgres.NewDatabase();
    private static readonly DateOnly Day = new(2026, 12, 16);

    [Fact]
    public async Task Health_SeparatesProcessFromDatabaseReadinessAndRecovers()
    {
        await using var api = await TestApi.StartAsync(database);

        async Task Check(string path, HttpStatusCode expected)
        {
            using var response = await api.Client.GetAsync(path);
            Assert.Equal(expected, response.StatusCode);
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            var status = Assert.Single(body.EnumerateObject());
            Assert.Equal("status", status.Name);
            Assert.Equal(expected == HttpStatusCode.OK ? "ok" : "unavailable", status.Value.GetString());
        }

        await Check("/health", HttpStatusCode.OK);
        await Check("/health/ready", HttpStatusCode.OK);
        await using var connection = new NpgsqlConnection(database);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand("ALTER TABLE agenda_notes RENAME TO temporarily_unavailable", connection);
        await command.ExecuteNonQueryAsync();
        await Check("/health/live", HttpStatusCode.OK);
        await Check("/health/ready", HttpStatusCode.ServiceUnavailable);
        await Check("/health", HttpStatusCode.ServiceUnavailable);
        command.CommandText = "ALTER TABLE temporarily_unavailable RENAME TO agenda_notes";
        await command.ExecuteNonQueryAsync();
        await Check("/health/ready", HttpStatusCode.OK);
    }

    [Fact]
    public async Task Range_UsesOneBoundedSqlProjectionAndPreservesOrderTagsAndFullDetails()
    {
        await using var api = await TestApi.StartAsync(database);
        var client = api.Client;
        var tags = (await client.GetFromJsonAsync<AgendaTagDto[]>("/api/tags"))!.Take(2).ToArray();
        var start = new string('a', 95) + "👩‍💻";
        var first = new CreateAgendaNoteRequest(Day, "First", start + new string('b', 50000),
            tags.Select(t => t.Id).ToArray(), Guid.NewGuid());
        var other = new CreateAgendaNoteRequest(Day, "Other", "Short", [], Guid.NewGuid());
        using var created = await client.PostAsJsonAsync("/api/notes", first);
        var original = await created.Content.ReadFromJsonAsync<AgendaNoteDetailsDto>();
        using var second = await client.PostAsJsonAsync("/api/notes", other);
        second.EnsureSuccessStatusCode();
        var order = new[] { other.RequestId, first.RequestId };
        using var sorted = await client.PutAsJsonAsync("/api/dates/2026-12-16/notes/order", order);
        sorted.EnsureSuccessStatusCode();

        var sql = new List<string>();
        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database)
            .LogTo(sql.Add, [RelationalEventId.CommandExecuted]).Options;
        await using var db = new DagileDbContext(options);
        var repository = new EfAgendaNoteRepository(db);
        var rows = await repository.GetByRangeAsync(Day, Day, default);
        var query = Assert.Single(sql);
        Assert.Contains("substring(", query, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("NameKey", query);
        Assert.DoesNotContain("Version", query);
        Assert.Equal(order, rows.Select(r => r.Summary.Id));
        Assert.Equal("Short", rows[0].Summary.ContentPreview);
        Assert.Equal(start + "...", rows[1].Summary.ContentPreview);
        Assert.Equal(tags.OrderBy(t => t.Id), rows[1].Summary.Tags.OrderBy(t => t.Id));
        var details = await repository.GetByIdAsync(first.RequestId, default);
        Assert.Equal(first.Content, details!.Content);
        Assert.Equal(original!.Version, details.Version);
        Assert.Empty(db.ChangeTracker.Entries());

        var month = await client.GetFromJsonAsync<CalendarMonthDto>("/api/calendar/month?year=2026&month=12");
        var notes = month!.Weeks.SelectMany(w => w.Days).Single(d => d.Date == Day).Notes;
        Assert.Equal(order, notes.Select(n => n.Id));
        Assert.Equal(start + "...", notes[1].ContentPreview);
    }

    [Fact]
    public async Task Preview_DoesNotCutAGraphemeThatExtendsBeyondTheSqlPrefix()
    {
        await using var api = await TestApi.StartAsync(database);
        var prefix = new string('x', 95) + "e" + new string('\u0301', 500);
        var request = new CreateAgendaNoteRequest(Day, "Unicode", prefix + "rest", [], Guid.NewGuid());
        using var created = await api.Client.PostAsJsonAsync("/api/notes", request);
        created.EnsureSuccessStatusCode();
        using var another = await api.Client.PostAsJsonAsync("/api/notes",
            request with { RequestId = Guid.NewGuid(), Content = prefix });
        another.EnsureSuccessStatusCode();
        using var ordinary = await api.Client.PostAsJsonAsync("/api/notes",
            request with { RequestId = Guid.NewGuid(), Content = "Short" });
        ordinary.EnsureSuccessStatusCode();

        var sql = new List<string>();
        var options = new DbContextOptionsBuilder<DagileDbContext>().UseNpgsql(database)
            .LogTo(sql.Add, [RelationalEventId.CommandExecuted]).Options;
        await using var db = new DagileDbContext(options);
        var rows = await new EfAgendaNoteRepository(db).GetByRangeAsync(Day, Day, default);
        Assert.Equal(2, sql.Count);
        Assert.Contains("ANY", sql[1]);
        Assert.Equal(new[] { prefix + "...", prefix, "Short" }, rows.Select(r => r.Summary.ContentPreview));
    }
}
