using System.Text;
using System.Text.Json;
using Aitr.Modules.Assessments.Domain;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Scenarios;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Engine;

/// <summary>
/// Phase 5 coding tasks inside the interview: which scenario an item uses, which files a candidate may send, saving them, and asking the
/// sandbox to run them (through the Execution module). Grading stays with the sandbox worker; nothing here decides pass or fail.
/// </summary>
internal sealed class CodingSupport(DbContext db, ISandboxRuns runs, IScenarioCatalog catalog)
{
    /// <summary>Practice runs per task (Run tests). Submitting and the automatic run at time-out do not count.</summary>
    public const int MaxRunsPerItem = 15;

    public ScenarioDefinition? ScenarioOf(InterviewItem item) =>
        InterviewContent.ScenarioOf(item.ContentKey) is { } r ? catalog.Find(r.Id, r.Version) : null;

    /// <summary>Only the scenario's editable files, each once, within the sandbox size and path rules (checked again by the worker).</summary>
    public static string? Check(ScenarioDefinition scenario, IReadOnlyList<SandboxFile>? files)
    {
        if (files is null || files.Count == 0)
        {
            return "No files were sent.";
        }
        var editable = scenario.Files.Where(f => f.Editable).Select(f => f.Path).ToHashSet(StringComparer.Ordinal);
        if (files.Any(f => f?.Path is null || !editable.Contains(f.Path)))
        {
            return "Only the task's editable files can be saved.";
        }
        return SandboxSubmissionRules.Validate(files, scenario.Kind, scenario.EditablePaths);
    }

    public Task<CodingWorkspace?> WorkspaceAsync(Guid itemId, CancellationToken ct = default) =>
        db.Set<CodingWorkspace>().SingleOrDefaultAsync(w => w.ItemId == itemId, ct);

    public async Task SaveAsync(AssessmentSession session, InterviewItem item, IReadOnlyList<SandboxFile> files, DateTimeOffset now, CancellationToken ct = default)
    {
        var workspace = await WorkspaceAsync(item.Id, ct);
        if (workspace is null)
        {
            workspace = new CodingWorkspace { SessionId = session.Id, ItemId = item.Id };
            db.Add(workspace);
        }
        workspace.FilesJson = JsonSerializer.Serialize(files, SandboxJson.Options);
        workspace.SavedAt = now;
    }

    public static IReadOnlyList<SandboxFile> FilesOf(CodingWorkspace workspace) =>
        JsonSerializer.Deserialize<List<SandboxFile>>(workspace.FilesJson, SandboxJson.Options) ?? [];

    /// <summary>Queues the files in the sandbox (same files → the same run) and links the run to the item.</summary>
    public async Task<(Guid? RunId, string? Problem)> RunAsync(AssessmentSession session, InterviewItem item, ScenarioDefinition scenario,
        IReadOnlyList<SandboxFile> files, bool final, DateTimeOffset now, CancellationToken ct = default)
    {
        var outcome = await runs.SubmitAsync(new SandboxSubmission(session.Id, item.Id, scenario.Id, scenario.Version, scenario.Kind, files), ct);
        if (outcome.RunId is not { } runId)
        {
            return (null, outcome.Rejection);
        }
        var linked = await db.Set<CodingRun>().SingleOrDefaultAsync(r => r.ItemId == item.Id && r.RunId == runId, ct);
        if (linked is null)
        {
            db.Add(new CodingRun { SessionId = session.Id, ItemId = item.Id, RunId = runId, RequestedAt = now, IsFinal = final });
        }
        else if (final)
        {
            linked.IsFinal = true;
        }
        return (runId, null);
    }

    public Task<SandboxRunView?> RunViewAsync(Guid runId, CancellationToken ct = default) => runs.GetAsync(runId, ct);

    /// <summary>
    /// When Stage 2 time runs out, the last saved code of each unfinished coding task is still run and kept as the answer (so Stage 3 and the
    /// reviewer can see it). Nothing saved → nothing to run.
    /// </summary>
    public async Task FinalizeTimedOutAsync(AssessmentSession session, List<InterviewItem> items, DateTimeOffset now, CancellationToken ct = default)
    {
        foreach (var item in items.Where(i => i.Stage == 2 && i.Status == ItemStatus.TimedOut && i.Answer is null && InterviewContent.ScenarioOf(i.ContentKey) is not null))
        {
            if (ScenarioOf(item) is not { } scenario || await WorkspaceAsync(item.Id, ct) is not { } workspace)
            {
                continue;
            }
            var files = FilesOf(workspace);
            if (Check(scenario, files) is not null || (await RunAsync(session, item, scenario, files, final: true, now, ct)).RunId is null)
            {
                continue;
            }
            item.Answer = Flatten(files);
            item.Note = "Time ran out. Your last saved code was run and kept.";
        }
    }

    /// <summary>The submitted files as one text (file headers included), used as the item's answer for Stage 3 follow-ups.</summary>
    public static string Flatten(IReadOnlyList<SandboxFile> files)
    {
        var sb = new StringBuilder();
        foreach (var f in files.OrderBy(f => f.Path, StringComparer.Ordinal))
        {
            var comment = f.Path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase) ? "--" : "//";
            sb.Append(comment).Append(" File: ").Append(f.Path).Append('\n').Append(f.Content.TrimEnd()).Append("\n\n");
        }
        var text = sb.ToString().TrimEnd();
        return text.Length > Endpoints.AssessmentEndpoints.MaxTextChars ? text[..Endpoints.AssessmentEndpoints.MaxTextChars] : text;
    }
}
