using Aitr.Modules.IdentityTenant;
using Aitr.Modules.IdentityTenant.Domain;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Security;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Security;

/// <summary>
/// P02-03/P02-05: guards every <c>/api/v1/tenants/{tenantId}</c> endpoint.
/// 1) The caller must have an <b>active</b> membership in an active workspace — otherwise 404 (no hint that the workspace exists).
/// 2) The tenant scope is set from that membership (EF filters + PostgreSQL RLS), never from client data alone.
/// 3) Every <see cref="PermissionRequirement"/> on the endpoint must be granted by the role — otherwise 403, audited.
/// </summary>
internal sealed class TenantAccessFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        var request = http.RequestServices.GetRequiredService<RequestContext>();
        var db = http.RequestServices.GetRequiredService<DbContext>();
        var audit = http.RequestServices.GetRequiredService<IAuditLog>();

        if (request.UserId is not { } userId ||
            !Guid.TryParse(http.GetRouteValue("tenantId")?.ToString(), out var tenantId))
        {
            return Results.Unauthorized();
        }

        var membership = await db.Set<UserMembership>().IgnoreQueryFilters()
            .SingleOrDefaultAsync(m => m.UserId == userId && m.TenantId == tenantId && m.Status == MembershipStatus.Active);
        var tenantActive = membership is not null &&
            await db.Set<Tenant>().AnyAsync(t => t.Id == tenantId && t.Status == TenantStatus.Active);
        if (membership is null || !tenantActive)
        {
            audit.AddAuthEvent("access.denied", AuditOutcome.Denied, userId, detail: "not a member of the requested workspace");
            await db.SaveChangesAsync();
            return Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found");
        }

        var access = new TenantAccess(tenantId, userId, membership.Id, membership.Role, IdentityTenantModule.PermissionsFor(membership));
        request.SetAccess(access);

        var required = http.GetEndpoint()?.Metadata.GetOrderedMetadata<PermissionRequirement>() ?? [];
        var missing = required.FirstOrDefault(r => !access.Has(r.Permission));
        if (missing is not null)
        {
            audit.AddTenantEvent("access.denied", AuditOutcome.Denied, "permission", detail: missing.Permission + " " + http.Request.Method + " " + http.Request.Path);
            await db.SaveChangesAsync();
            return Results.Problem(statusCode: StatusCodes.Status403Forbidden, title: "You don't have permission to do this.");
        }

        return await next(context);
    }
}
