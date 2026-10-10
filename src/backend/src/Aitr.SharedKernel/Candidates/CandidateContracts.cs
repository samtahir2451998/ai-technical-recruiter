using System.Security.Claims;
using Aitr.SharedKernel.Security;

namespace Aitr.SharedKernel.Candidates;

/// <summary>What other modules may know about a candidate invitation (read inside the current tenant scope).</summary>
public sealed record CandidateInvitationInfo(Guid InvitationId, Guid CandidateId, string RoleTitle, bool OnboardingComplete, string? CandidateName = null);

/// <summary>Implemented by the Candidates module.</summary>
public interface ICandidateInvitations
{
    Task<CandidateInvitationInfo?> GetAsync(Guid invitationId, CancellationToken cancellationToken = default);
}

/// <summary>Checks a candidate principal (cookie) the same way the candidate API does: invitation usable, stamp current.</summary>
public interface ICandidateSessionValidator
{
    Task<CandidateSessionAccess?> ValidateAsync(ClaimsPrincipal principal, CancellationToken cancellationToken = default);
}

/// <summary>Implemented by the Assessments module: plain-language status per invitation for recruiter lists.</summary>
public interface IAssessmentStatusQuery
{
    Task<IReadOnlyDictionary<Guid, string>> GetStatusesAsync(IReadOnlyCollection<Guid> invitationIds, CancellationToken cancellationToken = default);
}
