using Aitr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Persistence;

internal static class PersistenceServiceCollectionExtensions
{
    /// <summary>Registers <see cref="AitrDbContext"/> using ConnectionStrings:Aitr (user secrets / environment, never git).</summary>
    public static IServiceCollection AddAitrPersistence(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(AitrModel.Sources);
        services.AddDbContext<AitrDbContext>(options => options.UseNpgsql(
            configuration.GetConnectionString("Aitr"),
            npgsql => npgsql
                .MigrationsAssembly(AitrModel.MigrationsAssembly.GetName().Name)
                .MigrationsHistoryTable("__ef_migrations_history", AitrDbContext.Schema)));
        return services;
    }
}
