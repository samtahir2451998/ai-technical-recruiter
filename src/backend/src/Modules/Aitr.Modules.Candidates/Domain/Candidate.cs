using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.Candidates.Domain;

/// <summary>
/// A person being assessed, minimised and tenant-scoped (P00-05: the same person in two workspaces is two records).
/// Candidates have no password account (D07); they reach the product only through an invitation link plus an email code.
/// </summary>
public sealed class Candidate : TenantOwnedEntity
{
    /// <summary>Lower-case, trimmed. Unique per workspace.</summary>
    public required string Email { get; set; }

    public string? DisplayName { get; set; }
}

/// <summary>
/// P02-06: one invitation for one candidate. The link token is never stored — only its keyed hash — and it is
/// shown once, in the invitation email. Sessions opened with the invitation carry <see cref="SessionStamp"/>;
/// revoking rotates it so every open session ends at once.
/// </summary>
public sealed class CandidateInvitation : TenantOwnedEntity
{
    public Guid CandidateId { get; init; }

    /// <summary>Free text until the Jobs module exists (then a job / blueprint reference).</summary>
    public required string RoleTitle { get; set; }

    /// <summary>HMAC-SHA256 of the link token. Unique.</summary>
    public required byte[] TokenHash { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }

    public string Status { get; set; } = InvitationStatus.Sent;

    public Guid? InvitedByUserId { get; init; }

    public DateTimeOffset? FirstOpenedAt { get; set; }

    public string SessionStamp { get; set; } = Guid.NewGuid().ToString("N");

    public bool IsUsable(DateTimeOffset now) => Status != InvitationStatus.Revoked && ExpiresAt > now;
}

public static class InvitationStatus
{
    /// <summary>Emailed; the candidate has not signed in with it yet.</summary>
    public const string Sent = "Sent";

    /// <summary>The candidate proved their email with a code at least once.</summary>
    public const string Opened = "Opened";

    public const string Revoked = "Revoked";
}

/// <summary>One-time 6-digit code for an invitation (hashed, single use, 10-minute expiry, limited attempts).</summary>
public sealed class CandidateAccessCode : TenantOwnedEntity
{
    public Guid InvitationId { get; init; }

    public required byte[] CodeHash { get; init; }

    public DateTimeOffset ExpiresAt { get; init; }

    public int Attempts { get; set; }

    public DateTimeOffset? ConsumedAt { get; set; }
}

/// <summary>
/// P02-07 / D18: what the candidate agreed to — the single source of truth for reports, reviewers and audit.
/// Append-only (the database rejects UPDATE and DELETE): a changed answer or a new notice version adds a new row,
/// and the latest row per notice is the current answer. <see cref="NoticeHash"/> proves which exact text was shown.
/// </summary>
public sealed class ConsentRecord : TenantOwnedEntity
{
    public Guid CandidateId { get; init; }

    public Guid InvitationId { get; init; }

    public required string NoticeKey { get; init; }

    public required string NoticeVersion { get; init; }

    /// <summary>Hex SHA-256 of the notice title and text the candidate saw.</summary>
    public required string NoticeHash { get; init; }

    /// <summary><see cref="ConsentChoice.Accepted"/> or <see cref="ConsentChoice.Declined"/>.</summary>
    public required string Choice { get; init; }

    public DateTimeOffset RecordedAt { get; init; }
}

public static class ConsentChoice
{
    public const string Accepted = "Accepted";
    public const string Declined = "Declined";
}
