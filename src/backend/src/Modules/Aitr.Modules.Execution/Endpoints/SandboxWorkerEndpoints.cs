using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aitr.Modules.Execution.Domain;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.Execution.Endpoints;

/// <summary>Sandbox settings (secrets via user secrets / environment, never git).</summary>
public sealed class SandboxOptions
{
    public const string Section = "Sandbox";

    /// <summary>SHA-256 (hex) of the worker's bearer token. Empty = worker endpoints switched off (404).</summary>
    public string WorkerTokenSha256 { get; set; } = string.Empty;

    /// <summary>Worker public keys (PEM, SubjectPublicKeyInfo) by key id. The API never holds the private key.</summary>
    public Dictionary<string, string> ResultKeys { get; init; } = [];

    /// <summary>Accept results from plain runc. Development only; real candidates need gVisor or a microVM.</summary>
    public bool AllowDevIsolation { get; set; }

    public int LeaseSeconds { get; set; } = 300;

    public int MaxAttempts { get; set; } = 3;
}

/// <summary>
/// Internal endpoints for the sandbox worker (contract §2). Outside /api: no cookies, no CORS, no browser access; bearer token only.
/// In production they must be reachable only from the worker's network.
/// </summary>
internal static partial class SandboxWorkerEndpoints
{
    public const string Prefix = "/internal/sandbox/v1";

    public static void Map(IEndpointRouteBuilder app)
    {
        var worker = app.MapGroup(Prefix).AllowAnonymous().AddEndpointFilter<WorkerTokenFilter>().ExcludeFromDescription();
        worker.MapPost("/claim", ClaimAsync);
        worker.MapPost("/runs/{runId:guid}/result", CompleteAsync);
    }

    private sealed record ClaimRow(Guid RunId, Guid TenantId);

    private static async Task<IResult> ClaimAsync(DbContext db, RequestContext context, IOptions<SandboxOptions> options, CancellationToken ct)
    {
        var o = options.Value;
        // SECURITY DEFINER function: picks the oldest queued (or lease-expired) run in any workspace and returns only its ids.
        var claimed = await db.Database
            .SqlQuery<ClaimRow>($"SELECT run_id AS \"RunId\", run_tenant_id AS \"TenantId\" FROM app.sandbox_claim({o.LeaseSeconds}, {o.MaxAttempts})")
            .ToListAsync(ct);
        if (claimed.Count == 0)
        {
            return Results.NoContent();
        }

        context.UseTenant(claimed[0].TenantId);
        var run = await db.Set<SandboxRun>().AsNoTracking().SingleAsync(r => r.Id == claimed[0].RunId, ct);
        return Results.Ok(new SandboxJob(SandboxJob.Version1, run.Id, run.TenantId, run.AssessmentId, run.ItemId, run.ScenarioId, run.ScenarioVersion,
            run.Kind, JsonSerializer.Deserialize<List<SandboxFile>>(run.FilesJson, SandboxJson.Options)!, run.SubmissionSha256,
            JsonSerializer.Deserialize<SandboxLimits>(run.LimitsJson, SandboxJson.Options)!));
    }

    private static async Task<IResult> CompleteAsync(Guid runId, SignedSandboxResult envelope, DbContext db, RequestContext context,
        IOptions<SandboxOptions> options, ILoggerFactory loggers, CancellationToken ct)
    {
        var o = options.Value;
        var result = Verify(envelope, o);
        if (result is null || result.JobId != runId)
        {
            LogRejected(loggers.CreateLogger(typeof(SandboxWorkerEndpoints)), runId);
            await db.Database.ExecuteSqlAsync($"SELECT app.sandbox_reject_result({runId})", ct);
            return Results.Problem("Result signature is not valid.", statusCode: StatusCodes.Status400BadRequest);
        }

        context.UseTenant(result.TenantId);
        var run = await db.Set<SandboxRun>().SingleOrDefaultAsync(r => r.Id == runId, ct);
        if (run is null || run.Status != SandboxRunStatus.Running)
        {
            return Results.Problem("This run is not waiting for a result.", statusCode: StatusCodes.Status409Conflict);
        }

        var matches = run.SubmissionSha256 == result.SubmissionSha256 && run.ItemId == result.ItemId && run.AssessmentId == result.AssessmentId &&
                      run.ScenarioId == result.ScenarioId && run.ScenarioVersion == result.ScenarioVersion;
        var isolationAllowed = result.Isolation is SandboxIsolation.Gvisor or SandboxIsolation.MicroVm ||
                               (result.Isolation == SandboxIsolation.RuncDevOnly && o.AllowDevIsolation);
        run.ResultPayload = envelope.Payload;
        run.ResultSignature = envelope.Signature;
        run.ResultKeyId = envelope.KeyId;
        run.Isolation = result.Isolation;
        var output = envelope.Output ?? string.Empty;
        run.Output = output.Length > SandboxLimits.Default.OutputBytes ? output[..SandboxLimits.Default.OutputBytes] : output;
        run.CompletedAt = result.FinishedAt;
        run.Verified = matches && isolationAllowed;
        run.ExitReason = matches ? result.ExitReason : SandboxExitReasons.ResultTampered;
        run.Status = run.Verified && !SandboxExitReasons.IsNotAssessed(run.ExitReason) ? SandboxRunStatus.Completed : SandboxRunStatus.NotAssessed;
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    private static SandboxResult? Verify(SignedSandboxResult envelope, SandboxOptions o)
    {
        if (envelope is null || !o.ResultKeys.TryGetValue(envelope.KeyId ?? string.Empty, out var pem))
        {
            return null;
        }
        using var key = ECDsa.Create();
        key.ImportFromPem(pem);
        return SandboxResultSigning.Verify(envelope, key);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sandbox result for run {RunId} rejected (signature, key or job mismatch); run marked NOT ASSESSED.")]
    private static partial void LogRejected(ILogger logger, Guid runId);
}

/// <summary>Bearer token check in constant time. Endpoints answer 404 while no token is configured.</summary>
internal sealed class WorkerTokenFilter(IOptions<SandboxOptions> options) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(next);
        var expected = options.Value.WorkerTokenSha256.Trim().ToLowerInvariant();
        if (expected.Length != 64)
        {
            return Results.NotFound();
        }

        var header = context.HttpContext.Request.Headers.Authorization.ToString();
        var token = header.StartsWith("Bearer ", StringComparison.Ordinal) ? header["Bearer ".Length..].Trim() : string.Empty;
        var actual = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
        if (token.Length == 0 || !CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(actual), Encoding.ASCII.GetBytes(expected)))
        {
            return Results.Unauthorized();
        }
        return await next(context);
    }
}
