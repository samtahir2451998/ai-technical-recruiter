using Aitr.Modules.EvidenceScoring.Domain;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <summary>A judgement someone wants to record, before it has been checked.</summary>
/// <param name="Citations">Evidence ids with an optional locator inside each artifact. Required for a score.</param>
public sealed record ProposedScore(
    Guid CompetencyId,
    string Outcome,
    int? Score,
    int Uncertainty,
    string Source,
    Guid? ProposedByUserId,
    string? Rationale,
    IReadOnlyList<(Guid EvidenceItemId, string? Locator)> Citations);

/// <summary>
/// P07-05 — the gate every judgement passes through. A score that cites nothing, cites evidence from another
/// assessment, or cites a kind of evidence its competency does not accept is <b>refused at the boundary</b>: it never
/// reaches storage and so can never reach a screen.
/// <para>
/// This is what makes "no score renders without a citation" (UI_BLUEPRINT §9) true by construction rather than by
/// remembering to check in the UI.
/// </para>
/// </summary>
internal sealed class ScoreWriter(DbContext db, TimeProvider clock)
{
    public const int MinScore = 0;
    public const int MaxScore = 4;

    /// <summary>Writes the judgement, or returns the reason it was refused. Never throws for bad input.</summary>
    public async Task<string?> WriteAsync(Guid assessmentId, ProposedScore proposed, CancellationToken ct = default)
    {
        if (!ScoreOutcome.IsKnown(proposed.Outcome))
        {
            return $"Unknown outcome '{proposed.Outcome}'.";
        }
        var competency = await db.Set<RubricCompetency>().AsNoTracking().SingleOrDefaultAsync(c => c.Id == proposed.CompetencyId, ct);
        if (competency is null)
        {
            return "That competency does not exist.";
        }

        if (proposed.Outcome == ScoreOutcome.Scored)
        {
            if (proposed.Score is not { } value || value is < MinScore or > MaxScore)
            {
                return $"A score must be {MinScore} to {MaxScore}.";
            }
            if (proposed.Citations.Count == 0)
            {
                // The rule this whole class exists for.
                return "A score must cite at least one piece of evidence.";
            }
        }
        else if (proposed.Score is not null)
        {
            // NOT_ASSESSED and HUMAN_REVIEW carry no number. A zero here would read as "bad", which is a different claim.
            return $"{proposed.Outcome} cannot carry a score.";
        }
        if (proposed.Uncertainty < 0 || proposed.Uncertainty > MaxScore)
        {
            return "Uncertainty must be between 0 and 4 rubric points.";
        }

        if (proposed.Citations.Count > 0)
        {
            var ids = proposed.Citations.Select(c => c.EvidenceItemId).Distinct().ToList();
            var evidence = await db.Set<EvidenceItem>().AsNoTracking()
                .Where(e => ids.Contains(e.Id) && e.AssessmentId == assessmentId).ToListAsync(ct);
            if (evidence.Count != ids.Count)
            {
                // Either it does not exist, or it belongs to a different assessment. Both are refusals, and the message
                // does not say which: a reviewer has no business learning that another assessment's evidence exists.
                return "Some cited evidence does not belong to this assessment.";
            }
            if (evidence.FirstOrDefault(e => !competency.Allows(e.Kind)) is { } wrongKind)
            {
                return $"'{wrongKind.Kind}' evidence cannot support {competency.Name}.";
            }
        }

        var now = clock.GetUtcNow();
        var existing = await db.Set<CompetencyScore>()
            .SingleOrDefaultAsync(s => s.AssessmentId == assessmentId && s.CompetencyId == proposed.CompetencyId, ct);
        if (existing is null)
        {
            existing = new CompetencyScore
            {
                AssessmentId = assessmentId,
                CompetencyId = proposed.CompetencyId,
                RubricVersionId = competency.RubricVersionId,
                Outcome = proposed.Outcome,
                Source = proposed.Source,
            };
            db.Add(existing);
        }
        else
        {
            // Replacing a judgement replaces its citations too: a stale citation would make the new score look checked
            // when it is not.
            db.RemoveRange(await db.Set<ScoreCitation>().Where(c => c.CompetencyScoreId == existing.Id).ToListAsync(ct));
        }
        existing.Outcome = proposed.Outcome;
        existing.Score = proposed.Score;
        existing.Uncertainty = proposed.Uncertainty;
        existing.Source = proposed.Source;
        existing.ProposedByUserId = proposed.ProposedByUserId;
        existing.Rationale = proposed.Rationale;
        existing.UpdatedAt = now;

        foreach (var (evidenceId, locator) in proposed.Citations.DistinctBy(c => c.EvidenceItemId))
        {
            db.Add(new ScoreCitation { CompetencyScoreId = existing.Id, EvidenceItemId = evidenceId, Locator = locator });
        }
        return null;
    }
}
