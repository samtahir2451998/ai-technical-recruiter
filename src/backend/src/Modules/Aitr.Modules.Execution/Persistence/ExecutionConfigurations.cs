using Aitr.Modules.Execution.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Aitr.Modules.Execution.Persistence;

// Links to assessments and items are by id only (ADR-0001); RLS and the tenant filter scope every row.
internal sealed class SandboxRunConfiguration : IEntityTypeConfiguration<SandboxRun>
{
    public void Configure(EntityTypeBuilder<SandboxRun> builder)
    {
        builder.ToTable("sandbox_runs");
        builder.HasKey(r => r.Id);
        // Idempotency: the same files for the same item are queued once.
        builder.HasIndex(r => new { r.TenantId, r.ItemId, r.SubmissionSha256 }).IsUnique();
        builder.HasIndex(r => new { r.Status, r.CreatedAt });
        builder.Property(r => r.ScenarioId).HasMaxLength(64);
        builder.Property(r => r.Kind).HasMaxLength(20);
        builder.Property(r => r.FilesJson).HasColumnType("jsonb");
        builder.Property(r => r.LimitsJson).HasColumnType("jsonb");
        builder.Property(r => r.SubmissionSha256).HasMaxLength(64);
        builder.Property(r => r.Status).HasMaxLength(16);
        builder.Property(r => r.ExitReason).HasMaxLength(24);
        builder.Property(r => r.ResultKeyId).HasMaxLength(64);
        builder.Property(r => r.Isolation).HasMaxLength(16);
        builder.Property(r => r.ResultSignature).HasMaxLength(200);
        builder.Property(r => r.Output).HasMaxLength(1024 * 1024);
    }
}
