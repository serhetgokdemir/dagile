using Dagile.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Dagile.Api.Endpoints;

internal static class HealthEndpoints
{
    public static void AddDagileHealthChecks(this IServiceCollection services)
    {
        services.AddHealthChecks()
            .AddCheck<DatabaseCheck>("postgres", timeout: TimeSpan.FromSeconds(2));
    }

    public static void MapDagileHealthChecks(this IEndpointRouteBuilder app)
    {
        var readiness = new HealthCheckOptions { ResponseWriter = WriteStatus };
        app.MapHealthChecks("/health", readiness);
        app.MapHealthChecks("/health/ready", readiness);
        app.MapHealthChecks("/health/live", new HealthCheckOptions
        {
            Predicate = _ => false,
            ResponseWriter = WriteStatus
        });
    }

    private static Task WriteStatus(HttpContext context, HealthReport report) =>
        context.Response.WriteAsJsonAsync(new
        {
            status = report.Status == HealthStatus.Healthy ? "ok" : "unavailable"
        });

    private sealed class DatabaseCheck(DagileDbContext db) : IHealthCheck
    {
        public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
        {
            // An empty table is healthy. A missing table or denied read must fail readiness.
            await db.AgendaNotes.AnyAsync(cancellationToken);
            return HealthCheckResult.Healthy();
        }
    }
}
