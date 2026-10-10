using Aitr.Modules.Candidates.Domain;
using Aitr.SharedKernel.Candidates;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Candidates.Access;

/// <summary>Lets the Assessments module check an invitation (role, onboarding done) inside the current tenant scope.</summary>
internal sealed class CandidateInvitationsQuery(DbContext db, ICandidateNoticeCatalog notices, IWorkspaceDirectory workspaces) : ICandidateInvitations
{
    public async Task<CandidateInvitationInfo?> GetAsync(Guid invitationId, CancellationToken cancellationToken = default)
    {
        var invitation = await db.Set<CandidateInvitation>().AsNoTracking().SingleOrDefaultAsync(i => i.Id == invitationId, cancellationToken);
        if (invitation is null)
        {
            return null;
        }
        var current = await Onboarding.NoticesForAsync(notices, workspaces, invitation.TenantId);
        var latest = await Onboarding.LatestAnswersAsync(db, invitation.CandidateId);
        var name = await db.Set<Candidate>().Where(c => c.Id == invitation.CandidateId).Select(c => c.DisplayName).SingleOrDefaultAsync(cancellationToken);
        return new CandidateInvitationInfo(invitation.Id, invitation.CandidateId, invitation.RoleTitle, Onboarding.IsComplete(current, latest), name);
    }
}
