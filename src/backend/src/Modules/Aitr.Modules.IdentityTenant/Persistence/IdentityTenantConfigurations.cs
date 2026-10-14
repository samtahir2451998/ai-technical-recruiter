using Aitr.Modules.IdentityTenant.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Aitr.Modules.IdentityTenant.Persistence;

internal sealed class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
    public void Configure(EntityTypeBuilder<Tenant> builder)
    {
        builder.ToTable("tenants");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Name).HasMaxLength(200);
        builder.Property(t => t.EmailDomain).HasMaxLength(253);
        builder.HasIndex(t => t.EmailDomain).IsUnique().HasFilter("email_domain IS NOT NULL");
        builder.Property(t => t.SeatLimit).HasDefaultValue(5);
        builder.Property(t => t.Status).HasMaxLength(16).HasDefaultValue(TenantStatus.Active);
        builder.Property(t => t.CameraPresenceEnabled).HasDefaultValue(false);
        builder.Property(t => t.AssistanceMode).HasMaxLength(16).HasDefaultValue("assisted");
        builder.Property(t => t.CreatedAt).HasDefaultValueSql("now()");
    }
}

internal sealed class AppUserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> builder)
    {
        builder.ToTable("app_users");
        builder.HasKey(u => u.Id);
        builder.Property(u => u.Email).HasMaxLength(320);
        builder.HasIndex(u => u.Email).IsUnique();
        builder.Property(u => u.DisplayName).HasMaxLength(200);
        builder.Property(u => u.SecurityStamp).HasMaxLength(64);
        builder.Property(u => u.Status).HasMaxLength(16).HasDefaultValue(UserStatus.Active);
        builder.Property(u => u.CreatedAt).HasDefaultValueSql("now()");
    }
}

internal sealed class UserMembershipConfiguration : IEntityTypeConfiguration<UserMembership>
{
    public void Configure(EntityTypeBuilder<UserMembership> builder)
    {
        builder.ToTable("user_memberships");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Role).HasMaxLength(40);
        builder.Property(m => m.Status).HasMaxLength(16);
        builder.HasIndex(m => new { m.TenantId, m.UserId }).IsUnique();
        builder.HasOne<Tenant>().WithMany().HasForeignKey(m => m.TenantId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class JoinRequestConfiguration : IEntityTypeConfiguration<JoinRequest>
{
    public void Configure(EntityTypeBuilder<JoinRequest> builder)
    {
        builder.ToTable("join_requests");
        builder.HasKey(j => j.Id);
        builder.Property(j => j.Status).HasMaxLength(16);
        builder.HasIndex(j => new { j.TenantId, j.UserId }).IsUnique().HasFilter("status = 'Pending'");
        builder.HasOne<Tenant>().WithMany().HasForeignKey(j => j.TenantId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(j => j.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class EmailCodeConfiguration : IEntityTypeConfiguration<EmailCode>
{
    public void Configure(EntityTypeBuilder<EmailCode> builder)
    {
        builder.ToTable("email_codes");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Purpose).HasMaxLength(32);
        builder.HasIndex(c => new { c.UserId, c.Purpose, c.CreatedAt });
        builder.HasOne<AppUser>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
