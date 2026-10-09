using System.Diagnostics;
using Aitr.Api.Persistence;
using Aitr.Infrastructure.Persistence;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Aitr.IntegrationTests.Infrastructure;

/// <summary>
/// Real PostgreSQL for integration tests. Uses AITR_TEST_PG when set (CI service container);
/// otherwise starts the throwaway local cluster via scripts/db/test-postgres.ps1 and removes it afterwards.
/// Each test creates its own freshly migrated database.
/// </summary>
public sealed class PostgresFixture : IAsyncLifetime
{
    private bool _startedLocalCluster;

    public string ServerConnectionString { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        var fromEnv = Environment.GetEnvironmentVariable("AITR_TEST_PG");
        if (!string.IsNullOrWhiteSpace(fromEnv))
        {
            ServerConnectionString = fromEnv;
            return;
        }

        var output = await RunScriptAsync("start");
        ServerConnectionString = output.Split('\n', StringSplitOptions.RemoveEmptyEntries)[^1].Trim();
        _startedLocalCluster = true;
    }

    public async Task DisposeAsync()
    {
        if (_startedLocalCluster)
        {
            await RunScriptAsync("stop -Remove");
        }
    }

    /// <summary>Creates an empty database with a unique name and applies all migrations.</summary>
    public async Task<string> CreateMigratedDatabaseAsync()
    {
        var name = "it_" + Guid.NewGuid().ToString("N")[..12];
        await using (var admin = new NpgsqlConnection(ServerConnectionString))
        {
            await admin.OpenAsync();
            await using var cmd = new NpgsqlCommand("CREATE DATABASE \"" + name + "\"", admin);
            await cmd.ExecuteNonQueryAsync();
        }

        var cs = new NpgsqlConnectionStringBuilder(ServerConnectionString) { Database = name }.ConnectionString;
        await using var context = CreateContext(cs);
        await context.Database.MigrateAsync();
        return cs;
    }

    public static AitrDbContext CreateContext(string connectionString, Guid? tenantId = null) =>
        new(new DbContextOptionsBuilder<AitrDbContext>()
                .UseNpgsql(connectionString, npgsql => npgsql
                    .MigrationsAssembly(AitrModel.MigrationsAssembly.GetName().Name)
                    .MigrationsHistoryTable("__ef_migrations_history", AitrDbContext.Schema))
                .Options,
            AitrModel.Sources,
            new FixedTenantContext(tenantId));

    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, ".git")))
        {
            dir = dir.Parent;
        }
        return dir?.FullName ?? throw new InvalidOperationException("Repository root (.git) not found.");
    }

    private static async Task<string> RunScriptAsync(string args)
    {
        var script = Path.Combine(FindRepoRoot(), "scripts", "db", "test-postgres.ps1");
        var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\" " + args)
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        using var process = Process.Start(psi) ?? throw new InvalidOperationException("Could not start PowerShell.");
        var output = await process.StandardOutput.ReadToEndAsync();
        var error = await process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException("test-postgres.ps1 " + args + " failed: " + error);
        }
        return output;
    }
}

[CollectionDefinition(Name)]
public sealed class PostgresTestGroup : ICollectionFixture<PostgresFixture>
{
    public const string Name = "postgres";
}
