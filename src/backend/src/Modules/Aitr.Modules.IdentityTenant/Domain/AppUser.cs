namespace Aitr.Modules.IdentityTenant.Domain;

/// <summary>Login identity. Access to a tenant exists only through a <see cref="UserMembership"/>.</summary>
public sealed class AppUser
{
    public Guid Id { get; init; }

    public required string Email { get; set; }

    public DateTimeOffset CreatedAt { get; init; }
}
