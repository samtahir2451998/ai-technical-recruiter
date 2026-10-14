using Aitr.Modules.Assessments.Domain;
using Aitr.Modules.Assessments.Engine;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Candidates;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Endpoints;

public sealed record AssessmentItemView(Guid Id, int Stage, string Kind, string Status, string? Question, string? About, bool ByAgent,
    string? Answer, string? Draft, DateTimeOffset? DraftSavedAt, string? Note, bool WrittenAnswer = false, string? Scenario = null);

public sealed record AssessmentView(
    bool Started,
    bool CanStart,
    string? CannotStartReason,
    string State,
    int Stage,
    bool SystemPaused,
    int? SecondsLeft,
    int Stage2Minutes,
    Guid? CurrentItemId,
    IReadOnlyList<AssessmentItemView> Items,
    string RoleTitle,
    string ContentVersion,
    string? CandidateName = null,
    string? CompanyName = null);

public sealed record TranscriptView(string Text, double Confidence, bool LowConfidence, string? Language, double DurationSeconds);

public sealed record TextBody(string Text);

public sealed record EventBody(string Kind, int Value, Guid? ItemId);

/// <summary>
/// Candidate interview API under <c>/api/v1/candidate/assessment</c> (P04-01..05, P04-08..10, #138). Mounted on the candidate group,
/// so the candidate cookie and invitation checks already ran and the tenant scope is set. Every change runs under the session lock,
/// then the state machine decides what comes next.
/// </summary>
internal static partial class AssessmentEndpoints
{
    public const int MaxTextChars = 20_000;
    public const int MaxEventsPerSession = 1_000;

    public static void Map(RouteGroupBuilder candidate)
    {
        var g = candidate.MapGroup("/assessment").WithTags("assessment");
        g.MapGet("", GetAsync).WithSummary("The assessment as the candidate sees it (resumes after reconnect).");
        g.MapPost("/start", StartAsync).WithSummary("Start the real assessment. Uses one credit (D15). Needs the notices agreed.");
        g.MapPatch("/items/{itemId:guid}/draft", DraftAsync).WithSummary("Autosave the answer being typed.");
        g.MapPost("/items/{itemId:guid}/answer", AnswerAsync);
        g.MapPost("/items/{itemId:guid}/skip", SkipAsync).WithSummary("Skip the open question (also stops one being written).");
        g.MapPost("/resume", ResumeAsync).WithSummary("Continue after a technical pause; the timer gets the paused time back.");
        g.MapPost("/events", EventAsync).WithSummary("Integrity hooks: focus lost/returned and paste size (no content).");
        MapCoding(g);
        MapAgent(g);
        g.MapPost("/items/{itemId:guid}/transcribe", TranscribeAsync)
            .WithSummary("P04-06: speak an answer — audio in, text out (with confidence). The audio is never stored; the candidate edits and submits the text.");
    }

    private sealed record Loaded(AssessmentSession Session, List<InterviewItem> Items);

    private static async Task<Loaded?> LoadAsync(DbContext db, Guid invitationId, bool track)
    {
        var sessions = track ? db.Set<AssessmentSession>() : db.Set<AssessmentSession>().AsNoTracking();
        var session = await sessions.SingleOrDefaultAsync(s => s.InvitationId == invitationId);
        if (session is null)
        {
            return null;
        }
        var items = track ? db.Set<InterviewItem>() : db.Set<InterviewItem>().AsNoTracking();
        return new Loaded(session, await items.Where(i => i.SessionId == session.Id).ToListAsync());
    }

    private static AssessmentView View(AssessmentSession s, List<InterviewItem> items, DateTimeOffset now) =>
        new(true, false, null, s.State, SessionState.StageNumber(s.State), s.SystemPausedAt is not null, SessionEngine.SecondsLeft(s, now),
            (int)InterviewContent.Stage2Duration.TotalMinutes,
            items.Where(i => i.Status is ItemStatus.Open or ItemStatus.Generating).OrderBy(i => i.Ordinal).FirstOrDefault()?.Id,
            items.Where(i => i.Status != ItemStatus.Waiting).OrderBy(i => i.Ordinal) // future questions stay hidden
                .Select(i => new AssessmentItemView(i.Id, i.Stage, i.Kind, i.Status, i.Question, i.About, i.Kind != ItemKind.Fixed,
                    i.Answer, i.Draft, i.DraftSavedAt, i.Note, InterviewContent.IsWrittenAnswer(i.ContentKey), InterviewContent.ScenarioOf(i.ContentKey)?.Key)).ToList(),
            s.RoleTitle, s.ContentVersion, s.CandidateName, s.CompanyName);

    /// <summary>Result of <see cref="MutateCoreAsync"/>: the saved state (null = no assessment) and the change's problem, if any.</summary>
    private sealed record Mutation(Loaded? Loaded, ProblemHttpResult? Problem, DateTimeOffset Now);

    private static async Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> MutateAsync(
        RequestContext request, DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit,
        TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity,
        Func<Loaded, DateTimeOffset, ProblemHttpResult?> change, bool notifyOthers = true)
    {
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (l, n) => Task.FromResult(change(l, n)), notifyOthers);
        if (m.Loaded is null)
        {
            return TypedResults.NotFound();
        }
        return m.Problem is not null ? m.Problem : TypedResults.Ok(View(m.Loaded.Session, m.Loaded.Items, m.Now));
    }

    /// <summary>
    /// Applies one change under the session lock, moves the state machine on, runs the last saved code of coding tasks whose time ran
    /// out, saves, queues AI questions and notifies.
    /// </summary>
    private static async Task<Mutation> MutateCoreAsync(
        RequestContext request, DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit,
        TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity,
        Func<Loaded, DateTimeOffset, Task<ProblemHttpResult?>> change, bool notifyOthers = true)
    {
        var access = request.Candidate!;
        var probe = await LoadAsync(db, access.InvitationId, track: false);
        if (probe is null)
        {
            return new Mutation(null, null, clock.GetUtcNow());
        }
        using (await locks.AcquireAsync(probe.Session.Id))
        {
            db.ChangeTracker.Clear();
            var loaded = (await LoadAsync(db, access.InvitationId, track: true))!;
            var now = clock.GetUtcNow();
            var wasCompleted = loaded.Session.State == SessionState.Completed;
            var largePaste = await AssessmentQueries.LargePasteItemsAsync(db, loaded.Session.Id);
            var before = SessionEngine.Advance(loaded.Session, loaded.Items, now, largePaste); // apply any deadline that passed before acting
            var problem = await change(loaded, now);
            var after = SessionEngine.Advance(loaded.Session, loaded.Items, now, largePaste);
            await coding.FinalizeTimedOutAsync(loaded.Session, loaded.Items, now);
            db.AddRange(loaded.Items.Where(i => db.Entry(i).State == EntityState.Detached)); // items created by either step
            if (!wasCompleted && loaded.Session.State == SessionState.Completed)
            {
                audit.AddTenantEvent("assessment.completed", AuditOutcome.Success, "assessment", loaded.Session.Id);
                // P06-10 (#148): the Integrity Summary is written once, at the end, into the append-only audit trail,
                // so a person can read it. It never decides anything and never rejects anyone (D28); the Decision
                // Brief renders it in Phase 7 (#139).
                var cameraAsked = await policy.CameraPresenceEnabledAsync(loaded.Session.TenantId);
                var cameraRan = await db.Set<SessionEvent>()
                    .AnyAsync(e => e.SessionId == loaded.Session.Id &&
                        (e.Kind == SessionEventKind.CameraLost || e.Kind == SessionEventKind.CameraReturned));
                var summary = await integrity.ForSessionAsync(loaded.Session.Id, cameraAsked, cameraRan);
                audit.AddTenantEvent("assessment.integrity_summary", AuditOutcome.Success, "assessment", loaded.Session.Id,
                    $"confidence {summary.Confidence}; " + string.Join(" ", summary.Points.Select(pt => pt.Text)));
            }
            var changed = db.ChangeTracker.HasChanges();
            await db.SaveChangesAsync();
            foreach (var id in loaded.Items.Where(i => loaded.Session.SystemPausedAt is null && i.Status == ItemStatus.Generating && !queue.IsQueued(i.Id)).Select(i => i.Id))
            {
                queue.Enqueue(new GenerationJob(access.TenantId, loaded.Session.Id, id));
            }
            if (before.ExtractClaims || after.ExtractClaims)
            {
                queue.Enqueue(GenerationJob.Claims(access.TenantId, loaded.Session.Id));
            }
            if (changed && notifyOthers)
            {
                await notifier.ChangedAsync(access.InvitationId); // e.g. a second tab, or the timer moving the stage on
            }
            return new Mutation(loaded, problem, now);
        }
    }

    private static async Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> GetAsync(RequestContext request, DbContext db,
        ICandidateInvitations invitations, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity)
    {
        var access = request.Candidate!;
        if (!await db.Set<AssessmentSession>().AnyAsync(s => s.InvitationId == access.InvitationId))
        {
            var info = await invitations.GetAsync(access.InvitationId);
            var reason = info is { OnboardingComplete: false } ? "Please read and agree to the notices first." : null;
            return TypedResults.Ok(new AssessmentView(false, reason is null, reason, "NotStarted", 0, false, null,
                (int)InterviewContent.Stage2Duration.TotalMinutes, null, [], info?.RoleTitle ?? string.Empty, InterviewContent.Version));
        }
        // Reading also applies a passed deadline and re-queues questions still being written after a restart (P04-10).
        return await MutateAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (_, _) => null);
    }

    private static async Task<Results<Ok<AssessmentView>, ProblemHttpResult>> StartAsync(
        RequestContext request, DbContext db, ICandidateInvitations invitations, GenerationQueue queue, IAuditLog audit, TimeProvider clock,
        Aitr.SharedKernel.Ai.IAiGateway ai, Aitr.SharedKernel.Tenancy.IWorkspaceDirectory workspaces)
    {
        var access = request.Candidate!;
        var info = await invitations.GetAsync(access.InvitationId);
        if (info is not { OnboardingComplete: true })
        {
            return TypedResults.Problem("Please read and agree to the notices before you start.", statusCode: StatusCodes.Status409Conflict);
        }
        var existing = await LoadAsync(db, access.InvitationId, track: false);
        if (existing is not null)
        {
            return TypedResults.Ok(View(existing.Session, existing.Items, clock.GetUtcNow())); // starting twice is harmless
        }

        var now = clock.GetUtcNow();
        var session = new AssessmentSession
        {
            InvitationId = access.InvitationId, CandidateId = access.CandidateId, RoleTitle = info.RoleTitle,
            ContentVersion = InterviewContent.Version, StartedAt = now, CreditConsumedAt = now,
            CandidateName = info.CandidateName, CompanyName = await workspaces.ActiveNameAsync(access.TenantId),
        };
        var items = SessionEngine.CreateFixedItems(session);
        SessionEngine.Advance(session, items, now, new HashSet<Guid>());
        db.Add(session);
        db.AddRange(items);
        _ = Task.Run(() => ai.WarmUpAsync(CancellationToken.None)); // load the model now; the first agent question comes a few minutes later
        audit.AddTenantEvent("assessment.started", AuditOutcome.Success, "assessment", session.Id, "content " + InterviewContent.Version);
        audit.AddTenantEvent("credit.consumed", AuditOutcome.Success, "assessment", session.Id, "D15: charged when the real assessment starts");
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Two tabs pressed Start at the same moment: the unique invitation index keeps one assessment (and one credit).
            db.ChangeTracker.Clear();
            var winner = (await LoadAsync(db, access.InvitationId, track: false))!;
            return TypedResults.Ok(View(winner.Session, winner.Items, now));
        }
        return TypedResults.Ok(View(session, items, now));
    }

    private static ProblemHttpResult? CheckCurrent(Loaded loaded, Guid itemId, DateTimeOffset now, bool allowGenerating, out InterviewItem? item)
    {
        item = loaded.Items.SingleOrDefault(i => i.Id == itemId);
        if (item is null)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found");
        }
        if (loaded.Session.SystemPausedAt is not null)
        {
            return TypedResults.Problem("The assessment is paused because of a technical problem. Your time is stopped.", statusCode: StatusCodes.Status409Conflict);
        }
        var current = loaded.Items.Where(i => i.Status is ItemStatus.Open or ItemStatus.Generating).OrderBy(i => i.Ordinal).FirstOrDefault();
        if (current?.Id != itemId || (item.Status == ItemStatus.Generating && !allowGenerating))
        {
            return item.Status == ItemStatus.TimedOut
                ? TypedResults.Problem("Time for this stage has run out.", statusCode: StatusCodes.Status409Conflict, title: "Time is up")
                : TypedResults.Problem("This question is not open.", statusCode: StatusCodes.Status409Conflict);
        }
        return null;
    }

    private static Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> DraftAsync(Guid itemId, TextBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        MutateAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (loaded, now) =>
        {
            if ((body.Text ?? string.Empty).Length > MaxTextChars)
            {
                return TypedResults.Problem($"Answers can be up to {MaxTextChars:N0} characters.", statusCode: StatusCodes.Status400BadRequest);
            }
            var problem = CheckCurrent(loaded, itemId, now, allowGenerating: false, out var item) ?? NotForCoding(item);
            if (problem is not null)
            {
                return problem;
            }
            item!.Draft = body.Text;
            item.DraftSavedAt = now;
            return null;
        }, notifyOthers: false); // the typing tab already has its own text

    private static Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> AnswerAsync(Guid itemId, TextBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        MutateAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (loaded, now) =>
        {
            var text = (body.Text ?? string.Empty).Trim();
            if (text.Length == 0 || text.Length > MaxTextChars)
            {
                return TypedResults.Problem($"Write an answer (up to {MaxTextChars:N0} characters), or skip the question.", statusCode: StatusCodes.Status400BadRequest);
            }
            var problem = CheckCurrent(loaded, itemId, now, allowGenerating: false, out var item) ?? NotForCoding(item); // a timed-out item is no longer current
            if (problem is not null)
            {
                return problem;
            }
            item!.Answer = text;
            item.Draft = null;
            item.Status = ItemStatus.Answered;
            item.AnsweredAt = now;
            return null;
        });

    private static Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> SkipAsync(Guid itemId, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        MutateAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (loaded, now) =>
        {
            var problem = CheckCurrent(loaded, itemId, now, allowGenerating: true, out var item);
            if (problem is not null)
            {
                return problem;
            }
            queue.Cancel(item!.Id);
            item.Status = ItemStatus.Skipped;
            item.Note = "You skipped this question.";
            item.Draft = null;
            return null;
        });

    private static Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> ResumeAsync(RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        MutateAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, (loaded, now) =>
        {
            if (loaded.Session.SystemPausedAt is not null)
            {
                SessionEngine.Resume(loaded.Session, now);
                audit.AddTenantEvent("assessment.resumed", AuditOutcome.Success, "assessment", loaded.Session.Id);
            }
            return null; // questions still marked "being written" are queued again by MutateAsync
        });

    /// <summary>Allowed recording formats (what browsers' MediaRecorder produces).</summary>
    private static readonly string[] AudioTypes = ["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg"];

    private static async Task<Results<Ok<TranscriptView>, NotFound, ProblemHttpResult>> TranscribeAsync(Guid itemId, string? language, HttpRequest http,
        RequestContext request, DbContext db, Aitr.SharedKernel.Ai.IAiGateway ai, TimeProvider clock)
    {
        var contentType = http.ContentType?.Split(';')[0].Trim().ToLowerInvariant() ?? string.Empty;
        if (!AudioTypes.Contains(contentType))
        {
            return TypedResults.Problem("Send the recording as audio (webm, ogg, mp4, wav or mpeg).", statusCode: StatusCodes.Status415UnsupportedMediaType);
        }
        var loaded = await LoadAsync(db, request.Candidate!.InvitationId, track: false);
        if (loaded is null)
        {
            return TypedResults.NotFound();
        }
        var problem = CheckCurrent(loaded, itemId, clock.GetUtcNow(), allowGenerating: false, out var item);
        if (problem is not null)
        {
            return problem; // only the open question can be answered by voice
        }

        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await http.Body.ReadAsync(chunk, http.HttpContext.RequestAborted)) > 0)
        {
            buffer.Write(chunk, 0, read);
            if (buffer.Length > MaxAudioBytes)
            {
                return TypedResults.Problem("The recording is too long. Keep spoken answers under 5 minutes.", statusCode: StatusCodes.Status413PayloadTooLarge);
            }
        }
        var hint = $"Interview for {loaded.Session.RoleTitle}. Question: {item!.Question}";
        var result = await ai.TranscribeAsync(buffer.ToArray(), contentType, language, hint, http.HttpContext.RequestAborted);
        return result.Outcome switch
        {
            Aitr.SharedKernel.Ai.SpeechOutcome.Ok when result.Text.Length > 0 =>
                TypedResults.Ok(new TranscriptView(result.Text, result.Confidence, result.LowConfidence, result.Language, result.DurationSeconds)),
            Aitr.SharedKernel.Ai.SpeechOutcome.Unavailable =>
                TypedResults.Problem("Voice answers are not available right now. Please type your answer — nothing is lost.", statusCode: StatusCodes.Status503ServiceUnavailable),
            _ => TypedResults.Problem("We could not hear that clearly. Try again closer to the microphone, or type your answer.", statusCode: StatusCodes.Status400BadRequest),
        };
    }

    public const int MaxAudioBytes = 10 * 1024 * 1024;

    private static async Task<Results<NoContent, NotFound, ProblemHttpResult>> EventAsync(EventBody body, RequestContext request, DbContext db, TimeProvider clock)
    {
        if (!SessionEventKind.IsValid(body.Kind ?? string.Empty) || body.Value is < 0 or > 1_000_000)
        {
            return TypedResults.Problem("Unknown event.", statusCode: StatusCodes.Status400BadRequest);
        }
        var session = await db.Set<AssessmentSession>().AsNoTracking().SingleOrDefaultAsync(s => s.InvitationId == request.Candidate!.InvitationId);
        if (session is null)
        {
            return TypedResults.NotFound();
        }
        if (session.State == SessionState.Completed ||
            await db.Set<SessionEvent>().CountAsync(e => e.SessionId == session.Id) >= MaxEventsPerSession)
        {
            return TypedResults.NoContent(); // nothing more to learn; never an error for the candidate
        }
        if (body.ItemId is { } itemId && !await db.Set<InterviewItem>().AnyAsync(i => i.Id == itemId && i.SessionId == session.Id))
        {
            return TypedResults.NotFound();
        }
        var now = clock.GetUtcNow();
        db.Add(new SessionEvent { SessionId = session.Id, ItemId = body.ItemId, Kind = body.Kind!, Value = body.Value, OccurredAt = now });

        // P06-10: losing the camera picture pauses the assessment and getting it back resumes it, through the same
        // pause the engine already uses - so the candidate loses no time and is never failed for it (D28).
        if (body.Kind is SessionEventKind.CameraLost or SessionEventKind.CameraReturned)
        {
            var tracked = await db.Set<AssessmentSession>().SingleAsync(x => x.Id == session.Id);
            if (body.Kind == SessionEventKind.CameraLost && tracked.SystemPausedAt is null && tracked.State != SessionState.Completed)
            {
                tracked.SystemPausedAt = now;
            }
            else if (body.Kind == SessionEventKind.CameraReturned && tracked.SystemPausedAt is not null)
            {
                SessionEngine.Resume(tracked, now);
            }
        }
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }
}
