using System.Text.Json;
using Aitr.Modules.EvidenceScoring.Domain;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <param name="Available">
/// False when the artifact this cites is gone — purged under retention, or a hash that no longer matches. The report
/// still shows the citation and says it cannot be opened, rather than quietly dropping it (D42).
/// </param>
public sealed record ReportCitation(Guid EvidenceItemId, string Kind, string Label, string? Locator, bool Available);

public sealed record ReportCompetency(string Code, string Name, string Outcome, int? Score, int Uncertainty, string Source,
    string? Rationale, IReadOnlyList<ReportCitation> Citations);

public sealed record ReportFact(string ScenarioKey, int TestsPassed, int TestsRun, Guid EvidenceItemId);

/// <param name="Facts">The locked band: results that were computed, which no judgement may contradict.</param>
/// <param name="Problems">Anything that did not add up. Shown, never hidden.</param>
public sealed record AssessmentReport(
    Guid AssessmentId,
    string RubricKey,
    IReadOnlyList<ReportFact> Facts,
    IReadOnlyList<ReportCompetency> Competencies,
    JsonElement? Brief,
    string? AiSuggestion,
    string? HumanDecision,
    string? HumanReason,
    IReadOnlyList<string> Problems);

/// <summary>
/// P07-09 — assembles everything a reader needs to check a result: the facts, every judgement with the evidence it
/// rests on, the drafted brief and what a person decided.
/// <para>
/// One rule is enforced here as well as at the write boundary: a score that reaches a reader with no citation is a
/// bug, so it is reported as a problem rather than rendered as if it were sound.
/// </para>
/// </summary>
internal sealed class ReportBuilder(DbContext db)
{
    public async Task<AssessmentReport?> BuildAsync(Guid assessmentId, Guid rubricVersionId, CancellationToken ct = default)
    {
        var rubric = await db.Set<RubricVersion>().AsNoTracking().SingleOrDefaultAsync(r => r.Id == rubricVersionId, ct);
        if (rubric is null)
        {
            return null;
        }
        var competencies = await db.Set<RubricCompetency>().AsNoTracking()
            .Where(c => c.RubricVersionId == rubricVersionId).OrderBy(c => c.Ordinal).ToListAsync(ct);
        var scores = await db.Set<CompetencyScore>().AsNoTracking().Where(s => s.AssessmentId == assessmentId).ToListAsync(ct);
        var scoreIds = scores.Select(s => s.Id).ToList();
        var citations = await db.Set<ScoreCitation>().AsNoTracking()
            .Where(c => scoreIds.Contains(c.CompetencyScoreId)).ToListAsync(ct);
        var evidenceIds = citations.Select(c => c.EvidenceItemId).Distinct().ToList();
        var evidence = await db.Set<EvidenceItem>().AsNoTracking()
            .Where(e => evidenceIds.Contains(e.Id)).ToListAsync(ct);
        var deterministic = await db.Set<DeterministicResult>().AsNoTracking()
            .Where(d => d.AssessmentId == assessmentId).ToListAsync(ct);
        var brief = await db.Set<DecisionBrief>().AsNoTracking().SingleOrDefaultAsync(b => b.AssessmentId == assessmentId, ct);

        var problems = new List<string>();
        var rows = new List<ReportCompetency>();

        foreach (var c in competencies)
        {
            var score = scores.FirstOrDefault(s => s.CompetencyId == c.Id);
            if (score is null)
            {
                // Never left out: silence would read as "fine", which is a different claim from "nobody judged it".
                rows.Add(new ReportCompetency(c.Code, c.Name, ScoreOutcome.NotAssessed, null, 0, ScoreSource.Deterministic,
                    "Nobody has judged this yet.", []));
                continue;
            }

            var mine = citations.Where(x => x.CompetencyScoreId == score.Id).ToList();
            var cited = mine.Select(x =>
            {
                var item = evidence.FirstOrDefault(e => e.Id == x.EvidenceItemId);
                return new ReportCitation(x.EvidenceItemId, item?.Kind ?? "unavailable",
                    item?.Label ?? "This evidence is no longer available.", x.Locator, item is not null);
            }).ToList();

            if (score.Outcome == ScoreOutcome.Scored && cited.Count == 0)
            {
                problems.Add($"{c.Name}: a score of {score.Score} has no evidence behind it.");
            }
            if (cited.Any(x => !x.Available))
            {
                problems.Add($"{c.Name}: some of the evidence behind this score is no longer available.");
            }
            rows.Add(new ReportCompetency(c.Code, c.Name, score.Outcome, score.Score, score.Uncertainty, score.Source,
                score.Rationale, cited));
        }

        JsonElement? draft = null;
        if (brief?.DraftJson is { Length: > 2 } json)
        {
            try
            {
                draft = JsonDocument.Parse(json).RootElement.Clone();
            }
            catch (JsonException)
            {
                problems.Add("The drafted brief could not be read.");
            }
        }

        return new AssessmentReport(
            assessmentId,
            rubric.Key,
            deterministic.Select(d => new ReportFact(d.ScenarioKey, d.TestsPassed, d.TestsRun, d.EvidenceItemId)).ToList(),
            rows,
            draft,
            brief?.AiSuggestion,
            brief?.HumanDecision,
            brief?.HumanReason,
            problems);
    }
}
