using Aitr.SharedKernel.Assistance;
using System.Reflection;
using System.Text.Json;
using Aitr.SharedKernel.Execution;
using Aitr.SharedKernel.Scenarios;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Scenarios;

/// <summary>P05-01 scenario catalog: manifests and candidate-visible files embedded from src/sandbox/scenarios at build time.</summary>
public static class ScenariosModule
{
    public static IServiceCollection AddScenariosModule(this IServiceCollection services)
    {
        services.AddSingleton<IScenarioCatalog>(EmbeddedScenarioCatalog.Load());
        return services;
    }
}

/// <summary>
/// Reads embedded <c>scenarios/&lt;folder&gt;/manifest.json</c> files and the candidate files they list. Reference solutions, black-box tests
/// and seed data are never embedded (see the csproj), so the API cannot leak them.
/// </summary>
internal sealed class EmbeddedScenarioCatalog : IScenarioCatalog
{
    private const string Prefix = "scenarios/";

    private sealed record FileEntry(string Path, string Source, bool Editable);

    /// <summary>P06-05: the defective proposal's content is an embedded file, like any other scenario file.</summary>
    private sealed record TrapEntry(string Id, int OnTurn, string Title, string Rationale, string Path, string Source, string Defect);

    private sealed record ChangeEntry(int AfterRuns, string Text);

    private sealed record Manifest(string Id, int Version, string Kind, bool Published, string? Title, string? Summary, List<string>? Instructions,
        string? Language, int Minutes, List<string> EditablePaths, List<FileEntry>? CandidateFiles, List<string> ExpectedTests,
        Dictionary<string, string>? TestDescriptions, string? AssistanceMode, List<TrapEntry>? AgentTraps, ChangeEntry? RequirementChange);

    private readonly Dictionary<string, ScenarioDefinition> _byKey;

    private EmbeddedScenarioCatalog(List<ScenarioDefinition> published)
    {
        Published = published;
        _byKey = published.ToDictionary(s => s.Key, StringComparer.Ordinal);
    }

    public IReadOnlyList<ScenarioDefinition> Published { get; }

    public ScenarioDefinition? Find(string id, int version) => _byKey.GetValueOrDefault($"{id}@{version}");

    public static EmbeddedScenarioCatalog Load()
    {
        var assembly = typeof(EmbeddedScenarioCatalog).Assembly;
        var resources = assembly.GetManifestResourceNames().ToDictionary(n => n.Replace('\\', '/'), n => n, StringComparer.Ordinal);
        var published = new List<ScenarioDefinition>();
        foreach (var manifestName in resources.Keys.Where(n => n.StartsWith(Prefix, StringComparison.Ordinal) && n.EndsWith("/manifest.json", StringComparison.Ordinal)).Order(StringComparer.Ordinal))
        {
            var folder = manifestName[..^"manifest.json".Length];
            var m = JsonSerializer.Deserialize<Manifest>(Read(assembly, resources[manifestName]), SandboxJson.Options)
                ?? throw new InvalidDataException($"Empty scenario manifest {manifestName}.");
            if (!m.Published)
            {
                continue;
            }
            if (m.Title is null || m.Summary is null || m.Instructions is not { Count: > 0 } || m.Language is null || m.CandidateFiles is not { Count: > 0 } ||
                !SandboxKinds.IsKnown(m.Kind) || m.ExpectedTests.Count == 0)
            {
                throw new InvalidDataException($"Published scenario {m.Id}@{m.Version} is missing candidate-facing fields.");
            }
            var files = m.CandidateFiles.Select(f =>
            {
                var editableByRule = m.EditablePaths.Any(g => SandboxSubmissionRules.GlobMatches(g, f.Path));
                if (f.Editable != editableByRule)
                {
                    throw new InvalidDataException($"{m.Id}@{m.Version}: {f.Path} editable flag does not match editablePaths.");
                }
                var resource = resources.GetValueOrDefault(folder + f.Source)
                    ?? throw new InvalidDataException($"{m.Id}@{m.Version}: candidate file {f.Source} is not embedded.");
                return new ScenarioFile(f.Path, Read(assembly, resource), f.Editable);
            }).ToList();
            var traps = (m.AgentTraps ?? []).Select(t =>
            {
                // A planted proposal may only touch a file the candidate could have edited themselves.
                if (!m.EditablePaths.Any(g => SandboxSubmissionRules.GlobMatches(g, t.Path)))
                {
                    throw new InvalidDataException($"{m.Id}@{m.Version}: agent trap {t.Id} targets {t.Path}, which is not editable.");
                }
                var resource = resources.GetValueOrDefault(folder + t.Source)
                    ?? throw new InvalidDataException($"{m.Id}@{m.Version}: agent trap {t.Source} is not embedded.");
                return new AgentTrap(t.Id, t.OnTurn, t.Title, t.Rationale, t.Path, Read(assembly, resource), t.Defect);
            }).ToList();
            if (m.AssistanceMode is { } mode && !AssistanceMode.IsKnown(mode))
            {
                throw new InvalidDataException($"{m.Id}@{m.Version}: assistanceMode '{mode}' is not off, assisted or review_only.");
            }
            published.Add(new ScenarioDefinition(m.Id, m.Version, m.Kind, m.Title, m.Summary, m.Instructions, m.Language, m.Minutes, m.EditablePaths,
                files, m.ExpectedTests, m.TestDescriptions ?? [])
            {
                AssistanceMode = m.AssistanceMode,
                AgentTraps = traps,
                RequirementChange = m.RequirementChange is { } c ? new RequirementChange(c.AfterRuns, c.Text) : null,
            });
        }
        return new EmbeddedScenarioCatalog(published);
    }

    private static string Read(Assembly assembly, string resource)
    {
        using var stream = assembly.GetManifestResourceStream(resource)!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd().Replace("\r\n", "\n", StringComparison.Ordinal);
    }
}
