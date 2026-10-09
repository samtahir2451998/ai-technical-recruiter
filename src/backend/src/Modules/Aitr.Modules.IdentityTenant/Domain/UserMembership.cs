using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>A user's role inside one tenant. Unique per (tenant, user). Tenant-scoped (P01-04).</summary>
public sealed class UserMembership : TenantOwnedEntity
{
    public Guid UserId { get; init; }

    /// <summary>One of <see cref="Roles"/>.</summary>
    public required string Role { get; set; }

    /// <summary>Simple mode: Owners choose which Members can review and confirm scores (Evaluators always can).</summary>
    public bool CanReviewScores { get; set; }

    public string Status { get; set; } = MembershipStatus.Invited;
}

public static class MembershipStatus
{
    public const string Invited = "Invited";
    public const string Active = "Active";
    public const string Disabled = "Disabled";
}

/// <summary>Simple-mode roles (D21). Owners and Members use paid seats; Evaluators are free (D13/D14).</summary>
public static class Roles
{
    public const string Owner = "Owner";
    public const string Member = "Member";
    public const string Evaluator = "Evaluator";

    public static bool IsValid(string role) => role is Owner or Member or Evaluator;

    public static bool UsesSeat(string role) => role is Owner or Member;
}

/// <summary>Same-domain user asking to join a workspace. No auto-join: an Owner approves or declines (D21).</summary>
public sealed class JoinRequest : TenantOwnedEntity
{
    public Guid UserId { get; init; }

    public string Status { get; set; } = JoinRequestStatus.Pending;

    public Guid? DecidedByUserId { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }
}

public static class JoinRequestStatus
{
    public const string Pending = "Pending";
    public const string Approved = "Approved";
    public const string Declined = "Declined";
    public const string Cancelled = "Cancelled";
}

/// <summary>One-time sign-in code (hashed, single use, short expiry, limited attempts). Global: exists before a session.</summary>
public sealed class EmailCode
{
    public Guid Id { get; init; } = Guid.NewGuid();

    public Guid UserId { get; init; }

    public required string Purpose { get; init; }

    public required byte[] CodeHash { get; init; }

    public DateTimeOffset CreatedAt { get; init; }

    public DateTimeOffset ExpiresAt { get; init; }

    public int Attempts { get; set; }

    public DateTimeOffset? ConsumedAt { get; set; }
}
