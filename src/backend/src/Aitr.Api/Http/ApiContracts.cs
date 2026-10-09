using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Diagnostics;

namespace Aitr.Api.Http;

/// <summary>Versioned API surface (P01-06). All business endpoints live under <c>/api/v1</c>; errors use RFC 9457 problem details.</summary>
internal static class ApiContracts
{
    public const string V1 = "/api/v1";

    public static RouteGroupBuilder MapApiV1(this IEndpointRouteBuilder app)
    {
        var v1 = app.MapGroup(V1).WithTags("v1");
        v1.MapGet("/meta", () => new ApiInfo("AI Technical Recruiter API", "v1"))
            .WithName("GetApiInfo")
            .WithSummary("API name and version.");
        return v1;
    }
}

/// <summary>Public metadata returned by <c>GET /api/v1/meta</c>.</summary>
internal sealed record ApiInfo(string Name, string Version);

/// <summary>
/// Cross-tenant access is answered as 404 Not Found with a generic problem body, so callers cannot
/// learn whether another tenant's resource exists (ARCHITECTURE.md failure modes, THREAT_MODEL TB2/TB3).
/// </summary>
internal sealed class TenantIsolationExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not TenantIsolationException)
        {
            return false;
        }

        httpContext.Response.StatusCode = StatusCodes.Status404NotFound;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = { Status = StatusCodes.Status404NotFound, Title = "Not found" },
        });
    }
}
