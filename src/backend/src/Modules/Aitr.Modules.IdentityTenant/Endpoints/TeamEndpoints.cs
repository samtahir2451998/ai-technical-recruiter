using Aitr.SharedKernel.Assistance;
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
using Microsoft.Extensions.Configuration;

namespace Aitr.Modules.IdentityTenant.Endpoints;

/// <summary>
/// P02-04: workspace administration (team, roles, join requests) inside <c>/api/v1/tenants/{tenantId}</c>.
/// The host has already proved an active membership and set the tenant scope; each endpoint declares its permission.
/// All reads and writes go through the tenant filter, so another workspace's rows are simply not found.
/// </summary>
internal static class TeamEndpoints
{
    public static void Map(RouteGroupBuilder tenant)
    {
        tenant.MapGet("", GetWorkspaceAsync).WithMetadata(new PermissionRequirement(Permissions.ViewWorkspace));

        var team = tenant.MapGroup("").WithTags("team").WithMetadata(new PermissionRequirement(Permissions.ManageTeam));
        team.MapGet("/members", ListMembersAsync);
        team.MapPost("/members", InviteAsync);
        team.MapPatch("/members/{membershipId:guid}", UpdateMemberAsync);
        team.MapDelete("/members/{membershipId:guid}", RemoveMemberAsync);
        team.MapGet("/join-requests", ListJoinRequestsAsync);
        team.MapPost("/join-requests/{joinRequestId:guid}/approve", ApproveAsync);
        team.MapPost("/join-requests/{joinRequestId:guid}/decline", DeclineAsync);

        var policies = tenant.MapGroup("/policies").WithTags("policies").WithMetadata(new PermissionRequirement(Permissions.ManagePolicies));
        policies.MapGet("", GetPoliciesAsync);
        policies.MapPatch("", SetPoliciesAsync).WithSummary("Workspace policies (C1 subset): camera presence check (D34) and coding-agent assistance mode (P06-01).");
    }

    private static async Task<Ok<WorkspacePolicies>> GetPoliciesAsync(RequestContext request, DbContext db) =>
        TypedResults.Ok(await db.Set<Tenant>().Where(t => t.Id == request.TenantId).Select(t => new WorkspacePolicies(t.CameraPresenceEnabled, t.AssistanceMode)).SingleAsync());

    private static async Task<Results<NoContent, ProblemHttpResult>> SetPoliciesAsync(WorkspacePolicies body, RequestContext request, DbContext db, IAuditLog audit)
    {
        if (body.AssistanceMode is { } requested && !AssistanceMode.IsKnown(requested))
        {
            return TypedResults.Problem("Choose off, assisted or review_only.", statusCode: StatusCodes.Status400BadRequest);
        }
        var tenant = await db.Set<Tenant>().SingleAsync(t => t.Id == request.TenantId);
        var changed = false;
        if (tenant.CameraPresenceEnabled != body.CameraPresenceEnabled)
        {
            tenant.CameraPresenceEnabled = body.CameraPresenceEnabled;
            audit.AddTenantEvent("policy.updated", AuditOutcome.Success, "tenant", tenant.Id, "camera presence " + (body.CameraPresenceEnabled ? "on" : "off"));
            changed = true;
        }
        if (body.AssistanceMode is { } mode && tenant.AssistanceMode != mode)
        {
            tenant.AssistanceMode = mode;
            audit.AddTenantEvent("policy.updated", AuditOutcome.Success, "tenant", tenant.Id, "coding assistance " + mode);
            changed = true;
        }
        if (changed)
        {
            await db.SaveChangesAsync();
        }
        return TypedResults.NoContent();
    }

    private static Task<int> SeatsUsedAsync(DbContext db) =>
        db.Set<UserMembership>().CountAsync(m =>
            (m.Role == Roles.Owner || m.Role == Roles.Member) && (m.Status == MembershipStatus.Active || m.Status == MembershipStatus.Invited));

    private static ProblemHttpResult SeatLimit() =>
        TypedResults.Problem("All included team seats are in use. Remove someone, add Evaluators (free), or add a seat.",
            statusCode: StatusCodes.Status409Conflict, title: "Seat limit reached");

    private static async Task<Ok<WorkspaceResponse>> GetWorkspaceAsync(RequestContext request, DbContext db)
    {
        var access = request.Access!;
        var tenant = await db.Set<Tenant>().SingleAsync(t => t.Id == access.TenantId);
        return TypedResults.Ok(new WorkspaceResponse(tenant.Id, tenant.Name, tenant.SeatLimit, await SeatsUsedAsync(db), access.Role, access.Permissions.ToList()));
    }

    private static async Task<Ok<List<MemberResponse>>> ListMembersAsync(DbContext db)
    {
        var members = await db.Set<UserMembership>().ToListAsync();
        var userIds = members.Select(m => m.UserId).ToList();
        var people = await db.Set<AppUser>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id);
        return TypedResults.Ok(members
            .Select(m => new MemberResponse(m.Id, m.UserId, people[m.UserId].Email, people[m.UserId].DisplayName, m.Role,
                m.CanReviewScores || m.Role != Roles.Member, m.Status, Roles.UsesSeat(m.Role)))
            .OrderBy(m => m.Role == Roles.Owner ? 0 : m.Role == Roles.Member ? 1 : 2).ThenBy(m => m.Email, StringComparer.Ordinal)
            .ToList());
    }

    private static async Task<Results<Created<MemberResponse>, ValidationProblem, ProblemHttpResult>> InviteAsync(
        InviteMemberRequest body, RequestContext request, DbContext db, UserManager<AppUser> users, IAuditLog audit,
        IEmailSender email, IConfiguration config)
    {
        var address = (body.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (!EmailDomains.LooksValid(address) || !Roles.IsValid(body.Role))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["invite"] = ["Enter a valid email and a role of Owner, Member or Evaluator."],
            });
        }

        var tenant = await db.Set<Tenant>().SingleAsync(t => t.Id == request.TenantId);
        if (Roles.UsesSeat(body.Role) && await SeatsUsedAsync(db) >= tenant.SeatLimit)
        {
            return SeatLimit();
        }

        var user = await users.FindByEmailAsync(address);
        if (user is null)
        {
            user = new AppUser { Id = Guid.NewGuid(), Email = address };
            await users.CreateAsync(user);
        }
        if (await db.Set<UserMembership>().AnyAsync(m => m.UserId == user.Id))
        {
            return TypedResults.Problem("This person is already in the workspace.", statusCode: StatusCodes.Status409Conflict);
        }

        var membership = new UserMembership
        {
            UserId = user.Id,
            Role = body.Role,
            CanReviewScores = body.Role != Roles.Member || body.CanReviewScores,
            Status = MembershipStatus.Invited,
        };
        db.Add(membership);
        audit.AddTenantEvent("member.invited", AuditOutcome.Success, "membership", membership.Id, body.Role);
        await db.SaveChangesAsync();

        var signIn = (config["App:PublicBaseUrl"] ?? string.Empty).TrimEnd('/') + "/sign-in";
        await email.SendAsync(new EmailMessage(address, "You're invited to " + tenant.Name,
            "You were invited to join " + tenant.Name + " on Technical Recruiter as " + body.Role + ".\n\n" +
            "Sign in with this email address to accept: " + signIn + "\nThere is no password; we email you a one-time code."));

        return TypedResults.Created("/api/v1/tenants/" + tenant.Id + "/members/" + membership.Id,
            new MemberResponse(membership.Id, user.Id, user.Email, user.DisplayName, membership.Role, membership.CanReviewScores,
                membership.Status, Roles.UsesSeat(membership.Role)));
    }

    private static async Task<Results<NoContent, NotFound, ValidationProblem, ProblemHttpResult>> UpdateMemberAsync(
        Guid membershipId, UpdateMemberRequest body, RequestContext request, DbContext db, IAuditLog audit)
    {
        var m = await db.Set<UserMembership>().SingleOrDefaultAsync(x => x.Id == membershipId);
        if (m is null)
        {
            return TypedResults.NotFound();
        }
        if (m.UserId == request.UserId)
        {
            return CannotChangeSelf();
        }
        if ((body.Role is not null && !Roles.IsValid(body.Role)) ||
            (body.Status is not null && body.Status is not (MembershipStatus.Active or MembershipStatus.Disabled)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["member"] = ["Role must be Owner, Member or Evaluator; status must be Active or Disabled."],
            });
        }

        var newRole = body.Role ?? m.Role;
        var newStatus = body.Status ?? m.Status;
        var losesOwner = m.Role == Roles.Owner && m.Status == MembershipStatus.Active && (newRole != Roles.Owner || newStatus != MembershipStatus.Active);
        if (losesOwner && await ActiveOwnersAsync(db) <= 1)
        {
            return TypedResults.Problem("A workspace needs at least one active Owner.", statusCode: StatusCodes.Status409Conflict);
        }

        var gainsSeat = Roles.UsesSeat(newRole) && newStatus != MembershipStatus.Disabled &&
            (!Roles.UsesSeat(m.Role) || m.Status == MembershipStatus.Disabled);
        if (gainsSeat)
        {
            var limit = await db.Set<Tenant>().Where(t => t.Id == request.TenantId).Select(t => t.SeatLimit).SingleAsync();
            if (await SeatsUsedAsync(db) >= limit)
            {
                return SeatLimit();
            }
        }

        var changes = new List<string>();
        if (newRole != m.Role) changes.Add("role " + m.Role + "->" + newRole);
        if (newStatus != m.Status) changes.Add("status " + m.Status + "->" + newStatus);
        m.Role = newRole;
        m.Status = newStatus;
        if (body.CanReviewScores is { } review)
        {
            changes.Add("can review " + review);
            m.CanReviewScores = review;
        }
        if (m.Role != Roles.Member)
        {
            m.CanReviewScores = true;
        }

        audit.AddTenantEvent("member.updated", AuditOutcome.Success, "membership", m.Id, string.Join("; ", changes));
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound, ProblemHttpResult>> RemoveMemberAsync(
        Guid membershipId, RequestContext request, DbContext db, IAuditLog audit)
    {
        var m = await db.Set<UserMembership>().SingleOrDefaultAsync(x => x.Id == membershipId);
        if (m is null)
        {
            return TypedResults.NotFound();
        }
        if (m.UserId == request.UserId)
        {
            return CannotChangeSelf();
        }
        if (m.Role == Roles.Owner && m.Status == MembershipStatus.Active && await ActiveOwnersAsync(db) <= 1)
        {
            return TypedResults.Problem("A workspace needs at least one active Owner.", statusCode: StatusCodes.Status409Conflict);
        }
        db.Remove(m);
        audit.AddTenantEvent("member.removed", AuditOutcome.Success, "membership", m.Id, m.Role);
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }

    private static async Task<Ok<List<JoinRequestResponse>>> ListJoinRequestsAsync(DbContext db)
    {
        var pending = await db.Set<JoinRequest>().Where(j => j.Status == JoinRequestStatus.Pending).OrderBy(j => j.CreatedAt).ToListAsync();
        var ids = pending.Select(j => j.UserId).ToList();
        var people = await db.Set<AppUser>().Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id);
        return TypedResults.Ok(pending.Select(j => new JoinRequestResponse(j.Id, j.UserId, people[j.UserId].Email, people[j.UserId].DisplayName, j.CreatedAt)).ToList());
    }

    private static async Task<Results<NoContent, NotFound, ValidationProblem, ProblemHttpResult>> ApproveAsync(
        Guid joinRequestId, ApproveJoinRequest body, RequestContext request, DbContext db, IAuditLog audit, IEmailSender email, TimeProvider clock)
    {
        var jr = await db.Set<JoinRequest>().SingleOrDefaultAsync(j => j.Id == joinRequestId && j.Status == JoinRequestStatus.Pending);
        if (jr is null)
        {
            return TypedResults.NotFound();
        }
        if (body.Role is not (Roles.Member or Roles.Evaluator))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["role"] = ["Approve as Member or Evaluator."] });
        }
        var tenant = await db.Set<Tenant>().SingleAsync(t => t.Id == request.TenantId);
        if (Roles.UsesSeat(body.Role) && await SeatsUsedAsync(db) >= tenant.SeatLimit)
        {
            return SeatLimit();
        }

        jr.Status = JoinRequestStatus.Approved;
        jr.DecidedByUserId = request.UserId;
        jr.DecidedAt = clock.GetUtcNow();
        db.Add(new UserMembership
        {
            UserId = jr.UserId,
            Role = body.Role,
            CanReviewScores = body.Role != Roles.Member || body.CanReviewScores,
            Status = MembershipStatus.Active,
        });
        audit.AddTenantEvent("join_request.approved", AuditOutcome.Success, "join_request", jr.Id, body.Role);
        await db.SaveChangesAsync();

        var address = await db.Set<AppUser>().Where(u => u.Id == jr.UserId).Select(u => u.Email).SingleAsync();
        await email.SendAsync(new EmailMessage(address, "You've joined " + tenant.Name,
            "An Owner approved your request to join " + tenant.Name + " as " + body.Role + ". Sign in to get started."));
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> DeclineAsync(
        Guid joinRequestId, RequestContext request, DbContext db, IAuditLog audit, TimeProvider clock)
    {
        var jr = await db.Set<JoinRequest>().SingleOrDefaultAsync(j => j.Id == joinRequestId && j.Status == JoinRequestStatus.Pending);
        if (jr is null)
        {
            return TypedResults.NotFound();
        }
        jr.Status = JoinRequestStatus.Declined;
        jr.DecidedByUserId = request.UserId;
        jr.DecidedAt = clock.GetUtcNow();
        audit.AddTenantEvent("join_request.declined", AuditOutcome.Success, "join_request", jr.Id);
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }

    /// <summary>Nobody changes their own role or status, or removes themselves, from the team list; another Owner must do it.</summary>
    private static ProblemHttpResult CannotChangeSelf() =>
        TypedResults.Problem("You can't change your own role or access. Ask another Owner.", statusCode: StatusCodes.Status409Conflict);

    private static Task<int> ActiveOwnersAsync(DbContext db) =>
        db.Set<UserMembership>().CountAsync(m => m.Role == Roles.Owner && m.Status == MembershipStatus.Active);
}
