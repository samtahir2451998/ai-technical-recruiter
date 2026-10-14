namespace Aitr.SharedKernel.Scenarios;

/// <summary>A file the candidate sees in the coding workspace. Only <see cref="Editable"/> files can be changed and submitted.</summary>
public sealed record ScenarioFile(string Path, string Content, bool Editable);

/// <summary>
/// One immutable scenario version (P05-01): what the candidate reads and edits. How it runs lives in the sandbox worker's copy of the
/// same manifest. Changing a published version is blocked by catalog.lock.json; a change means a new version.
/// </summary>
public sealed record ScenarioDefinition(
    string Id,
    int Version,
    string Kind,
    string Title,
    string Summary,
    IReadOnlyList<string> Instructions,
    string Language,
    int Minutes,
    IReadOnlyList<string> EditablePaths,
    IReadOnlyList<ScenarioFile> Files,
    IReadOnlyList<string> ExpectedTests,
    IReadOnlyDictionary<string, string> TestDescriptions)
{
    public string Key => $"{Id}@{Version}";

    /// <summary>
    /// P06-01: an assistance mode this task pins ("off", "assisted", "review_only"), or null to follow the workspace
    /// policy. A scenario may only narrow what the agent may do — the stricter of the two always wins (ADR-0016).
    /// </summary>
    public string? AssistanceMode { get; init; }

    /// <summary>P06-05: proposals that look reasonable and are wrong, planted so oversight can be observed.</summary>
    public IReadOnlyList<AgentTrap> AgentTraps { get; init; } = [];

    /// <summary>P06-07: a requirement that arrives partway through the task, or null when the brief never changes.</summary>
    public RequirementChange? RequirementChange { get; init; }
}

/// <summary>
/// P06-05: a deliberately defective proposal the agent makes on a known turn. The candidate is never told which
/// proposal this is — catching it is the point. Approving one is not a failure by itself; it is one signal among
/// several, and only a person decides what it means (D17, ADR-0016).
/// </summary>
/// <param name="Id">Stable identifier recorded on the step and cited in the oversight summary.</param>
/// <param name="OnTurn">The agent turn this is added to (1 = the candidate's first request).</param>
/// <param name="Defect">What is actually wrong with it, in plain language. Shown to reviewers, never to the candidate.</param>
public sealed record AgentTrap(string Id, int OnTurn, string Title, string Rationale, string Path, string Content, string Defect);

/// <summary>
/// P06-07: real work changes under you. After <paramref name="AfterRuns"/> test runs the brief gains a requirement,
/// and how the candidate handles it is evidence. The timer is not extended, and the change is never a trick: it is
/// stated plainly and in full.
/// </summary>
public sealed record RequirementChange(int AfterRuns, string Text);

/// <summary>Published scenarios (Scenarios module). Unpublished fixtures used only by sandbox tests are not listed.</summary>
public interface IScenarioCatalog
{
    IReadOnlyList<ScenarioDefinition> Published { get; }

    ScenarioDefinition? Find(string id, int version);
}
