namespace Aitr.SharedKernel.Tenancy;

/// <summary>Marks data that belongs to exactly one tenant (workspace). Enforced by the persistence layer.</summary>
public interface ITenantOwned
{
    Guid TenantId { get; }
}

/// <summary>The tenant the current request acts for. <c>null</c> means no tenant: tenant-owned data is invisible and read-only.</summary>
public interface ITenantContext
{
    Guid? TenantId { get; }
}

/// <summary>Fixed tenant context (tests, background jobs that run for one tenant).</summary>
public sealed record FixedTenantContext(Guid? TenantId) : ITenantContext
{
    public static FixedTenantContext None { get; } = new((Guid?)null);
}

/// <summary>Thrown when code tries to read or write another tenant's data, or tenant-owned data without a tenant.</summary>
public sealed class TenantIsolationException : InvalidOperationException
{
    public TenantIsolationException()
    {
    }

    public TenantIsolationException(string message)
        : base(message)
    {
    }

    public TenantIsolationException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}

/// <summary>
/// Base for tenant-owned entities: id, tenant, audit timestamps and an optimistic concurrency token
/// (PostgreSQL <c>xmin</c>, never set by application code).
/// </summary>
public abstract class TenantOwnedEntity : ITenantOwned
{
    public Guid Id { get; init; } = Guid.NewGuid();

    public Guid TenantId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public uint Version { get; private set; }
}
