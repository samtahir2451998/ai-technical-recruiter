using System.Text;
using System.Text.Json;
using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.SharedKernel.Ai;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <summary>One pass's answer, before it has been checked against the evidence it claims to have used.</summary>
internal sealed record ScoringPass(string Outcome, int? Score, int Uncertainty, string Rationale, IReadOnlyList<Guid> Citations);

/// <summary>
/// P07-04/P07-06 — asks the model to propose a rubric score, twice, and refuses to turn disagreement into an average.
/// <para>
/// Three things keep this honest. The model never sees an evidence id: it is given a numbered list and cites numbers,
/// so it cannot invent a reference — anything outside the list is dropped. A proposal that ends up citing nothing is
/// downgraded to NOT_ASSESSED rather than stored as a confident score. And when two passes disagree by more than a
/// point, the answer is HUMAN_REVIEW: averaging two guesses would manufacture a confidence neither pass had.
/// </para>
/// </summary>
internal sealed class AiScorer(DbContext db, IAiGateway gateway)
{
    private const string PromptId = "scoring.competency";

    /// <summary>Scores further apart than this are a disagreement, not noise.</summary>
    public const int DisagreementPoints = 1;

    /// <summary>
    /// Proposes a score for one competency. Returns null when the model is unavailable or produced nothing usable —
    /// the caller writes nothing rather than guessing, and the competency stays unscored for a human to pick up.
    /// </summary>
    public async Task<ProposedScore?> ProposeAsync(Guid assessmentId, RubricCompetency competency, CancellationToken ct = default)
    {
        var evidence = await AdmissibleAsync(assessmentId, competency, ct);
        if (evidence.Count == 0)
        {
            // Nothing this competency may look at. Say so plainly instead of asking the model to invent something.
            return new ProposedScore(competency.Id, ScoreOutcome.NotAssessed, null, 0, ScoreSource.AiSuggestion, null,
                "There was no evidence of this kind in the assessment.", []);
        }

        var variables = Variables(competency, evidence);
        var first = await RunAsync(variables, evidence, ct);
        if (first is null)
        {
            return null;
        }
        var second = await RunAsync(variables, evidence, ct);
        if (second is null)
        {
            return null;
        }

        return Reconcile(competency, first, second);
    }

    /// <summary>
    /// P07-06: two passes, compared rather than merged. Agreement raises confidence; disagreement is reported as
    /// something for a person to settle.
    /// </summary>
    private static ProposedScore Reconcile(RubricCompetency competency, ScoringPass a, ScoringPass b)
    {
        ProposedScore Build(string outcome, int? score, int uncertainty, string rationale, IReadOnlyList<Guid> citations) =>
            new(competency.Id, outcome, score, uncertainty, ScoreSource.AiSuggestion, null, rationale,
                citations.Distinct().Select(id => (id, (string?)null)).ToList());

        if (a.Outcome != ScoreOutcome.Scored || b.Outcome != ScoreOutcome.Scored)
        {
            // If either pass would not commit to a number, the honest answer is the one that did not.
            var reluctant = a.Outcome != ScoreOutcome.Scored ? a : b;
            return Build(reluctant.Outcome, null, 0, reluctant.Rationale, reluctant.Citations);
        }

        var gap = Math.Abs(a.Score!.Value - b.Score!.Value);
        if (gap > DisagreementPoints)
        {
            return Build(ScoreOutcome.HumanReview, null, 0,
                $"Two passes over the same evidence disagreed ({a.Score} and {b.Score}). A person should decide. " +
                $"First: {a.Rationale} Second: {b.Rationale}",
                [.. a.Citations, .. b.Citations]);
        }

        // Close enough to be one answer. The spread between the passes widens the uncertainty rather than vanishing.
        var agreed = a.Score.Value <= b.Score.Value ? a : b;
        return Build(ScoreOutcome.Scored, agreed.Score, Math.Max(Math.Max(a.Uncertainty, b.Uncertainty), gap),
            agreed.Rationale, [.. a.Citations, .. b.Citations]);
    }

    private async Task<ScoringPass?> RunAsync(Dictionary<string, string> variables, List<EvidenceItem> evidence,
        CancellationToken ct)
    {
        var result = await gateway.RunPromptAsync(PromptId, variables, ct);
        if (result.Outcome != AiOutcome.Ok || result.Output is not { } output)
        {
            return null;
        }
        if (Text(output, "outcome") is not { } outcome || !ScoreOutcome.IsKnown(outcome))
        {
            return null;
        }
        var rationale = Text(output, "rationale") ?? "";
        if (rationale.Length == 0)
        {
            return null;
        }

        // The model cites numbers from the list it was shown. Anything else never existed as far as we are concerned.
        var cited = new List<Guid>();
        if (output.TryGetProperty("citations", out var citations) && citations.ValueKind == JsonValueKind.Array)
        {
            foreach (var c in citations.EnumerateArray())
            {
                if (c.TryGetInt32(out var number) && number >= 1 && number <= evidence.Count)
                {
                    cited.Add(evidence[number - 1].Id);
                }
            }
        }

        var score = output.TryGetProperty("score", out var s) && s.ValueKind == JsonValueKind.Number ? s.GetInt32() : (int?)null;
        var uncertainty = output.TryGetProperty("uncertainty", out var u) && u.ValueKind == JsonValueKind.Number
            ? Math.Clamp(u.GetInt32(), 0, 4) : 1;

        if (outcome == ScoreOutcome.Scored && (score is null or < 0 or > 4 || cited.Count == 0))
        {
            // A score that cites nothing real is not a score. Downgrading is honest; storing it would not be.
            return new ScoringPass(ScoreOutcome.NotAssessed, null, 0,
                "The assistant could not point at evidence for this skill.", []);
        }
        return new ScoringPass(outcome, outcome == ScoreOutcome.Scored ? score : null, uncertainty, rationale, cited);
    }

    private Task<List<EvidenceItem>> AdmissibleAsync(Guid assessmentId, RubricCompetency competency, CancellationToken ct)
    {
        var kinds = competency.AllowedEvidenceKinds
            .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        return db.Set<EvidenceItem>().AsNoTracking()
            .Where(e => e.AssessmentId == assessmentId && kinds.Contains(e.Kind))
            .OrderBy(e => e.OccurredAt)
            .Take(40) // enough to judge from; more would crowd the real evidence out of the prompt
            .ToListAsync(ct);
    }

    private static Dictionary<string, string> Variables(RubricCompetency competency, List<EvidenceItem> evidence)
    {
        var list = new StringBuilder();
        for (var i = 0; i < evidence.Count; i++)
        {
            list.Append(i + 1).Append(". [").Append(evidence[i].Kind).Append("] ").Append(evidence[i].Label).Append('\n');
        }
        return new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["competency"] = competency.Name,
            ["anchors"] = Anchors(competency.AnchorsJson),
            ["evidence"] = list.ToString().TrimEnd(),
        };
    }

    private static string Anchors(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var sb = new StringBuilder();
            foreach (var p in doc.RootElement.EnumerateObject().OrderBy(p => p.Name, StringComparer.Ordinal))
            {
                sb.Append(p.Name).Append(" = ").Append(p.Value.GetString()).Append('\n');
            }
            return sb.ToString().TrimEnd();
        }
        catch (JsonException)
        {
            return "(anchors unavailable)";
        }
    }

    private static string? Text(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
}
