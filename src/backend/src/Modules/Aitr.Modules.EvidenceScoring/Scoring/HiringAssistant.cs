using System.Text;
using System.Text.Json;
using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.SharedKernel.Ai;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <summary>
/// P07-11 — drafts the Decision Brief and records what a person decided afterwards.
/// <para>
/// The assistant proposes; a named person decides. Those are two separate columns on the brief and two separate
/// actions here, so "nobody has decided yet" can never be mistaken for "the AI decided" (D17, D35). Scoring the
/// candidate is not this class's job: it reads scores that already passed the citation gate.
/// </para>
/// </summary>
internal sealed class HiringAssistant(DbContext db, IAiGateway gateway, TimeProvider clock)
{
    private const string PromptId = "scoring.decision_brief";

    /// <summary>
    /// Drafts the brief from the scores as they stand. Returns null when the model is unavailable or unusable — a
    /// missing draft is fine, because a human can read the scores and decide without one.
    /// </summary>
    public async Task<DecisionBrief?> DraftAsync(Guid assessmentId, Guid rubricVersionId, string roleTitle, CancellationToken ct = default)
    {
        var competencies = await db.Set<RubricCompetency>().AsNoTracking()
            .Where(c => c.RubricVersionId == rubricVersionId).OrderBy(c => c.Ordinal).ToListAsync(ct);
        var scores = await db.Set<CompetencyScore>().AsNoTracking()
            .Where(s => s.AssessmentId == assessmentId).ToListAsync(ct);
        if (competencies.Count == 0)
        {
            return null;
        }

        var lines = new StringBuilder();
        foreach (var c in competencies)
        {
            var score = scores.FirstOrDefault(s => s.CompetencyId == c.Id);
            lines.Append(c.Name).Append(": ");
            lines.Append(score is null ? ScoreOutcome.NotAssessed : score.Outcome switch
            {
                ScoreOutcome.Scored => $"{score.Score} of 4 (give or take {score.Uncertainty})",
                _ => score.Outcome,
            });
            if (score?.Rationale is { Length: > 0 } why)
            {
                lines.Append(" — ").Append(why);
            }
            lines.Append('\n');
        }

        var result = await gateway.RunPromptAsync(PromptId, new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["role"] = roleTitle,
            ["scores"] = lines.ToString().TrimEnd(),
        }, ct);
        if (result.Outcome != AiOutcome.Ok || result.Output is not { } output)
        {
            return null;
        }

        var suggestion = Text(output, "suggestion");
        if (suggestion is not null && !BriefOutcome.IsKnown(suggestion))
        {
            suggestion = null; // an unrecognised suggestion is no suggestion, not a new kind of one
        }

        var brief = await db.Set<DecisionBrief>().SingleOrDefaultAsync(b => b.AssessmentId == assessmentId, ct);
        if (brief is null)
        {
            brief = new DecisionBrief { AssessmentId = assessmentId, RubricVersionId = rubricVersionId, DraftJson = "{}" };
            db.Add(brief);
        }
        else if (brief.HumanDecision is not null)
        {
            // Someone has already decided. Redrafting the notes under a recorded decision would quietly change what
            // that person appeared to have read.
            return brief;
        }
        brief.DraftJson = output.GetRawText();
        brief.AiSuggestion = suggestion;
        brief.AiSuggestionReason = Text(output, "suggestion_reason");
        brief.AiConfidence = Text(output, "confidence");
        brief.DraftedAt = clock.GetUtcNow();
        return brief;
    }

    /// <summary>
    /// P07-07: records what a person decided. A reason is required — a decision nobody can explain is not reviewable,
    /// and this is the row an appeal or an audit will land on.
    /// </summary>
    public async Task<string?> DecideAsync(Guid assessmentId, Guid userId, string decision, string reason, CancellationToken ct = default)
    {
        if (!BriefOutcome.IsKnown(decision))
        {
            return "Choose Advance, Hold or Do not advance.";
        }
        if (string.IsNullOrWhiteSpace(reason))
        {
            return "Give a reason for the decision.";
        }
        var brief = await db.Set<DecisionBrief>().SingleOrDefaultAsync(b => b.AssessmentId == assessmentId, ct);
        if (brief is null)
        {
            return "There is nothing to decide on yet.";
        }
        brief.HumanDecision = decision;
        brief.HumanReason = reason.Trim();
        brief.DecidedByUserId = userId;
        brief.DecidedAt = clock.GetUtcNow();
        return null;
    }

    private static string? Text(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
}
