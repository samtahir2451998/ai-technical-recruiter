using Aitr.Modules.IdentityTenant.Domain;
using Aitr.Modules.IdentityTenant.Identity;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Messaging;
using Aitr.SharedKernel.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.IdentityTenant.Endpoints;

/// <summary>
/// P02-02: the signed-in user's own account — workspaces, invitations, join requests — and self-serve workspace creation (D21).
/// These endpoints act only on the caller's own rows; tenant switches are explicit and narrow.
/// </summary>
internal static class MeEndpoints
{
    private const int MaxOwnedWorkspaces = 10;

    public static void Map(RouteGroupBuilder v1)
    {
        v1.MapGet("/me", GetMeAsync).WithTags("me").WithSummary("The signed-in user, their workspaces and join requests.");
        v1.MapPost("/workspaces", CreateWorkspaceAsync).WithTags("me").WithSummary("Create a workspace; the caller becomes its Owner.");

        var me = v1.MapGroup("/me").WithTags("me");
        me.MapPost("/join-request", RequestToJoinAsync).WithSummary("Ask to join the workspace that uses your company email domain.");
        me.MapPost("/join-requests/{joinRequestId:guid}/cancel", CancelJoinRequestAsync);
        me.MapPost("/memberships/{membershipId:guid}/accept", AcceptInvitationAsync).WithSummary("Accept an invitation to a workspace.");
        me.MapPost("/memberships/{membershipId:guid}/decline", DeclineInvitationAsync);
    }

    internal static async Task<MeResponse> BuildMeAsync(DbContext db, AppUser user)
    {
        var memberships = await db.Set<UserMembership>().IgnoreQueryFilters()
            .Where(m => m.UserId == user.Id && m.Status != MembershipStatus.Disabled)
            .ToListAsync();
        var requests = await db.Set<JoinRequest>().IgnoreQueryFilters()
            .Where(j => j.UserId == user.Id && j.Status == JoinRequestStatus.Pending)
            .ToListAsync();
        var tenantIds = memberships.Select(m => m.TenantId).Concat(requests.Select(r => r.TenantId)).ToHashSet();
        var tenants = await db.Set<Tenant>().Where(t => tenantIds.Contains(t.Id) && t.Status == TenantStatus.Active).ToDictionaryAsync(t => t.Id);

        WorkspaceRef? domainWorkspace = null;
        var domain = EmailDomains.DomainOf(user.Email);
        if (!EmailDomains.IsPersonal(domain))
        {
            var match = await db.Set<Tenant>().SingleOrDefaultAsync(t => t.EmailDomain == domain && t.Status == TenantStatus.Active);
            if (match is not null && !tenantIds.Contains(match.Id))
            {
                domainWorkspace = new WorkspaceRef(match.Id, match.Name);
            }
        }

        return new MeResponse(
            user.Id,
            user.Email,
            user.DisplayName,
            memberships.Where(m => tenants.ContainsKey(m.TenantId))
                .Select(m => new MyMembership(m.Id, m.TenantId, tenants[m.TenantId].Name, m.Role, m.CanReviewScores, m.Status))
                .OrderBy(m => m.TenantName, StringComparer.OrdinalIgnoreCase).ToList(),
            requests.Where(r => tenants.ContainsKey(r.TenantId))
                .Select(r => new MyJoinRequest(r.Id, r.TenantId, tenants[r.TenantId].Name, r.Status, r.CreatedAt)).ToList(),
            domainWorkspace);
    }

    private static async Task<Results<Ok<MeResponse>, UnauthorizedHttpResult>> GetMeAsync(UserManager<AppUser> users, HttpContext http, DbContext db)
    {
        var user = await users.GetUserAsync(http.User);
        return user is null ? TypedResults.Unauthorized() : TypedResults.Ok(await BuildMeAsync(db, user));
    }

    private static async Task<Results<Created<WorkspaceRef>, ValidationProblem, ProblemHttpResult>> CreateWorkspaceAsync(
        CreateWorkspaceRequest body, UserManager<AppUser> users, HttpContext http, DbContext db, RequestContext request, IAuditLog audit)
    {
        var name = (body.Name ?? string.Empty).Trim();
        if (name.Length is < 2 or > 200)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["Workspace name must be 2–200 characters."] });
        }

        var user = (await users.GetUserAsync(http.User))!;
        var owned = await db.Set<UserMembership>().IgnoreQueryFilters().CountAsync(m => m.UserId == user.Id && m.Role == Roles.Owner);
        if (owned >= MaxOwnedWorkspaces)
        {
            return TypedResults.Problem("You already own the maximum number of workspaces.", statusCode: StatusCodes.Status409Conflict);
        }

        var domain = EmailDomains.DomainOf(user.Email);
        var claimDomain = !EmailDomains.IsPersonal(domain) && !await db.Set<Tenant>().AnyAsync(t => t.EmailDomain == domain);
        var tenant = new Tenant { Id = Guid.NewGuid(), Name = name, EmailDomain = claimDomain ? domain : null };
        db.Add(tenant);

        request.UseTenant(tenant.Id);
        db.Add(new UserMembership { UserId = user.Id, Role = Roles.Owner, Status = MembershipStatus.Active });
        audit.AddTenantEvent("workspace.created", AuditOutcome.Success, "tenant", tenant.Id);
        await db.SaveChangesAsync();
        request.UseTenant(null);

        return TypedResults.Created("/api/v1/tenants/" + tenant.Id, new WorkspaceRef(tenant.Id, tenant.Name));
    }

    private static async Task<Results<Created, ProblemHttpResult>> RequestToJoinAsync(
        UserManager<AppUser> users, HttpContext http, DbContext db, RequestContext request, IAuditLog audit, IEmailSender email)
    {
        var user = (await users.GetUserAsync(http.User))!;
        var me = await BuildMeAsync(db, user);
        if (me.DomainWorkspace is null)
        {
            return TypedResults.Problem("There is no workspace to join for your email domain.", statusCode: StatusCodes.Status404NotFound);
        }

        var tenantId = me.DomainWorkspace.TenantId;
        request.UseTenant(tenantId);
        db.Add(new JoinRequest { UserId = user.Id });
        audit.AddTenantEvent("join_request.created", AuditOutcome.Success, "user", user.Id);
        await db.SaveChangesAsync();

        var owners = await OwnerEmailsAsync(db, tenantId);
        request.UseTenant(null);
        foreach (var owner in owners)
        {
            await email.SendAsync(new EmailMessage(owner, "Join request for " + me.DomainWorkspace.Name,
                (user.DisplayName ?? user.Email) + " (" + user.Email + ") asked to join " + me.DomainWorkspace.Name +
                ". Sign in and open Team to approve or decline. Nobody joins automatically."));
        }
        return TypedResults.Created();
    }

    private static async Task<Results<NoContent, NotFound>> CancelJoinRequestAsync(
        Guid joinRequestId, RequestContext request, DbContext db, IAuditLog audit)
    {
        var jr = await db.Set<JoinRequest>().IgnoreQueryFilters()
            .SingleOrDefaultAsync(j => j.Id == joinRequestId && j.UserId == request.UserId && j.Status == JoinRequestStatus.Pending);
        if (jr is null)
        {
            return TypedResults.NotFound();
        }
        request.UseTenant(jr.TenantId);
        jr.Status = JoinRequestStatus.Cancelled;
        audit.AddTenantEvent("join_request.cancelled", AuditOutcome.Success, "join_request", jr.Id);
        await db.SaveChangesAsync();
        request.UseTenant(null);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> AcceptInvitationAsync(
        Guid membershipId, RequestContext request, DbContext db, IAuditLog audit)
    {
        var m = await FindOwnInvitationAsync(db, request, membershipId);
        if (m is null)
        {
            return TypedResults.NotFound();
        }
        request.UseTenant(m.TenantId);
        m.Status = MembershipStatus.Active;
        audit.AddTenantEvent("member.joined", AuditOutcome.Success, "membership", m.Id);
        await db.SaveChangesAsync();
        request.UseTenant(null);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> DeclineInvitationAsync(
        Guid membershipId, RequestContext request, DbContext db, IAuditLog audit)
    {
        var m = await FindOwnInvitationAsync(db, request, membershipId);
        if (m is null)
        {
            return TypedResults.NotFound();
        }
        request.UseTenant(m.TenantId);
        db.Remove(m);
        audit.AddTenantEvent("member.invitation_declined", AuditOutcome.Success, "membership", m.Id);
        await db.SaveChangesAsync();
        request.UseTenant(null);
        return TypedResults.NoContent();
    }

    private static Task<UserMembership?> FindOwnInvitationAsync(DbContext db, RequestContext request, Guid membershipId) =>
        db.Set<UserMembership>().IgnoreQueryFilters()
            .SingleOrDefaultAsync(m => m.Id == membershipId && m.UserId == request.UserId && m.Status == MembershipStatus.Invited);

    internal static async Task<List<string>> OwnerEmailsAsync(DbContext db, Guid tenantId)
    {
        var ownerIds = await db.Set<UserMembership>().IgnoreQueryFilters()
            .Where(m => m.TenantId == tenantId && m.Role == Roles.Owner && m.Status == MembershipStatus.Active)
            .Select(m => m.UserId).ToListAsync();
        return await db.Set<AppUser>().Where(u => ownerIds.Contains(u.Id)).Select(u => u.Email).ToListAsync();
    }
}
