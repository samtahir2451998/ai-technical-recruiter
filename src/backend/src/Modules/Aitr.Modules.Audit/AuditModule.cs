using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Audit;

/// <summary>Workspace audit entry (P02-08). Append-only: the database rejects UPDATE and DELETE.</summary>
public sealed class AuditEvent : TenantOwnedEntity
{
    public Guid? ActorUserId { get; init; }

    public required string Action { get; init; }

    public required string Outcome { get; init; }

    public string? TargetType { get; init; }

    public Guid? TargetId { get; init; }

    public string? Detail { get; init; }

    public string? CorrelationId { get; init; }

    public DateTimeOffset OccurredAt { get; init; }
}

/// <summary>Sign-in and access events that belong to no workspace. Append-only. Email only as a keyed fingerprint.</summary>
public sealed class AuthEvent
{
    public Guid Id { get; init; } = Guid.NewGuid();

    public Guid? UserId { get; init; }

    public string? EmailHash { get; init; }

    public required string Action { get; init; }

    public required string Outcome { get; init; }

    public string? Detail { get; init; }

    public string? CorrelationId { get; init; }

    public DateTimeOffset OccurredAt { get; init; }
}

internal sealed class AuditEventConfiguration : IEntityTypeConfiguration<AuditEvent>
{
    public void Configure(EntityTypeBuilder<AuditEvent> builder)
    {
        builder.ToTable("audit_events");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Action).HasMaxLength(64);
        builder.Property(e => e.Outcome).HasMaxLength(16);
        builder.Property(e => e.TargetType).HasMaxLength(40);
        builder.Property(e => e.Detail).HasMaxLength(300);
        builder.Property(e => e.CorrelationId).HasMaxLength(64);
        builder.HasIndex(e => new { e.TenantId, e.OccurredAt });
    }
}

internal sealed class AuthEventConfiguration : IEntityTypeConfiguration<AuthEvent>
{
    public void Configure(EntityTypeBuilder<AuthEvent> builder)
    {
        builder.ToTable("auth_events");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.EmailHash).HasMaxLength(32);
        builder.Property(e => e.Action).HasMaxLength(64);
        builder.Property(e => e.Outcome).HasMaxLength(16);
        builder.Property(e => e.Detail).HasMaxLength(300);
        builder.Property(e => e.CorrelationId).HasMaxLength(64);
        builder.HasIndex(e => new { e.UserId, e.OccurredAt });
    }
}

/// <summary><see cref="IAuditLog"/> over the shared unit of work; entries commit with the action they describe.</summary>
internal sealed class AuditLog(DbContext db, RequestContext request, TimeProvider clock, IHttpContextAccessor http) : IAuditLog
{
    private string? Correlation => http.HttpContext?.TraceIdentifier;

    public void AddTenantEvent(string action, string outcome, string? targetType = null, Guid? targetId = null, string? detail = null) =>
        db.Add(new AuditEvent
        {
            TenantId = request.TenantId ?? throw new TenantIsolationException("Tenant audit events need a tenant scope."),
            ActorUserId = request.UserId,
            Action = action,
            Outcome = outcome,
            TargetType = targetType,
            TargetId = targetId,
            Detail = Trim(detail),
            CorrelationId = Correlation,
            OccurredAt = clock.GetUtcNow(),
        });

    public void AddAuthEvent(string action, string outcome, Guid? userId = null, string? emailHash = null, string? detail = null) =>
        db.Add(new AuthEvent
        {
            UserId = userId ?? request.UserId,
            EmailHash = emailHash,
            Action = action,
            Outcome = outcome,
            Detail = Trim(detail),
            CorrelationId = Correlation,
            OccurredAt = clock.GetUtcNow(),
        });

    private static string? Trim(string? s) => s is { Length: > 300 } ? s[..300] : s;
}

public sealed record AuditEntryResponse(Guid Id, DateTimeOffset OccurredAt, Guid? ActorUserId, string Action, string Outcome, string? TargetType, Guid? TargetId, string? Detail);

public static class AuditModule
{
    public static IServiceCollection AddAuditModule(this IServiceCollection services)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<IAuditLog, AuditLog>();
        return services;
    }

    /// <summary>GET /api/v1/tenants/{tenantId}/audit — newest first, owners only (ViewAudit).</summary>
    public static void MapAuditEndpoints(RouteGroupBuilder tenant)
    {
        tenant.MapGet("/audit", ListAsync).WithTags("audit").WithMetadata(new PermissionRequirement(Permissions.ViewAudit));
    }

    private static async Task<Ok<List<AuditEntryResponse>>> ListAsync(DbContext db, int? limit, DateTimeOffset? before)
    {
        var take = Math.Clamp(limit ?? 50, 1, 200);
        var query = db.Set<AuditEvent>().AsNoTracking();
        if (before is { } b)
        {
            query = query.Where(e => e.OccurredAt < b);
        }
        return TypedResults.Ok(await query.OrderByDescending(e => e.OccurredAt).Take(take)
            .Select(e => new AuditEntryResponse(e.Id, e.OccurredAt, e.ActorUserId, e.Action, e.Outcome, e.TargetType, e.TargetId, e.Detail))
            .ToListAsync());
    }
}
