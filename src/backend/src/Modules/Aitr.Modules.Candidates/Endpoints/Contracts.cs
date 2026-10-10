namespace Aitr.Modules.Candidates.Endpoints;

// Staff (recruiter) side — /api/v1/tenants/{tenantId}/candidate-invitations

public sealed record InviteCandidateRequest(string Email, string? DisplayName, string RoleTitle, int? ExpiresInDays);

public sealed record ResendInvitationRequest(int? ExpiresInDays);

public sealed record InvitationResponse(
    Guid InvitationId,
    Guid CandidateId,
    string Email,
    string? DisplayName,
    string RoleTitle,
    string Status,
    DateTimeOffset ExpiresAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset? FirstOpenedAt,
    bool OnboardingComplete,
    string AssessmentStatus);

// Anonymous link flow — /api/v1/candidate-access

public sealed record InvitationTokenRequest(string Token);

public sealed record VerifyCandidateCodeRequest(string Token, string Code);

public sealed record InvitationPreview(string CompanyName, string RoleTitle, DateTimeOffset ExpiresAt, string MaskedEmail);

// Candidate session — /api/v1/candidate

public sealed record CandidateMeResponse(
    string CompanyName,
    string RoleTitle,
    string? DisplayName,
    string Email,
    string InvitationStatus,
    DateTimeOffset ExpiresAt,
    bool OnboardingComplete,
    IReadOnlyList<NoticeState> Notices);

/// <summary>A current notice and the candidate's latest answer to it (null when never answered or answered an older version).</summary>
public sealed record NoticeState(string Key, string Version, string Title, string Text, string Kind, string? CurrentChoice, bool AnsweredOlderVersion);

public sealed record ConsentAnswer(string Key, string Version, string Choice);

public sealed record RecordConsentsRequest(IReadOnlyList<ConsentAnswer> Answers);

public sealed record ConsentHistoryEntry(string NoticeKey, string NoticeVersion, string Choice, DateTimeOffset RecordedAt);
