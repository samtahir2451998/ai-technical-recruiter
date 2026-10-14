namespace Aitr.Modules.IdentityTenant.Endpoints;

public sealed record RequestCodeRequest(string Email, string Purpose, string? DisplayName, bool AcceptTerms);

public sealed record VerifyCodeRequest(string Email, string Code, bool RememberDevice);

public sealed record CreateWorkspaceRequest(string Name);

public sealed record InviteMemberRequest(string Email, string Role, bool CanReviewScores);

public sealed record UpdateMemberRequest(string? Role, bool? CanReviewScores, string? Status);

public sealed record ApproveJoinRequest(string Role, bool CanReviewScores);

/// <param name="AssistanceMode">P06-01: "off", "assisted" or "review_only" — what the Stage 2 coding agent may do (ADR-0016).
/// Always set on a read; omit it on a write to leave the mode unchanged.</param>
public sealed record WorkspacePolicies(bool CameraPresenceEnabled, string? AssistanceMode);

public sealed record MeResponse(
    Guid Id,
    string Email,
    string? DisplayName,
    IReadOnlyList<MyMembership> Memberships,
    IReadOnlyList<MyJoinRequest> JoinRequests,
    WorkspaceRef? DomainWorkspace);

public sealed record MyMembership(Guid MembershipId, Guid TenantId, string TenantName, string Role, bool CanReviewScores, string Status);

public sealed record MyJoinRequest(Guid JoinRequestId, Guid TenantId, string TenantName, string Status, DateTimeOffset CreatedAt);

public sealed record WorkspaceRef(Guid TenantId, string Name);

public sealed record WorkspaceResponse(Guid TenantId, string Name, int SeatLimit, int SeatsUsed, string Role, IReadOnlyCollection<string> Permissions);

public sealed record MemberResponse(Guid MembershipId, Guid UserId, string Email, string? DisplayName, string Role, bool CanReviewScores, string Status, bool UsesSeat);

public sealed record JoinRequestResponse(Guid JoinRequestId, Guid UserId, string Email, string? DisplayName, DateTimeOffset CreatedAt);
