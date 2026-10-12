using System.Text.Json;
using System.Text.Json.Serialization;

namespace Aitr.SharedKernel.Execution;

// Wire contracts between the API and the sandbox worker (docs/SANDBOX_SECURITY_CONTRACT.md,
// docs/contracts/sandbox-job.v1.schema.json, docs/contracts/sandbox-result.v1.schema.json).

public static class SandboxKinds
{
    public const string DotnetTest = "dotnet-test";
    public const string SqlPostgres = "sql-postgres";

    public static bool IsKnown(string kind) => kind is DotnetTest or SqlPostgres;
}

public static class SandboxExitReasons
{
    public const string Completed = "Completed";
    public const string BuildFailed = "BuildFailed";
    public const string TestsFailed = "TestsFailed";
    public const string Timeout = "Timeout";
    public const string MemoryLimit = "MemoryLimit";
    public const string OutputLimit = "OutputLimit";
    public const string ProcessLimit = "ProcessLimit";
    public const string ResultTampered = "ResultTampered";
    public const string SandboxUnavailable = "SandboxUnavailable";
    public const string InvalidSubmission = "InvalidSubmission";

    /// <summary>Outcomes that are not the candidate's doing: the coding task is NOT ASSESSED (never failed).</summary>
    public static bool IsNotAssessed(string reason) => reason is ResultTampered or SandboxUnavailable;
}

public static class SandboxIsolation
{
    public const string Gvisor = "gvisor";
    public const string MicroVm = "microvm";

    /// <summary>Plain container runtime: allowed on a developer laptop only, never for a real candidate.</summary>
    public const string RuncDevOnly = "runc-dev-only";
}

public static class SandboxTestOutcomes
{
    public const string Passed = "Passed";
    public const string Failed = "Failed";
    public const string NotRun = "NotRun";
}

public sealed record SandboxFile(string Path, string Content);

/// <summary>Per-run limits. Defaults approved by the owner 2026-10-12; a scenario may only tighten them.</summary>
public sealed record SandboxLimits(double Cpus, int MemoryMb, int Pids, int BuildSeconds, int TestSeconds, int OutputBytes)
{
    public static SandboxLimits Default { get; } = new(1, 1024, 256, 60, 60, 1024 * 1024);

    public bool WithinDefault() =>
        Cpus > 0 && Cpus <= Default.Cpus && MemoryMb >= 64 && MemoryMb <= Default.MemoryMb && Pids >= 16 && Pids <= Default.Pids &&
        BuildSeconds >= 1 && BuildSeconds <= Default.BuildSeconds && TestSeconds >= 1 && TestSeconds <= Default.TestSeconds &&
        OutputBytes >= 1024 && OutputBytes <= Default.OutputBytes;
}

/// <summary>sandbox-job.v1: what the worker runs. The worker picks the image from its own scenario catalog, never from the job.</summary>
public sealed record SandboxJob(
    string Contract,
    Guid JobId,
    Guid TenantId,
    Guid AssessmentId,
    Guid ItemId,
    string ScenarioId,
    int ScenarioVersion,
    string Kind,
    IReadOnlyList<SandboxFile> Files,
    string SubmissionSha256,
    SandboxLimits Limits)
{
    public const string Version1 = "sandbox-job.v1";
}

public sealed record SandboxFileHash(string Path, string Sha256);

public sealed record SandboxTestOutcome(string Name, string Outcome);

public sealed record SandboxDurations(long Build, long Test, long Total);

/// <summary>sandbox-result.v1: decided by the worker (trusted), never by code inside the run.</summary>
public sealed record SandboxResult(
    string Contract,
    Guid JobId,
    Guid TenantId,
    Guid AssessmentId,
    Guid ItemId,
    string ScenarioId,
    int ScenarioVersion,
    string ImageDigest,
    string Isolation,
    string SubmissionSha256,
    IReadOnlyList<SandboxFileHash> FileHashes,
    string ExitReason,
    IReadOnlyList<SandboxTestOutcome> Tests,
    SandboxDurations DurationsMs,
    string OutputSha256,
    bool OutputTruncated,
    DateTimeOffset FinishedAt)
{
    public const string Version1 = "sandbox-result.v1";
}

/// <summary>
/// What the worker posts back. <see cref="Payload"/> is the base64 of the exact result JSON bytes that were signed, so the API
/// verifies the very bytes the worker produced. <see cref="Output"/> (build/test text, size-capped) travels outside the signature;
/// its SHA-256 is inside the signed result.
/// </summary>
public sealed record SignedSandboxResult(string Payload, string Signature, string KeyId, string Output);

public static class SandboxJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.Never,
        WriteIndented = false,
    };
}
