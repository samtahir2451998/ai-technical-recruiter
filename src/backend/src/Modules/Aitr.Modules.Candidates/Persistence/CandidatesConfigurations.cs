using Aitr.Modules.Candidates.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Aitr.Modules.Candidates.Persistence;

// Foreign keys stay inside this module (candidate → invitation → codes/consents). Links to tenants and app_users
// are by id only: modules never reference each other's entities (ADR-0001); RLS and the tenant filter scope every row.

internal sealed class CandidateConfiguration : IEntityTypeConfiguration<Candidate>
{
    public void Configure(EntityTypeBuilder<Candidate> builder)
    {
        builder.ToTable("candidates");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Email).HasMaxLength(320);
        builder.Property(c => c.DisplayName).HasMaxLength(200);
        builder.HasIndex(c => new { c.TenantId, c.Email }).IsUnique();
    }
}

internal sealed class CandidateInvitationConfiguration : IEntityTypeConfiguration<CandidateInvitation>
{
    public void Configure(EntityTypeBuilder<CandidateInvitation> builder)
    {
        builder.ToTable("candidate_invitations");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.RoleTitle).HasMaxLength(200);
        builder.Property(i => i.TokenHash).HasMaxLength(32);
        builder.HasIndex(i => i.TokenHash).IsUnique();
        builder.Property(i => i.Status).HasMaxLength(16);
        builder.Property(i => i.SessionStamp).HasMaxLength(64);
        builder.HasIndex(i => new { i.TenantId, i.CandidateId });
        builder.HasOne<Candidate>().WithMany().HasForeignKey(i => i.CandidateId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class CandidateAccessCodeConfiguration : IEntityTypeConfiguration<CandidateAccessCode>
{
    public void Configure(EntityTypeBuilder<CandidateAccessCode> builder)
    {
        builder.ToTable("candidate_access_codes");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.CodeHash).HasMaxLength(32);
        builder.HasIndex(c => new { c.InvitationId, c.CreatedAt });
        builder.HasOne<CandidateInvitation>().WithMany().HasForeignKey(c => c.InvitationId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class ConsentRecordConfiguration : IEntityTypeConfiguration<ConsentRecord>
{
    public void Configure(EntityTypeBuilder<ConsentRecord> builder)
    {
        builder.ToTable("consent_records");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.NoticeKey).HasMaxLength(40);
        builder.Property(c => c.NoticeVersion).HasMaxLength(40);
        builder.Property(c => c.NoticeHash).HasMaxLength(64);
        builder.Property(c => c.Choice).HasMaxLength(16);
        builder.HasIndex(c => new { c.TenantId, c.CandidateId, c.RecordedAt });
        builder.HasOne<Candidate>().WithMany().HasForeignKey(c => c.CandidateId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<CandidateInvitation>().WithMany().HasForeignKey(c => c.InvitationId).OnDelete(DeleteBehavior.Restrict);
    }
}
