using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Dagile.Infrastructure.Persistence;

public sealed class DagileDesignTimeDbContextFactory : IDesignTimeDbContextFactory<DagileDbContext>
{
    public DagileDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Postgres")
            ?? "Host=localhost;Port=5432;Database=dagile;Username=dagile;Password=dagile";

        var optionsBuilder = new DbContextOptionsBuilder<DagileDbContext>();
        optionsBuilder.UseNpgsql(connectionString);

        return new DagileDbContext(optionsBuilder.Options);
    }
}
