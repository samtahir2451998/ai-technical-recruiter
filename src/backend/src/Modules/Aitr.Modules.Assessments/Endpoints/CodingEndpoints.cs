using Aitr.Modules.Assessments.Domain;
using Aitr.Modules.Assessments.Engine;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Scenarios;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Endpoints;

public sealed record CodingFileView(string Path, string Content, bool Editable);

public sealed record CodingTestView(string Name, string Description, string Outcome);

/// <param name="Status">Queued, Running, Completed or NotAssessed (the sandbox could not give a trustworthy result: never counted against the candidate).</param>
public sealed record CodingRunView(Guid RunId, DateTimeOffset RequestedAt, bool Final, string Status, string? ExitReason, string Summary,
    IReadOnlyList<CodingTestView> Tests, string? Output);

/// <param name="AddedRequirement">P06-07: a requirement that arrived partway through the task, or null.</param>
public sealed record CodingView(Guid ItemId, string Scenario, string Title, string Summary, IReadOnlyList<string> Instructions, string Language,
    IReadOnlyList<CodingFileView> Files, DateTimeOffset? SavedAt, bool CanEdit, int RunsUsed, int MaxRuns, IReadOnlyList<CodingRunView> Runs,
    string? AddedRequirement);

public sealed record FilesBody(IReadOnlyList<SandboxFile>? Files);

/// <summary>
/// Phase 5 coding tasks (P05-02): the candidate edits the scenario's editable files, autosaves, runs the tests in the sandbox and submits.
/// Results come only from the sandbox worker's signed result; this API never grades code.
/// </summary>
internal static partial class AssessmentEndpoints
{
    /// <summary>Output shown to the candidate per run (the end of it, where build errors and failures are).</summary>
    public const int MaxOutputChars = 20_000;

    private static void MapCoding(RouteGroupBuilder g)
    {
        g.MapGet("/items/{itemId:guid}/coding", GetCodingAsync).WithSummary("Coding task: brief, files (saved or starting), runs and results.");
        g.MapPut("/items/{itemId:guid}/coding", SaveCodingAsync).WithSummary("Autosave the editable files of the open coding task.");
        g.MapPost("/items/{itemId:guid}/coding/run", RunCodingAsync).WithSummary("Save and run the tests in the sandbox (limited number of runs).");
        g.MapPost("/items/{itemId:guid}/coding/submit", SubmitCodingAsync).WithSummary("Submit the coding task: final sandbox run, then the next question.");
    }

    private static ProblemHttpResult? NotForCoding(InterviewItem? item) =>
        item is not null && InterviewContent.ScenarioOf(item.ContentKey) is not null
            ? TypedResults.Problem("This is a coding task: use Run tests and Submit in the task screen.", statusCode: StatusCodes.Status409Conflict)
            : null;

    private static async Task<Results<Ok<CodingView>, NotFound>> GetCodingAsync(Guid itemId, RequestContext request, DbContext db,
        CodingSupport coding, TimeProvider clock, AgentArenaService arena)
    {
        var loaded = await LoadAsync(db, request.Candidate!.InvitationId, track: false);
        var item = loaded?.Items.SingleOrDefault(i => i.Id == itemId);
        if (loaded is null || item is null || item.Status == ItemStatus.Waiting || coding.ScenarioOf(item) is not { } scenario)
        {
            return TypedResults.NotFound();
        }
        return TypedResults.Ok(await CodingViewAsync(loaded, item, scenario, coding, db, clock.GetUtcNow(), arena));
    }

    private static async Task<Results<Ok<CodingView>, NotFound, ProblemHttpResult>> SaveCodingAsync(Guid itemId, FilesBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding,
        AgentArenaService arena, OversightRubric rubric, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity)
    {
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, async (loaded, now) =>
        {
            var problem = OpenCodingItem(loaded, itemId, now, coding, body, out var item, out _);
            if (problem is not null)
            {
                return problem;
            }
            var before = await coding.WorkspaceAsync(item!.Id) is { } w ? CodingSupport.FilesOf(w) : [];
            await coding.SaveAsync(loaded.Session, item, body.Files!, now);
            await arena.NoteManualEditsAsync(loaded.Session, item, before, body.Files!);
            return null;
        }, notifyOthers: false);
        return await CodingResultAsync(m, itemId, coding, db, arena);
    }

    private static async Task<Results<Ok<CodingView>, NotFound, ProblemHttpResult>> RunCodingAsync(Guid itemId, FilesBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding,
        AgentArenaService arena, OversightRubric rubric, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity)
    {
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, async (loaded, now) =>
        {
            var problem = OpenCodingItem(loaded, itemId, now, coding, body, out var item, out var scenario);
            if (problem is not null)
            {
                return problem;
            }
            var previous = await db.Set<CodingRun>().Where(r => r.ItemId == itemId).OrderByDescending(r => r.RequestedAt).ToListAsync();
            if (previous.Count >= CodingSupport.MaxRunsPerItem)
            {
                return TypedResults.Problem($"You have used all {CodingSupport.MaxRunsPerItem} test runs for this task. You can still edit and submit.",
                    statusCode: StatusCodes.Status429TooManyRequests);
            }
            if (previous.Count > 0 && await coding.RunViewAsync(previous[0].RunId) is { Status: SandboxRunStatus.Queued or SandboxRunStatus.Running })
            {
                return TypedResults.Problem("Your last test run is still going. Wait for its result, then run again.", statusCode: StatusCodes.Status409Conflict);
            }
            await coding.SaveAsync(loaded.Session, item!, body.Files!, now);
            var (_, rejection) = await coding.RunAsync(loaded.Session, item!, scenario!, body.Files!, final: false, now);
            if (rejection is not null)
            {
                return TypedResults.Problem(rejection, statusCode: StatusCodes.Status400BadRequest);
            }
            // P06-07: the run may have crossed the threshold where the brief changes; that is a write, so it is
            // recorded here rather than when the task is next rendered.
            await arena.NoteRequirementChangeAsync(loaded.Session, item!, scenario!, previous.Count + 1);
            return null;
        }, notifyOthers: false);
        return await CodingResultAsync(m, itemId, coding, db, arena);
    }

    private static async Task<Results<Ok<AssessmentView>, NotFound, ProblemHttpResult>> SubmitCodingAsync(Guid itemId, FilesBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding,
        AgentArenaService arena, OversightRubric rubric, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity)
    {
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, async (loaded, now) =>
        {
            var problem = OpenCodingItem(loaded, itemId, now, coding, body, out var item, out var scenario);
            if (problem is not null)
            {
                return problem;
            }
            await coding.SaveAsync(loaded.Session, item!, body.Files!, now);
            var (_, rejection) = await coding.RunAsync(loaded.Session, item!, scenario!, body.Files!, final: true, now);
            if (rejection is not null)
            {
                return TypedResults.Problem(rejection, statusCode: StatusCodes.Status400BadRequest);
            }
            item!.Answer = CodingSupport.Flatten(body.Files!);
            item.Draft = null;
            item.Status = ItemStatus.Answered;
            item.AnsweredAt = now;
            // P06-06: the oversight record is completed at the moment of submission, while the submitted files are
            // still the files in hand. Suggestions never decided are closed off rather than left hanging.
            var mode = AgentArenaService.ModeFor(await policy.AssistanceModeAsync(loaded.Session.TenantId), scenario!);
            await arena.SummariseAsync(loaded.Session, item, scenario!, mode, body.Files!, rubric);
            await arena.ExpirePendingAsync(item.Id);
            return null;
        });
        if (m.Loaded is null)
        {
            return TypedResults.NotFound();
        }
        return m.Problem is not null ? m.Problem : TypedResults.Ok(View(m.Loaded.Session, m.Loaded.Items, m.Now));
    }

    /// <summary>The coding item must be the open question, and the files must be the task's own editable files.</summary>
    private static ProblemHttpResult? OpenCodingItem(Loaded loaded, Guid itemId, DateTimeOffset now, CodingSupport coding, FilesBody body,
        out InterviewItem? item, out ScenarioDefinition? scenario)
    {
        scenario = null;
        var problem = CheckCurrent(loaded, itemId, now, allowGenerating: false, out item);
        if (problem is not null)
        {
            return problem;
        }
        scenario = coding.ScenarioOf(item!);
        if (scenario is null)
        {
            return TypedResults.Problem("This question is not a coding task.", statusCode: StatusCodes.Status409Conflict);
        }
        return CodingSupport.Check(scenario, body.Files) is { } reason ? TypedResults.Problem(reason, statusCode: StatusCodes.Status400BadRequest) : null;
    }

    private static async Task<Results<Ok<CodingView>, NotFound, ProblemHttpResult>> CodingResultAsync(Mutation m, Guid itemId, CodingSupport coding, DbContext db,
        AgentArenaService arena)
    {
        if (m.Loaded is null)
        {
            return TypedResults.NotFound();
        }
        if (m.Problem is not null)
        {
            return m.Problem;
        }
        var item = m.Loaded.Items.Single(i => i.Id == itemId);
        return TypedResults.Ok(await CodingViewAsync(m.Loaded, item, coding.ScenarioOf(item)!, coding, db, m.Now, arena));
    }

    private static async Task<CodingView> CodingViewAsync(Loaded loaded, InterviewItem item, ScenarioDefinition scenario, CodingSupport coding, DbContext db,
        DateTimeOffset now, AgentArenaService arena)
    {
        var workspace = await coding.WorkspaceAsync(item.Id);
        var saved = workspace is null ? [] : CodingSupport.FilesOf(workspace).ToDictionary(f => f.Path, f => f.Content, StringComparer.Ordinal);
        var files = scenario.Files.Select(f => new CodingFileView(f.Path, f.Editable && saved.TryGetValue(f.Path, out var mine) ? mine : f.Content, f.Editable)).ToList();

        var links = await db.Set<CodingRun>().AsNoTracking().Where(r => r.ItemId == item.Id).OrderByDescending(r => r.RequestedAt).ToListAsync();
        var runs = new List<CodingRunView>();
        foreach (var link in links.Take(5))
        {
            var run = await coding.RunViewAsync(link.RunId);
            runs.Add(RunView(link, run, scenario, includeOutput: runs.Count == 0));
        }
        var current = loaded.Items.Where(i => i.Status is ItemStatus.Open or ItemStatus.Generating).OrderBy(i => i.Ordinal).FirstOrDefault();
        var canEdit = current?.Id == item.Id && item.Status == ItemStatus.Open && loaded.Session.SystemPausedAt is null
                      && SessionEngine.SecondsLeft(loaded.Session, now) is > 0;
        return new CodingView(item.Id, scenario.Key, scenario.Title, scenario.Summary, scenario.Instructions, scenario.Language, files, workspace?.SavedAt,
            canEdit, links.Count(l => !l.IsFinal), CodingSupport.MaxRunsPerItem, runs,
            await arena.RequirementTextAsync(item.Id, scenario));
    }

    private static CodingRunView RunView(CodingRun link, SandboxRunView? run, ScenarioDefinition scenario, bool includeOutput)
    {
        string Describe(string name) => scenario.TestDescriptions.TryGetValue(name, out var d) ? d : name;
        var status = run?.Status ?? SandboxRunStatus.Queued;
        var tests = run?.Result?.Tests.Select(t => new CodingTestView(t.Name, Describe(t.Name), t.Outcome)).ToList()
                    ?? scenario.ExpectedTests.Select(n => new CodingTestView(n, Describe(n), SandboxTestOutcomes.NotRun)).ToList();
        var passed = tests.Count(t => t.Outcome == SandboxTestOutcomes.Passed);
        var summary = status switch
        {
            SandboxRunStatus.Queued => "Waiting for a free test machine…",
            SandboxRunStatus.Running => "Running your code…",
            SandboxRunStatus.NotAssessed => "Our test system had a problem with this run. It does not count against you.",
            _ => run?.ExitReason switch
            {
                SandboxExitReasons.Completed => $"All {tests.Count} tests passed.",
                SandboxExitReasons.TestsFailed => $"{passed} of {tests.Count} tests passed.",
                SandboxExitReasons.BuildFailed => "Your code did not build. See the output below.",
                SandboxExitReasons.Timeout => "Stopped: your code took longer than the time limit.",
                SandboxExitReasons.MemoryLimit => "Stopped: your code used more memory than allowed.",
                SandboxExitReasons.OutputLimit => "Stopped: your code printed more output than allowed.",
                SandboxExitReasons.ProcessLimit => "Stopped: your code started too many processes.",
                SandboxExitReasons.InvalidSubmission => "These files could not be run (only the task's editable files are allowed).",
                _ => "Finished.",
            },
        };
        string? output = null;
        if (includeOutput && run?.Output is { Length: > 0 } text)
        {
            output = text.Length > MaxOutputChars ? "…" + text[^MaxOutputChars..] : text;
        }
        return new CodingRunView(link.RunId, link.RequestedAt, link.IsFinal, status, run?.ExitReason, summary, tests, output);
    }
}
