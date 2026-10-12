using System.Text.Json;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker;

/// <summary>
/// One scenario as the worker knows it (src/sandbox/scenarios/&lt;id&gt;/manifest.json). The worker trusts only its own catalog:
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
    IReadOnlyList<string> ExpectedTests)
{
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
                (manifest.Kind == SandboxKinds.SqlPostgres && string.IsNullOrEmpty(manifest.DbImage)))
            {
                throw new InvalidDataException($"Incomplete scenario manifest: {file}");
            }
            scenarios[(manifest.Id, manifest.Version)] = manifest;
        }
        return new ScenarioCatalog(scenarios);
    }
}
