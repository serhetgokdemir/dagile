using Dagile.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Dagile.Infrastructure.Persistence;

public static class DagilePersistenceServiceCollectionExtensions
{
    public static IServiceCollection AddDagilePersistence(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings:Postgres must be configured.");

        services.AddDbContext<DagileDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IAgendaTagRepository, EfAgendaTagRepository>();
        services.AddScoped<IAgendaNoteRepository, EfAgendaNoteRepository>();
        services.AddScoped<IAgendaNoteSearchRepository, EfAgendaNoteSearchRepository>();

        return services;
    }
}