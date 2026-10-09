using Aitr.IntegrationTests.Infrastructure;
using System.Net;
using Aitr.Api.Http;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.IntegrationTests;

/// <summary>P01-06: versioned API surface and safe error contract.</summary>
public sealed class ApiContractTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task OpenApi_document_lists_v1_endpoints()
    {
        using var client = factory.WithWebHostBuilder(b => b.UseEnvironment("Development")).CreateClient();

        var doc = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative));

        Assert.Contains("/api/v1/meta", doc, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Cross_tenant_access_returns_404_without_leaking_details()
    {
        using var client = factory.WithWebHostBuilder(b => b.Configure(app =>
        {
            app.UseExceptionHandler();
            app.Run(_ => throw new TenantIsolationException("Membership 42 belongs to tenant B"));
        })).CreateClient();

        var response = await client.GetAsync(new Uri("/anything", UriKind.Relative));
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.DoesNotContain("tenant B", body, StringComparison.Ordinal);
    }
}
