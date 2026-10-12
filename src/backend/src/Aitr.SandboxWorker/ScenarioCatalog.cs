using System.Text.Json;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker;

/// <summary>
/// One scenario as the worker knows it (src/sandbox/scenarios/&lt;id&gt;-v&lt;version&gt;/manifest.json; candidate-facing fields are ignored here). The worker trusts only its own catalog:
/// the job names a scenario, and the image, editable files, commands and expected tests come from here.
/// </summary>
internal sealed record ScenarioManifest(
    string Id,
    int Version,
    string Kind,
    string Image,
    string? DbImage,
    IReadOnlyList<string> EditablePaths,
    IReadOnlyList<string>? Build,
    IReadOnlyList<string> Test,
    string ResultsFile,
    string ResultsFormat,
    IReadOnlyList<string> ExpectedTests,
    IReadOnlyList<string>? Serve = null,
    string? ServerLog = null,
    string? TestUser = null)
{
    /// <summary>Black-box scenarios run their tests as this separate user; results go to /results, which only it can read.</summary>
    public const string BlackBoxUser = "10002:10002";

    public const string FormatTrx = "trx";
    public const string FormatLines = "aitr-lines";
}

internal sealed class ScenarioCatalog
{
    private readonly Dictionary<(string Id, int Version), ScenarioManifest> _scenarios;

    private ScenarioCatalog(Dictionary<(string, int), ScenarioManifest> scenarios) => _scenarios = scenarios;

    public IReadOnlyCollection<ScenarioManifest> All => _scenarios.Values;

    public ScenarioManifest? Find(string id, int version) => _scenarios.GetValueOrDefault((id, version));

    public static ScenarioCatalog Load(string directory)
    {
        var scenarios = new Dictionary<(string, int), ScenarioManifest>();
        foreach (var file in Directory.EnumerateFiles(directory, "manifest.json", SearchOption.AllDirectories))
        {
            var manifest = JsonSerializer.Deserialize<ScenarioManifest>(File.ReadAllText(file), SandboxJson.Options)
                ?? throw new InvalidDataException($"Empty scenario manifest: {file}");
            if (!SandboxKinds.IsKnown(manifest.Kind) || manifest.Test.Count == 0 || manifest.ExpectedTests.Count == 0 ||
                manifest.EditablePaths.Count == 0 || manifest.ResultsFormat is not (ScenarioManifest.FormatTrx or ScenarioManifest.FormatLines) ||
                (manifest.Kind == SandboxKinds.SqlPostgres && string.IsNullOrEmpty(manifest.DbImage)) ||
                (manifest.TestUser is not null && (manifest.TestUser != ScenarioManifest.BlackBoxUser || !manifest.ResultsFile.StartsWith("/results/", StringComparison.Ordinal))))
            {
                throw new InvalidDataException($"Incomplete scenario manifest: {file}");
            }
            scenarios[(manifest.Id, manifest.Version)] = manifest;
        }
        return new ScenarioCatalog(scenarios);
    }
}
