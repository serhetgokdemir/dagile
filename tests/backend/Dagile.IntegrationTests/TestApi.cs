using System.Diagnostics;

namespace Dagile.IntegrationTests;

internal sealed class TestApi : IAsyncDisposable
{
    private readonly Process process = new();
    public HttpClient Client { get; } = new() { Timeout = TimeSpan.FromSeconds(10) };

    public static async Task<TestApi> StartAsync(string connectionString)
    {
        var api = new TestApi();
        var start = new ProcessStartInfo("dotnet")
        {
            RedirectStandardOutput = true,
            ArgumentList =
            {
                typeof(Program).Assembly.Location,
                "--urls", "http://127.0.0.1:0",
                "--ConnectionStrings:Postgres", connectionString,
                "--Logging:Console:FormatterName", "simple",
                "--Logging:LogLevel:Default", "Critical",
                "--Logging:LogLevel:Microsoft.Hosting.Lifetime", "Information"
            }
        };
        var ready = new TaskCompletionSource<Uri>(TaskCreationOptions.RunContinuationsAsynchronously);
        api.process.StartInfo = start;
        api.process.OutputDataReceived += (_, e) =>
        {
            const string marker = "Now listening on: ";
            if (e.Data is null)
                ready.TrySetException(new InvalidOperationException("API exited before startup."));
            else if (e.Data.TrimStart().StartsWith(marker, StringComparison.Ordinal))
                ready.TrySetResult(new Uri(e.Data.Trim()[marker.Length..]));
        };
        api.process.Start();
        try
        {
            api.process.BeginOutputReadLine();
            api.Client.BaseAddress = await ready.Task.WaitAsync(TimeSpan.FromSeconds(20));
            return api;
        }
        catch
        {
            await api.DisposeAsync();
            throw;
        }
    }

    public async ValueTask DisposeAsync()
    {
        Client.Dispose();
        if (!process.HasExited) process.Kill();
        await process.WaitForExitAsync();
        process.Dispose();
    }
}
