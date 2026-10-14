using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Text.Json;
using Aitr.SharedKernel.Ai;

namespace Aitr.IntegrationTests.Infrastructure;

/// <summary>Deterministic stand-in for the AI service: scripted answers per prompt, no GPU, no network.</summary>
public sealed class FakeAiGateway : IAiGateway
{
    public ConcurrentQueue<(string PromptId, IReadOnlyDictionary<string, string> Variables)> Calls { get; } = new();

    /// <summary>Prompts that answer "unavailable" (outage) or "invalid output" (guards refused) until removed.</summary>
    public ConcurrentDictionary<string, AiOutcome> Failures { get; } = new();

    /// <summary>
    /// P06: the plan "coding.agent_plan" returns. Set per test so oversight behaviour is deterministic — CI never
    /// calls a model. Each step is (title, rationale, path, new content).
    /// </summary>
    public List<(string Title, string Rationale, string Path, string Content)> AgentSteps { get; } = [];

    /// <summary>When set, the agent answers with this refusal and no steps.</summary>
    public string? AgentRefusal { get; set; }

    /// <summary>Raw JSON to return for the agent prompt instead of <see cref="AgentSteps"/> (malformed-output tests).</summary>
    public string? AgentRawJson { get; set; }

    /// <summary>What speech-to-text answers; set per test.</summary>
    public SpeechResult SpeechReply { get; set; } = new(SpeechOutcome.Ok, "I cached order lookups in Redis.", 0.93, false, "en", 3.2);

    public ConcurrentQueue<(int Bytes, string ContentType)> Recordings { get; } = new();

    public Task<SpeechResult> TranscribeAsync(byte[] audio, string contentType, string? language, string? hint = null, CancellationToken cancellationToken = default)
    {
        Recordings.Enqueue((audio.Length, contentType));
        return Task.FromResult(SpeechReply);
    }

    private int _warmUps;

    public int WarmUps => Volatile.Read(ref _warmUps);

    public Task<bool> WarmUpAsync(CancellationToken cancellationToken = default)
    {
        Interlocked.Increment(ref _warmUps);
        return Task.FromResult(true);
    }

    public Task<AiPromptResult> RunPromptAsync(string promptId, IReadOnlyDictionary<string, string> variables, CancellationToken cancellationToken = default)
    {
        Calls.Enqueue((promptId, variables));
        var invocation = new AiInvocation(Guid.NewGuid().ToString(), promptId, 1, "hash", "input", "fake-model", "fake-digest", 1, "ok", 100, 20, 5);
        if (Failures.TryGetValue(promptId, out var failure))
        {
            return Task.FromResult(new AiPromptResult(failure, null, failure == AiOutcome.InvalidOutput ? invocation with { Outcome = "invalid_output", Attempts = 3 } : null));
        }
        var json = promptId switch
        {
            "interview.claims" => JsonSerializer.Serialize(new
            {
                claims = new[] { new { claim = "Built a payments API", quote = variables["answers"][..Math.Min(20, variables["answers"].Length)], skill = "ASP.NET Core" } },
            }),
            "interview.conversation" => JsonSerializer.Serialize(new
            {
                about = variables["candidate_answers"][..Math.Min(15, variables["candidate_answers"].Length)],
                question = "Interesting - question " + variables["turn"] + ": how did you decide on that?",
            }),
            "interview.follow_up" => """{"question":"Why did you choose the approach on line 1?","cites":["L1"],"difficulty":"medium","checks":"Explains the trade-off"}""",
            "coding.agent_plan" => AgentRawJson ?? JsonSerializer.Serialize(new
            {
                steps = AgentSteps.Select(s => new { title = s.Title, rationale = s.Rationale, path = s.Path, new_content = s.Content }).ToArray(),
                refusal = AgentRefusal,
            }),
            _ => throw new InvalidOperationException("Unexpected prompt " + promptId),
        };
        return Task.FromResult(new AiPromptResult(AiOutcome.Ok, JsonDocument.Parse(json).RootElement.Clone(), invocation));
    }
}

/// <summary>A clock the test can move forward (e.g. past the Stage 2 deadline).</summary>
public sealed class MovableClock : TimeProvider
{
    private TimeSpan _offset;

    public override DateTimeOffset GetUtcNow() => DateTimeOffset.UtcNow + _offset;

    public void Advance(TimeSpan by) => _offset += by;
}

public sealed record AssessmentItemDto(Guid Id, int Stage, string Kind, string Status, string? Question, string? About, bool ByAgent, string? Answer, string? Draft, string? Note,
    string? Scenario = null);

public sealed record AssessmentDto(bool Started, bool CanStart, string? CannotStartReason, string State, int Stage, bool SystemPaused, int? SecondsLeft,
    Guid? CurrentItemId, List<AssessmentItemDto> Items, string? CandidateName = null, string? CompanyName = null)
{
    public AssessmentItemDto Current => Items.Single(i => i.Id == CurrentItemId);
}

public static class InterviewTestKit
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static async Task<AssessmentDto> GetAsync(HttpClient candidate) =>
        (await candidate.GetFromJsonAsync<AssessmentDto>("/api/v1/candidate/assessment", Json))!;

    public static async Task<AssessmentDto> PostAsync(HttpClient candidate, string path, object? body = null)
    {
        var response = await candidate.PostAsJsonAsync("/api/v1/candidate/assessment" + path, body ?? new { });
        Assert.True(response.IsSuccessStatusCode, path + " -> " + (int)response.StatusCode + " " + await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<AssessmentDto>(Json))!;
    }

    public static Task<AssessmentDto> AnswerAsync(HttpClient candidate, Guid itemId, string text) =>
        PostAsync(candidate, $"/items/{itemId}/answer", new { text });

    /// <summary>Waits (up to 10 s) for the background Interview Agent to reach a state.</summary>
    public static async Task<AssessmentDto> WaitForAsync(HttpClient candidate, Func<AssessmentDto, bool> condition)
    {
        for (var i = 0; i < 200; i++)
        {
            var view = await GetAsync(candidate);
            if (condition(view))
            {
                return view;
            }
            await Task.Delay(50);
        }
        throw new TimeoutException("Assessment did not reach the expected state: " + JsonSerializer.Serialize(await GetAsync(candidate)));
    }
}
