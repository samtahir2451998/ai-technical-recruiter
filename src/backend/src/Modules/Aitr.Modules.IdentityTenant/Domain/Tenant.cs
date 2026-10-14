namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>A workspace (customer company or self-serve sign-up). Root of tenant isolation.</summary>
public sealed class Tenant
{
    public Guid Id { get; init; }

    public required string Name { get; set; }

    /// <summary>Company email domain (null for personal-email sign-ups). Same-domain users may ask to join; an Owner approves (D21).</summary>
    public string? EmailDomain { get; set; }

    /// <summary>Paid team seats included (Owners + Members). Evaluators are free (D13/D14). Billing sets this later.</summary>
    public int SeatLimit { get; set; } = 5;

    public string Status { get; set; } = TenantStatus.Active;

    /// <summary>Camera presence check for candidates (D34: off by default; an Owner switches it on in Policies).</summary>
    public bool CameraPresenceEnabled { get; set; }

    /// <summary>
    /// P06-01 (ADR-0016, D38): how much the Stage 2 coding agent may do — "off", "assisted" (default) or
    /// "review_only". A scenario may pin a stricter mode, never a wider one.
    /// </summary>
    public string AssistanceMode { get; set; } = "assisted";

    public DateTimeOffset CreatedAt { get; init; }
}

public static class TenantStatus
{
    public const string Active = "Active";
    public const string Suspended = "Suspended";
}
