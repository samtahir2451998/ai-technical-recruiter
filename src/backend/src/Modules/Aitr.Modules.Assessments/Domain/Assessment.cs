using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.Assessments.Domain;

/// <summary>
/// P04-01: one assessment per invitation. The stages run in a fixed order (Stage 1 → 2 → 3 → Completed) and never go back.
/// All state lives on the server, so a closed laptop or lost connection resumes exactly where the candidate left off (P04-10).
/// </summary>
public sealed class AssessmentSession : TenantOwnedEntity
{
    public Guid InvitationId { get; init; }

    public Guid CandidateId { get; init; }

    public string State { get; set; } = SessionState.Stage1;

    /// <summary>Copied from the invitation at start, so later edits never change a running assessment.</summary>
    public required string RoleTitle { get; init; }

    public required string ContentVersion { get; init; }

    /// <summary>For the Interview Agent's greeting ("Hi Bilal…"); copied at start.</summary>
    public string? CandidateName { get; init; }

    public string? CompanyName { get; init; }

    public DateTimeOffset StartedAt { get; init; }

    public DateTimeOffset? Stage2StartedAt { get; set; }

    /// <summary>Server-side deadline for the timed stage. Extended by any time the system itself was paused.</summary>
    public DateTimeOffset? Stage2DeadlineAt { get; set; }

    /// <summary>Set when the AI service is unavailable: the clock stops and the candidate is not penalised.</summary>
    public DateTimeOffset? SystemPausedAt { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }

    /// <summary>D15: one credit is consumed when the real assessment starts (the ledger arrives with billing, P09-05).</summary>
    public DateTimeOffset CreditConsumedAt { get; init; }
}

public static class SessionState
{
    public const string Stage1 = "Stage1";
    public const string Stage2 = "Stage2";
    public const string Stage3 = "Stage3";
    public const string Completed = "Completed";

    public static int StageNumber(string state) => state switch { Stage1 => 1, Stage2 => 2, Stage3 => 3, _ => 0 };
}

/// <summary>One question and the candidate's answer. Only one item is open at a time.</summary>
public sealed class InterviewItem : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public int Stage { get; init; }

    /// <summary>Order inside the whole assessment (unique per session).</summary>
    public int Ordinal { get; init; }

    public required string Kind { get; init; }

    public string Status { get; set; } = ItemStatus.Waiting;

    /// <summary>Fixed question key from the content pack, or null for AI questions.</summary>
    public string? ContentKey { get; init; }

    public string? Question { get; set; }

    /// <summary>For AI questions: the code lines (Stage 3) or claim (Stage 1) the question is about.</summary>
    public string? About { get; set; }

    /// <summary>"promptId@version" that produced the question.</summary>
    public string? PromptRef { get; set; }

    public string? InvocationId { get; set; }

    /// <summary>Stage 3: the Stage 2 answer this follow-up asks about.</summary>
    public Guid? SourceItemId { get; init; }

    public string? Answer { get; set; }

    public string? Draft { get; set; }

    public DateTimeOffset? DraftSavedAt { get; set; }

    public DateTimeOffset? OpenedAt { get; set; }

    public DateTimeOffset? AnsweredAt { get; set; }

    /// <summary>Plain-language reason for Skipped / TimedOut / NotAssessed.</summary>
    public string? Note { get; set; }

    public bool IsPending => Status is ItemStatus.Waiting or ItemStatus.Generating or ItemStatus.Open;
}

public static class ItemKind
{
    public const string Fixed = "Fixed";
    /// <summary>Stage 1 conversation: the Interview Agent's next question, reacting to the latest answer.</summary>
    public const string Conversation = "Conversation";
    public const string CodeFollowUp = "CodeFollowUp";
}

public static class ItemStatus
{
    /// <summary>Not shown yet.</summary>
    public const string Waiting = "Waiting";

    /// <summary>The Interview Agent is writing this question.</summary>
    public const string Generating = "Generating";

    public const string Open = "Open";
    public const string Answered = "Answered";
    public const string Skipped = "Skipped";
    public const string TimedOut = "TimedOut";

    /// <summary>The AI could not produce an acceptable question (guards refused it): recorded, never guessed (CLAUDE.md rule 7).</summary>
    public const string NotAssessed = "NotAssessed";
}

/// <summary>Stage 1 claim, quoted from the candidate's own words. Always "Unverified" until evidence supports it (Phase 7).</summary>
public sealed class CandidateClaim : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public required string Claim { get; init; }

    public required string Quote { get; init; }

    public required string Skill { get; init; }

    public string Status { get; set; } = "Unverified";
}

/// <summary>
/// #138 Integrity Agent hooks: what happened during the assessment (focus lost/returned, paste size). Append-only.
/// Used to target own-code follow-ups; never to fail anyone (D28). No video, no keystrokes, no pasted text stored.
/// </summary>
public sealed class SessionEvent : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid? ItemId { get; init; }

    public required string Kind { get; init; }

    public int Value { get; init; }

    public DateTimeOffset OccurredAt { get; init; }
}

public static class SessionEventKind
{
    public const string FocusLost = "focus_lost";
    public const string FocusReturned = "focus_returned";
    public const string Paste = "paste";

    /// <summary>
    /// P06-10: the camera stopped sending a picture (covered, switched off, or permission withdrawn). Presence only —
    /// no video is sent, stored or looked at, and there is no face recognition or emotion analysis (ADR-0007, D28).
    /// </summary>
    public const string CameraLost = "camera_lost";

    public const string CameraReturned = "camera_returned";

    public static bool IsValid(string kind) => kind is FocusLost or FocusReturned or Paste or CameraLost or CameraReturned;
}

/// <summary>P03-07 provenance stored with the session: which model and prompt produced each AI output. Metadata only. Append-only.</summary>
public sealed class ModelInvocation : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid? ItemId { get; init; }

    public required string ExternalId { get; init; }

    public string? PromptId { get; init; }

    public int? PromptVersion { get; init; }

    public string? PromptHash { get; init; }

    public string? InputHash { get; init; }

    public string? ModelName { get; init; }

    public string? ModelDigest { get; init; }

    public int Attempts { get; init; }

    public required string Outcome { get; init; }

    public int? InputTokens { get; init; }

    public int? OutputTokens { get; init; }

    public int LatencyMs { get; init; }

    public DateTimeOffset OccurredAt { get; init; }
}

/// <summary>Phase 5 coding task: the candidate's latest saved files (editable files only, JSON). One row per coding item.</summary>
public sealed class CodingWorkspace : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid ItemId { get; init; }

    public string FilesJson { get; set; } = "[]";

    public DateTimeOffset SavedAt { get; set; }
}

/// <summary>A sandbox run the candidate started for a coding item (Run tests), or the final run when the task was submitted or time ran out.</summary>
public sealed class CodingRun : TenantOwnedEntity
{
    public Guid SessionId { get; init; }

    public Guid ItemId { get; init; }

    /// <summary>The Execution module's sandbox run (same files → same run).</summary>
    public Guid RunId { get; init; }

    public DateTimeOffset RequestedAt { get; init; }

    public bool IsFinal { get; set; }
}
