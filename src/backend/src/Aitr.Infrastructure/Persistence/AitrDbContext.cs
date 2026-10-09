using System.Linq.Expressions;
using System.Reflection;
using System.Text;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Aitr.Infrastructure.Persistence;

/// <summary>Assemblies whose <c>IEntityTypeConfiguration</c> classes form the model. Supplied by the API host,
/// so Infrastructure never references modules directly (ADR-0001).</summary>
public sealed record ModelSources(IReadOnlyList<Assembly> Assemblies);

/// <summary>
/// Single PostgreSQL context for the modular monolith. Schema <c>app</c>, snake_case columns.
/// Tenant isolation (P01-04): every <see cref="ITenantOwned"/> entity gets a global query filter on the current tenant
/// (no tenant = no rows), and <see cref="SaveChanges(bool)"/> rejects writes outside the current tenant.
/// </summary>
public class AitrDbContext(DbContextOptions<AitrDbContext> options, ModelSources sources, ITenantContext tenantContext)
    : DbContext(options)
{
    public const string Schema = "app";

    private static readonly MethodInfo ApplyTenantFilterMethod =
        typeof(AitrDbContext).GetMethod(nameof(ApplyTenantFilter), BindingFlags.NonPublic | BindingFlags.Instance)!;

    /// <summary>Evaluated per query; null matches nothing, so tenant-owned data is invisible without a tenant.</summary>
    public Guid? CurrentTenantId => tenantContext.TenantId;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
        foreach (var assembly in sources.Assemblies)
        {
            modelBuilder.ApplyConfigurationsFromAssembly(assembly);
        }

        foreach (var entity in modelBuilder.Model.GetEntityTypes().ToList())
        {
            if (typeof(TenantOwnedEntity).IsAssignableFrom(entity.ClrType))
            {
                var builder = modelBuilder.Entity(entity.ClrType);
                builder.Property(nameof(TenantOwnedEntity.Version)).IsRowVersion();
                builder.HasAlternateKey(nameof(TenantOwnedEntity.TenantId), nameof(TenantOwnedEntity.Id));
            }

            if (typeof(ITenantOwned).IsAssignableFrom(entity.ClrType))
            {
                ApplyTenantFilterMethod.MakeGenericMethod(entity.ClrType).Invoke(this, [modelBuilder]);
            }
        }

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entity.GetProperties())
            {
                if (property.Name != nameof(TenantOwnedEntity.Version))
                {
                    property.SetColumnName(ToSnakeCase(property.Name));
                }
            }
        }
    }

    private void ApplyTenantFilter<TEntity>(ModelBuilder modelBuilder)
        where TEntity : class, ITenantOwned
    {
        Expression<Func<TEntity, bool>> filter = e => CurrentTenantId != null && e.TenantId == CurrentTenantId;
        modelBuilder.Entity<TEntity>().HasQueryFilter(filter);
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        EnforceTenancyAndStamp();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        EnforceTenancyAndStamp();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void EnforceTenancyAndStamp()
    {
        var now = DateTimeOffset.UtcNow;
        foreach (var entry in ChangeTracker.Entries<ITenantOwned>())
        {
            if (entry.State is EntityState.Unchanged or EntityState.Detached)
            {
                continue;
            }

            var current = tenantContext.TenantId
                ?? throw new TenantIsolationException($"Cannot write {entry.Metadata.ClrType.Name} without a tenant context.");

            if (entry.Entity is TenantOwnedEntity owned)
            {
                if (entry.State == EntityState.Added && owned.TenantId == Guid.Empty)
                {
                    owned.TenantId = current;
                }
                if (entry.State == EntityState.Added)
                {
                    owned.CreatedAt = now;
                }
                if (entry.State is EntityState.Added or EntityState.Modified)
                {
                    owned.UpdatedAt = now;
                }
            }

            EnsureSameTenant(entry, current);
        }
    }

    private static void EnsureSameTenant(EntityEntry<ITenantOwned> entry, Guid current)
    {
        if (entry.Entity.TenantId != current)
        {
            throw new TenantIsolationException(
                $"{entry.Metadata.ClrType.Name} belongs to another tenant; writes are limited to the current tenant.");
        }

        var tenantProperty = entry.Property(nameof(ITenantOwned.TenantId));
        if (entry.State == EntityState.Modified && tenantProperty.IsModified && !Equals(tenantProperty.OriginalValue, current))
        {
            throw new TenantIsolationException($"{entry.Metadata.ClrType.Name} cannot be moved between tenants.");
        }
    }

    internal static string ToSnakeCase(string name)
    {
        var sb = new StringBuilder(name.Length + 8);
        for (var i = 0; i < name.Length; i++)
        {
            var c = name[i];
            if (char.IsUpper(c))
            {
                if (i > 0 && (char.IsLower(name[i - 1]) || (i + 1 < name.Length && char.IsLower(name[i + 1]) && char.IsUpper(name[i - 1]))))
                {
                    sb.Append('_');
                }
                sb.Append(char.ToLowerInvariant(c));
            }
            else
            {
                sb.Append(c);
            }
        }
        return sb.ToString();
    }
}
