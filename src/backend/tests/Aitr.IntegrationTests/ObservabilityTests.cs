using Aitr.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Aitr.IntegrationTests;

/// <summary>P01-07: correlation IDs are echoed when safe and replaced when not (log-injection defense).</summary>
public sealed class ObservabilityTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Theory]
    [InlineData("abc-123", true)]
    [InlineData("evil\r\nfake-log-line", false)]
    public async Task Correlation_id_is_kept_only_when_safe(string inbound, bool kept)
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/meta");
        request.Headers.TryAddWithoutValidation("X-Correlation-Id", inbound);

        using var response = await client.SendAsync(request);
        var echoed = response.Headers.GetValues("X-Correlation-Id").Single();

        Assert.Equal(kept, echoed == inbound);
        Assert.Matches("^[A-Za-z0-9-]{1,64}$", echoed);
    }
}
