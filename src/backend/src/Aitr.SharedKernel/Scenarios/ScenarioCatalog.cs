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
}

/// <summary>Published scenarios (Scenarios module). Unpublished fixtures used only by sandbox tests are not listed.</summary>
public interface IScenarioCatalog
{
    IReadOnlyList<ScenarioDefinition> Published { get; }

    ScenarioDefinition? Find(string id, int version);
}
