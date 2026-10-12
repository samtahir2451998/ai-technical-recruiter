namespace Aitr.SharedKernel.Execution;

/// <summary>A candidate's code for one assessment item, to be run in the sandbox. Tenant comes from the current request context.</summary>
public sealed record SandboxSubmission(Guid AssessmentId, Guid ItemId, string ScenarioId, int ScenarioVersion, string Kind,
    IReadOnlyList<SandboxFile> Files, SandboxLimits? Limits = null);

/// <summary>Accepted (queued or already queued with the same files) or rejected with a plain-language reason.</summary>
public sealed record SandboxSubmitOutcome(Guid? RunId, string? Rejection, string? SubmissionSha256)
{
    public bool Accepted => RunId is not null;
}

/// <summary>What the rest of the app may see about a run. <see cref="Verified"/> = signature checked and isolation allowed.</summary>
public sealed record SandboxRunView(Guid RunId, Guid ItemId, string Status, string? ExitReason, bool Verified, string SubmissionSha256,
    SandboxResult? Result, string? Output);

public static class SandboxRunStatus
{
    public const string Queued = "Queued";
    public const string Running = "Running";
    public const string Completed = "Completed";

    /// <summary>The sandbox could not produce a trustworthy result: NOT ASSESSED, never a fail.</summary>
    public const string NotAssessed = "NotAssessed";
}

/// <summary>Queue candidate code for the sandbox and read the verified outcome (Execution module).</summary>
public interface ISandboxRuns
{
    Task<SandboxSubmitOutcome> SubmitAsync(SandboxSubmission submission, CancellationToken cancellationToken = default);

    Task<SandboxRunView?> GetAsync(Guid runId, CancellationToken cancellationToken = default);
}
