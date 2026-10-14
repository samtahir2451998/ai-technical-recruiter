using Aitr.SharedKernel.Evidence;
using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.EvidenceScoring.Domain;

/// <summary>
/// P07-01: one piece of evidence. Append-only, and a <b>reference</b> — the content stays where it already lives
/// (the sandbox run, the interview item, the agent step, the session event) and is never copied here.
/// <para>
/// <see cref="Sha256"/> is what makes a report checkable later: a report written today can be verified against the
/// artifact tomorrow. If the hash no longer matches, the report says so rather than quietly showing something else.
/// </para>
/// </summary>
public sealed class EvidenceItem : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    /// <summary>The interview item this belongs to, when it belongs to one.</summary>
    public Guid? ItemId { get; init; }

    public required string Kind { get; init; }

    /// <summary>Which table the underlying row lives in, so a reader can go and look at it.</summary>
    public required string SourceTable { get; init; }

    public Guid SourceId { get; init; }

    /// <summary>SHA-256 of the artifact as it was when this evidence was indexed. Lower-case hex.</summary>
    public required string Sha256 { get; init; }

    /// <summary>
    /// A short, non-sensitive label a reviewer can read in a list ("4 of 4 tests passed", "approved a change to
    /// OrderService.cs"). Never candidate prose and never the artifact itself.
    /// </summary>
    public required string Label { get; init; }

    /// <summary>When the thing this evidence describes happened — not when it was indexed.</summary>
    public DateTimeOffset OccurredAt { get; init; }

    public DateTimeOffset IndexedAt { get; init; }
}

/// <summary>
/// P07-02: a rubric version. Immutable once an assessment has been scored with it, for the same reason scenario
/// versions are locked — change the anchors and past results stop being comparable. A new wording is a new version.
/// </summary>
public sealed class RubricVersion : TenantOwnedEntity
{
    public required string RubricId { get; init; }

    /// <summary>Rubric version number. Distinct from the row's concurrency token on the base entity.</summary>
    public int Number { get; init; }

    public required string Title { get; init; }

    /// <summary>Set the first time an assessment is scored with it; from then on nothing in it may change.</summary>
    public DateTimeOffset? LockedAt { get; set; }

    public string Key => $"{RubricId}@{Number}";
}

/// <summary>One thing being judged, with its 0..4 anchors and which kinds of evidence may support it.</summary>
public sealed class RubricCompetency : TenantOwnedEntity
{
    public Guid RubricVersionId { get; init; }

    public required string Code { get; init; }

    public required string Name { get; init; }

    /// <summary>What 0, 1, 2, 3 and 4 each mean for this competency, as JSON. Anchors are mandatory: a bare number is not a judgement.</summary>
    public required string AnchorsJson { get; init; }

    /// <summary>Evidence kinds that may support a score here, comma-separated (P07-02 competency mapping).</summary>
    public required string AllowedEvidenceKinds { get; init; }

    public int Ordinal { get; init; }

    public bool Allows(string evidenceKind) =>
        AllowedEvidenceKinds.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Contains(evidenceKind, StringComparer.Ordinal);
}

/// <summary>
/// P07-03: something that was computed, not judged — tests passed over tests run, from a signed sandbox result only.
/// Recomputable: if recomputing gives a different answer, that is a bug to surface, never a value to overwrite.
/// </summary>
public sealed class DeterministicResult : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    public Guid ItemId { get; init; }

    public required string ScenarioKey { get; init; }

    public int TestsPassed { get; init; }

    public int TestsRun { get; init; }

    /// <summary>The sandbox run this came from. The only admissible source.</summary>
    public Guid RunId { get; init; }

    /// <summary>The evidence row for that run, so a report cites rather than restates.</summary>
    public Guid EvidenceItemId { get; init; }

    public DateTimeOffset ComputedAt { get; init; }
}

/// <summary>
/// A judgement about one competency: a score, or an honest statement that there was nothing to judge.
/// <para>
/// P07-05: a judgement with no citation never reaches storage. <see cref="ScoreOutcome.NotAssessed"/> is a
/// first-class value, not a zero — it never contributes to an average and renders as hatched, not as a bad score.
/// </para>
/// </summary>
public sealed class CompetencyScore : TenantOwnedEntity
{
    public Guid AssessmentId { get; init; }

    public Guid CompetencyId { get; init; }

    public Guid RubricVersionId { get; init; }

    public required string Outcome { get; set; }

    /// <summary>0..4 when <see cref="Outcome"/> is Scored; null otherwise. Never a stand-in for "no evidence".</summary>
    public int? Score { get; set; }

    /// <summary>Plus or minus, in rubric points: how much the evidence actually pins this down.</summary>
    public int Uncertainty { get; set; }

    /// <summary>Who or what proposed it: a reviewer's user id, or null when the AI proposed it (P07-04).</summary>
    public Guid? ProposedByUserId { get; set; }

    public required string Source { get; set; }

    public string? Rationale { get; set; }
}

public static class ScoreOutcome
{
    public const string Scored = "Scored";

    /// <summary>No admissible evidence. Not a zero, and never averaged in (CLAUDE.md rule 7).</summary>
    public const string NotAssessed = "NOT_ASSESSED";

    /// <summary>Evidence exists and conflicts: a person has to look.</summary>
    public const string HumanReview = "HUMAN_REVIEW";

    public static bool IsKnown(string outcome) => outcome is Scored or NotAssessed or HumanReview;
}

public static class ScoreSource
{
    public const string Deterministic = "deterministic";

    /// <summary>Proposed by a model. Never a verdict, never final, always citing evidence (D17, D35).</summary>
    public const string AiSuggestion = "ai_suggestion";

    public const string Human = "human";
}

/// <summary>
/// The link that makes a score checkable: this judgement rests on these facts. A score with none of these is
/// refused (P07-05, UI_BLUEPRINT §9 "no score renders without at least one evidence citation").
/// </summary>
public sealed class ScoreCitation : TenantOwnedEntity
{
    public Guid CompetencyScoreId { get; init; }

    public Guid EvidenceItemId { get; init; }

    /// <summary>Optional pointer inside the artifact, e.g. a line range or a test name.</summary>
    public string? Locator { get; init; }
}
