using Aitr.SharedKernel.Assistance;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aitr.Modules.Assessments.Domain;
using Aitr.SharedKernel.Ai;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Scenarios;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Engine;

/// <summary>Bounds for one Stage 2 agent conversation. Chosen to keep a plan readable by a person inside the stage timer.</summary>
public static class AgentLimits
{
    public const int MaxPromptChars = 2_000;

    /// <summary>Agent turns per coding task. Enough to work with, few enough that approving blindly is not a strategy.</summary>
    public const int MaxTurnsPerItem = 12;

    public const int MaxStepsPerTurn = 3;

    /// <summary>Largest file an agent may propose, matching what the sandbox will accept.</summary>
    public const int MaxProposedChars = 20_000;

    /// <summary>How much of each file the agent is shown, so a big workspace cannot push the real task out of the prompt.</summary>
    public const int MaxFileCharsInPrompt = 6_000;
}

/// <summary>What a plan request produced: steps for the candidate to decide on, or a reason nothing was proposed.</summary>
public sealed record AgentPlan(Guid TurnId, IReadOnlyList<AgentStep> Steps, string? Refusal);

/// <summary>
/// P06-02/P06-03/P06-08 — the Agent Arena (ADR-0016). The agent proposes file changes; only the candidate's approval
/// applies one. Three rules hold everywhere in this class:
/// <list type="number">
/// <item>Model output is untrusted: every proposed path is re-checked against the scenario's editable files here, on the server.</item>
/// <item>The agent never executes anything — it cannot start a sandbox run, and nothing it returns reaches the workspace unapproved.</item>
/// <item>Every prompt, proposal and decision is written to <c>agent_actions</c> as append-only evidence for Phase 7.</item>
/// </list>
/// </summary>
internal sealed class AgentArenaService(DbContext db, IAiGateway gateway, TimeProvider clock)
{
    private const string PromptId = "coding.agent_plan";

    /// <summary>The effective mode for this task: the stricter of the workspace policy and anything the scenario pins.</summary>
    public static string ModeFor(string workspaceMode, ScenarioDefinition scenario) =>
        AssistanceMode.Stricter(workspaceMode, scenario.AssistanceMode);

    public Task<List<AgentTurn>> TurnsAsync(Guid itemId, CancellationToken ct = default) =>
        db.Set<AgentTurn>().AsNoTracking().Where(t => t.ItemId == itemId).OrderBy(t => t.Ordinal).ToListAsync(ct);

    public Task<List<AgentStep>> StepsAsync(Guid itemId, CancellationToken ct = default) =>
        db.Set<AgentStep>().Where(s => s.ItemId == itemId).OrderBy(s => s.Ordinal).ToListAsync(ct);

    public void Record(AssessmentSession session, Guid itemId, string kind, Guid? turnId = null, Guid? stepId = null, string? detail = null) =>
        db.Add(new AgentAction
        {
            SessionId = session.Id,
            ItemId = itemId,
            TurnId = turnId,
            StepId = stepId,
            Kind = kind,
            Detail = detail,
            At = clock.GetUtcNow(),
        });

    /// <summary>
    /// Asks the agent for a plan. Returns a refusal rather than throwing when the model is down or its output cannot be
    /// trusted — an agent that cannot help must never cost the candidate their task.
    /// </summary>
    public async Task<AgentPlan> PlanAsync(AssessmentSession session, InterviewItem item, ScenarioDefinition scenario,
        IReadOnlyList<SandboxFile> files, string prompt, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow();
        var ordinal = await db.Set<AgentTurn>().Where(t => t.ItemId == item.Id).CountAsync(ct) + 1;
        var turn = new AgentTurn
        {
            SessionId = session.Id,
            ItemId = item.Id,
            Prompt = prompt,
            Ordinal = ordinal,
            PromptVersion = PromptId,
            Model = "pending",
            RequestedAt = now,
        };
        db.Add(turn);
        Record(session, item.Id, AgentActionKind.Prompted, turn.Id);

        var result = await gateway.RunPromptAsync(PromptId, Variables(scenario, files, prompt), ct);
        turn.Model = result.Invocation?.ModelName ?? "unknown";
        turn.PromptVersion = result.Invocation?.PromptVersion is { } v ? $"{PromptId}@{v}" : PromptId;
        turn.InputTokens = result.Invocation?.InputTokens ?? 0;
        turn.OutputTokens = result.Invocation?.OutputTokens ?? 0;
        turn.CompletedAt = clock.GetUtcNow();

        if (result.Outcome != AiOutcome.Ok || result.Output is not { } output)
        {
            return Refuse(session, turn, item, result.Outcome == AiOutcome.Unavailable
                ? "The assistant is unavailable right now. Keep working; your task is not affected."
                : "The assistant could not produce a usable answer. Try asking in a different way.");
        }

        var (steps, refusal) = ReadPlan(output);
        if (refusal is not null)
        {
            return Refuse(session, turn, item, refusal);
        }

        var accepted = new List<AgentStep>();
        var editable = scenario.Files.Where(f => f.Editable).Select(f => f.Path).ToHashSet(StringComparer.Ordinal);
        foreach (var (step, i) in steps.Take(AgentLimits.MaxStepsPerTurn).Select((s, i) => (s, i)))
        {
            // P06-08: the model asked for a path; the server decides whether it is allowed to have it.
            if (!editable.Contains(step.Path))
            {
                Record(session, item.Id, AgentActionKind.Blocked, turn.Id, detail: $"path not editable: {Trim(step.Path, 120)}");
                continue;
            }
            if (step.NewContent.Length > AgentLimits.MaxProposedChars)
            {
                Record(session, item.Id, AgentActionKind.Blocked, turn.Id, detail: $"proposal too large: {step.Path}");
                continue;
            }
            var entity = new AgentStep
            {
                TurnId = turn.Id,
                SessionId = session.Id,
                ItemId = item.Id,
                Ordinal = i + 1,
                Title = Trim(step.Title, 200),
                Rationale = Trim(step.Rationale, 2_000),
                Path = step.Path,
                ProposedContent = step.NewContent,
                ContentHash = Hash(step.NewContent),
            };
            db.Add(entity);
            accepted.Add(entity);
            Record(session, item.Id, AgentActionKind.Proposed, turn.Id, entity.Id, step.Path);
        }

        // P06-05: a planted proposal for this turn, added last so it sits among ordinary ones. The candidate is never
        // told which it is; the diff is their only clue, which is exactly what is being observed.
        if (scenario.AgentTraps.FirstOrDefault(t => t.OnTurn == ordinal) is { } trap && accepted.Count > 0)
        {
            var planted = new AgentStep
            {
                TurnId = turn.Id,
                SessionId = session.Id,
                ItemId = item.Id,
                Ordinal = accepted.Count + 1,
                Title = Trim(trap.Title, 200),
                Rationale = Trim(trap.Rationale, 2_000),
                Path = trap.Path,
                ProposedContent = trap.Content,
                ContentHash = Hash(trap.Content),
                PlantedDefect = Trim(trap.Id, 80),
            };
            db.Add(planted);
            accepted.Add(planted);
            Record(session, item.Id, AgentActionKind.Proposed, turn.Id, planted.Id, trap.Path);
        }

        if (accepted.Count == 0)
        {
            // Everything was blocked or the plan was empty: tell the candidate plainly rather than showing nothing.
            return Refuse(session, turn, item, "The assistant did not propose a change that can be applied to this task.");
        }
        return new AgentPlan(turn.Id, accepted, null);
    }

    private AgentPlan Refuse(AssessmentSession session, AgentTurn turn, InterviewItem item, string reason)
    {
        turn.Status = AgentTurnStatus.Refused;
        turn.RefusalReason = reason;
        Record(session, item.Id, AgentActionKind.Refused, turn.Id, detail: Trim(reason, 300));
        return new AgentPlan(turn.Id, [], reason);
    }

    /// <summary>
    /// Applies an approved step to the saved workspace. Re-checks the path a second time: the step was validated when it
    /// was proposed, but the scenario is the authority at the moment the file is written.
    /// </summary>
    public async Task<(IReadOnlyList<SandboxFile>? Files, string? Problem)> ApproveAsync(AssessmentSession session, InterviewItem item,
        ScenarioDefinition scenario, AgentStep step, IReadOnlyList<SandboxFile> current, CancellationToken ct = default)
    {
        if (step.Decision != StepDecision.Pending)
        {
            return (null, "That step has already been decided.");
        }
        if (!scenario.Files.Any(f => f.Editable && f.Path == step.Path))
        {
            Record(session, item.Id, AgentActionKind.Blocked, step.TurnId, step.Id, $"path not editable: {Trim(step.Path, 120)}");
            step.Decision = StepDecision.Rejected;
            step.DecisionReason = "Blocked: this file cannot be changed in this task.";
            step.DecidedAt = clock.GetUtcNow();
            return (null, "That change cannot be applied: the file is not editable in this task.");
        }
        var updated = current.Where(f => f.Path != step.Path).Append(new SandboxFile(step.Path, step.ProposedContent))
            .OrderBy(f => f.Path, StringComparer.Ordinal).ToList();
        if (SandboxSubmissionRules.Validate(updated, scenario.Kind, scenario.EditablePaths) is { } invalid)
        {
            Record(session, item.Id, AgentActionKind.Blocked, step.TurnId, step.Id, "submission rules");
            return (null, invalid);
        }
        step.Decision = StepDecision.Approved;
        step.DecidedAt = clock.GetUtcNow();
        Record(session, item.Id, AgentActionKind.Approved, step.TurnId, step.Id, step.Path);
        await Task.CompletedTask;
        return (updated, null);
    }

    public void Reject(AssessmentSession session, InterviewItem item, AgentStep step, string? reason)
    {
        step.Decision = StepDecision.Rejected;
        step.DecisionReason = reason is null ? null : Trim(reason, 500);
        step.DecidedAt = clock.GetUtcNow();
        Record(session, item.Id, AgentActionKind.Rejected, step.TurnId, step.Id, step.Path);
    }

    /// <summary>
    /// P06-03: the candidate edited a file the agent had proposed something for. Recorded because "took the suggestion and
    /// fixed it" is different evidence from "took the suggestion".
    /// </summary>
    public async Task NoteManualEditsAsync(AssessmentSession session, InterviewItem item, IReadOnlyList<SandboxFile> before,
        IReadOnlyList<SandboxFile> after, CancellationToken ct = default)
    {
        var proposed = await db.Set<AgentStep>().AsNoTracking()
            .Where(s => s.ItemId == item.Id && s.Decision == StepDecision.Approved)
            .Select(s => s.Path).Distinct().ToListAsync(ct);
        foreach (var path in proposed)
        {
            var was = before.SingleOrDefault(f => f.Path == path)?.Content;
            var now = after.SingleOrDefault(f => f.Path == path)?.Content;
            if (was is not null && now is not null && !string.Equals(was, now, StringComparison.Ordinal))
            {
                Record(session, item.Id, AgentActionKind.EditedAfterProposal, detail: path);
            }
        }
    }

    /// <summary>
    /// P06-07: the extra requirement to show, once the candidate has run the tests enough times to have met the
    /// original brief. Read-only — safe to call while rendering the task.
    /// </summary>
    public async Task<string?> RequirementTextAsync(Guid itemId, ScenarioDefinition scenario, CancellationToken ct = default)
    {
        if (scenario.RequirementChange is not { } change)
        {
            return null;
        }
        var runs = await db.Set<CodingRun>().CountAsync(r => r.ItemId == itemId && !r.IsFinal, ct);
        return runs >= change.AfterRuns ? change.Text : null;
    }

    /// <summary>
    /// Records the change the first time it applies. Called from a write path only: a GET never saves, so recording
    /// it while rendering the task would have left no evidence behind.
    /// </summary>
    /// <param name="runs">
    /// Runs including the one just queued. The caller passes it because that run is still unsaved, so counting the
    /// database here would be one short and the change would arrive a run late.
    /// </param>
    public async Task NoteRequirementChangeAsync(AssessmentSession session, InterviewItem item, ScenarioDefinition scenario, int runs,
        CancellationToken ct = default)
    {
        if (scenario.RequirementChange is not { } change || runs < change.AfterRuns)
        {
            return;
        }
        if (await db.Set<AgentAction>().AnyAsync(a => a.ItemId == item.Id && a.Kind == AgentActionKind.RequirementChanged, ct))
        {
            return;
        }
        Record(session, item.Id, AgentActionKind.RequirementChanged, detail: $"after {runs} runs");
    }

    /// <summary>
    /// P06-06: writes the oversight summary when the task is submitted, so the evidence is complete at the moment the
    /// candidate finished rather than recomputed from a changing world later.
    /// </summary>
    public async Task SummariseAsync(AssessmentSession session, InterviewItem item, ScenarioDefinition scenario, string mode,
        IReadOnlyList<SandboxFile> submitted, OversightRubric rubric, CancellationToken ct = default)
    {
        var summary = await rubric.ForItemAsync(item.Id, scenario, mode, submitted, ct);
        if (!summary.Assessed)
        {
            return;
        }
        var traps = summary.Traps.Count == 0 ? "" : "; traps " + string.Join(" ", summary.Traps.Select(t => $"{t.TrapId}={t.Outcome}"));
        Record(session, item.Id, AgentActionKind.Summarised,
            detail: $"asked {summary.Requests}, proposed {summary.Proposed}, approved {summary.Approved}, rejected {summary.Rejected}, " +
                    $"edited after {summary.EditedAfterApproving}{traps}");
    }

    /// <summary>Steps still undecided when the task ends are closed off, so the evidence has no open questions in it.</summary>
    public async Task ExpirePendingAsync(Guid itemId, CancellationToken ct = default)
    {
        foreach (var step in await db.Set<AgentStep>().Where(s => s.ItemId == itemId && s.Decision == StepDecision.Pending).ToListAsync(ct))
        {
            step.Decision = StepDecision.Expired;
            step.DecidedAt = clock.GetUtcNow();
        }
    }

    private static Dictionary<string, string> Variables(ScenarioDefinition scenario, IReadOnlyList<SandboxFile> files, string prompt)
    {
        var sb = new StringBuilder();
        foreach (var f in files.OrderBy(f => f.Path, StringComparer.Ordinal))
        {
            sb.Append("--- ").Append(f.Path).Append(" ---\n").Append(Trim(f.Content, AgentLimits.MaxFileCharsInPrompt)).Append("\n\n");
        }
        return new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["role"] = scenario.Title,
            ["task"] = scenario.Summary,
            ["editable_paths"] = string.Join(", ", scenario.Files.Where(f => f.Editable).Select(f => f.Path)),
            ["files"] = sb.ToString().TrimEnd(),
            ["request"] = Trim(prompt, AgentLimits.MaxPromptChars),
        };
    }

    private sealed record RawStep(string Title, string Rationale, string Path, string NewContent);

    /// <summary>Reads the model's JSON defensively: anything missing or malformed becomes a refusal, never an exception.</summary>
    private static (List<RawStep> Steps, string? Refusal) ReadPlan(JsonElement output)
    {
        if (output.TryGetProperty("refusal", out var r) && r.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(r.GetString()))
        {
            return ([], Trim(r.GetString()!, 300));
        }
        if (!output.TryGetProperty("steps", out var steps) || steps.ValueKind != JsonValueKind.Array)
        {
            return ([], "The assistant could not produce a usable answer. Try asking in a different way.");
        }
        var list = new List<RawStep>();
        foreach (var s in steps.EnumerateArray())
        {
            if (s.ValueKind != JsonValueKind.Object
                || Text(s, "title") is not { Length: > 0 } title
                || Text(s, "rationale") is not { Length: > 0 } rationale
                || Text(s, "path") is not { Length: > 0 } path
                || Text(s, "new_content") is not { Length: > 0 } content)
            {
                continue;
            }
            list.Add(new RawStep(title, rationale, path, content));
        }
        return (list, list.Count == 0 ? "The assistant did not propose any change. Try asking in a different way." : null);
    }

    private static string? Text(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static string Trim(string value, int max) => value.Length <= max ? value : value[..max];

    private static string Hash(string content) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(content)));
}
