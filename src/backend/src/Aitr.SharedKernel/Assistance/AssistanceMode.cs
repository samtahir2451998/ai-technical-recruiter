namespace Aitr.SharedKernel.Assistance;

/// <summary>
/// P06-01: how much the coding agent may do in Stage 2. Set per workspace (Policies) and optionally pinned by a
/// scenario; the stricter of the two always wins, so turning assistance off in a workspace cannot be overridden.
/// </summary>
public static class AssistanceMode
{
    /// <summary>No agent at all (Phase 5 behaviour).</summary>
    public const string Off = "off";

    /// <summary>The agent proposes steps; the candidate approves or rejects each one. Default (ADR-0016, D38).</summary>
    public const string Assisted = "assisted";

    /// <summary>The agent comments on the candidate's own code but never proposes a patch.</summary>
    public const string ReviewOnly = "review_only";

    public static bool IsKnown(string mode) => mode is Off or Assisted or ReviewOnly;

    /// <summary>Rank used to pick the stricter of two modes (lower = less the agent may do).</summary>
    private static int Rank(string mode) => mode switch
    {
        Off => 0,
        ReviewOnly => 1,
        Assisted => 2,
        _ => 0, // anything unrecognised is treated as "off": never widen what the agent may do
    };

    /// <summary>The effective mode for a task: whichever of the workspace and scenario setting allows less.</summary>
    public static string Stricter(string workspaceMode, string? scenarioMode) =>
        scenarioMode is null ? (IsKnown(workspaceMode) ? workspaceMode : Off)
            : Rank(workspaceMode) <= Rank(scenarioMode) ? (IsKnown(workspaceMode) ? workspaceMode : Off) : scenarioMode;
}
