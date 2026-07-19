using Dagile.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Dagile.Infrastructure.Persistence;

public static class DagilePersistenceServiceCollectionExtensions
{
    public static IServiceCollection AddDagilePersistence(this IServiceCollection services, IConfiguration configuration)
    {
        var provider = configuration["Persistence:Provider"] ?? "InMemory";

        if (string.Equals(provider, "Postgres", StringComparison.OrdinalIgnoreCase))
        {
            var connectionString = configuration.GetConnectionString("Postgres");
            services.AddDbContext<DagileDbContext>(options => options.UseNpgsql(connectionString));
            services.AddScoped<IAgendaTagRepository, EfAgendaTagRepository>();
            services.AddScoped<IAgendaNoteRepository, EfAgendaNoteRepository>();
            return services;
        }

        services.AddSingleton<InMemoryAgendaDataStore>();
        services.AddSingleton<IAgendaTagRepository, InMemoryAgendaTagRepository>();
        services.AddSingleton<IAgendaNoteRepository, InMemoryAgendaNoteRepository>();

        return services;
    }
}