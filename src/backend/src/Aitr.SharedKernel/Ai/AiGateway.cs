using System.Text.Json;

namespace Aitr.SharedKernel.Ai;

/// <summary>
/// Calls the internal AI service (ADR-0004) to run a registered, versioned, code-guarded prompt. Implemented by the host;
/// modules never talk to a model directly, so the model can be swapped (D36) without changing callers.
/// </summary>
public interface IAiGateway
{
    Task<AiPromptResult> RunPromptAsync(string promptId, IReadOnlyDictionary<string, string> variables, CancellationToken cancellationToken = default);

    /// <summary>Asks the AI service to load the model now (e.g. when an interview starts). Never throws; returns readiness.</summary>
    Task<bool> WarmUpAsync(CancellationToken cancellationToken = default);

    /// <summary>P04-06: speech to text. The audio is passed through in memory and never stored. <paramref name="hint"/> is the
    /// role and question being answered, so technical words (async, PostgreSQL…) are recognised; it is never logged.</summary>
    Task<SpeechResult> TranscribeAsync(byte[] audio, string contentType, string? language, string? hint = null, CancellationToken cancellationToken = default);
}

public enum SpeechOutcome
{
    Ok,

    /// <summary>The recording could not be understood (empty, too noisy, unreadable).</summary>
    Unclear,

    /// <summary>Speech-to-text is down or not configured: the candidate types instead.</summary>
    Unavailable,
}

/// <summary>Transcript with reliability: when <see cref="LowConfidence"/> the candidate is asked to check the text.</summary>
public sealed record SpeechResult(SpeechOutcome Outcome, string Text, double Confidence, bool LowConfidence, string? Language, double DurationSeconds)
{
    public static SpeechResult Failed(SpeechOutcome outcome) => new(outcome, string.Empty, 0, true, null, 0);
}

public enum AiOutcome
{
    /// <summary>Valid, guard-checked output.</summary>
    Ok,

    /// <summary>The model could not produce an acceptable answer after bounded retries: record NOT_ASSESSED, never guess.</summary>
    InvalidOutput,

    /// <summary>The AI service or model is down or too slow: pause, do not penalise the candidate.</summary>
    Unavailable,
}

/// <summary>Provenance of one AI call (P03-07) — metadata only, never prompt or output text.</summary>
public sealed record AiInvocation(
    string InvocationId,
    string? PromptId,
    int? PromptVersion,
    string? PromptHash,
    string InputHash,
    string? ModelName,
    string? ModelDigest,
    int Attempts,
    string Outcome,
    int? InputTokens,
    int? OutputTokens,
    int LatencyMs);

public sealed record AiPromptResult(AiOutcome Outcome, JsonElement? Output, AiInvocation? Invocation);
