using Aitr.SharedKernel.Tenancy;

namespace Aitr.SharedKernel.Security;

/// <summary>The signed-in user the current request acts for. <c>null</c> = anonymous.</summary>
public interface IUserContext
{
    Guid? UserId { get; }
}

/// <summary>
/// Per-request identity and tenant scope (P02-01/P02-03). Set by the API host after authentication and
/// membership checks; read by persistence (EF filters, PostgreSQL RLS session settings) and modules.
/// </summary>
public sealed class RequestContext : ITenantContext, IUserContext
{
    public Guid? UserId { get; private set; }

    public Guid? TenantId { get; private set; }

    /// <summary>Resolved membership for tenant-scoped requests; null outside a tenant.</summary>
    public TenantAccess? Access { get; private set; }

    public void SetUser(Guid userId) => UserId = userId;

    public void SetAccess(TenantAccess access)
    {
        ArgumentNullException.ThrowIfNull(access);
        Access = access;
        TenantId = access.TenantId;
    }

    /// <summary>Candidate session for candidate endpoints; null otherwise.</summary>
    public CandidateSessionAccess? Candidate { get; private set; }

    /// <summary>
    /// A candidate acts only inside the workspace that invited them. Any staff identity in the same browser is dropped
    /// for this request, so audit never credits a candidate's action to a staff user.
    /// </summary>
    public void SetCandidate(CandidateSessionAccess candidate)
    {
        ArgumentNullException.ThrowIfNull(candidate);
        Candidate = candidate;
        UserId = null;
        Access = null;
        TenantId = candidate.TenantId;
    }

    /// <summary>Narrow, explicit tenant switch for system flows (sign-up creates a workspace, a user answers their own invitation).</summary>
    public void UseTenant(Guid? tenantId) => TenantId = tenantId;
}

/// <summary>A verified candidate session: bound to one invitation in one workspace (D07).</summary>
public sealed record CandidateSessionAccess(Guid TenantId, Guid CandidateId, Guid InvitationId);

/// <summary>What the signed-in user may do inside one tenant.</summary>
public sealed record TenantAccess(Guid TenantId, Guid UserId, Guid MembershipId, string Role, IReadOnlySet<string> Permissions)
{
    public bool Has(string permission) => Permissions.Contains(permission);
}

/// <summary>Tenant permissions checked on the server for every request (THREAT_MODEL TB2). Menus are not security.</summary>
public static class Permissions
{
    public const string ViewWorkspace = "workspace.view";
    public const string ManageTeam = "team.manage";
    public const string ViewAudit = "audit.view";
    public const string ManageJobs = "jobs.manage";
    public const string ReviewScores = "scores.review";
    public const string InviteCandidates = "candidates.invite";
    public const string ManagePolicies = "policies.manage";
}

/// <summary>Endpoint metadata: the permission a tenant-scoped endpoint requires.</summary>
public sealed record PermissionRequirement(string Permission);
