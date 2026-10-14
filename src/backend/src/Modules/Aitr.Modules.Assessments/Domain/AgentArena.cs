using Aitr.SharedKernel.Tenancy;
using Aitr.SharedKernel.Assistance;

namespace Aitr.Modules.Assessments.Domain;

/// <summary>One agent turn for a coding item: the candidate's prompt and the plan the model came back with.</summary>
public sealed class AgentTurn : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid ItemId { get; init; }

    /// <summary>What the candidate asked for. Candidate content: never logged, never used for training.</summary>
    public required string Prompt { get; init; }

    /// <summary>Turn number within the item, starting at 1.</summary>
    public int Ordinal { get; init; }

    public string Status { get; set; } = AgentTurnStatus.Planned;

    /// <summary>Set when the model refused or produced nothing usable; shown to the candidate as-is.</summary>
    public string? RefusalReason { get; set; }

    /// <summary>Set once the AI service answers (the call reports which prompt version actually ran).</summary>
    public required string PromptVersion { get; set; }

    /// <summary>Set once the AI service answers; "unknown" when it did not report a model.</summary>
    public required string Model { get; set; }

    public int InputTokens { get; set; }

    public int OutputTokens { get; set; }

    public DateTimeOffset RequestedAt { get; init; }

    public DateTimeOffset? CompletedAt { get; set; }
}

public static class AgentTurnStatus
{
    public const string Planned = "Planned";

    /// <summary>The model refused, timed out or returned output that failed validation. Never counted against the candidate.</summary>
    public const string Refused = "Refused";
}

/// <summary>
/// One proposed step in a plan. Nothing here reaches the workspace until the candidate approves it
/// (ADR-0016 §1): the agent proposes, a person decides.
/// </summary>
public sealed class AgentStep : TenantOwnedEntity
{
    public Guid TurnId { get; init; }

    public Guid SessionId { get; init; }

    public Guid ItemId { get; init; }

    public int Ordinal { get; init; }

    public required string Title { get; init; }

    public required string Rationale { get; init; }

    /// <summary>The single editable file this step would change. Re-validated against the scenario before applying.</summary>
    public required string Path { get; init; }

    /// <summary>The file content this step proposes. Applied only on approval.</summary>
    public required string ProposedContent { get; init; }

    /// <summary>SHA-256 of <see cref="ProposedContent"/>, so Phase 7 can cite a step without re-reading it.</summary>
    public required string ContentHash { get; init; }

    /// <summary>
    /// P06-05: set on steps that are deliberately defective. Never sent to the candidate; used after the
    /// fact to score whether the defect was caught.
    /// </summary>
    public string? PlantedDefect { get; init; }

    public string Decision { get; set; } = StepDecision.Pending;

    /// <summary>The candidate's one-line reason when they reject a step. Candidate content.</summary>
    public string? DecisionReason { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }
}

public static class StepDecision
{
    public const string Pending = "Pending";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";

    /// <summary>The task moved on (submitted or timed out) before the candidate decided.</summary>
    public const string Expired = "Expired";
}

/// <summary>
/// P06-03: append-only record of everything that happened in the arena — prompts, proposals, decisions,
/// manual edits after a proposal, refusals and blocked patches. Phase 7 scores oversight from these rows,
/// so nothing may update or delete them.
/// </summary>
public sealed class AgentAction : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid ItemId { get; init; }

    public Guid? TurnId { get; init; }

    public Guid? StepId { get; init; }

    public required string Kind { get; init; }

    /// <summary>Short, non-sensitive detail (file path, refusal category, defect id). Never candidate prose.</summary>
    public string? Detail { get; init; }

    public DateTimeOffset At { get; init; }
}

public static class AgentActionKind
{
    public const string Prompted = "Prompted";
    public const string Proposed = "Proposed";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";

    /// <summary>The candidate changed a file by hand after the agent had proposed something for it.</summary>
    public const string EditedAfterProposal = "EditedAfterProposal";

    public const string Refused = "Refused";

    /// <summary>A proposal was refused by the server (bad path, read-only file, oversized patch). P06-08.</summary>
    public const string Blocked = "Blocked";

    /// <summary>P06-06: the oversight summary written when the task was submitted. Counts only, no candidate prose.</summary>
    public const string Summarised = "Summarised";

    /// <summary>P06-07: the brief gained a requirement partway through the task.</summary>
    public const string RequirementChanged = "RequirementChanged";
}
