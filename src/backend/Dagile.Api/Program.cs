using Dagile.Api.Endpoints;
using Dagile.Application.Services;
using Dagile.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ApiErrors.Customize);
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);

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

using (var scope = app.Services.CreateScope())
{
	var dbContext = scope.ServiceProvider.GetRequiredService<DagileDbContext>();
	if (await dbContext.Database.EnsureCreatedAsync())
	{
		await DagileDatabaseSeeder.SeedDefaultTagsAsync(dbContext, CancellationToken.None);
	}
	else
	{
		// EnsureCreated does not update existing databases.
		await dbContext.Database.ExecuteSqlRawAsync(
			"""ALTER TABLE agenda_notes ADD COLUMN IF NOT EXISTS "SortOrder" integer NOT NULL DEFAULT 0""");
	}
}

app.UseCors("frontend");
app.UseExceptionHandler(new ExceptionHandlerOptions { StatusCodeSelector = ApiErrors.StatusCode });
app.UseStatusCodePages();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapAgendaEndpoints();

app.Run();

public partial class Program;
