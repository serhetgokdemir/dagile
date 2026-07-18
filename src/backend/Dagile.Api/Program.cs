using Dagile.Api.Endpoints;
using Dagile.Application.Services;
using Dagile.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
	options.AddPolicy("frontend", policy =>
	{
		policy.WithOrigins("http://localhost:5173")
			.AllowAnyHeader()
			.AllowAnyMethod();
	});
});

builder.Services.AddDagilePersistence(builder.Configuration);
builder.Services.AddScoped<AgendaCalendarService>();

var app = builder.Build();

var provider = app.Configuration["Persistence:Provider"] ?? "InMemory";

if (string.Equals(provider, "Postgres", StringComparison.OrdinalIgnoreCase))
{
	using var scope = app.Services.CreateScope();
	var dbContext = scope.ServiceProvider.GetRequiredService<DagileDbContext>();
	await dbContext.Database.EnsureCreatedAsync();
	await DagileDatabaseSeeder.SeedAsync(dbContext, CancellationToken.None);
}

app.UseCors("frontend");

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapAgendaEndpoints();

app.Run();

public partial class Program;
