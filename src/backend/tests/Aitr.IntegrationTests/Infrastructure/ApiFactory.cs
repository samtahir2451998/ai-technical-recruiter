using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Aitr.IntegrationTests.Infrastructure;

/// <summary>Test host with a syntactically valid but unreachable least-privilege connection string (no database needed).</summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    public const string UnreachableDatabase = "Host=127.0.0.1;Port=1;Database=none;Username=aitr_app;Timeout=1";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseSetting("ConnectionStrings:Aitr", UnreachableDatabase);
    }
}
