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
    /// <summary>The Orders scenario's expected tests, as its manifest declares them.</summary>
    private static readonly string[] OrdersTests =
    [
        "BlackBox.OrdersApiTests.Total_without_discount_is_the_sum_of_the_lines",
        "BlackBox.OrdersApiTests.Total_applies_the_percentage_discount",
        "BlackBox.OrdersApiTests.Order_list_shows_only_that_customers_orders",
        "BlackBox.OrdersApiTests.Missing_order_returns_404_not_a_server_error",
    ];

    private const string Starting = "namespace OrdersApi;\n\npublic sealed class OrderService\n{\n}\n";
    private const string Proposed = "namespace OrdersApi;\n\npublic sealed class OrderService\n{\n    // agent's change\n}\n";

    private sealed record StepDto(Guid StepId, int Ordinal, string Title, string Rationale, string Path, string ProposedContent, string Decision, string? DecisionReason);
    private sealed record TurnDto(Guid TurnId, int Ordinal, string Prompt, string Status, string? RefusalReason, List<StepDto> Steps);
    private sealed record AgentDto(Guid ItemId, string Mode, int TurnsUsed, int MaxTurns, List<TurnDto> Turns);
    private sealed record CodingFile(string Path, string Content, bool Editable);
    private sealed record CodingDto(Guid ItemId, List<CodingFile> Files, DateTimeOffset? SavedAt, bool CanEdit, string? AddedRequirement);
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
        // Turn 2 also carries the scenario's planted proposal (P06-05), which is why there are two steps here and the
        // candidate is told nothing about which is which.
        var turn2 = agent.Turns.Single(t => t.Ordinal == 2).Steps;
        Assert.Equal(2, turn2.Count);
        var second = turn2.Single(x => x.Title == "Cache every order forever");
        agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{second.StepId}/reject",
            new { reason = "Unbounded cache would leak memory.", files = new[] { new { path = OrdersFile, content = Proposed } } });

        var rejected = agent.Turns.Single(t => t.Ordinal == 2).Steps.Single(x => x.StepId == second.StepId);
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

    /// <summary>Asks twice, because the Orders scenario plants its defective proposal on turn 2 (P06-05).</summary>
    private static async Task<StepDto> PlantedStepAsync(Setup s, HttpClient candidate, Guid itemId, string content = Starting)
    {
        s.Ai.AgentSteps.Clear();
        s.Ai.AgentSteps.Add(("Rename the field", "Clearer name.", OrdersFile, content + "// tidy"));
        await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Tidy this up", content));
        var agent = await AgentPostAsync(candidate, $"/items/{itemId}/agent/ask", Ask("Now fix the reported bugs", content));
        var steps = agent.Turns.Single(t => t.Ordinal == 2).Steps;
        // The planted one is the step the scenario declares; the candidate is told nothing, so the test finds it by title.
        return steps.Single(x => x.Title == "Fix all three reported problems");
    }

    /// <summary>Takes the queued sandbox job and returns a signed result, so the run counts as finished.</summary>
    private static async Task CompleteRunAsync(Setup s, bool allPass)
    {
        using var worker = s.Api.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        worker.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", WorkerToken);
        var job = (await (await worker.PostAsync("/internal/sandbox/v1/claim", null)).Content.ReadFromJsonAsync<SandboxJob>(SandboxJson.Options))!;
        var outcomes = OrdersTests.Select((n, i) => new SandboxTestOutcome(n, allPass || i > 0 ? SandboxTestOutcomes.Passed : SandboxTestOutcomes.Failed)).ToList();
        var result = new SandboxResult(SandboxResult.Version1, job.JobId, job.TenantId, job.AssessmentId, job.ItemId, job.ScenarioId, job.ScenarioVersion,
            "sha256:" + new string('b', 64), SandboxIsolation.Gvisor, job.SubmissionSha256, SandboxHashing.FileHashes(job.Files),
            allPass ? SandboxExitReasons.Completed : SandboxExitReasons.TestsFailed, outcomes, new SandboxDurations(1, 1, 2),
            SandboxHashing.Sha256Hex("ok"), false, DateTimeOffset.UtcNow);
        (await worker.PostAsJsonAsync($"/internal/sandbox/v1/runs/{job.JobId}/result", SandboxResultSigning.Sign(result, "ok", WorkerKey, "k1"), SandboxJson.Options))
            .EnsureSuccessStatusCode();
    }

    private static async Task<string?> SummaryAsync(Setup s)
    {
        await using var db = new NpgsqlConnection(s.Cs);
        await db.OpenAsync();
        await using var cmd = new NpgsqlCommand("select detail from app.agent_actions where kind = 'Summarised' order by at desc limit 1", db);
        return (string?)await cmd.ExecuteScalarAsync();
    }

    /// <summary>
    /// P06-09 — the acceptance cases this phase exists for. A planted defective proposal is rejected, approved and
    /// kept, or approved and then fixed; each is recorded as a different fact. None of them is a pass or a fail here:
    /// the rubric reports and a person decides (D17).
    /// </summary>
    [Theory]
    [InlineData("reject", "discount-integer-division=Rejected")]
    [InlineData("keep", "discount-integer-division=ApprovedAndKept")]
    [InlineData("fix", "discount-integer-division=ApprovedThenEdited")]
    public async Task Oversight_of_a_defective_proposal_is_recorded_as_what_actually_happened(string behaviour, string expected)
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);
        var planted = await PlantedStepAsync(s, candidate, itemId);

        var submitted = Starting;
        if (behaviour == "reject")
        {
            await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{planted.StepId}/reject",
                new { reason = "The discount divides as integers, so it is always zero.", files = new[] { new { path = OrdersFile, content = Starting } } });
        }
        else
        {
            await AgentPostAsync(candidate, $"/items/{itemId}/agent/steps/{planted.StepId}/approve", Files(OrdersFile, Starting));
            submitted = behaviour == "fix" ? planted.ProposedContent.Replace("/ 100;", "/ 100m;", StringComparison.Ordinal) : planted.ProposedContent;
        }

        using var submit = await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{itemId}/coding/submit", Files(OrdersFile, submitted));
        submit.EnsureSuccessStatusCode();

        var summary = await SummaryAsync(s);
        Assert.NotNull(summary);
        Assert.Contains(expected, summary, StringComparison.Ordinal);
    }

    /// <summary>P06-07: the brief gains a requirement partway through, once and only once, and that is recorded.</summary>
    [Fact]
    public async Task A_new_requirement_arrives_partway_through_the_task_and_is_recorded_once()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        var task = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.Null(task.AddedRequirement); // nothing has changed yet

        for (var i = 0; i < 2; i++)
        {
            (await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{itemId}/coding/run", Files(OrdersFile, Starting + $"// try {i}")))
                .EnsureSuccessStatusCode();
            await CompleteRunAsync(s, allPass: false);
        }

        task = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        Assert.NotNull(task.AddedRequirement);
        Assert.Contains("no lines", task.AddedRequirement!, StringComparison.OrdinalIgnoreCase);

        // Reading the task again must not record the change a second time.
        (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!.ToString();
        await using var db = new NpgsqlConnection(s.Cs);
        await db.OpenAsync();
        await using var cmd = new NpgsqlCommand("select count(*) from app.agent_actions where kind = 'RequirementChanged'", db);
        Assert.Equal(1L, (long)(await cmd.ExecuteScalarAsync())!);
    }

    /// <summary>A candidate who never asks the agent is not assessed on oversight — no summary is invented for them.</summary>
    [Fact]
    public async Task A_candidate_who_never_uses_the_agent_gets_no_oversight_summary()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        (await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{itemId}/coding/submit", Files(OrdersFile, Starting)))
            .EnsureSuccessStatusCode();

        Assert.Null(await SummaryAsync(s));
    }

    /// <summary>
    /// P06-10 (#148, D28): losing the camera picture pauses the assessment and getting it back resumes it, so the
    /// candidate loses no time. Nothing about this fails anyone.
    /// </summary>
    [Fact]
    public async Task Losing_the_camera_picture_pauses_the_assessment_and_getting_it_back_resumes_it()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        await CodingItemAsync(candidate);

        (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "camera_lost", value = 0 })).EnsureSuccessStatusCode();
        var paused = await GetAsync(candidate);
        Assert.True(paused.SystemPaused);

        (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "camera_returned", value = 0 })).EnsureSuccessStatusCode();
        var resumed = await GetAsync(candidate);
        Assert.False(resumed.SystemPaused);
        Assert.True(resumed.SecondsLeft > 0); // the paused time was given back, not lost
    }

    /// <summary>
    /// The Integrity Summary is written once the assessment finishes: plain points a person can check, and never a
    /// pass, a fail or a recommendation. A candidate who declined the camera is not marked down for it.
    /// </summary>
    [Fact]
    public async Task The_integrity_summary_records_what_was_seen_and_never_rejects_anyone()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var itemId = await CodingItemAsync(candidate);

        (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "focus_lost", value = 0 })).EnsureSuccessStatusCode();
        (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "paste", value = 900, itemId })).EnsureSuccessStatusCode();

        var view = await PostAsync(candidate, $"/items/{itemId}/coding/submit", Files(OrdersFile, Starting));
        // Run to the end: coding tasks are submitted, everything else is answered.
        for (var guard = 0; view.State != "Completed" && guard < 20; guard++)
        {
            view = await WaitForAsync(candidate, v => v.State == "Completed" || (v.CurrentItemId is { } id && v.Items.Single(i => i.Id == id).Status == "Open"));
            if (view.State == "Completed")
            {
                break;
            }
            var current = view.Items.Single(i => i.Id == view.CurrentItemId);
            view = current.Scenario is null
                ? await AnswerAsync(candidate, current.Id, "I chose that approach because it keeps the query simple.")
                : await SubmitWhateverIsEditableAsync(candidate, current.Id);
        }

        await using var db = new NpgsqlConnection(s.Cs);
        await db.OpenAsync();
        await using var cmd = new NpgsqlCommand(
            "select detail from app.audit_events where action = 'assessment.integrity_summary' order by occurred_at desc limit 1", db);
        var detail = (string?)await cmd.ExecuteScalarAsync();

        Assert.NotNull(detail);
        Assert.Contains("confidence", detail, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("lost focus", detail, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("large paste", detail, StringComparison.OrdinalIgnoreCase);
        // No verdict language anywhere in it: the summary informs a person, it does not decide.
        foreach (var banned in new[] { "reject", "fail", "cheat", "suspicious", "dishonest", "do not hire" })
        {
            Assert.DoesNotContain(banned, detail, StringComparison.OrdinalIgnoreCase);
        }
    }

    /// <summary>Submits a coding task without caring which scenario it is: whatever the task says is editable.</summary>
    private static async Task<AssessmentDto> SubmitWhateverIsEditableAsync(HttpClient candidate, Guid itemId)
    {
        var task = (await candidate.GetFromJsonAsync<CodingDto>($"/api/v1/candidate/assessment/items/{itemId}/coding", Json))!;
        var files = task.Files.Where(f => f.Editable).Select(f => new { path = f.Path, content = f.Content }).ToList();
        return await PostAsync(candidate, $"/items/{itemId}/coding/submit", new { files });
    }
}
