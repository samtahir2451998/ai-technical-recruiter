namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>
/// Login identity used by ASP.NET Core Identity (custom store, no passwords — sign-in is by one-time email code).
/// Access to a tenant exists only through a <see cref="UserMembership"/>.
/// </summary>
public sealed class AppUser
{
    public Guid Id { get; init; }

    /// <summary>Lower-case, trimmed. Unique.</summary>
    public required string Email { get; set; }

    public string? DisplayName { get; set; }

    public bool EmailConfirmed { get; set; }

    /// <summary>Rotated on sign-out-everywhere or when the account is disabled: every existing session stops working.</summary>
    public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");

    public string Status { get; set; } = UserStatus.Active;

    public int AccessFailedCount { get; set; }

    public DateTimeOffset? LockoutEnd { get; set; }

    public DateTimeOffset? LastSignInAt { get; set; }

    public DateTimeOffset CreatedAt { get; init; }
}

public static class UserStatus
{
    public const string Active = "Active";
    public const string Disabled = "Disabled";
}
