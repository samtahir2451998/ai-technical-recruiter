using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.SharedKernel.Evidence;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <param name="Problems">
/// Anything that did not add up — a stored result that no longer matches its run, or an artifact whose hash changed
/// since it was indexed. Surfaced, never fixed silently: a report that quietly repairs itself cannot be audited.
/// </param>
public sealed record EvidenceBuildResult(int Indexed, int Computed, IReadOnlyList<string> Problems);

/// <summary>
/// Runs the whole pass for one finished assessment: index what happened, compute what can be computed, then check the
/// stored numbers still match their evidence. Safe to run again — it updates rather than duplicates.
/// </summary>
internal sealed class AssessmentEvidenceBuilder(DbContext db, EvidenceIndexer indexer, IEvidenceSource source)
{
    public async Task<EvidenceBuildResult> BuildAsync(Guid assessmentId, CancellationToken ct = default)
    {
        var candidates = await source.CollectAsync(assessmentId, ct);
        var indexed = await indexer.IndexAsync(assessmentId, candidates, ct);
        await db.SaveChangesAsync(ct); // evidence rows must exist before anything can cite them

        var runs = await source.RunFactsAsync(assessmentId, ct);
        var computed = await indexer.ComputeDeterministicAsync(assessmentId, runs, ct);
        await db.SaveChangesAsync(ct);

        var problems = new List<string>(await indexer.VerifyAsync(assessmentId, runs, ct));
        if (indexed < 0)
        {
            problems.Add("An artifact changed after it was first indexed; the original evidence was kept.");
        }
        return new EvidenceBuildResult(Math.Max(indexed, 0), computed, problems);
    }

    /// <summary>
    /// Every competency of the rubric, with its score or an honest statement that there was nothing to judge.
    /// A competency with no score is NOT_ASSESSED here rather than missing from the list — silence would read as
    /// "fine", and that is a different claim (CLAUDE.md rule 7).
    /// </summary>
    public async Task<IReadOnlyList<(RubricCompetency Competency, CompetencyScore? Score)>> ScoresAsync(
        Guid assessmentId, Guid rubricVersionId, CancellationToken ct = default)
    {
        var competencies = await db.Set<RubricCompetency>().AsNoTracking()
            .Where(c => c.RubricVersionId == rubricVersionId).OrderBy(c => c.Ordinal).ToListAsync(ct);
        var scores = await db.Set<CompetencyScore>().AsNoTracking()
            .Where(s => s.AssessmentId == assessmentId).ToListAsync(ct);
        return competencies
            .Select(c => (c, scores.FirstOrDefault(s => s.CompetencyId == c.Id)))
            .ToList();
    }
}
