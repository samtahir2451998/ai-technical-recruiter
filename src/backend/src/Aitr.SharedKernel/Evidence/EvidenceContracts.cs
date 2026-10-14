using System.Security.Cryptography;
using System.Text;

namespace Aitr.SharedKernel.Evidence;

/// <summary>
/// What a piece of evidence is. Competency mapping (P07-02) uses these to decide what may support what, so a score
/// for SQL correctness cannot be justified by a focus-lost event.
/// </summary>
public static class EvidenceKinds
{
    /// <summary>A signed sandbox run: which tests passed, against which file hashes. Deterministic.</summary>
    public const string TestRun = "test_run";

    /// <summary>The code the candidate submitted for a coding task.</summary>
    public const string Submission = "submission";

    /// <summary>A question and the candidate's answer.</summary>
    public const string InterviewAnswer = "interview_answer";

    /// <summary>A claim made in stage 1, unverified unless corroborated.</summary>
    public const string Claim = "claim";

    /// <summary>An agent suggestion and what the candidate did with it (ADR-0016).</summary>
    public const string AgentDecision = "agent_decision";

    /// <summary>An integrity signal. Evidence a person reads, never a reason to reject anyone (D28).</summary>
    public const string IntegritySignal = "integrity_signal";

    public static bool IsKnown(string kind) =>
        kind is TestRun or Submission or InterviewAnswer or Claim or AgentDecision or IntegritySignal;
}

/// <summary>SHA-256 of an artifact, lower-case hex. The same function everywhere, so hashes compare across modules.</summary>
public static class Hashing
{
    public static string Of(string content) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(content)));
}

/// <summary>
/// P07-01: something that happened, offered for indexing. The content stays where it is — this carries only a
/// reference, a hash and a short label, so evidence is never a second copy of candidate data that has to be
/// retained, exported and deleted separately.
/// </summary>
/// <param name="Sha256">Hash of the artifact as it is now, lower-case hex. Lets a report be checked later.</param>
/// <param name="Label">Short, non-sensitive, readable in a list. Never candidate prose.</param>
public sealed record EvidenceCandidate(
    string Kind,
    string SourceTable,
    Guid SourceId,
    Guid? ItemId,
    string Sha256,
    string Label,
    DateTimeOffset OccurredAt);

/// <summary>
/// P07-03: the countable part of one coding task. <paramref name="Trustworthy"/> is false for a run that was never
/// signed, is still going, or came back NOT_ASSESSED — those produce no score at all rather than a score with an
/// asterisk.
/// </summary>
public sealed record RunFacts(
    Guid ItemId,
    Guid RunId,
    string ScenarioKey,
    int TestsPassed,
    int TestsRun,
    bool Trustworthy);

/// <summary>
/// Collects what an assessment produced, so the evidence module never reaches into another module's tables.
/// Implemented by the module that owns the data (Assessments).
/// </summary>
public interface IEvidenceSource
{
    Task<IReadOnlyList<EvidenceCandidate>> CollectAsync(Guid assessmentId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<RunFacts>> RunFactsAsync(Guid assessmentId, CancellationToken cancellationToken = default);
}
