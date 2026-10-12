using Aitr.Modules.Assessments.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Aitr.Modules.Assessments.Persistence;

// Foreign keys stay inside this module (session → items/claims/events/invocations). Links to invitations and candidates are by
// id only (ADR-0001); RLS and the tenant filter scope every row.

internal sealed class AssessmentSessionConfiguration : IEntityTypeConfiguration<AssessmentSession>
{
    public void Configure(EntityTypeBuilder<AssessmentSession> builder)
    {
        builder.ToTable("assessment_sessions");
        builder.HasKey(s => s.Id);
        builder.HasIndex(s => new { s.TenantId, s.InvitationId }).IsUnique(); // one assessment (and one credit) per invitation
        builder.Property(s => s.State).HasMaxLength(16);
        builder.Property(s => s.RoleTitle).HasMaxLength(200);
        builder.Property(s => s.ContentVersion).HasMaxLength(40);
        builder.Property(s => s.CandidateName).HasMaxLength(200);
        builder.Property(s => s.CompanyName).HasMaxLength(200);
    }
}

internal sealed class InterviewItemConfiguration : IEntityTypeConfiguration<InterviewItem>
{
    public void Configure(EntityTypeBuilder<InterviewItem> builder)
    {
        builder.ToTable("interview_items");
        builder.HasKey(i => i.Id);
        builder.HasIndex(i => new { i.SessionId, i.Ordinal }).IsUnique();
        builder.Property(i => i.Kind).HasMaxLength(20);
        builder.Property(i => i.Status).HasMaxLength(16);
        builder.Property(i => i.ContentKey).HasMaxLength(20);
        builder.Property(i => i.Question).HasMaxLength(1000);
        builder.Property(i => i.About).HasMaxLength(1000);
        builder.Property(i => i.PromptRef).HasMaxLength(80);
        builder.Property(i => i.InvocationId).HasMaxLength(64);
        builder.Property(i => i.Answer).HasMaxLength(20_000);
        builder.Property(i => i.Draft).HasMaxLength(20_000);
        builder.Property(i => i.Note).HasMaxLength(300);
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(i => i.SessionId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class CandidateClaimConfiguration : IEntityTypeConfiguration<CandidateClaim>
{
    public void Configure(EntityTypeBuilder<CandidateClaim> builder)
    {
        builder.ToTable("candidate_claims");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Claim).HasMaxLength(200);
        builder.Property(c => c.Quote).HasMaxLength(300);
        builder.Property(c => c.Skill).HasMaxLength(60);
        builder.Property(c => c.Status).HasMaxLength(16);
        builder.HasIndex(c => c.SessionId);
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(c => c.SessionId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class SessionEventConfiguration : IEntityTypeConfiguration<SessionEvent>
{
    public void Configure(EntityTypeBuilder<SessionEvent> builder)
    {
        builder.ToTable("session_events");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Kind).HasMaxLength(20);
        builder.HasIndex(e => new { e.SessionId, e.OccurredAt });
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(e => e.SessionId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class ModelInvocationConfiguration : IEntityTypeConfiguration<ModelInvocation>
{
    public void Configure(EntityTypeBuilder<ModelInvocation> builder)
    {
        builder.ToTable("model_invocations");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.ExternalId).HasMaxLength(64);
        builder.Property(m => m.PromptId).HasMaxLength(64);
        builder.Property(m => m.PromptHash).HasMaxLength(64);
        builder.Property(m => m.InputHash).HasMaxLength(64);
        builder.Property(m => m.ModelName).HasMaxLength(100);
        builder.Property(m => m.ModelDigest).HasMaxLength(100);
        builder.Property(m => m.Outcome).HasMaxLength(20);
        builder.HasIndex(m => new { m.SessionId, m.OccurredAt });
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(m => m.SessionId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class CodingWorkspaceConfiguration : IEntityTypeConfiguration<CodingWorkspace>
{
    public void Configure(EntityTypeBuilder<CodingWorkspace> builder)
    {
        builder.ToTable("coding_workspaces");
        builder.HasKey(w => w.Id);
        builder.HasIndex(w => w.ItemId).IsUnique();
        builder.Property(w => w.FilesJson).HasColumnType("jsonb");
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(w => w.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<InterviewItem>().WithMany().HasForeignKey(w => w.ItemId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class CodingRunConfiguration : IEntityTypeConfiguration<CodingRun>
{
    public void Configure(EntityTypeBuilder<CodingRun> builder)
    {
        builder.ToTable("coding_runs");
        builder.HasKey(r => r.Id);
        builder.HasIndex(r => new { r.ItemId, r.RunId }).IsUnique(); // the same files twice reuse one sandbox run
        builder.HasOne<AssessmentSession>().WithMany().HasForeignKey(r => r.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<InterviewItem>().WithMany().HasForeignKey(r => r.ItemId).OnDelete(DeleteBehavior.Cascade);
    }
}
