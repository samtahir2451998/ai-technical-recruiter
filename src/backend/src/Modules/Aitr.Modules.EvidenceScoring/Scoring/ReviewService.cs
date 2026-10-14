using Aitr.Modules.EvidenceScoring.Domain;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <summary>
/// P07-07/P07-08/P07-13 — what people do with the scores: judge a competency themselves, give a second opinion
/// without seeing the first, and answer a candidate who says the result is wrong.
/// </summary>
internal sealed class ReviewService(DbContext db, ScoreWriter writer, TimeProvider clock)
{
    /// <summary>
    /// Records a reviewer's own judgement and makes it the current score.
    /// <para>
    /// A reason is always required, including when agreeing: "I agree because the tests cover the edge case" is
    /// reviewable, a bare 3 is not. The judgement is kept as its own row, so a later reader can see who thought what
    /// rather than only the last word.
    /// </para>
    /// </summary>
    public async Task<string?> JudgeAsync(Guid assessmentId, Guid competencyId, Guid reviewerUserId, string outcome, int? score,
        string rationale, IReadOnlyList<(Guid EvidenceItemId, string? Locator)> citations, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rationale))
        {
            return "Say why. A score without a reason cannot be reviewed later.";
        }
        var refusal = await writer.WriteAsync(assessmentId, new ProposedScore(
            competencyId, outcome, score, 0, ScoreSource.Human, reviewerUserId, rationale.Trim(), citations), ct);
        if (refusal is not null)
        {
            return refusal;
        }

        var blind = !await db.Set<ReviewerJudgement>()
            .AnyAsync(j => j.AssessmentId == assessmentId && j.CompetencyId == competencyId, ct);
        var existing = await db.Set<ReviewerJudgement>().SingleOrDefaultAsync(
            j => j.AssessmentId == assessmentId && j.CompetencyId == competencyId && j.ReviewerUserId == reviewerUserId, ct);
        if (existing is not null)
        {
            // The same reviewer changing their mind replaces their own judgement; it never touches anyone else's.
            db.Remove(existing);
        }
        db.Add(new ReviewerJudgement
        {
            AssessmentId = assessmentId,
            CompetencyId = competencyId,
            ReviewerUserId = reviewerUserId,
            Outcome = outcome,
            Score = score,
            Rationale = rationale.Trim(),
            WasBlind = blind && existing is null,
            JudgedAt = clock.GetUtcNow(),
        });
        return null;
    }

    /// <summary>
    /// P07-13: what a second reviewer may see before forming their own view — the evidence, never the first opinion.
    /// Showing them the first score first is how two independent opinions quietly become one.
    /// </summary>
    public async Task<IReadOnlyList<ReviewerJudgement>> JudgementsAsync(Guid assessmentId, Guid competencyId, Guid? askingUserId,
        bool blindMode, CancellationToken ct = default)
    {
        var all = await db.Set<ReviewerJudgement>().AsNoTracking()
            .Where(j => j.AssessmentId == assessmentId && j.CompetencyId == competencyId)
            .OrderBy(j => j.JudgedAt).ToListAsync(ct);
        if (!blindMode)
        {
            return all;
        }
        return all.Where(j => j.ReviewerUserId == askingUserId).ToList();
    }

    /// <summary>Two reviewers reached different answers: say so rather than averaging them into a number neither gave.</summary>
    public static bool Disagree(IReadOnlyList<ReviewerJudgement> judgements) =>
        judgements.Count > 1 && (judgements.Select(j => j.Outcome).Distinct().Count() > 1
                                 || judgements.Where(j => j.Score is not null).Select(j => j.Score!.Value).DefaultIfEmpty().Max()
                                 - judgements.Where(j => j.Score is not null).Select(j => j.Score!.Value).DefaultIfEmpty().Min() > 1);

    /// <summary>P07-08: the candidate says something is wrong. It is recorded and waits for a person — nothing automatic happens.</summary>
    public async Task<string?> RaiseAppealAsync(Guid assessmentId, string message, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(message))
        {
            return "Tell us what you think is wrong.";
        }
        if (await db.Set<CandidateAppeal>().AnyAsync(a => a.AssessmentId == assessmentId && a.Status == AppealStatus.Open, ct))
        {
            return "You already have a request open. We will reply to that one.";
        }
        db.Add(new CandidateAppeal
        {
            AssessmentId = assessmentId,
            Message = message.Trim(),
            Status = AppealStatus.Open,
            RaisedAt = clock.GetUtcNow(),
        });
        return null;
    }

    /// <summary>
    /// Answers an appeal. A reply is required to close one: closing in silence is not an answer, and the candidate is
    /// entitled to hear back whether or not anything changed.
    /// </summary>
    public async Task<string?> AnswerAppealAsync(Guid appealId, Guid reviewerUserId, string response, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(response))
        {
            return "Write a reply before closing this.";
        }
        var appeal = await db.Set<CandidateAppeal>().SingleOrDefaultAsync(a => a.Id == appealId, ct);
        if (appeal is null)
        {
            return "That request no longer exists.";
        }
        if (appeal.Status != AppealStatus.Open)
        {
            return "That request has already been answered.";
        }
        appeal.Status = AppealStatus.Answered;
        appeal.Response = response.Trim();
        appeal.AnsweredByUserId = reviewerUserId;
        appeal.AnsweredAt = clock.GetUtcNow();
        return null;
    }
}
