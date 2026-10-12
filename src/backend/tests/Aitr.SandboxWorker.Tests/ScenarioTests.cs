using System.Text.Json;
using Aitr.SandboxWorker;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker.Tests;

/// <summary>Theory version of <see cref="SandboxFactAttribute"/>: runs only where the sandbox is installed.</summary>
public sealed class SandboxTheoryAttribute : TheoryAttribute
{
    public SandboxTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("AITR_SANDBOX_DOCKER")))
        {
            Skip = "Needs the local sandbox: set AITR_SANDBOX_DOCKER (e.g. \"wsl.exe -d Ubuntu-24.04 -u root -e docker\").";
        }
    }
}

/// <summary>
/// P05-06/07/08/11: every published scenario, on real gVisor. The starter code must not pass (there is something to fix) and the
/// reference solution must pass every expected test, the same way on every run (deterministic grading).
/// </summary>
public class ScenarioTests
{
    public static TheoryData<string> Published()
    {
        var data = new TheoryData<string>();
        foreach (var dir in Directory.EnumerateDirectories(SandboxAbuseTests.ScenariosFolder()).Order(StringComparer.Ordinal))
        {
            using var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(dir, "manifest.json")));
            if (manifest.RootElement.TryGetProperty("published", out var p) && p.GetBoolean())
            {
                data.Add(Path.GetFileName(dir));
            }
        }
        return data;
    }

    /// <summary>The candidate's starting files (editable ones), optionally replaced by the reference solution.</summary>
    internal static (string Id, int Version, string Kind, List<SandboxFile> Files) Load(string folder, bool reference)
    {
        var dir = Path.Combine(SandboxAbuseTests.ScenariosFolder(), folder);
        using var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(dir, "manifest.json")));
        var root = manifest.RootElement;
        var files = root.GetProperty("candidateFiles").EnumerateArray()
            .Where(f => f.GetProperty("editable").GetBoolean())
            .ToDictionary(f => f.GetProperty("path").GetString()!, f => File.ReadAllText(Path.Combine(dir, f.GetProperty("source").GetString()!)));
        if (reference)
        {
            foreach (var r in root.GetProperty("reference").EnumerateArray())
            {
                files[r.GetProperty("path").GetString()!] = File.ReadAllText(Path.Combine(dir, r.GetProperty("source").GetString()!));
            }
        }
        return (root.GetProperty("id").GetString()!, root.GetProperty("version").GetInt32(), root.GetProperty("kind").GetString()!,
            files.Select(kv => new SandboxFile(kv.Key, kv.Value)).ToList());
    }

    internal static Task<(SandboxResult Result, string Output)> RunAsync(string folder, bool reference)
    {
        var (id, version, kind, files) = Load(folder, reference);
        return SandboxAbuseTests.RunAsync(id, kind, files, version: version);
    }

    [SandboxTheory]
    [MemberData(nameof(Published))]
    public async Task Starter_code_does_not_pass(string folder)
    {
        var run = await RunAsync(folder, reference: false);
        Assert.True(run.Result.ExitReason is SandboxExitReasons.TestsFailed or SandboxExitReasons.BuildFailed,
            $"{folder}: starter ended as {run.Result.ExitReason}.\n{Tail(run.Output)}");
        Assert.Contains(run.Result.Tests, t => t.Outcome != SandboxTestOutcomes.Passed);
    }

    [SandboxTheory]
    [MemberData(nameof(Published))]
    public async Task Reference_solution_passes_every_test(string folder)
    {
        var run = await RunAsync(folder, reference: true);
        Assert.True(run.Result.ExitReason == SandboxExitReasons.Completed, $"{folder}: reference ended as {run.Result.ExitReason}.\n{Tail(run.Output)}");
        Assert.All(run.Result.Tests, t => Assert.Equal(SandboxTestOutcomes.Passed, t.Outcome));
    }

    private static string Tail(string output) => output[Math.Max(0, output.Length - 3000)..];

    /// <summary>
    /// P05-11 deterministic benchmark: every published scenario, starter and reference, run AITR_SANDBOX_BENCHMARK times (default off).
    /// Writes a Markdown table to AITR_SANDBOX_BENCHMARK_OUT. Grading must give the same outcome on every run.
    /// </summary>
    [SandboxFact]
    public async Task Benchmark_published_scenarios_repeatedly()
    {
        if (!int.TryParse(Environment.GetEnvironmentVariable("AITR_SANDBOX_BENCHMARK"), out var repeats) || repeats < 1)
        {
            return; // only on request: it takes several minutes
        }
        var rows = new List<string> { "| Scenario | Code | Runs | Outcomes (exit reason, passed/total) | Build ms (min–max) | Test ms (min–max) | Total ms (min–max) |", "|---|---|---|---|---|---|---|" };
        foreach (string folder in Published())
        {
            foreach (var reference in new[] { false, true })
            {
                var results = new List<SandboxResult>();
                for (var i = 0; i < repeats; i++)
                {
                    results.Add((await RunAsync(folder, reference)).Result);
                }
                var outcomes = results.Select(r => $"{r.ExitReason} {r.Tests.Count(t => t.Outcome == SandboxTestOutcomes.Passed)}/{r.Tests.Count}").Distinct().ToList();
                string Range(Func<SandboxResult, long> f) => $"{results.Min(f)}–{results.Max(f)}";
                rows.Add($"| {folder} | {(reference ? "reference" : "starter")} | {repeats} | {string.Join("; ", outcomes)} | {Range(r => r.DurationsMs.Build)} | {Range(r => r.DurationsMs.Test)} | {Range(r => r.DurationsMs.Total)} |");
                Assert.True(outcomes.Count == 1, $"{folder} {(reference ? "reference" : "starter")} graded differently across runs: {string.Join("; ", outcomes)}");
            }
        }
        if (Environment.GetEnvironmentVariable("AITR_SANDBOX_BENCHMARK_OUT") is { Length: > 0 } path)
        {
            await File.WriteAllTextAsync(path, string.Join('\n', rows) + "\n");
        }
    }
}
