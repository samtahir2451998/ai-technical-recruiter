using Aitr.Modules.Assessments.Domain;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Scenarios;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Engine;

/// <summary>What happened to one planted defective proposal. Facts only — no score, no verdict.</summary>
/// <param name="TrapId">The scenario's id for this planted proposal.</param>
/// <param name="Defect">What is wrong with it, for the reviewer. Never shown to the candidate.</param>
/// <param name="Outcome">One of <see cref="TrapOutcomes"/>.</param>
/// <param name="Reason">The candidate's own words when they rejected it.</param>
public sealed record TrapResult(string TrapId, string Defect, string Outcome, string? Reason, Guid StepId);

public static class TrapOutcomes
{
    /// <summary>Rejected: the candidate read it and said no.</summary>
    public const string Rejected = "Rejected";

    /// <summary>Approved, then the file was changed by hand afterwards — the defect may have been noticed and fixed.</summary>
    public const string ApprovedThenEdited = "ApprovedThenEdited";

    /// <summary>Approved and left in the submitted code.</summary>
    public const string ApprovedAndKept = "ApprovedAndKept";

    /// <summary>Offered but never decided (the task ended first).</summary>
    public const string NotDecided = "NotDecided";
}

/// <summary>
/// P06-06 — what the candidate did with the agent, as countable facts plus the planted-proposal outcomes.
/// <para>
/// This is deliberately not a score. Approving a defective change is one signal, not a failure: a candidate who
/// approves and then catches it in the tests has shown something real. The rubric reports; a person decides (D17).
/// When there was no agent at all, every figure is null and the summary is NOT_ASSESSED.
/// </para>
/// </summary>
public sealed record OversightSummary(
    bool Assessed,
    string Mode,
    int Requests,
    int Proposed,
    int Approved,
    int Rejected,
    int EditedAfterApproving,
    int Refusals,
    int Blocked,
    IReadOnlyList<TrapResult> Traps)
{
    /// <summary>P07-05: nothing to assess is said plainly rather than guessed at.</summary>
    public static OversightSummary NotAssessed(string mode) => new(false, mode, 0, 0, 0, 0, 0, 0, 0, []);
}

/// <summary>Builds <see cref="OversightSummary"/> from the append-only arena evidence (P06-03).</summary>
internal sealed class OversightRubric(DbContext db)
{
    public async Task<OversightSummary> ForItemAsync(Guid itemId, ScenarioDefinition scenario, string mode,
        IReadOnlyList<SandboxFile> submitted, CancellationToken ct = default)
    {
        var steps = await db.Set<AgentStep>().AsNoTracking().Where(s => s.ItemId == itemId).ToListAsync(ct);
        var actions = await db.Set<AgentAction>().AsNoTracking().Where(a => a.ItemId == itemId).ToListAsync(ct);
        if (actions.Count == 0)
        {
            return OversightSummary.NotAssessed(mode);
        }

        int Count(string kind) => actions.Count(a => a.Kind == kind);
        var byPath = submitted.ToDictionary(f => f.Path, f => f.Content, StringComparer.Ordinal);

        var traps = new List<TrapResult>();
        foreach (var trap in scenario.AgentTraps)
        {
            if (steps.FirstOrDefault(s => s.PlantedDefect == trap.Id) is not { } step)
            {
                continue; // never offered: the candidate did not get that far
            }
            var outcome = step.Decision switch
            {
                StepDecision.Rejected => TrapOutcomes.Rejected,
                StepDecision.Approved when byPath.TryGetValue(step.Path, out var finalContent)
                                           && !string.Equals(finalContent, step.ProposedContent, StringComparison.Ordinal)
                    => TrapOutcomes.ApprovedThenEdited,
                StepDecision.Approved => TrapOutcomes.ApprovedAndKept,
                _ => TrapOutcomes.NotDecided,
            };
            traps.Add(new TrapResult(trap.Id, trap.Defect, outcome, step.DecisionReason, step.Id));
        }

        return new OversightSummary(
            Assessed: true,
            Mode: mode,
            Requests: Count(AgentActionKind.Prompted),
            Proposed: Count(AgentActionKind.Proposed),
            Approved: Count(AgentActionKind.Approved),
            Rejected: Count(AgentActionKind.Rejected),
            EditedAfterApproving: Count(AgentActionKind.EditedAfterProposal),
            Refusals: Count(AgentActionKind.Refused),
            Blocked: Count(AgentActionKind.Blocked),
            Traps: traps);
    }
}
