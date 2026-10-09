using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>A user's role inside one tenant. Unique per (tenant, user). Tenant-scoped (P01-04).</summary>
public sealed class UserMembership : TenantOwnedEntity
{
    public Guid UserId { get; init; }

    public required string Role { get; set; }

    public string Status { get; set; } = MembershipStatus.Invited;
}

public static class MembershipStatus
{
    public const string Invited = "Invited";
    public const string Active = "Active";
    public const string Disabled = "Disabled";
}
