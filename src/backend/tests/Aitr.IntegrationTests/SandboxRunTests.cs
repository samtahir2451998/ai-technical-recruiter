using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Aitr.Api.Persistence;
using Aitr.Infrastructure.Persistence;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.Execution;
using Aitr.Modules.Execution.Endpoints;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Aitr.IntegrationTests;

/// <summary>P05-03/09/10 API side: queue, worker token, signed results, isolation rule, tenant scope, lease expiry → NOT ASSESSED.</summary>
[Collection(PostgresTestGroup.Name)]
public sealed class SandboxRunTests(PostgresFixture postgres) : IDisposable
{
    private const string KeyId = "k1";
    private readonly string _token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly ECDsa _key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
    private static readonly SandboxFile[] Files = [new("src/Calc/Calculator.cs", "class C {}")];

    public void Dispose() => _key.Dispose();

    private DatabaseApiFactory Factory(string cs, bool allowDevIsolation = false, int maxAttempts = 3) => new(cs)
    {
        TestServices = s => s.PostConfigure<SandboxOptions>(o =>
        {
            o.WorkerTokenSha256 = SandboxHashing.Sha256Hex(_token);
            o.ResultKeys[KeyId] = _key.ExportSubjectPublicKeyInfoPem();
            o.AllowDevIsolation = allowDevIsolation;
            o.MaxAttempts = maxAttempts;
        }),
    };

    private HttpClient Worker(DatabaseApiFactory factory, string? token = null)
    {
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token ?? _token);
        return client;
    }

    /// <summary>Like the API: EF tenant filter plus the connection settings that PostgreSQL RLS reads.</summary>
    private static AitrDbContext AppContext(string cs, Guid tenant)
    {
        var request = new RequestContext();
        request.UseTenant(tenant);
        return new AitrDbContext(new DbContextOptionsBuilder<AitrDbContext>().UseNpgsql(cs).AddInterceptors(new TenantSessionInterceptor(request, request)).Options,
            AitrModel.Sources, request);
    }

    private static async Task<SandboxSubmitOutcome> SubmitAsync(string cs, Guid tenant, IReadOnlyList<SandboxFile>? files = null, Guid? itemId = null)
    {
        await using var db = AppContext(cs, tenant);
        return await new SandboxRunService(db, new FixedTenantContext(tenant))
            .SubmitAsync(new SandboxSubmission(Guid.NewGuid(), itemId ?? Guid.NewGuid(), "fixture-dotnet-sum", 1, SandboxKinds.DotnetTest, files ?? Files));
    }

    private static async Task<SandboxRunView?> GetAsync(string cs, Guid tenant, Guid runId)
    {
        await using var db = AppContext(cs, tenant);
        return await new SandboxRunService(db, new FixedTenantContext(tenant)).GetAsync(runId);
    }

    private static async Task<SandboxJob> ClaimAsync(HttpClient worker)
    {
        var response = await worker.PostAsync("/internal/sandbox/v1/claim", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SandboxJob>(SandboxJson.Options))!;
    }

    private static SandboxResult ResultFor(SandboxJob job, string exitReason = SandboxExitReasons.Completed, string isolation = SandboxIsolation.Gvisor) =>
        new(SandboxResult.Version1, job.JobId, job.TenantId, job.AssessmentId, job.ItemId, job.ScenarioId, job.ScenarioVersion, "sha256:" + new string('a', 64),
            isolation, job.SubmissionSha256, SandboxHashing.FileHashes(job.Files), exitReason, [new SandboxTestOutcome("T1", SandboxTestOutcomes.Passed)],
            new SandboxDurations(1, 1, 2), SandboxHashing.Sha256Hex("ok"), false, DateTimeOffset.UtcNow);

    private static Task<HttpResponseMessage> PostResultAsync(HttpClient worker, Guid runId, SignedSandboxResult envelope) =>
        worker.PostAsJsonAsync($"/internal/sandbox/v1/runs/{runId}/result", envelope, SandboxJson.Options);

    /// <summary>RLS does not apply to superusers: run as a throwaway least-privilege role shaped like aitr_app.</summary>
    private static async Task<(string ConnectionString, Func<Task> Drop)> AppRoleAsync(string cs)
    {
        var role = "sbx_probe_" + Guid.NewGuid().ToString("N")[..8];
        var password = Guid.NewGuid().ToString("N");
        await using (var admin = new NpgsqlConnection(cs))
        {
            await admin.OpenAsync();
            await using var setup = new NpgsqlCommand(
                $"CREATE ROLE {role} LOGIN PASSWORD '{password}' NOSUPERUSER; GRANT USAGE ON SCHEMA app TO {role}; " +
                $"GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA app TO {role}; " +
                $"GRANT EXECUTE ON FUNCTION app.sandbox_claim(integer, integer), app.sandbox_reject_result(uuid), app.current_tenant_id(), app.current_user_id() TO {role};", admin);
            await setup.ExecuteNonQueryAsync();
        }
        async Task Drop()
        {
            NpgsqlConnection.ClearAllPools();
            await using var admin = new NpgsqlConnection(cs);
            await admin.OpenAsync();
            await using var drop = new NpgsqlCommand($"DROP OWNED BY {role}; DROP ROLE {role};", admin);
            await drop.ExecuteNonQueryAsync();
        }
        return (new NpgsqlConnectionStringBuilder(cs) { Username = role, Password = password }.ConnectionString, Drop);
    }

    [Fact]
    public async Task Run_flows_from_submit_to_a_verified_result_once()
    {
        var (cs, drop) = await AppRoleAsync(await postgres.CreateMigratedDatabaseAsync());
        try
        {
            await FlowAsync(cs);
        }
        finally
        {
            await drop();
        }
    }

    private async Task FlowAsync(string cs)
    {
        var tenant = Guid.NewGuid();
        var submitted = await SubmitAsync(cs, tenant);
        Assert.True(submitted.Accepted);
        Assert.Equal(submitted.RunId, (await SubmitAsync(cs, tenant, itemId: (await GetAsync(cs, tenant, submitted.RunId!.Value))!.ItemId)).RunId);

        using var factory = Factory(cs);
        using var worker = Worker(factory);
        var job = await ClaimAsync(worker);
        Assert.Equal(submitted.RunId, job.JobId);
        Assert.Equal(tenant, job.TenantId);
        Assert.Equal(SandboxHashing.SubmissionSha256(Files), job.SubmissionSha256);
        Assert.Equal(HttpStatusCode.NoContent, (await worker.PostAsync("/internal/sandbox/v1/claim", null)).StatusCode);

        var ok = await PostResultAsync(worker, job.JobId, SandboxResultSigning.Sign(ResultFor(job), "ok", _key, KeyId));
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        var view = await GetAsync(cs, tenant, job.JobId);
        Assert.Equal(SandboxRunStatus.Completed, view!.Status);
        Assert.True(view.Verified);
        Assert.Equal(SandboxExitReasons.Completed, view.Result!.ExitReason);

        // Replaying the same result is refused; another workspace cannot see the run.
        Assert.Equal(HttpStatusCode.Conflict, (await PostResultAsync(worker, job.JobId, SandboxResultSigning.Sign(ResultFor(job), "ok", _key, KeyId))).StatusCode);
        Assert.Null(await GetAsync(cs, Guid.NewGuid(), job.JobId));
    }

    [Fact]
    public async Task Worker_endpoints_need_the_worker_token_and_are_off_without_one()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        using var factory = Factory(cs);
        using var wrong = Worker(factory, "not-the-token");
        Assert.Equal(HttpStatusCode.Unauthorized, (await wrong.PostAsync("/internal/sandbox/v1/claim", null)).StatusCode);
        using var none = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        Assert.Equal(HttpStatusCode.Unauthorized, (await none.PostAsync("/internal/sandbox/v1/claim", null)).StatusCode);

        // No token configured (also overrides a developer's user secrets) → the worker endpoints do not exist.
        using var unconfigured = new DatabaseApiFactory(cs) { TestServices = s => s.PostConfigure<SandboxOptions>(o => o.WorkerTokenSha256 = string.Empty) };
        using var any = Worker(unconfigured);
        Assert.Equal(HttpStatusCode.NotFound, (await any.PostAsync("/internal/sandbox/v1/claim", null)).StatusCode);
    }

    [Fact]
    public async Task Forged_mismatched_or_dev_isolation_results_are_not_assessed()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var tenant = Guid.NewGuid();
        using var factory = Factory(cs);
        using var worker = Worker(factory);
        using var stranger = ECDsa.Create(ECCurve.NamedCurves.nistP256);

        await SubmitAsync(cs, tenant);
        var forgedJob = await ClaimAsync(worker);
        var forged = await PostResultAsync(worker, forgedJob.JobId, SandboxResultSigning.Sign(ResultFor(forgedJob), "ok", stranger, KeyId));
        Assert.Equal(HttpStatusCode.BadRequest, forged.StatusCode);
        var forgedView = await GetAsync(cs, tenant, forgedJob.JobId);
        Assert.Equal((SandboxRunStatus.NotAssessed, SandboxExitReasons.ResultTampered, false), (forgedView!.Status, forgedView.ExitReason, forgedView.Verified));

        await SubmitAsync(cs, tenant);
        var otherFilesJob = await ClaimAsync(worker);
        var mismatched = ResultFor(otherFilesJob) with { SubmissionSha256 = new string('0', 64) };
        Assert.Equal(HttpStatusCode.NoContent, (await PostResultAsync(worker, otherFilesJob.JobId, SandboxResultSigning.Sign(mismatched, "ok", _key, KeyId))).StatusCode);
        Assert.Equal(SandboxExitReasons.ResultTampered, (await GetAsync(cs, tenant, otherFilesJob.JobId))!.ExitReason);

        await SubmitAsync(cs, tenant);
        var devJob = await ClaimAsync(worker);
        var dev = ResultFor(devJob, isolation: SandboxIsolation.RuncDevOnly);
        Assert.Equal(HttpStatusCode.NoContent, (await PostResultAsync(worker, devJob.JobId, SandboxResultSigning.Sign(dev, "ok", _key, KeyId))).StatusCode);
        var devView = await GetAsync(cs, tenant, devJob.JobId);
        Assert.Equal((SandboxRunStatus.NotAssessed, false), (devView!.Status, devView.Verified));
    }

    [Fact]
    public async Task Unsafe_files_are_refused_and_a_run_that_keeps_timing_out_is_not_assessed()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var tenant = Guid.NewGuid();
        var refused = await SubmitAsync(cs, tenant, [new SandboxFile("../escape.cs", "x")]);
        Assert.False(refused.Accepted);
        Assert.NotNull(refused.Rejection);

        var run = (await SubmitAsync(cs, tenant)).RunId!.Value;
        using var factory = Factory(cs, maxAttempts: 1);
        using var worker = Worker(factory);
        await ClaimAsync(worker);
        await using (var db = PostgresFixture.CreateContext(cs))
        {
            await db.Database.ExecuteSqlAsync($"UPDATE app.sandbox_runs SET lease_until = now() - interval '1 minute' WHERE id = {run}");
        }
        Assert.Equal(HttpStatusCode.NoContent, (await worker.PostAsync("/internal/sandbox/v1/claim", null)).StatusCode);
        var view = await GetAsync(cs, tenant, run);
        Assert.Equal((SandboxRunStatus.NotAssessed, SandboxExitReasons.SandboxUnavailable), (view!.Status, view.ExitReason));
    }
}
