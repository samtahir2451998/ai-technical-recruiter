using System.Net;
using Aitr.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;

namespace Aitr.IntegrationTests;

/// <summary>P01-08: configuration validation and health endpoints.</summary>
[Collection(PostgresTestGroup.Name)]
public sealed class HealthTests(PostgresFixture postgres)
{
    [Theory]
    [InlineData("", "is required")]
    [InlineData("Host=127.0.0.1;Database=x;Username=postgres", "least-privilege")]
    public void Startup_fails_on_missing_or_superuser_connection(string connection, string expected)
    {
        using var factory = new ApiFactory().WithWebHostBuilder(b => b.UseSetting("ConnectionStrings:Aitr", connection));

        var ex = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains(expected, ex.ToString(), StringComparison.Ordinal);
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
