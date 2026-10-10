using Aitr.Modules.IdentityTenant.Domain;
using Aitr.SharedKernel.Security;

namespace Aitr.Modules.IdentityTenant.Identity;

/// <summary>
/// Simple-mode role → permission map (P02-05, ROLE_BASED_PORTALS permission matrix). Server-side only.
/// Owner: everything in the workspace. Member: day-to-day hiring; reviews only when the Owner allows it.
/// Evaluator (free): reviews only.
/// </summary>
public static class RolePermissions
{
    public static IReadOnlySet<string> For(string role, bool canReviewScores) => role switch
    {
        Roles.Owner => new HashSet<string>
        {
            Permissions.ViewWorkspace, Permissions.ManageTeam, Permissions.ManagePolicies, Permissions.ViewAudit, Permissions.ManageJobs, Permissions.InviteCandidates, Permissions.ReviewScores,
        },
        Roles.Member => canReviewScores
            ? new HashSet<string> { Permissions.ViewWorkspace, Permissions.ManageJobs, Permissions.InviteCandidates, Permissions.ReviewScores }
            : new HashSet<string> { Permissions.ViewWorkspace, Permissions.ManageJobs, Permissions.InviteCandidates },
        Roles.Evaluator => new HashSet<string> { Permissions.ViewWorkspace, Permissions.ReviewScores },
        _ => new HashSet<string>(),
    };
}
