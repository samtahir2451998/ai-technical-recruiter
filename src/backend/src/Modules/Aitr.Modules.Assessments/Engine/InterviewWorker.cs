using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Aitr.Modules.Assessments.Domain;
using Aitr.SharedKernel.Ai;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Security;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Aitr.Modules.Assessments.Engine;

internal sealed record GenerationJob(Guid TenantId, Guid SessionId, Guid ItemId, bool ExtractClaims = false)
{
    /// <summary>In-flight key: the question being written, or the session for the one-off claims job.</summary>
    public Guid Key => ExtractClaims ? SessionId : ItemId;

    public static GenerationJob Claims(Guid tenantId, Guid sessionId) => new(tenantId, sessionId, Guid.Empty, true);
}

/// <summary>One lock per session so candidate actions and the Interview Agent never change the same assessment at once.</summary>
internal sealed class SessionLocks
{
    private readonly ConcurrentDictionary<Guid, SemaphoreSlim> _locks = new();

    public async Task<IDisposable> AcquireAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        var gate = _locks.GetOrAdd(sessionId, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        return new Releaser(gate);
    }

    private sealed class Releaser(SemaphoreSlim gate) : IDisposable
    {
        public void Dispose() => gate.Release();
    }
}

/// <summary>Work queue for AI questions, with cancellation per item (P04-08: "skip" stops a question being written).</summary>
internal sealed class GenerationQueue
{
    private readonly Channel<GenerationJob> _channel = Channel.CreateUnbounded<GenerationJob>();
    private readonly ConcurrentDictionary<Guid, CancellationTokenSource> _inFlight = new();

    public ChannelReader<GenerationJob> Reader => _channel.Reader;

    /// <summary>Queues the item unless it is already being written (safe to call repeatedly — used for crash recovery).</summary>
    public void Enqueue(GenerationJob job)
    {
        if (_inFlight.TryAdd(job.Key, new CancellationTokenSource()))
        {
            _channel.Writer.TryWrite(job);
        }
    }

    public bool IsQueued(Guid itemId) => _inFlight.ContainsKey(itemId);

    public CancellationToken TokenFor(Guid itemId) => _inFlight.TryGetValue(itemId, out var cts) ? cts.Token : CancellationToken.None;

    public void Cancel(Guid itemId)
    {
        if (_inFlight.TryRemove(itemId, out var cts))
        {
            cts.Cancel();
            cts.Dispose();
        }
    }

    public void Done(Guid itemId)
    {
        if (_inFlight.TryRemove(itemId, out var cts))
        {
            cts.Dispose();
        }
    }
}

/// <summary>Tells the candidate's open page that something changed (P04-08). The page then reloads its state from the API.</summary>
internal sealed class AssessmentNotifier(IHubContext<AssessmentHub> hub)
{
    public static string GroupFor(Guid invitationId) => "inv:" + invitationId.ToString("N");

    public Task ChangedAsync(Guid invitationId) => hub.Clients.Group(GroupFor(invitationId)).SendAsync("changed");
}

/// <summary>
/// The Interview Agent: writes AI questions in the background so candidate requests never wait on the model.
/// Outage → up to 3 retries, then the session is system-paused (clock stopped, no penalty).
/// Unacceptable output (guards refused it) → item NOT_ASSESSED and the interview moves on; nothing is guessed.
/// </summary>
internal sealed partial class InterviewWorker(GenerationQueue queue, IServiceScopeFactory scopes, SessionLocks locks, TimeProvider clock,
    ILogger<InterviewWorker> logger) : BackgroundService
{
    internal static TimeSpan[] RetryDelays { get; set; } = [TimeSpan.FromSeconds(2), TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(10)];

    [LoggerMessage(Level = LogLevel.Warning, Message = "Interview question {ItemId} failed unexpectedly.")]
    private static partial void LogCrash(ILogger logger, Exception exception, Guid itemId);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in queue.Reader.ReadAllAsync(stoppingToken))
        {
            _ = Task.Run(() => RunAsync(job, stoppingToken), stoppingToken); // the AI gateway limits parallel GPU calls
        }
    }

    private async Task RunAsync(GenerationJob job, CancellationToken stoppingToken)
    {
        try
        {
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, queue.TokenFor(job.Key));
            if (job.ExtractClaims)
            {
                await ExtractClaimsAsync(job, linked.Token);
            }
            else
            {
                await GenerateAsync(job, linked.Token);
            }
        }
        catch (OperationCanceledException)
        {
            // skipped by the candidate or shutting down
        }
        catch (Exception ex)
        {
            LogCrash(logger, ex, job.ItemId);
        }
        finally
        {
            queue.Done(job.Key);
        }
    }

    internal async Task GenerateAsync(GenerationJob job, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var services = scope.ServiceProvider;
        services.GetRequiredService<RequestContext>().UseTenant(job.TenantId); // system flow for exactly one workspace
        var db = services.GetRequiredService<DbContext>();
        var gateway = services.GetRequiredService<IAiGateway>();

        var item = await db.Set<InterviewItem>().AsNoTracking().SingleOrDefaultAsync(i => i.Id == job.ItemId, cancellationToken);
        var session = await db.Set<AssessmentSession>().AsNoTracking().SingleOrDefaultAsync(s => s.Id == job.SessionId, cancellationToken);
        if (item is not { Status: ItemStatus.Generating } || session is null)
        {
            return;
        }

        var invocations = new List<AiInvocation>();
        var outcome = item.Kind == ItemKind.CodeFollowUp
            ? await CodeFollowUpAsync(db, gateway, session, item, invocations, cancellationToken)
            : await ConversationAsync(db, gateway, session, item, invocations, cancellationToken);

        using (await locks.AcquireAsync(session.Id, cancellationToken))
        {
            db.ChangeTracker.Clear();
            var tracked = await db.Set<AssessmentSession>().SingleAsync(s => s.Id == session.Id, cancellationToken);
            var items = await db.Set<InterviewItem>().Where(i => i.SessionId == session.Id).ToListAsync(cancellationToken);
            var current = items.Single(i => i.Id == item.Id);
            var now = clock.GetUtcNow();

            foreach (var inv in invocations)
            {
                db.Add(ToRecord(inv, session.Id, item.Id, now));
            }

            if (current.Status == ItemStatus.Generating) // the candidate may have skipped it meanwhile
            {
                switch (outcome)
                {
                    case Generated g:
                        current.Question = g.Question;
                        current.About = g.About;
                        current.PromptRef = g.PromptRef;
                        current.InvocationId = invocations.LastOrDefault()?.InvocationId;
                        current.Status = ItemStatus.Open;
                        current.OpenedAt = now;
                        break;
                    case NothingToAsk n:
                        current.Status = ItemStatus.Skipped;
                        current.Note = n.Reason;
                        break;
                    case NotAssessed na:
                        current.Status = ItemStatus.NotAssessed;
                        current.Note = na.Reason;
                        current.InvocationId = invocations.LastOrDefault()?.InvocationId;
                        break;
                    case Unavailable when tracked.SystemPausedAt is null:
                        tracked.SystemPausedAt = now;
                        services.GetRequiredService<IAuditLog>().AddTenantEvent("assessment.system_paused", AuditOutcome.Failed, "assessment", tracked.Id, "AI service unavailable");
                        break;
                }
            }

            var largePaste = await AssessmentQueries.LargePasteItemsAsync(db, session.Id, cancellationToken);
            var advance = SessionEngine.Advance(tracked, items, now, largePaste);
            db.AddRange(advance.NewItems);
            if (tracked.State == SessionState.Completed && tracked.CompletedAt == now)
            {
                services.GetRequiredService<IAuditLog>().AddTenantEvent("assessment.completed", AuditOutcome.Success, "assessment", tracked.Id);
            }
            await db.SaveChangesAsync(cancellationToken);
            foreach (var id in advance.ToGenerate)
            {
                queue.Enqueue(new GenerationJob(job.TenantId, session.Id, id));
            }
            if (advance.ExtractClaims)
            {
                queue.Enqueue(GenerationJob.Claims(job.TenantId, session.Id));
            }
        }
        await services.GetRequiredService<AssessmentNotifier>().ChangedAsync(session.InvitationId);
    }

    private abstract record Outcome;

    private sealed record Generated(string Question, string? About, string PromptRef) : Outcome;

    private sealed record NothingToAsk(string Reason) : Outcome;

    private sealed record NotAssessed(string Reason) : Outcome;

    private sealed record Unavailable : Outcome;

    private async Task<AiPromptResult> CallAsync(IAiGateway gateway, string promptId, Dictionary<string, string> variables,
        List<AiInvocation> invocations, CancellationToken cancellationToken)
    {
        var result = await gateway.RunPromptAsync(promptId, variables, cancellationToken);
        for (var i = 0; result.Outcome == AiOutcome.Unavailable && i < RetryDelays.Length; i++)
        {
            await Task.Delay(RetryDelays[i], clock, cancellationToken);
            result = await gateway.RunPromptAsync(promptId, variables, cancellationToken);
        }
        if (result.Invocation is not null)
        {
            invocations.Add(result.Invocation);
        }
        return result;
    }

    /// <summary>Stage 1: the next conversational question, reacting to the candidate's latest answer.</summary>
    private async Task<Outcome> ConversationAsync(DbContext db, IAiGateway gateway, AssessmentSession session, InterviewItem item,
        List<AiInvocation> invocations, CancellationToken cancellationToken)
    {
        var earlier = await db.Set<InterviewItem>().AsNoTracking()
            .Where(i => i.SessionId == session.Id && i.Stage == 1 && i.Ordinal < item.Ordinal && (i.Status == ItemStatus.Answered || i.Status == ItemStatus.Skipped))
            .OrderBy(i => i.Ordinal).ToListAsync(cancellationToken);
        var answers = earlier.Where(i => i.Status == ItemStatus.Answered).Select(i => i.Answer!).ToList();
        if (answers.Count == 0)
        {
            return new NothingToAsk("Nothing to follow up on yet.");
        }
        var conversation = string.Join("\n", earlier.Select(i => "Interviewer: " + i.Question + "\nCandidate: " + (i.Status == ItemStatus.Answered ? i.Answer : "(skipped this question)")));
        var turn = await db.Set<InterviewItem>().CountAsync(i => i.SessionId == session.Id && i.Kind == ItemKind.Conversation && i.Ordinal <= item.Ordinal, cancellationToken);
        var result = await CallAsync(gateway, "interview.conversation", new()
        {
            ["role"] = session.RoleTitle,
            ["turn"] = turn.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["turns"] = InterviewContent.ConversationTurns.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["conversation"] = conversation,
            ["candidate_answers"] = string.Join("\n", answers),
        }, invocations, cancellationToken);
        return result.Outcome switch
        {
            AiOutcome.Ok => new Generated(result.Output!.Value.GetProperty("question").GetString()!,
                "You said: \u201c" + result.Output.Value.GetProperty("about").GetString() + "\u201d", Ref(result)),
            AiOutcome.Unavailable => new Unavailable(),
            // The agent's own question failed its checks: keep the conversation going with a standard question (no quote, nothing guessed).
            _ => new Generated(InterviewContent.ConversationFallback(turn), null, $"content:{InterviewContent.Version}:S1-FB-{turn}"),
        };
    }

    /// <summary>
    /// Once Stage 1 ends: lists the candidate's claims with exact quotes (stored as Unverified, evidence for Phase 7).
    /// Supplementary only — if the AI is down or refused, the interview is not affected.
    /// </summary>
    private async Task ExtractClaimsAsync(GenerationJob job, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var services = scope.ServiceProvider;
        services.GetRequiredService<RequestContext>().UseTenant(job.TenantId);
        var db = services.GetRequiredService<DbContext>();
        var session = await db.Set<AssessmentSession>().AsNoTracking().SingleOrDefaultAsync(s => s.Id == job.SessionId, cancellationToken);
        if (session is null || await db.Set<CandidateClaim>().AnyAsync(c => c.SessionId == session.Id, cancellationToken))
        {
            return;
        }
        var answers = await db.Set<InterviewItem>().AsNoTracking()
            .Where(i => i.SessionId == session.Id && i.Stage == 1 && i.Status == ItemStatus.Answered)
            .OrderBy(i => i.Ordinal).Select(i => i.Answer!).ToListAsync(cancellationToken);
        var invocations = new List<AiInvocation>();
        var result = await CallAsync(services.GetRequiredService<IAiGateway>(), "interview.claims",
            new() { ["role"] = session.RoleTitle, ["answers"] = string.Join("\n\n", answers) }, invocations, cancellationToken);
        var now = clock.GetUtcNow();
        foreach (var inv in invocations)
        {
            db.Add(ToRecord(inv, session.Id, null, now));
        }
        if (result.Outcome == AiOutcome.Ok)
        {
            foreach (var c in result.Output!.Value.GetProperty("claims").EnumerateArray())
            {
                db.Add(new CandidateClaim
                {
                    SessionId = session.Id, Claim = c.GetProperty("claim").GetString()!, Quote = c.GetProperty("quote").GetString()!,
                    Skill = c.GetProperty("skill").GetString()!,
                });
            }
        }
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<Outcome> CodeFollowUpAsync(DbContext db, IAiGateway gateway, AssessmentSession session, InterviewItem item,
        List<AiInvocation> invocations, CancellationToken cancellationToken)
    {
        var source = await db.Set<InterviewItem>().AsNoTracking().SingleAsync(i => i.Id == item.SourceItemId, cancellationToken);

        // P07-14: if the candidate let the agent write something, ask them about that. Someone who read the diff can
        // explain it; someone who clicked Approve cannot, and that difference is the point. The question is about what
        // the code does and never hints that anything was wrong with it (P06-05 stays hidden from the candidate).
        var approved = await ApprovedAgentCodeAsync(db, source.Id, cancellationToken);
        var labelled = LabelLines(approved?.ProposedContent ?? source.Answer ?? string.Empty);
        var result = await CallAsync(gateway, "interview.follow_up", new()
        {
            ["role"] = session.RoleTitle,
            ["difficulty"] = InterviewContent.Stage3Difficulty,
            ["code"] = labelled,
            ["test_results"] = "(none)", // typed answer: no test run to cite (saying so made the agent mention it to the candidate)
        }, invocations, cancellationToken);
        return result.Outcome switch
        {
            AiOutcome.Ok => new Generated(result.Output!.Value.GetProperty("question").GetString()!,
                (approved is null ? "Your answer to: " + source.Question : "A change you approved in " + approved.Path)
                    + " (" + string.Join(", ", result.Output.Value.GetProperty("cites").EnumerateArray().Select(c => c.GetString())) + ")",
                Ref(result)),
            AiOutcome.Unavailable => new Unavailable(),
            _ => new NotAssessed("The Interview Agent could not write an acceptable question about your answer, so it was left out."),
        };
    }

    /// <summary>
    /// P07-14: the agent change worth asking about for this task — a planted one the candidate approved and kept if
    /// there is one, otherwise the largest approved change. Null when they approved nothing, in which case Stage 3
    /// asks about their own code as before.
    /// </summary>
    private static async Task<AgentStep?> ApprovedAgentCodeAsync(DbContext db, Guid itemId, CancellationToken cancellationToken)
    {
        var approved = await db.Set<AgentStep>().AsNoTracking()
            .Where(a => a.ItemId == itemId && a.Decision == StepDecision.Approved)
            .ToListAsync(cancellationToken);
        return approved.FirstOrDefault(a => a.PlantedDefect != null)
               ?? approved.OrderByDescending(a => a.ProposedContent.Length).FirstOrDefault();
    }
    /// <summary>Numbers the candidate's answer as L1, L2… so follow-ups can cite exact lines (checked by the AI guards).</summary>
    internal static string LabelLines(string answer)
    {
        var sb = new StringBuilder();
        var lines = answer.Replace("\r\n", "\n", StringComparison.Ordinal).Split('\n');
        for (var i = 0; i < lines.Length && i < 200; i++)
        {
            sb.Append('L').Append(i + 1).Append(' ').Append(lines[i].TrimEnd()).Append('\n');
        }
        return sb.ToString().TrimEnd();
    }

    private static string Ref(AiPromptResult r) =>
        r.Invocation is { PromptId: { } id, PromptVersion: { } v } ? id + "@" + v : "unknown";

    private static ModelInvocation ToRecord(AiInvocation inv, Guid sessionId, Guid? itemId, DateTimeOffset now) => new()
    {
        SessionId = sessionId, ItemId = itemId, ExternalId = inv.InvocationId, PromptId = inv.PromptId, PromptVersion = inv.PromptVersion,
        PromptHash = inv.PromptHash, InputHash = inv.InputHash, ModelName = inv.ModelName, ModelDigest = inv.ModelDigest, Attempts = inv.Attempts,
        Outcome = inv.Outcome, InputTokens = inv.InputTokens, OutputTokens = inv.OutputTokens, LatencyMs = inv.LatencyMs, OccurredAt = now,
    };
}

internal static class AssessmentQueries
{
    public static async Task<IReadOnlySet<Guid>> LargePasteItemsAsync(DbContext db, Guid sessionId, CancellationToken cancellationToken = default) =>
        (await db.Set<SessionEvent>().AsNoTracking()
            .Where(e => e.SessionId == sessionId && e.Kind == SessionEventKind.Paste && e.ItemId != null && e.Value >= InterviewContent.LargePasteChars)
            .Select(e => e.ItemId!.Value).Distinct().ToListAsync(cancellationToken)).ToHashSet();
}
