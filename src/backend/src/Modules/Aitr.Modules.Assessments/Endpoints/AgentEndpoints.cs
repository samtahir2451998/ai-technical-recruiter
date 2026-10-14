using Aitr.SharedKernel.Assistance;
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

/// <param name="PlantedDefect">Never sent to the candidate — withheld in <see cref="AgentEndpointsMapper"/>.</param>
public sealed record AgentStepView(Guid StepId, int Ordinal, string Title, string Rationale, string Path, string ProposedContent, string Decision,
    string? DecisionReason);

public sealed record AgentTurnView(Guid TurnId, int Ordinal, string Prompt, string Status, string? RefusalReason, IReadOnlyList<AgentStepView> Steps);

/// <param name="Mode">"off", "assisted" or "review_only" — what the agent may do in this task.</param>
public sealed record AgentView(Guid ItemId, string Mode, int TurnsUsed, int MaxTurns, IReadOnlyList<AgentTurnView> Turns);

public sealed record AgentPromptBody(string? Prompt, IReadOnlyList<SandboxFile>? Files);

public sealed record AgentDecisionBody(string? Reason, IReadOnlyList<SandboxFile>? Files);

/// <summary>
/// P06-02/03/04/08 — the Agent Arena endpoints (ADR-0016). The candidate asks the agent for a plan, then approves or
/// rejects each step. Approving is the only thing that writes agent output into the workspace, and the server re-checks
/// the file is editable before it does. Nothing here can start a sandbox run.
/// </summary>
internal static partial class AssessmentEndpoints
{
    private static void MapAgent(RouteGroupBuilder g)
    {
        g.MapGet("/items/{itemId:guid}/agent", GetAgentAsync).WithSummary("Agent arena: mode, turns used and every proposal with its decision.");
        g.MapPost("/items/{itemId:guid}/agent/ask", AskAgentAsync).WithSummary("Ask the coding agent for a plan. Proposals are not applied.");
        g.MapPost("/items/{itemId:guid}/agent/steps/{stepId:guid}/approve", ApproveStepAsync).WithSummary("Apply one proposed step to the workspace.");
        g.MapPost("/items/{itemId:guid}/agent/steps/{stepId:guid}/reject", RejectStepAsync).WithSummary("Discard one proposed step, with an optional reason.");
    }

    private static async Task<Results<Ok<AgentView>, NotFound>> GetAgentAsync(Guid itemId, RequestContext request, DbContext db, CodingSupport coding,
        AgentArenaService arena, IWorkspaceDirectory policy)
    {
        var loaded = await LoadAsync(db, request.Candidate!.InvitationId, track: false);
        var item = loaded?.Items.SingleOrDefault(i => i.Id == itemId);
        if (loaded is null || item is null || item.Status == ItemStatus.Waiting || coding.ScenarioOf(item) is not { } scenario)
        {
            return TypedResults.NotFound();
        }
        return TypedResults.Ok(await AgentViewAsync(item, scenario, arena, await policy.AssistanceModeAsync(loaded.Session.TenantId)));
    }

    private static async Task<Results<Ok<AgentView>, NotFound, ProblemHttpResult>> AskAgentAsync(Guid itemId, AgentPromptBody body, RequestContext request,
        DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock, CodingSupport coding,
        AgentArenaService arena, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity)
    {
        string? mode = null;
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, async (loaded, now) =>
        {
            var files = new FilesBody(body.Files);
            var problem = OpenCodingItem(loaded, itemId, now, coding, files, out var item, out var scenario);
            if (problem is not null)
            {
                return problem;
            }
            mode = AgentArenaService.ModeFor(await policy.AssistanceModeAsync(loaded.Session.TenantId), scenario!);
            if (mode != AssistanceMode.Assisted)
            {
                return TypedResults.Problem("The coding assistant is not available for this task.", statusCode: StatusCodes.Status403Forbidden);
            }
            if (string.IsNullOrWhiteSpace(body.Prompt))
            {
                return TypedResults.Problem("Type what you would like the assistant to do.", statusCode: StatusCodes.Status400BadRequest);
            }
            if (body.Prompt.Length > AgentLimits.MaxPromptChars)
            {
                return TypedResults.Problem($"Keep your request under {AgentLimits.MaxPromptChars} characters.", statusCode: StatusCodes.Status400BadRequest);
            }
            if (await db.Set<AgentTurn>().CountAsync(t => t.ItemId == itemId) >= AgentLimits.MaxTurnsPerItem)
            {
                return TypedResults.Problem($"You have used all {AgentLimits.MaxTurnsPerItem} assistant requests for this task. You can still edit and submit.",
                    statusCode: StatusCodes.Status429TooManyRequests);
            }
            // The candidate's current editor contents are saved first, so the agent plans against what they can see.
            await coding.SaveAsync(loaded.Session, item!, body.Files!, now);
            await arena.PlanAsync(loaded.Session, item!, scenario!, body.Files!, body.Prompt);
            return null;
        }, notifyOthers: false);
        return await AgentResultAsync(m, itemId, coding, arena, policy);
    }

    private static Task<Results<Ok<AgentView>, NotFound, ProblemHttpResult>> ApproveStepAsync(Guid itemId, Guid stepId, AgentDecisionBody body,
        RequestContext request, DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock,
        CodingSupport coding, AgentArenaService arena, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        DecideAsync(itemId, stepId, body, request, db, locks, queue, notifier, audit, clock, coding, arena, policy, integrity, approve: true);

    private static Task<Results<Ok<AgentView>, NotFound, ProblemHttpResult>> RejectStepAsync(Guid itemId, Guid stepId, AgentDecisionBody body,
        RequestContext request, DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock,
        CodingSupport coding, AgentArenaService arena, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity) =>
        DecideAsync(itemId, stepId, body, request, db, locks, queue, notifier, audit, clock, coding, arena, policy, integrity, approve: false);

    private static async Task<Results<Ok<AgentView>, NotFound, ProblemHttpResult>> DecideAsync(Guid itemId, Guid stepId, AgentDecisionBody body,
        RequestContext request, DbContext db, SessionLocks locks, GenerationQueue queue, AssessmentNotifier notifier, IAuditLog audit, TimeProvider clock,
        CodingSupport coding, AgentArenaService arena, IWorkspaceDirectory policy, IntegritySummaryBuilder integrity, bool approve)
    {
        var m = await MutateCoreAsync(request, db, locks, queue, notifier, audit, clock, coding, policy, integrity, async (loaded, now) =>
        {
            var files = new FilesBody(body.Files);
            var problem = OpenCodingItem(loaded, itemId, now, coding, files, out var item, out var scenario);
            if (problem is not null)
            {
                return problem;
            }
            // The step is found through the item, so a step id from another task or another tenant simply does not exist here.
            var step = await db.Set<AgentStep>().SingleOrDefaultAsync(s => s.Id == stepId && s.ItemId == itemId);
            if (step is null)
            {
                return TypedResults.Problem("That suggestion is no longer available.", statusCode: StatusCodes.Status404NotFound);
            }
            if (step.Decision != StepDecision.Pending)
            {
                return TypedResults.Problem("You have already decided on that suggestion.", statusCode: StatusCodes.Status409Conflict);
            }
            if (!approve)
            {
                arena.Reject(loaded.Session, item!, step, body.Reason);
                await coding.SaveAsync(loaded.Session, item!, body.Files!, now);
                return null;
            }
            var (updated, rejection) = await arena.ApproveAsync(loaded.Session, item!, scenario!, step, body.Files!);
            if (rejection is not null)
            {
                return TypedResults.Problem(rejection, statusCode: StatusCodes.Status400BadRequest);
            }
            await coding.SaveAsync(loaded.Session, item!, updated!, now);
            return null;
        }, notifyOthers: false);
        return await AgentResultAsync(m, itemId, coding, arena, policy);
    }

    private static async Task<Results<Ok<AgentView>, NotFound, ProblemHttpResult>> AgentResultAsync(Mutation m, Guid itemId, CodingSupport coding,
        AgentArenaService arena, IWorkspaceDirectory policy)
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
        return TypedResults.Ok(await AgentViewAsync(item, coding.ScenarioOf(item)!, arena, await policy.AssistanceModeAsync(m.Loaded.Session.TenantId)));
    }

    private static async Task<AgentView> AgentViewAsync(InterviewItem item, ScenarioDefinition scenario, AgentArenaService arena, string workspaceMode)
    {
        var turns = await arena.TurnsAsync(item.Id);
        var steps = (await arena.StepsAsync(item.Id)).ToLookup(s => s.TurnId);
        var views = turns.Select(t => new AgentTurnView(t.Id, t.Ordinal, t.Prompt, t.Status, t.RefusalReason,
            steps[t.Id].OrderBy(s => s.Ordinal)
                // PlantedDefect is deliberately not projected: telling the candidate which step is defective would defeat P06-05.
                .Select(s => new AgentStepView(s.Id, s.Ordinal, s.Title, s.Rationale, s.Path, s.ProposedContent, s.Decision, s.DecisionReason))
                .ToList())).ToList();
        return new AgentView(item.Id, AgentArenaService.ModeFor(workspaceMode, scenario), turns.Count, AgentLimits.MaxTurnsPerItem, views);
    }
}
