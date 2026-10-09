using Aitr.Infrastructure.Persistence;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Persistence;

internal static class PersistenceServiceCollectionExtensions
{
    /// <summary>Registers <see cref="AitrDbContext"/> using ConnectionStrings:Aitr (user secrets / environment, never git).</summary>
    public static IServiceCollection AddAitrPersistence(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(AitrModel.Sources);
        // One per request: starts with no user and no tenant (deny by default); filled after authentication and membership checks.
        services.AddScoped<RequestContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<RequestContext>());
        services.AddScoped<IUserContext>(sp => sp.GetRequiredService<RequestContext>());
        services.AddScoped<TenantSessionInterceptor>();
        services.AddDbContext<AitrDbContext>((sp, options) => options
            .UseNpgsql(
                configuration.GetConnectionString("Aitr"),
                npgsql => npgsql
                    .MigrationsAssembly(AitrModel.MigrationsAssembly.GetName().Name)
                    .MigrationsHistoryTable("__ef_migrations_history", AitrDbContext.Schema))
            .AddInterceptors(sp.GetRequiredService<TenantSessionInterceptor>()));
        // Modules use the base DbContext type so they never reference Infrastructure (ADR-0001).
        services.AddScoped<DbContext>(sp => sp.GetRequiredService<AitrDbContext>());
        return services;
    }
}
