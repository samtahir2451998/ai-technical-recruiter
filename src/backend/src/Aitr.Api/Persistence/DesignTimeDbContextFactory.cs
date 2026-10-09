using Aitr.Infrastructure.Persistence;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Aitr.Api.Persistence;

/// <summary>Used only by `dotnet ef` to build migrations. No real connection is opened when adding a migration.</summary>
internal sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AitrDbContext>
{
    public AitrDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("AITR_DESIGN_PG")
            ?? "Host=127.0.0.1;Port=55432;Database=design_time;Username=aitr_test";
        var options = new DbContextOptionsBuilder<AitrDbContext>()
            .UseNpgsql(connection, npgsql => npgsql
                .MigrationsAssembly(AitrModel.MigrationsAssembly.GetName().Name)
                .MigrationsHistoryTable("__ef_migrations_history", AitrDbContext.Schema))
            .Options;
        return new AitrDbContext(options, AitrModel.Sources, FixedTenantContext.None);
    }
}
