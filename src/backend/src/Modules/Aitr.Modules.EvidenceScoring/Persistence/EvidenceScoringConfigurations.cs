using Aitr.Modules.EvidenceScoring.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Aitr.Modules.EvidenceScoring.Persistence;

// P07 evidence and scoring (ADR-0017). Foreign keys stay inside this module; links to assessments, items and sandbox
// runs are by id only (ADR-0001), and RLS scopes every row.

internal sealed class EvidenceItemConfiguration : IEntityTypeConfiguration<EvidenceItem>
{
    public void Configure(EntityTypeBuilder<EvidenceItem> builder)
    {
        builder.ToTable("evidence_items");
        builder.HasKey(e => e.Id);
        // The same artifact is indexed once per assessment, so re-running indexing cannot duplicate evidence.
        builder.HasIndex(e => new { e.AssessmentId, e.SourceTable, e.SourceId }).IsUnique();
        builder.HasIndex(e => new { e.AssessmentId, e.Kind });
        builder.Property(e => e.Kind).HasMaxLength(32);
        builder.Property(e => e.SourceTable).HasMaxLength(64);
        builder.Property(e => e.Sha256).HasMaxLength(64);
        builder.Property(e => e.Label).HasMaxLength(300);
    }
}

internal sealed class RubricVersionConfiguration : IEntityTypeConfiguration<RubricVersion>
{
    public void Configure(EntityTypeBuilder<RubricVersion> builder)
    {
        builder.ToTable("rubric_versions");
        builder.HasKey(r => r.Id);
        builder.HasIndex(r => new { r.TenantId, r.RubricId, r.Number }).IsUnique();
        builder.Property(r => r.RubricId).HasMaxLength(60);
        builder.Property(r => r.Title).HasMaxLength(200);
    }
}

internal sealed class RubricCompetencyConfiguration : IEntityTypeConfiguration<RubricCompetency>
{
    public void Configure(EntityTypeBuilder<RubricCompetency> builder)
    {
        builder.ToTable("rubric_competencies");
        builder.HasKey(c => c.Id);
        builder.HasIndex(c => new { c.RubricVersionId, c.Code }).IsUnique();
        builder.Property(c => c.Code).HasMaxLength(60);
        builder.Property(c => c.Name).HasMaxLength(200);
        builder.Property(c => c.AnchorsJson).HasColumnType("jsonb");
        builder.Property(c => c.AllowedEvidenceKinds).HasMaxLength(300);
        builder.HasOne<RubricVersion>().WithMany().HasForeignKey(c => c.RubricVersionId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class DeterministicResultConfiguration : IEntityTypeConfiguration<DeterministicResult>
{
    public void Configure(EntityTypeBuilder<DeterministicResult> builder)
    {
        builder.ToTable("deterministic_results");
        builder.HasKey(d => d.Id);
        builder.HasIndex(d => new { d.AssessmentId, d.ItemId }).IsUnique();
        builder.Property(d => d.ScenarioKey).HasMaxLength(80);
        builder.HasOne<EvidenceItem>().WithMany().HasForeignKey(d => d.EvidenceItemId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class CompetencyScoreConfiguration : IEntityTypeConfiguration<CompetencyScore>
{
    public void Configure(EntityTypeBuilder<CompetencyScore> builder)
    {
        builder.ToTable("competency_scores");
        builder.HasKey(s => s.Id);
        // One current judgement per competency per assessment; history lives in the audit trail and in PR 2's overrides.
        builder.HasIndex(s => new { s.AssessmentId, s.CompetencyId }).IsUnique();
        builder.Property(s => s.Outcome).HasMaxLength(16);
        builder.Property(s => s.Source).HasMaxLength(16);
        builder.Property(s => s.Rationale).HasMaxLength(4_000);
        builder.HasOne<RubricCompetency>().WithMany().HasForeignKey(s => s.CompetencyId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class ScoreCitationConfiguration : IEntityTypeConfiguration<ScoreCitation>
{
    public void Configure(EntityTypeBuilder<ScoreCitation> builder)
    {
        builder.ToTable("score_citations");
        builder.HasKey(c => c.Id);
        builder.HasIndex(c => new { c.CompetencyScoreId, c.EvidenceItemId }).IsUnique();
        builder.Property(c => c.Locator).HasMaxLength(200);
        builder.HasOne<CompetencyScore>().WithMany().HasForeignKey(c => c.CompetencyScoreId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<EvidenceItem>().WithMany().HasForeignKey(c => c.EvidenceItemId).OnDelete(DeleteBehavior.Restrict);
    }
}

// P07 PR 2: the human side — drafted briefs, decisions, appeals and reviewer judgements.

internal sealed class DecisionBriefConfiguration : IEntityTypeConfiguration<DecisionBrief>
{
    public void Configure(EntityTypeBuilder<DecisionBrief> builder)
    {
        builder.ToTable("decision_briefs");
        builder.HasKey(b => b.Id);
        builder.HasIndex(b => b.AssessmentId).IsUnique(); // one brief per assessment; redrafting replaces it
        builder.Property(b => b.DraftJson).HasColumnType("jsonb");
        builder.Property(b => b.AiSuggestion).HasMaxLength(20);
        builder.Property(b => b.AiSuggestionReason).HasMaxLength(500);
        builder.Property(b => b.AiConfidence).HasMaxLength(10);
        builder.Property(b => b.HumanDecision).HasMaxLength(20);
        builder.Property(b => b.HumanReason).HasMaxLength(2_000);
    }
}

internal sealed class CandidateAppealConfiguration : IEntityTypeConfiguration<CandidateAppeal>
{
    public void Configure(EntityTypeBuilder<CandidateAppeal> builder)
    {
        builder.ToTable("candidate_appeals");
        builder.HasKey(a => a.Id);
        builder.HasIndex(a => new { a.AssessmentId, a.RaisedAt });
        builder.Property(a => a.Message).HasMaxLength(4_000);
        builder.Property(a => a.Status).HasMaxLength(16);
        builder.Property(a => a.Response).HasMaxLength(4_000);
    }
}

internal sealed class ReviewerJudgementConfiguration : IEntityTypeConfiguration<ReviewerJudgement>
{
    public void Configure(EntityTypeBuilder<ReviewerJudgement> builder)
    {
        builder.ToTable("reviewer_judgements");
        builder.HasKey(j => j.Id);
        // One judgement per reviewer per competency: a second opinion is a different reviewer, not a rewrite.
        builder.HasIndex(j => new { j.AssessmentId, j.CompetencyId, j.ReviewerUserId }).IsUnique();
        builder.Property(j => j.Outcome).HasMaxLength(16);
        builder.Property(j => j.Rationale).HasMaxLength(4_000);
        builder.HasOne<RubricCompetency>().WithMany().HasForeignKey(j => j.CompetencyId).OnDelete(DeleteBehavior.Restrict);
    }
}
