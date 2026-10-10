using Aitr.Modules.Assessments.Domain;

namespace Aitr.Modules.Assessments.Engine;

/// <summary>Result of moving a session forward: new items to save and AI questions to write.</summary>
internal sealed record AdvanceResult(List<InterviewItem> NewItems, List<Guid> ToGenerate)
{
    /// <summary>Stage 1 just ended: list the candidate's claims in the background (evidence for Phase 7; no question).</summary>
    public bool ExtractClaims { get; set; }
}

/// <summary>
/// P04-01 state machine. The only place that decides what comes next; it runs after every change (start, answer, skip,
/// AI question ready, deadline) and is idempotent. Rules:
/// <list type="bullet">
/// <item>Stages go 1 → 2 → 3 → Completed and never back; exactly one item is open at a time, in order.</item>
/// <item>Stage 2 is timed on the server; when time is up, unanswered Stage 2 items become TimedOut.</item>
/// <item>While the system is paused (AI unavailable) nothing moves and the clock is stopped.</item>
/// <item>Future questions stay Waiting (hidden) until their turn.</item>
/// </list>
/// </summary>
internal static class SessionEngine
{
    /// <summary>An answer sent in the last seconds still counts (network delay); the visible timer ends at the real deadline.</summary>
    public static readonly TimeSpan DeadlineGrace = TimeSpan.FromSeconds(5);

    public static List<InterviewItem> CreateFixedItems(AssessmentSession session) =>
        InterviewContent.Fixed.Select((q, i) => new InterviewItem
        {
            SessionId = session.Id,
            Stage = q.Stage,
            Ordinal = (i + 1) * 10,
            Kind = ItemKind.Fixed,
            ContentKey = q.Key,
            Question = q.Text,
        }).ToList();

    /// <param name="largePasteItems">Stage 2 items that received a large paste (#138): asked about first in Stage 3.</param>
    public static AdvanceResult Advance(AssessmentSession session, List<InterviewItem> items, DateTimeOffset now, IReadOnlySet<Guid> largePasteItems)
    {
        var result = new AdvanceResult([], []);
        for (var guard = 0; guard < 10; guard++) // each pass moves at most one step; 10 is far more than the stage count
        {
            if (session.State == SessionState.Completed || session.SystemPausedAt is not null)
            {
                return result;
            }

            if (session.State == SessionState.Stage2 && session.Stage2DeadlineAt is { } deadline && now >= deadline + DeadlineGrace)
            {
                foreach (var item in items.Where(i => i.Stage == 2 && i.IsPending))
                {
                    item.Status = ItemStatus.TimedOut;
                    item.Note = "Time for this stage ran out.";
                    item.Draft = null;
                }
            }

            var stage = SessionState.StageNumber(session.State);
            var next = items.Where(i => i.Stage == stage && i.IsPending).OrderBy(i => i.Ordinal).FirstOrDefault();
            if (next is not null)
            {
                if (next.Status == ItemStatus.Waiting)
                {
                    next.Status = ItemStatus.Open;
                    next.OpenedAt = now;
                }
                return result; // Open: wait for the candidate. Generating: wait for the Interview Agent.
            }

            switch (session.State)
            {
                case SessionState.Stage1:
                {
                    // Conversation: after each answer the Interview Agent writes the next question, up to ConversationTurns.
                    // It stops early if nothing was answered or the agent could not write an acceptable question.
                    var turns = items.Count(i => i.Kind == ItemKind.Conversation);
                    var answered = items.Any(i => i.Stage == 1 && i.Status == ItemStatus.Answered);
                    var agentFailed = items.Any(i => i.Kind == ItemKind.Conversation && i.Status == ItemStatus.NotAssessed);
                    if (answered && !agentFailed && turns < InterviewContent.ConversationTurns)
                    {
                        Add(result, items, new InterviewItem
                        {
                            SessionId = session.Id, Stage = 1, Ordinal = 10 + turns + 1, Kind = ItemKind.Conversation, Status = ItemStatus.Generating,
                        });
                        continue;
                    }
                    result.ExtractClaims = answered;
                    session.State = SessionState.Stage2;
                    session.Stage2StartedAt = now;
                    session.Stage2DeadlineAt = now + InterviewContent.Stage2Duration;
                    continue;
                }

                case SessionState.Stage2:
                    session.State = SessionState.Stage3;
                    var sources = items
                        .Where(i => i.Stage == 2 && i.Status == ItemStatus.Answered && (i.Answer?.Trim().Length ?? 0) >= InterviewContent.MinAnswerCharsForFollowUp)
                        .OrderByDescending(i => largePasteItems.Contains(i.Id)) // own-code check where a large paste happened
                        .ThenByDescending(i => i.Answer!.Length)
                        .Take(InterviewContent.MaxCodeFollowUps)
                        .ToList(); // keep this order: a large-paste answer is asked about first
                    var ordinal = 100;
                    foreach (var source in sources)
                    {
                        Add(result, items, new InterviewItem
                        {
                            SessionId = session.Id, Stage = 3, Ordinal = ordinal += 10, Kind = ItemKind.CodeFollowUp,
                            Status = ItemStatus.Generating, SourceItemId = source.Id,
                        });
                    }
                    continue;

                default: // Stage 3 finished
                    session.State = SessionState.Completed;
                    session.CompletedAt = now;
                    return result;
            }
        }
        throw new InvalidOperationException("Assessment state machine did not settle.");
    }

    private static void Add(AdvanceResult result, List<InterviewItem> items, InterviewItem item)
    {
        items.Add(item);
        result.NewItems.Add(item);
        result.ToGenerate.Add(item.Id);
    }

    /// <summary>Remaining seconds of the timed stage (frozen while the system is paused).</summary>
    public static int? SecondsLeft(AssessmentSession session, DateTimeOffset now)
    {
        if (session.State != SessionState.Stage2 || session.Stage2DeadlineAt is not { } deadline)
        {
            return null;
        }
        var reference = session.SystemPausedAt ?? now;
        return (int)Math.Max(0, Math.Ceiling((deadline - reference).TotalSeconds));
    }

    /// <summary>Resuming after a system pause gives back the paused time on the timed stage.</summary>
    public static void Resume(AssessmentSession session, DateTimeOffset now)
    {
        if (session.SystemPausedAt is not { } pausedAt)
        {
            return;
        }
        if (session.State == SessionState.Stage2 && session.Stage2DeadlineAt is { } deadline)
        {
            session.Stage2DeadlineAt = deadline + (now - pausedAt);
        }
        session.SystemPausedAt = null;
    }
}
