using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.Assessments.Domain;
using Aitr.Modules.Assessments.Engine;
using Aitr.Modules.Audit;
using Aitr.SharedKernel.Ai;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using static Aitr.IntegrationTests.Infrastructure.InterviewTestKit;

namespace Aitr.IntegrationTests;

/// <summary>
/// Phase 4 PR A (P04-01..05, P04-08..11, #138): the typed three-stage interview end to end with a scripted AI,
/// a movable clock and real PostgreSQL. These are the "synthetic candidate" runs of P04-11.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class TypedInterviewTests(PostgresFixture postgres)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    static TypedInterviewTests() => InterviewWorker.RetryDelays = [TimeSpan.FromMilliseconds(10), TimeSpan.FromMilliseconds(10), TimeSpan.FromMilliseconds(10)];

    private sealed record WorkspaceRef(Guid TenantId);
    private sealed record Notice(string Key, string Version);
    private sealed record CandidateMe(List<Notice> Notices);
    private sealed record Invitation(Guid InvitationId, string Email, string AssessmentStatus);

    private sealed class Setup(DatabaseApiFactory api, string cs, HttpClient owner, Guid tenant, FakeAiGateway ai, MovableClock clock) : IDisposable
    {
        public DatabaseApiFactory Api { get; } = api;
        public string Cs { get; } = cs;
        public HttpClient Owner { get; } = owner;
        public Guid Tenant { get; } = tenant;
        public FakeAiGateway Ai { get; } = ai;
        public MovableClock Clock { get; } = clock;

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
        var clock = new MovableClock();
        var api = new DatabaseApiFactory(cs)
        {
            AuthRequestsPerMinute = 1000,
            TestServices = s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAiGateway>(ai));
                s.Replace(ServiceDescriptor.Singleton<TimeProvider>(clock));
            },
        };
        var owner = await api.SignUpAsync("o" + Guid.NewGuid().ToString("N")[..8] + "@acme.test", "Owner");
        var tenant = (await (await owner.PostAsJsonAsync("/api/v1/workspaces", new { name = "Acme" })).Content.ReadFromJsonAsync<WorkspaceRef>(Json))!.TenantId;
        return new Setup(api, cs, owner, tenant, ai, clock);
    }

    /// <summary>Invites a candidate, signs them in with the emailed code and (optionally) agrees to every notice.</summary>
    private static async Task<HttpClient> CandidateAsync(Setup s, bool agree = true)
    {
        var email = "c" + Guid.NewGuid().ToString("N")[..8] + "@example.test";
        (await s.Owner.PostAsJsonAsync($"/api/v1/tenants/{s.Tenant}/candidate-invitations", new { email, displayName = "Bilal Ahmed", roleTitle = "Backend Engineer" })).EnsureSuccessStatusCode();
        var browser = s.Api.NewBrowser();
        var token = s.Api.Email.LatestInviteToken(email);
        (await browser.PostAsJsonAsync("/api/v1/candidate-access/code", new { token })).EnsureSuccessStatusCode();
        (await browser.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code = s.Api.Email.LatestCode(email) })).EnsureSuccessStatusCode();
        if (agree)
        {
            var me = (await browser.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
            var answers = me.Notices.Select(n => new { key = n.Key, version = n.Version, choice = "Accepted" });
            (await browser.PostAsJsonAsync("/api/v1/candidate/consents", new { answers })).EnsureSuccessStatusCode();
        }
        return browser;
    }

    /// <summary>Stage 1 is a conversation: the opening question, then three Interview Agent questions, each after an answer.</summary>
    private static async Task<AssessmentDto> FinishStage1Async(HttpClient candidate)
    {
        var view = await PostAsync(candidate, "/start");
        Assert.Equal(("Bilal Ahmed", "Acme"), (view.CandidateName, view.CompanyName)); // the agent greets the candidate by name
        view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "I built the payments API in ASP.NET Core with PostgreSQL.");
        for (var turn = 1; turn <= 3; turn++)
        {
            view = await WaitForAsync(candidate, v => v.CurrentItemId is { } id && v.Items.Single(i => i.Id == id).Status == "Open");
            Assert.Equal("Conversation", view.Current.Kind);
            Assert.Contains("question " + turn, view.Current.Question, StringComparison.Ordinal);
            view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "Answer number " + turn + " about the gateway and ledger services.");
        }
        return view;
    }

    [Fact]
    public async Task A_synthetic_candidate_completes_all_three_stages_with_agent_questions_and_provenance()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);

        var before = await GetAsync(candidate);
        Assert.False(before.Started);
        Assert.True(before.CanStart);
        Assert.Empty(before.Items); // nothing shown before the real start

        var view = await FinishStage1Async(candidate);
        Assert.Equal(("Stage2", 2), (view.State, view.Stage));
        Assert.InRange(view.SecondsLeft!.Value, 890, 900);
        Assert.DoesNotContain(view.Items, i => i.Stage == 2 && i.Status == "Waiting"); // future questions stay hidden
        Assert.Single(view.Items, i => i.Stage == 2);

        // Stage 2: the second answer was pasted in (large paste) — the Integrity Agent hook makes it the first follow-up target.
        var stage2 = new[]
        {
            "I would look at the logs and the database queries first, then add caching.",
            "int SecondLargest(int[] a) {\n  var d = a.Distinct().OrderByDescending(x => x).ToArray();\n  return d.Length > 1 ? d[1] : throw new ArgumentException();\n}",
            "SELECT customer_id, SUM(total) AS t FROM orders WHERE created_at > now() - interval '30 days' GROUP BY customer_id ORDER BY t DESC;",
        };
        for (var i = 0; i < 3; i++)
        {
            if (i == 1)
            {
                (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "paste", value = 900, itemId = view.CurrentItemId })).EnsureSuccessStatusCode();
            }
            (await candidate.PatchAsJsonAsync($"/api/v1/candidate/assessment/items/{view.CurrentItemId}/draft", new { text = "draft" })).EnsureSuccessStatusCode();
            view = await AnswerAsync(candidate, view.CurrentItemId!.Value, stage2[i]);
        }

        // Stage 3: two follow-ups about the candidate's own answers, numbered L1, L2… for exact citations.
        Assert.Equal("Stage3", view.State);
        var questionsAskedAbout = new List<string>();
        for (var i = 0; i < 2; i++)
        {
            view = await WaitForAsync(candidate, v => v.CurrentItemId is { } id && v.Items.Single(x => x.Id == id).Status == "Open");
            Assert.Equal("CodeFollowUp", view.Current.Kind);
            Assert.True(view.Current.ByAgent);
            questionsAskedAbout.Add(view.Current.About!);
            view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "Because it keeps the method simple and clear.");
        }
        Assert.Equal("Completed", view.State);

        var followUps = s.Ai.Calls.Where(c => c.PromptId == "interview.follow_up").Select(c => c.Variables["code"]).ToList();
        Assert.Equal(2, followUps.Count);
        Assert.Contains(followUps, code => code.StartsWith("L1 int SecondLargest", StringComparison.Ordinal)); // numbered lines
        Assert.StartsWith("Your answer to: Write a C# method", questionsAskedAbout[0], StringComparison.Ordinal); // pasted answer asked first

        await using var db = PostgresFixture.CreateContext(s.Cs, s.Tenant);
        Assert.Single(await db.Set<CandidateClaim>().ToListAsync(), c => c.Status == "Unverified"); // listed in the background after Stage 1
        Assert.Equal(6, await db.Set<ModelInvocation>().CountAsync()); // 3 conversation turns + claims + 2 code follow-ups
        var conversation = s.Ai.Calls.Where(c => c.PromptId == "interview.conversation").Select(c => c.Variables["conversation"]).ToList();
        Assert.Contains("Candidate: Answer number 2", conversation[2], StringComparison.Ordinal); // each turn sees the answers so far
        var audit = await db.Set<AuditEvent>().Select(e => e.Action).ToListAsync();
        Assert.Contains("assessment.started", audit);
        Assert.Contains("credit.consumed", audit);
        Assert.Contains("assessment.completed", audit);

        var list = (await s.Owner.GetFromJsonAsync<List<Invitation>>($"/api/v1/tenants/{s.Tenant}/candidate-invitations", Json))!;
        Assert.Equal("Completed", Assert.Single(list).AssessmentStatus);
    }

    [Fact]
    public async Task Nobody_starts_without_agreeing_to_the_notices_and_starting_twice_uses_one_assessment()
    {
        using var s = await StartAsync();
        using var notAgreed = await CandidateAsync(s, agree: false);
        Assert.False((await GetAsync(notAgreed)).CanStart);
        Assert.Equal(HttpStatusCode.Conflict, (await notAgreed.PostAsJsonAsync("/api/v1/candidate/assessment/start", new { })).StatusCode);

        using var candidate = await CandidateAsync(s);
        var results = await Task.WhenAll(
            candidate.PostAsJsonAsync("/api/v1/candidate/assessment/start", new { }),
            candidate.PostAsJsonAsync("/api/v1/candidate/assessment/start", new { }));
        Assert.All(results, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        await using var db = PostgresFixture.CreateContext(s.Cs, s.Tenant);
        Assert.Equal(1, await db.Set<AssessmentSession>().CountAsync());
        Assert.Equal(1, await db.Set<AuditEvent>().CountAsync(e => e.Action == "credit.consumed")); // one credit only
    }

    [Fact]
    public async Task The_server_enforces_the_stage_2_timer()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var view = await FinishStage1Async(candidate);
        var stage2Item = view.CurrentItemId!.Value;

        s.Clock.Advance(TimeSpan.FromMinutes(15) + TimeSpan.FromSeconds(6));
        var late = await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{stage2Item}/answer", new { text = "too late" });
        Assert.Equal(HttpStatusCode.Conflict, late.StatusCode);

        view = await GetAsync(candidate);
        Assert.Equal("Completed", view.State); // no Stage 2 answers → nothing to ask about in Stage 3
        Assert.All(view.Items.Where(i => i.Stage == 2), i => Assert.Equal("TimedOut", i.Status));
    }

    [Fact]
    public async Task An_AI_outage_pauses_the_clock_without_penalty_and_resume_continues()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        s.Ai.Failures["interview.conversation"] = AiOutcome.Unavailable;
        var view = await PostAsync(candidate, "/start");
        view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "I built the payments API.");
        view = await WaitForAsync(candidate, v => v.SystemPaused);

        var blocked = await candidate.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{view.CurrentItemId}/skip", new { });
        Assert.Equal(HttpStatusCode.Conflict, blocked.StatusCode);

        s.Ai.Failures.Clear();
        await PostAsync(candidate, "/resume");
        view = await WaitForAsync(candidate, v => !v.SystemPaused && v.CurrentItemId is { } id && v.Items.Single(i => i.Id == id).Status == "Open");
        Assert.Equal("Conversation", view.Current.Kind);
    }

    [Fact]
    public async Task Unacceptable_AI_output_falls_back_to_standard_questions_and_the_conversation_continues()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        s.Ai.Failures["interview.conversation"] = AiOutcome.InvalidOutput;
        var view = await PostAsync(candidate, "/start");
        view = await AnswerAsync(candidate, view.CurrentItemId!.Value, "I built the payments API.");
        for (var turn = 1; turn <= InterviewContent.ConversationTurns; turn++)
        {
            view = await WaitForAsync(candidate, v => v.Items.Count(i => i.Kind == "Conversation" && i.Status == "Open") == 1);
            var open = Assert.Single(view.Items, i => i.Kind == "Conversation" && i.Status == "Open");
            Assert.Equal(InterviewContent.ConversationFallback(turn), open.Question); // a standard question, not a guess
            Assert.Null(open.About); // no made-up quote of the candidate
            view = await AnswerAsync(candidate, open.Id, "An answer.");
        }
        view = await WaitForAsync(candidate, v => v.State == "Stage2");
        Assert.Equal(InterviewContent.ConversationTurns, view.Items.Count(i => i.Kind == "Conversation" && i.Status == "Answered"));
    }

    [Fact]
    public async Task Questions_are_answered_in_order_and_a_candidate_cannot_touch_another_candidates_assessment()
    {
        using var s = await StartAsync();
        using var first = await CandidateAsync(s);
        using var second = await CandidateAsync(s);
        var a = await PostAsync(first, "/start");
        await PostAsync(second, "/start");

        // Another candidate's question id (same workspace) is simply not found.
        var intruder = await second.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{a.CurrentItemId}/answer", new { text = "hello" });
        Assert.Equal(HttpStatusCode.NotFound, intruder.StatusCode);

        // Staff sessions cannot use the candidate interview API; candidates cannot open staff data.
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.GetAsync(new Uri("/api/v1/candidate/assessment", UriKind.Relative))).StatusCode);

        // Empty answers are refused; skipping works and moves on.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await first.PostAsJsonAsync($"/api/v1/candidate/assessment/items/{a.CurrentItemId}/answer", new { text = "  " })).StatusCode);
        var afterSkip = await PostAsync(first, $"/items/{a.CurrentItemId}/skip");
        Assert.Equal("Skipped", afterSkip.Items.Single(i => i.Id == a.CurrentItemId).Status);
        Assert.NotEqual(a.CurrentItemId, afterSkip.CurrentItemId);
    }

    [Fact]
    public async Task Integrity_events_and_AI_provenance_cannot_be_changed_afterwards()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        await FinishStage1Async(candidate);
        (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "focus_lost", value = 0 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest,
            (await candidate.PostAsJsonAsync("/api/v1/candidate/assessment/events", new { kind = "keystrokes", value = 1 })).StatusCode);

        await using var conn = new NpgsqlConnection(s.Cs);
        await conn.OpenAsync();
        foreach (var sql in new[] { "UPDATE app.session_events SET value = 0", "DELETE FROM app.model_invocations" })
        {
            await using var cmd = new NpgsqlCommand(sql, conn);
            var ex = await Assert.ThrowsAsync<PostgresException>(() => cmd.ExecuteNonQueryAsync());
            Assert.Contains("append-only", ex.MessageText, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task A_spoken_answer_becomes_text_for_the_open_question_and_the_audio_is_not_kept()
    {
        using var s = await StartAsync();
        using var candidate = await CandidateAsync(s);
        var view = await PostAsync(candidate, "/start");
        var url = $"/api/v1/candidate/assessment/items/{view.CurrentItemId}/transcribe?language=en";

        using var audio = new ByteArrayContent(new byte[4096]);
        audio.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("audio/webm");
        var spoken = await candidate.PostAsync(new Uri(url, UriKind.Relative), audio);
        Assert.Equal(HttpStatusCode.OK, spoken.StatusCode);
        var transcript = (await spoken.Content.ReadFromJsonAsync<JsonElement>(Json));
        Assert.Equal("I cached order lookups in Redis.", transcript.GetProperty("text").GetString());
        Assert.False(transcript.GetProperty("lowConfidence").GetBoolean());
        Assert.Equal((4096, "audio/webm"), Assert.Single(s.Ai.Recordings));

        // Only audio, only for the open question; outages fall back to typing.
        using var text = new StringContent("not audio");
        Assert.Equal(HttpStatusCode.UnsupportedMediaType, (await candidate.PostAsync(new Uri(url, UriKind.Relative), text)).StatusCode);
        using var other = new ByteArrayContent(new byte[10]);
        other.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("audio/webm");
        Assert.Equal(HttpStatusCode.NotFound,
            (await candidate.PostAsync(new Uri($"/api/v1/candidate/assessment/items/{Guid.NewGuid()}/transcribe", UriKind.Relative), other)).StatusCode);
        s.Ai.SpeechReply = Aitr.SharedKernel.Ai.SpeechResult.Failed(Aitr.SharedKernel.Ai.SpeechOutcome.Unavailable);
        using var again = new ByteArrayContent(new byte[10]);
        again.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("audio/webm");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await candidate.PostAsync(new Uri(url, UriKind.Relative), again)).StatusCode);

        // Nothing was answered or stored by speaking: the candidate still reviews and submits the text.
        var after = await GetAsync(candidate);
        Assert.Equal(view.CurrentItemId, after.CurrentItemId);
        Assert.Null(after.Current.Answer);
    }
}
