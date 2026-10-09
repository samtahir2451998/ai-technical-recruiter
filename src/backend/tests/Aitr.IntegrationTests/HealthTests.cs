using System.Net;
using Aitr.Api.Health;
using Aitr.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;

namespace Aitr.IntegrationTests;

/// <summary>P01-08: configuration validation and health endpoints.</summary>
[Collection(PostgresTestGroup.Name)]
public sealed class HealthTests(PostgresFixture postgres)
{
    // Tests the startup validator directly (deterministic): ValidateOnStart runs this same validator,
    // so a failure here means the API refuses to start. Full-host startup assertions were flaky in CI.
    [Theory]
    [InlineData("", "is required")]
    [InlineData("Host=127.0.0.1;Database=x;Username=postgres", "least-privilege")]
    [InlineData("Host=127.0.0.1;Database=x;Username=aitr_migrator", "least-privilege")]
    public void Database_settings_are_rejected_when_missing_or_privileged(string connection, string expected)
    {
        var result = new DatabaseOptionsValidator().Validate(null, new DatabaseOptions { ConnectionString = connection });

        Assert.True(result.Failed);
        Assert.Contains(expected, result.FailureMessage, StringComparison.Ordinal);
    }

    [Fact]
    public void Least_privilege_app_role_is_accepted()
    {
        var result = new DatabaseOptionsValidator().Validate(null, new DatabaseOptions { ConnectionString = ApiFactory.UnreachableDatabase });

        Assert.True(result.Succeeded);
    }

    [Fact]
    public async Task Live_is_ok_and_ready_fails_when_database_unreachable()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(new Uri("/health/live", UriKind.Relative))).StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.GetAsync(new Uri("/health/ready", UriKind.Relative))).StatusCode);
    }

    [Fact]
    public async Task Ready_is_ok_with_reachable_database()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        using var factory = new ApiFactory().WithWebHostBuilder(b => b.UseSetting("ConnectionStrings:Aitr", cs));
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(new Uri("/health/ready", UriKind.Relative))).StatusCode);
    }
}
