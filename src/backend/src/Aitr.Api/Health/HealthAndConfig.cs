using Aitr.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Aitr.Api.Health;

/// <summary>Validated database settings (P01-08). Bound from ConnectionStrings:Aitr.</summary>
internal sealed class DatabaseOptions
{
    public string ConnectionString { get; set; } = string.Empty;
}

/// <summary>Fails startup on missing or unsafe database settings: the API must never run as a PostgreSQL superuser.</summary>
internal sealed class DatabaseOptionsValidator : IValidateOptions<DatabaseOptions>
{
    private static readonly string[] ForbiddenUsers = ["postgres", "aitr_migrator"];

    public ValidateOptionsResult Validate(string? name, DatabaseOptions options)
    {
        if (string.IsNullOrWhiteSpace(options.ConnectionString))
        {
            return ValidateOptionsResult.Fail("ConnectionStrings:Aitr is required (user secrets or environment, never git).");
        }

        NpgsqlConnectionStringBuilder parsed;
        try
        {
            parsed = new NpgsqlConnectionStringBuilder(options.ConnectionString);
        }
        catch (ArgumentException)
        {
            return ValidateOptionsResult.Fail("ConnectionStrings:Aitr is not a valid PostgreSQL connection string.");
        }

        if (ForbiddenUsers.Contains(parsed.Username, StringComparer.OrdinalIgnoreCase))
        {
            return ValidateOptionsResult.Fail("The API must connect as the least-privilege app role, not a superuser or migration owner.");
        }

        return ValidateOptionsResult.Success;
    }
}

internal static class HealthAndConfig
{
    public const string ReadyTag = "ready";

    public static IServiceCollection AddAitrHealthAndConfig(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<DatabaseOptions>()
            .Configure(o => o.ConnectionString = configuration.GetConnectionString("Aitr") ?? string.Empty)
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<DatabaseOptions>, DatabaseOptionsValidator>();

        services.AddHealthChecks()
            .AddDbContextCheck<AitrDbContext>("database", tags: [ReadyTag]);
        return services;
    }

    /// <summary>Liveness never touches dependencies; readiness checks the database. Responses carry status only, no details.</summary>
    public static IEndpointRouteBuilder MapAitrHealth(this IEndpointRouteBuilder app)
    {
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = c => c.Tags.Contains(ReadyTag) }).AllowAnonymous();
        return app;
    }
}
