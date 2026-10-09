using Aitr.Infrastructure.Persistence;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Persistence;

internal static class PersistenceServiceCollectionExtensions
{
    /// <summary>Registers <see cref="AitrDbContext"/> using ConnectionStrings:Aitr (user secrets / environment, never git).</summary>
    public static IServiceCollection AddAitrPersistence(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(AitrModel.Sources);
        // Deny by default until authentication resolves the tenant from the signed-in membership (Phase 2).
        services.AddScoped<ITenantContext>(_ => FixedTenantContext.None);
        services.AddDbContext<AitrDbContext>(options => options.UseNpgsql(
            configuration.GetConnectionString("Aitr"),
            npgsql => npgsql
                .MigrationsAssembly(AitrModel.MigrationsAssembly.GetName().Name)
                .MigrationsHistoryTable("__ef_migrations_history", AitrDbContext.Schema)));
        return services;
    }
}
