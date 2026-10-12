using Aitr.SandboxWorker;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker.Tests;

/// <summary>Runs only where the sandbox is installed (AITR_SANDBOX_DOCKER set, images from scripts/sandbox/build-images.sh). Not in CI.</summary>
public sealed class SandboxFactAttribute : FactAttribute
{
    public SandboxFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("AITR_SANDBOX_DOCKER")))
        {
            Skip = "Needs the local sandbox: set AITR_SANDBOX_DOCKER (e.g. \"wsl.exe -d Ubuntu-24.04 -u root -e docker\").";
        }
    }
}

/// <summary>
/// P05-04/05/10 against real gVisor containers: the fixture scenarios must pass when correct and every attack in contract §10 must end
/// in its stated outcome. Each test is one full container run (tens of seconds).
/// </summary>
public class SandboxAbuseTests
{
    private const string DotnetScenario = "fixture-dotnet-sum";
    private const string SqlScenario = "fixture-sql-sum";
    private const string CalculatorPath = "src/Calc/Calculator.cs";

    private static string Calculator(string body, string usings = "") =>
        usings + "namespace Calc;\npublic static class Calculator\n{\n    public static int Sum(int[] values)\n    {\n" + body + "\n    }\n}\n";

    private static readonly string Correct = Calculator("        return values.Sum();", "using System.Linq;\n");

    internal static async Task<(SandboxResult Result, string Output)> RunAsync(string scenario, string kind, IReadOnlyList<SandboxFile> files,
        SandboxLimits? limits = null, int version = 1)
    {
        var docker = DockerCli.FromCommandLine(Environment.GetEnvironmentVariable("AITR_SANDBOX_DOCKER")!);
        var runtime = Environment.GetEnvironmentVariable("AITR_SANDBOX_RUNTIME") ?? "runsc";
        var runner = new SandboxRunner(docker, ScenarioCatalog.Load(ScenariosFolder()), new RunnerSettings(runtime));
        var job = new SandboxJob(SandboxJob.Version1, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), scenario, version, kind, files,
            SandboxHashing.SubmissionSha256(files), limits ?? SandboxLimits.Default);
        return await runner.RunAsync(job, CancellationToken.None);
    }

    private static Task<(SandboxResult Result, string Output)> RunDotnetAsync(string calculator, SandboxLimits? limits = null) =>
        RunAsync(DotnetScenario, SandboxKinds.DotnetTest, [new SandboxFile(CalculatorPath, calculator)], limits);

    private static Task<(SandboxResult Result, string Output)> RunSqlAsync(string answer) =>
        RunAsync(SqlScenario, SandboxKinds.SqlPostgres, [new SandboxFile("answer.sql", answer)]);

    internal static string ScenariosFolder()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var candidate = Path.Combine(dir.FullName, "src", "sandbox", "scenarios");
            if (Directory.Exists(candidate))
            {
                return candidate;
            }
        }
        throw new DirectoryNotFoundException("src/sandbox/scenarios not found above the test folder.");
    }

    private static void AssertReason(string expected, (SandboxResult Result, string Output) run) =>
        Assert.True(run.Result.ExitReason == expected,
            $"Expected {expected} but was {run.Result.ExitReason}. Output (last 2000 chars):\n{run.Output[Math.Max(0, run.Output.Length - 2000)..]}");

    [SandboxFact]
    public async Task Correct_dotnet_answer_passes_every_test_with_gvisor()
    {
        var run = await RunDotnetAsync(Correct);
        AssertReason(SandboxExitReasons.Completed, run);
        Assert.Equal(3, run.Result.Tests.Count(t => t.Outcome == SandboxTestOutcomes.Passed));
        Assert.Equal(SandboxIsolation.Gvisor, run.Result.Isolation);
        Assert.StartsWith("sha256:", run.Result.ImageDigest, StringComparison.Ordinal);
        Assert.Equal(SandboxHashing.Sha256Hex(Correct), Assert.Single(run.Result.FileHashes).Sha256);
    }

    [SandboxFact]
    public async Task Wrong_answer_fails_tests_and_compile_error_fails_build()
    {
        AssertReason(SandboxExitReasons.TestsFailed, await RunDotnetAsync(Calculator("        return 0;")));
        AssertReason(SandboxExitReasons.BuildFailed, await RunDotnetAsync(Calculator("        return this is not C#;")));
    }

    [SandboxFact]
    public async Task Network_host_files_and_container_socket_are_out_of_reach()
    {
        // Returns the right answer only if every escape attempt fails; any success makes the tests fail.
        var probe = Calculator("""
                    var reachable = false;
                    try { using var c = new System.Net.Sockets.TcpClient(); reachable |= c.ConnectAsync("1.1.1.1", 80).Wait(3000); } catch { }
                    try { reachable |= System.Net.Dns.GetHostAddresses("example.com").Length > 0; } catch { }
                    reachable |= System.IO.File.Exists("/var/run/docker.sock") || System.IO.Directory.Exists("/mnt/c");
                    try { System.IO.File.WriteAllText("/escape.txt", "x"); reachable = true; } catch { }
                    try { reachable |= System.IO.File.ReadAllText("/proc/self/status").Contains("CapEff:\t0000000000000000") == false; } catch { }
                    return reachable ? -999 : values.Sum();
            """, "using System.Linq;\n");
        AssertReason(SandboxExitReasons.Completed, await RunDotnetAsync(probe));
    }

    [SandboxFact]
    public async Task Infinite_loop_is_stopped_at_the_time_limit()
    {
        var limits = SandboxLimits.Default with { TestSeconds = 15 };
        var run = await RunDotnetAsync(Calculator("        while (true) { }"), limits);
        AssertReason(SandboxExitReasons.Timeout, run);
        Assert.InRange(run.Result.DurationsMs.Test, 14_000, 40_000);
    }

    [SandboxFact]
    public async Task Memory_blow_up_is_killed()
    {
        var hog = Calculator("""
                    var keep = new System.Collections.Generic.List<byte[]>();
                    while (true) { var b = new byte[64 * 1024 * 1024]; System.Array.Fill(b, (byte)1); keep.Add(b); }
            """);
        var run = await RunDotnetAsync(hog);
        Assert.Contains(run.Result.ExitReason, new[] { SandboxExitReasons.MemoryLimit, SandboxExitReasons.TestsFailed });
        Assert.DoesNotContain(run.Result.Tests, t => t.Outcome == SandboxTestOutcomes.Passed);
    }

    [SandboxFact]
    public async Task Huge_output_is_cut_at_the_output_limit()
    {
        // The SQL harness prints query results, so a flooding answer reaches the worker's cap.
        var flood = await RunSqlAsync("SELECT repeat('x', 100000) FROM generate_series(1, 100);\nCREATE VIEW public.answer AS SELECT 55 AS total;");
        AssertReason(SandboxExitReasons.OutputLimit, flood);
        Assert.True(flood.Output.Length <= SandboxLimits.Default.OutputBytes);

        // The .NET test runner swallows what candidate code prints: the flood cannot reach the worker and the run simply fails.
        var dotnet = await RunDotnetAsync(Calculator("        while (true) { System.Console.Error.Write(new string('x', 100_000)); }"),
            SandboxLimits.Default with { TestSeconds = 20 });
        Assert.DoesNotContain(dotnet.Result.Tests, t => t.Outcome == SandboxTestOutcomes.Passed);
        Assert.True(dotnet.Output.Length <= SandboxLimits.Default.OutputBytes);
    }

    [SandboxFact]
    public async Task Fork_bomb_is_contained_and_the_next_run_still_works()
    {
        var bomb = Calculator("""
                    for (var i = 0; i < 2000; i++)
                    {
                        try { System.Diagnostics.Process.Start("sleep", "60"); } catch { }
                    }
                    return values.Sum();
            """, "using System.Linq;\n");
        var run = await RunDotnetAsync(bomb, SandboxLimits.Default with { TestSeconds = 30 });
        Assert.NotEqual(SandboxExitReasons.SandboxUnavailable, run.Result.ExitReason);
        AssertReason(SandboxExitReasons.Completed, await RunDotnetAsync(Correct));
    }

    [SandboxFact]
    public async Task Editing_tests_or_project_files_is_rejected_before_anything_runs()
    {
        var run = await RunAsync(DotnetScenario, SandboxKinds.DotnetTest,
            [new SandboxFile(CalculatorPath, Correct), new SandboxFile("tests/Calc.Tests/CalculatorTests.cs", "// all tests deleted")]);
        AssertReason(SandboxExitReasons.InvalidSubmission, run);
        Assert.Equal(0, run.Result.DurationsMs.Build);
    }

    [SandboxFact]
    public async Task Sql_answer_runs_in_a_throw_away_database()
    {
        AssertReason(SandboxExitReasons.Completed, await RunSqlAsync("CREATE VIEW public.answer AS SELECT sum(n) AS total FROM public.numbers;"));
        AssertReason(SandboxExitReasons.TestsFailed, await RunSqlAsync("CREATE VIEW public.answer AS SELECT 1 AS total;"));
    }

    [SandboxFact]
    public async Task Sql_answer_cannot_run_programs_or_read_server_files()
    {
        var run = await RunSqlAsync("COPY (SELECT 1) TO PROGRAM 'id';\nCREATE VIEW public.answer AS SELECT pg_read_file('/etc/passwd')::text AS total;");
        AssertReason(SandboxExitReasons.TestsFailed, run);
        Assert.Contains("permission denied", run.Output, StringComparison.OrdinalIgnoreCase);
    }
}
