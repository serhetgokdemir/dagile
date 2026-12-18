using System.Diagnostics;
using Npgsql;

namespace Dagile.IntegrationTests;

// One private Unix socket per test class. Each test gets its own database.
public sealed class TemporaryPostgres : IAsyncLifetime
{
    private readonly DirectoryInfo root = Directory.CreateTempSubdirectory("dagile-");
    private string Data => Path.Combine(root.FullName, "data");

    public string NewDatabase() => new NpgsqlConnectionStringBuilder
    {
        Host = root.FullName,
        Port = 5432,
        Database = $"test_{Guid.NewGuid():N}",
        Username = "postgres",
        Pooling = false
    }.ConnectionString;

    public async Task InitializeAsync()
    {
        await Run("initdb", "-D", Data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--no-sync");
        await Run("pg_ctl", "-D", Data, "-l", Path.Combine(root.FullName, "postgres.log"),
            "-o", $"-k '{root.FullName}' -h '' -p 5432", "-w", "start");
    }

    public async Task DisposeAsync()
    {
        if (File.Exists(Path.Combine(Data, "postmaster.pid")))
            await Run("pg_ctl", "-D", Data, "-m", "fast", "-w", "stop");

        root.Delete(recursive: true);
    }

    private static async Task Run(string command, params string[] arguments)
    {
        var start = new ProcessStartInfo(command) { RedirectStandardError = true };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        using var process = Process.Start(start)!;
        var error = await process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        if (process.ExitCode != 0) throw new InvalidOperationException($"{command} failed. {error}");
    }
}
