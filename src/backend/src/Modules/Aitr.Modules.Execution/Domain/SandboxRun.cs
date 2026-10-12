using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Tenancy;

namespace Aitr.Modules.Execution.Domain;

/// <summary>
/// One sandbox run of a candidate's code (P05-03/04/09). Queued by the API, claimed and run by the sandbox worker, completed
/// only with a verified signed result. Files and output are candidate data: tenant-scoped (EF filter + RLS), never logged.
/// </summary>
internal sealed class SandboxRun : TenantOwnedEntity
{
    public Guid AssessmentId { get; set; }

    public Guid ItemId { get; set; }

    public string ScenarioId { get; set; } = string.Empty;

    public int ScenarioVersion { get; set; }

    public string Kind { get; set; } = string.Empty;

    /// <summary>JSON array of <see cref="SandboxFile"/>.</summary>
    public string FilesJson { get; set; } = "[]";

    public string SubmissionSha256 { get; set; } = string.Empty;

    /// <summary>JSON of <see cref="SandboxLimits"/>.</summary>
    public string LimitsJson { get; set; } = "{}";

    public string Status { get; set; } = SandboxRunStatus.Queued;

    public int Attempts { get; set; }

    public DateTimeOffset? LeaseUntil { get; set; }

    public string? ExitReason { get; set; }

    /// <summary>The exact signed result bytes (base64) as the worker sent them, kept as evidence.</summary>
    public string? ResultPayload { get; set; }

    public string? ResultSignature { get; set; }

    public string? ResultKeyId { get; set; }

    public string? Isolation { get; set; }

    public string? Output { get; set; }

    public bool Verified { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }
}
