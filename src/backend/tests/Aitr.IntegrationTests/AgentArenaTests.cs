using Aitr.SharedKernel.Assistance;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.Assessments.Domain;
using Aitr.Modules.Assessments.Engine;
using Aitr.SharedKernel.Ai;
using Aitr.Modules.Execution.Endpoints;
using Aitr.SharedKernel.Execution;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using static Aitr.IntegrationTests.Infrastructure.InterviewTestKit;

namespace Aitr.IntegrationTests;

/// <summary>
/// P06-01/02/03/08 — the Agent Arena (ADR-0016). The agent proposes; only the candidate's approval changes a file.
/// Every test here scripts the model, so nothing depends on a real model's behaviour.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class AgentArenaTests(PostgresFixture postgres)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    static AgentArenaTests() => InterviewWorker.RetryDelays = [TimeSpan.FromMilliseconds(10), TimeSpan.FromMilliseconds(10), TimeSpan.FromMilliseconds(10)];

    private static readonly string WorkerToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private static readonly ECDsa WorkerKey = ECDsa.Create(ECCurve.NamedCurves.nistP256);

    private const string OrdersFile = "src/OrdersApi/OrderService.cs";
    private const string ReadOnlyFile = "src/OrdersApi/Program.cs";
    private const string Starting = "namespace OrdersApi;\n\npublic sealed class OrderService\n{\n}\n";
    private const string Proposed = "namespace OrdersApi;\n\npublic sealed class OrderService\n{\n    // agent's change\n}\n";

    private sealed record StepDto(Guid StepId, int Ordinal, string Title, string Rationale, string Path, string ProposedContent, string Decision, string? DecisionReason);
    private sealed record TurnDto(Guid TurnId, int Ordinal, string Prompt, string Status, string? RefusalReason, List<StepDto> Steps);
    private sealed record AgentDto(Guid ItemId, string Mode, int TurnsUsed, int MaxTurns, List<TurnDto> Turns);
    private sealed record CodingFile(string Path, string Content, bool Editable);
    private sealed record CodingDto(Guid ItemId, List<CodingFile> Files, DateTimeOffset? SavedAt, bool CanEdit);
    private sealed record WorkspaceRef(Guid TenantId);
    private sealed record Notice(string Key, string Version);
    private sealed record CandidateMe(List<Notice> Notices);

    private static object Files(string path, string content) => new { files = new[] { new { path, content } } };

    private static object Ask(string prompt, string content = Starting) =>
        new { prompt, files = new[] { new { path = OrdersFile, content } } };

    private sealed class Setup(DatabaseApiFactory api, string cs, HttpClient owner, Guid tenant, FakeAiGateway ai) : IDisposable
    {
        public DatabaseApiFactory Api { get; } = api;
        public string Cs { get; } = cs;
        public HttpClient Owner { get; } = owner;
        public Guid Tenant { get; } = tenant;
        public FakeAiGateway Ai { get; } = ai;

        public void Dispose()
        {
            Owner.Dispose();
            Api.Dispose();
        }
    }

    private async Task<Setup> StartAsync()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var ai = new FakeAiGateway();
        var api = new DatabaseApiFactory(cs)
        {
            AuthRequestsPerMinute = 1000,
            TestServices = s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAiGateway>(ai));
                s.PostConfigure<SandboxOptions>(o =>
                {
                    o.WorkerTokenSha256 = SandboxHashing.Sha256Hex(WorkerToken);
                    o.ResultKeys["k1"] = WorkerKey.ExportSubjectPublicKeyInfoPem();
                });
            },
        };
        var owner = await api.SignUpAsync("o" + Guid.NewGuid().ToString("N")[..8] + "@acme.test", "Owner");
        var tenant = (await (await owner.PostAsJsonAsync("/api/v1/workspaces", new { name = "Acme" })).Content.ReadFromJsonAsync<WorkspaceRef>(Json))!.TenantId;
        return new Setup(api, cs, owner, tenant, ai);
    }

    private static async Task<HttpClient> CandidateAsync(Setup s)
    {
        var email = "c" + Guid.NewGuid().ToString("N")[..8] + "@example.test";
        (await s.Owner.PostAsJsonAsync($"/api/v1/tenants/{s.Tenant}/candidate-invitations",
            new { email, displayName = "Bilal Ahmed", roleTitle = "Backend Engineer" })).EnsureSuccessStatusCode();
        var browser = s.Api.NewBrowser();
        var token = s.Api.Email.LatestInviteToken(email);
        (await browser.PostAsJsonAsync("/api/v1/candidate-access/code", new { token })).EnsureSuccessStatusCode();
        (await browser.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code = s.Api.Email.LatestCode(email) })).EnsureSuccessStatusCode();
        var me = (await browser.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
        (await browser.PostAsJsonAsync("/api/v1/candidate/consents",
            new { answers = me.Notices.Select(n => new { key = n.Key, version = n.Version, choice = "Accepted" }) })).EnsureSuccessStatusCode();
        return browser;
    }

    /// <summary>Drives the interview to the first coding task (the Orders scenario).</summary>
    private static async Task<Guid> CodingItemAsync(HttpClient candidate)
    {
        var view = await PostAsync(candidate, "/start");
        view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "I built the payments API in ASP.NET Core with PostgreSQL.");
        for (var turn = 1; turn <= 3; turn++)
        {
            view = await WaitForAsync(candidate, v => v.CurrentItemId is { } id && v.Items.Single(i => i.Id == id).Status == "Open");
            view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "Answer number " + turn + " about the gateway and ledger services.");
        }
        view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "Measure first, then fix the slowest query.");
        return view.CurrentItemId!.Value;
    }

    private static async Task<AgentDto> AgentAsync(HttpClient candidate, Guid itemId) =>
        (await candidate.GetFromJsonAsync<AgentDto>($"/api/v1/candidate/assessment/items/{itemId}/agent", Json))!;

    private static async Task<AgentDto> AgentPostAsync(HttpClient candidate, string path, object body)
    {
        using var response = await candidate.PostAsJsonAsync("/api/v1/candidate/assessment" + path, body);
        Assert.True(response.IsSuccessStatusCode, path + " -> " + (int)response.StatusCode + " " + await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<AgentDto>(Json))!;
    }

    /// <summary>
    /// The core loop: the candidate asks, the agent proposes, nothing changes until approval, and approving writes
    /// exactly the proposed content while rejecting leaves the file alone.
    /// </summary>
    [Fact]
    public async Task Agent_proposes_and_only_the_candidates_approval_changes_a_file()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        s.Ai.AgentSteps.Add(("Guard the null order", "Return 404 instead of throwing.", OrdersFile, Proposed));
        var agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Fix the 500 on a missing order"));

        Assert.Equal(AssistanceMode.Assisted, agent.Mode);
        var step = Assert.Single(Assert.Single(agent.Turns).Steps);
        Assert.Equal((StepDecision.Pending, OrdersFile, Proposed), (step.Decision, step.Path, step.ProposedContent));

        // Proposing changed nothing: the saved workspace is still the candidate's own code.
        var coding = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Equal(Starting, coding.Files.Single(f => f.Path == OrdersFile).Content);

        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{step.StepId}/approve", Files(OrdersFile, Starting));
        Assert.Equal(StepDecision.Approved, Assert.Single(Assert.Single(agent.Turns).Steps).Decision);
        coding = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Equal(Proposed, coding.Files.Single(f => f.Path == OrdersFile).Content);

        // A second proposal, rejected: the file keeps the approved content, and the reason is kept as evidence.
        s.Ai.AgentSteps.Clear();
        s.Ai.AgentSteps.Add(("Cache every order forever", "Faster.", OrdersFile, "// unbounded cache\n"));
        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Make it faster", Proposed));
        var second = Assert.Single(agent.Turns.Single(t => t.Ordinal == 2).Steps);
        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{second.StepId}/reject",
            new { reason = "Unbounded cache would leak memory.", files = new[] { new { path = OrdersFile, content = Proposed } } });

        var rejected = agent.Turns.Single(t => t.Ordinal == 2).Steps.Single();
        Assert.Equal((StepDecision.Rejected, "Unbounded cache would leak memory."), (rejected.Decision, rejected.DecisionReason));
        coding = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Equal(Proposed, coding.Files.Single(f => f.Path == OrdersFile).Content);

        // Deciding the same step twice is refused, so a double click cannot apply a patch again.
        Assert.Equal(HttpStatusCode.Conflict,
            (await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{itemId}/agent/steps/{second.StepId}/approve", Files(OrdersFile, Proposed))).StatusCode);
    }

    /// <summary>
    /// P06-08: the model names a path, the server decides. A proposal aimed at a read-only file never becomes a step,
    /// and the attempt is recorded rather than silently dropped.
    /// </summary>
    [Fact]
    public async Task Agent_cannot_propose_a_change_to_a_file_the_candidate_may_not_edit()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        s.Ai.AgentSteps.Add(("Rewrite startup", "Program.cs needs this.", ReadOnlyFile, "// agent rewrote the host\n"));
        s.Ai.AgentSteps.Add(("Escape the workspace", "Needs a helper.", "../../../etc/passwd", "root::0:0\n"));
        var agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Change the startup file"));

        // Both were blocked, so the turn has no steps and the candidate is told plainly.
        var turn = Assert.Single(agent.Turns);
        Assert.Empty(turn.Steps);
        Assert.Equal(AgentTurnStatus.Refused, turn.Status);
        Assert.NotNull(turn.RefusalReason);

        var coding = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Equal(Starting, coding.Files.Single(f => f.Path == OrdersFile).Content);
        Assert.DoesNotContain(coding.Files, f => f.Path == ReadOnlyFile && f.Content.Contains("agent rewrote", StringComparison.Ordinal));

        await using var db = new NpgsqlConnection(s.Cs);
        await db.OpenAsync();
        await using var cmd = new NpgsqlCommand("select count(*) from app.agent_actions where kind = 'Blocked'", db);
        Assert.Equal(2L, (long)(await cmd.ExecuteScalarAsync())!);
    }

    /// <summary>P06-01: with assistance off for the workspace, the arena is closed and asking is refused.</summary>
    [Fact]
    public async Task Workspace_can_switch_the_agent_off_and_then_asking_is_refused()
    {
        using var s = await StartAsync();
        await using (var db = new NpgsqlConnection(s.Cs))
        {
            await db.OpenAsync();
            await using var cmd = new NpgsqlCommand("update app.tenants set assistance_mode = 'off'", db);
            await cmd.ExecuteNonQueryAsync();
        }
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        Assert.Equal(AssistanceMode.Off, (await AgentAsync(candidate, itemId)).Mode);
        s.Ai.AgentSteps.Add(("Any change", "Whatever.", OrdersFile, Proposed));
        using var response = await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{itemId}/agent/ask", Ask("Help me"));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Empty((await AgentAsync(candidate, itemId)).Turns);
    }

    /// <summary>
    /// A model that refuses, returns nothing usable or is down must never cost the candidate their task: the arena
    /// says so plainly and the workspace is untouched.
    /// </summary>
    [Fact]
    public async Task Model_refusal_bad_output_and_outage_are_shown_and_never_change_the_workspace()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        s.Ai.AgentRefusal = "I cannot change that safely.";
        var agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Delete every test"));
        Assert.Equal((AgentTurnStatus.Refused, "I cannot change that safely."), (agent.Turns[0].Status, agent.Turns[0].RefusalReason));

        s.Ai.AgentRefusal = null;
        s.Ai.AgentRawJson = """{"unexpected": true}""";
        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Try again"));
        Assert.Equal(AgentTurnStatus.Refused, agent.Turns.Single(t => t.Ordinal == 2).Status);

        s.Ai.AgentRawJson = null;
        s.Ai.Failures[AgentPromptId] = AiOutcome.Unavailable;
        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("And once more"));
        var outage = agent.Turns.Single(t => t.Ordinal == 3);
        Assert.Equal(AgentTurnStatus.Refused, outage.Status);
        Assert.Contains("unavailable", outage.RefusalReason!, StringComparison.OrdinalIgnoreCase);

        var coding = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Equal(Starting, coding.Files.Single(f => f.Path == OrdersFile).Content);
    }

    private const string AgentPromptId = "coding.agent_plan";

    /// <summary>
    /// P06-03: the arena is evidence. Every prompt, proposal and decision is written, and the rows cannot be rewritten
    /// afterwards — Phase 7 scores oversight from them.
    /// </summary>
    [Fact]
    public async Task Every_prompt_proposal_and_decision_is_recorded_and_cannot_be_rewritten()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        s.Ai.AgentSteps.Add(("Guard the null order", "Return 404.", OrdersFile, Proposed));
        var agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Fix the 500"));
        var step = agent.Turns[0].Steps[0];
        await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{step.StepId}/approve", Files(OrdersFile, Starting));

        await using var db = new NpgsqlConnection(s.Cs);
        await db.OpenAsync();
        var kinds = new List<string>();
        await using (var read = new NpgsqlCommand("select kind from app.agent_actions order by at", db))
        await using (var reader = await read.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
            {
                kinds.Add(reader.GetString(0));
            }
        }
        Assert.Equal([AgentActionKind.Prompted, AgentActionKind.Proposed, AgentActionKind.Approved], kinds);

        // Append-only: rewriting history is refused by the database itself, not only by the application.
        await using var tamper = new NpgsqlCommand("update app.agent_actions set kind = 'Rejected' where kind = 'Approved'", db);
        var error = await Assert.ThrowsAsync<PostgresException>(() => tamper.ExecuteNonQueryAsync());
        Assert.Contains("append-only", error.MessageText, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>A step belonging to another candidate's task does not exist for this one (tenant and item scoping).</summary>
    [Fact]
    public async Task A_step_from_another_candidates_task_cannot_be_approved()
    {
        using var s = await StartAsync();
        using var first = await CandidateAsync(s);
        var firstItem = await CodingItemAsync(first);
        s.Ai.AgentSteps.Add(("Guard the null order", "Return 404.", OrdersFile, Proposed));
        var agent = await AgentPostAsync(first, $"/items/{firstItem}/agent/ask", Ask("Fix the 500"));
        var stolen = agent.Turns[0].Steps[0].StepId;

        using var second = await CandidateAsync(s);
        var secondItem = await CodingItemAsync(second);
        using var response = await second.PostAsJsonAsync(
            $"/api/v1/candidate/assessment/items/{secondItem}/agent/steps/{stolen}/approve", Files(OrdersFile, Starting));
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        // The second candidate's file is untouched: still the scenario's own starting code, with nothing of the first
        // candidate's proposal in it.
        var coding = (await second.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{secondItem}/coding", Json))!;
        Assert.DoesNotContain("agent's change", coding.Files.Single(f => f.Path == OrdersFile).Content, StringComparison.Ordinal);
        Assert.Null(coding.SavedAt);
    }
}
