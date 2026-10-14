using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.EvidenceScoring.Domain;

/// <summary>
/// P07-11 — the Hiring Assistant's draft for one candidate, and the human decision that follows it.
/// <para>
/// The two are deliberately separate columns. <see cref="AiSuggestion"/> is what a model proposed and never changes
/// anyone's status by itself; <see cref="HumanDecision"/> is what a named person decided, with a reason. A brief with
/// a suggestion and no decision means nobody has decided yet — not that the AI decided (D17, D35).
/// </para>
/// </summary>
public sealed class DecisionBrief : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    public Guid RubricVersionId { get; init; }

    /// <summary>The drafted brief: strengths, gaps, not-assessed areas and questions to ask next, as JSON.</summary>
    public required string DraftJson { get; set; }

    /// <summary>"Advance", "Hold" or "Do not advance" — a suggestion for a person to accept or reject.</summary>
    public string? AiSuggestion { get; set; }

    public string? AiSuggestionReason { get; set; }

    /// <summary>High, Medium or Low: how much the scores behind the suggestion actually pin it down.</summary>
    public string? AiConfidence { get; set; }

    public string? HumanDecision { get; set; }

    /// <summary>Why the person decided what they did. Required — a decision without a reason is not reviewable.</summary>
    public string? HumanReason { get; set; }

    public Guid? DecidedByUserId { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }

    public DateTimeOffset DraftedAt { get; set; }
}

public static class BriefOutcome
{
    public const string Advance = "Advance";
    public const string Hold = "Hold";
    public const string DoNotAdvance = "Do not advance";

    public static bool IsKnown(string value) => value is Advance or Hold or DoNotAdvance;
}

/// <summary>
/// P07-08 — a candidate's own words about their result: a correction, or a request for another look.
/// <para>
/// It is never answered automatically. Nothing here changes a score; it reaches a person, who responds. A candidate
/// who disagrees must be able to say so and be heard by a human.
/// </para>
/// </summary>
public sealed class CandidateAppeal : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    /// <summary>What the candidate says is wrong or missing. Their words, kept as written.</summary>
    public required string Message { get; init; }

    public string Status { get; set; } = AppealStatus.Open;

    /// <summary>The reviewer's reply. Required to close an appeal: closing one in silence is not an answer.</summary>
    public string? Response { get; set; }

    public Guid? AnsweredByUserId { get; set; }

    public DateTimeOffset? AnsweredAt { get; set; }

    public DateTimeOffset RaisedAt { get; init; }
}

public static class AppealStatus
{
    public const string Open = "Open";

    /// <summary>Looked at and answered. Whether or not anything changed, the candidate gets a reply.</summary>
    public const string Answered = "Answered";

    public static bool IsKnown(string value) => value is Open or Answered;
}

/// <summary>
/// P07-07/P07-13 — a human's judgement on one competency, kept alongside the AI's rather than replacing it silently.
/// Append-only: the history of who thought what, and why, is the point.
/// </summary>
public sealed class ReviewerJudgement : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    public Guid CompetencyId { get; init; }

    public Guid ReviewerUserId { get; init; }

    public required string Outcome { get; init; }

    public int? Score { get; init; }

    /// <summary>Why. Required for every judgement, and especially for one that overrides another.</summary>
    public required string Rationale { get; init; }

    /// <summary>
    /// P07-13: a blind second opinion is formed without seeing the first. Recorded so a reviewer reading two
    /// judgements knows whether they were independent.
    /// </summary>
    public bool WasBlind { get; init; }

    public DateTimeOffset JudgedAt { get; init; }
}
