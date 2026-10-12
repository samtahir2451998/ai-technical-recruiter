using System.Text.Json;
using Aitr.Modules.Execution.Domain;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Execution;

/// <summary>Queues candidate code for the sandbox (rules + fingerprint first) and reads verified outcomes. Tenant = current request.</summary>
internal sealed class SandboxRunService(DbContext db, ITenantContext tenant) : ISandboxRuns
{
    public async Task<SandboxSubmitOutcome> SubmitAsync(SandboxSubmission submission, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(submission);
        var tenantId = tenant.TenantId ?? throw new TenantIsolationException("A sandbox run needs a workspace.");
        if (SandboxSubmissionRules.Validate(submission.Files, submission.Kind) is { } problem)
        {
            return new SandboxSubmitOutcome(null, problem, null);
        }
        var limits = submission.Limits ?? SandboxLimits.Default;
        if (!limits.WithinDefault())
        {
            return new SandboxSubmitOutcome(null, "Run limits may only be tighter than the approved defaults.", null);
        }

        var sha = SandboxHashing.SubmissionSha256(submission.Files);
        if (await FindAsync(submission.ItemId, sha, cancellationToken) is { } existing)
        {
            return new SandboxSubmitOutcome(existing, null, sha);
        }

        var run = new SandboxRun
        {
            TenantId = tenantId,
            AssessmentId = submission.AssessmentId,
            ItemId = submission.ItemId,
            ScenarioId = submission.ScenarioId,
            ScenarioVersion = submission.ScenarioVersion,
            Kind = submission.Kind,
            FilesJson = JsonSerializer.Serialize(submission.Files, SandboxJson.Options),
            LimitsJson = JsonSerializer.Serialize(limits, SandboxJson.Options),
            SubmissionSha256 = sha,
        };
        db.Add(run);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return new SandboxSubmitOutcome(run.Id, null, sha);
        }
        catch (DbUpdateException)
        {
            // Same files submitted twice at once: the unique index keeps one run. Any other failure is rethrown.
            db.Entry(run).State = EntityState.Detached;
            if (await FindAsync(submission.ItemId, sha, cancellationToken) is not { } winner)
            {
                throw;
            }
            return new SandboxSubmitOutcome(winner, null, sha);
        }
    }

    public async Task<SandboxRunView?> GetAsync(Guid runId, CancellationToken cancellationToken = default)
    {
        var run = await db.Set<SandboxRun>().AsNoTracking().SingleOrDefaultAsync(r => r.Id == runId, cancellationToken);
        if (run is null)
        {
            return null;
        }
        var result = run.Verified && run.ResultPayload is not null
            ? JsonSerializer.Deserialize<SandboxResult>(Convert.FromBase64String(run.ResultPayload), SandboxJson.Options)
            : null;
        return new SandboxRunView(run.Id, run.ItemId, run.Status, run.ExitReason, run.Verified, run.SubmissionSha256, result, run.Output);
    }

    private Task<Guid?> FindAsync(Guid itemId, string sha, CancellationToken cancellationToken) =>
        db.Set<SandboxRun>().Where(r => r.ItemId == itemId && r.SubmissionSha256 == sha).Select(r => (Guid?)r.Id).SingleOrDefaultAsync(cancellationToken);
}
