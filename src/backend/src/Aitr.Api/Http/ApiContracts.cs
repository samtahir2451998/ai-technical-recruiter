using Aitr.Api.Security;
using Aitr.Modules.Assessments;
using Aitr.Modules.Audit;
using Aitr.Modules.Candidates;
using Aitr.Modules.IdentityTenant;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Http;

/// <summary>Versioned API surface (P01-06). All business endpoints live under <c>/api/v1</c>; errors use RFC 9457 problem details.</summary>
internal static class ApiContracts
{
    public const string V1 = "/api/v1";

    /// <summary>
    /// Every v1 endpoint requires a signed-in user unless it explicitly allows anonymous access.
    /// Workspace endpoints live under <c>/tenants/{tenantId}</c> and pass the <see cref="TenantAccessFilter"/>.
    /// </summary>
    public static RouteGroupBuilder MapApiV1(this IEndpointRouteBuilder app)
    {
        var v1 = app.MapGroup(V1).WithTags("v1").RequireAuthorization().RequireCors(SecuritySetup.CorsPolicy);
        v1.MapGet("/meta", () => new ApiInfo("AI Technical Recruiter API", "v1"))
            .AllowAnonymous()
            .WithName("GetApiInfo")
            .WithSummary("API name and version.");

        var tenant = v1.MapGroup("/tenants/{tenantId:guid}").AddEndpointFilter<TenantAccessFilter>();
        IdentityTenantModule.MapIdentityTenantEndpoints(v1, tenant);
        AuditModule.MapAuditEndpoints(tenant);
        var candidate = CandidatesModule.MapCandidatesEndpoints(v1, tenant, IdentityTenantModule.AuthRateLimitPolicy);
        AssessmentsModule.MapAssessmentsEndpoints(candidate, app, Aitr.Modules.Candidates.Access.CandidateAuth.Policy, SecuritySetup.CorsPolicy);
        return v1;
    }
}

/// <summary>Public metadata returned by <c>GET /api/v1/meta</c>.</summary>
internal sealed record ApiInfo(string Name, string Version);

/// <summary>
/// Cross-tenant access is answered as 404 Not Found with a generic problem body, so callers cannot
/// learn whether another tenant's resource exists (ARCHITECTURE.md failure modes, THREAT_MODEL TB2/TB3).
/// Concurrent edits of the same row are answered as 409 Conflict.
/// </summary>
internal sealed class TenantIsolationExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            TenantIsolationException => (StatusCodes.Status404NotFound, "Not found"),
            DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, "Someone else changed this at the same time. Reload and try again."),
            _ => (0, string.Empty),
        };
        if (status == 0)
        {
            return false;
        }

        httpContext.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = { Status = status, Title = title },
        });
    }
}
