namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>A workspace (customer company or self-serve sign-up). Root of tenant isolation.</summary>
public sealed class Tenant
{
    public Guid Id { get; init; }

    public required string Name { get; set; }

    public DateTimeOffset CreatedAt { get; init; }
}
