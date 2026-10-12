using System.Collections.Concurrent;
using System.Diagnostics;
using System.Formats.Tar;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker;

/// <summary>Container runtime the worker uses. <c>runsc</c> = gVisor; plain <c>runc</c> is for a developer laptop only.</summary>
internal sealed record RunnerSettings(string Runtime)
{
    public string Isolation => Runtime.StartsWith("runsc", StringComparison.Ordinal) ? SandboxIsolation.Gvisor : SandboxIsolation.RuncDevOnly;
}

/// <summary>
/// Runs one job in single-use containers with the contract §5 settings, then removes everything. Candidate files go in through a tar
/// stream (no host folders are mounted); the scenario's own files, tests and offline packages are baked into the image.
/// </summary>
internal sealed class SandboxRunner(DockerCli docker, ScenarioCatalog catalog, RunnerSettings settings)
{
    public const string Label = "aitr.sandbox=1";
    private const string RunUser = "10001:10001";
    private static readonly TimeSpan CliTimeout = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan DbReadyTimeout = TimeSpan.FromSeconds(45);

    private readonly ConcurrentDictionary<string, string> _imageIds = new(StringComparer.Ordinal);

    /// <summary>Removes containers and networks left by a crashed worker.</summary>
    public async Task CleanupStaleAsync(CancellationToken ct)
    {
        var containers = await docker.RunAsync(["ps", "-aq", "--filter", "label=" + Label], CliTimeout, 1 << 20, cancellationToken: ct);
        foreach (var id in Lines(containers.Output))
        {
            await docker.RunAsync(["rm", "-f", id], CliTimeout, 1 << 16, cancellationToken: ct);
        }
        var networks = await docker.RunAsync(["network", "ls", "-q", "--filter", "label=" + Label], CliTimeout, 1 << 20, cancellationToken: ct);
        foreach (var id in Lines(networks.Output))
        {
            await docker.RunAsync(["network", "rm", id], CliTimeout, 1 << 16, cancellationToken: ct);
        }
    }

    public async Task<(SandboxResult Result, string Output)> RunAsync(SandboxJob job, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(job);
        var total = Stopwatch.StartNew();
        var manifest = catalog.Find(job.ScenarioId, job.ScenarioVersion);
        var expected = manifest?.ExpectedTests ?? [];
        var notRun = expected.Select(n => new SandboxTestOutcome(n, SandboxTestOutcomes.NotRun)).ToList();
        var output = new StringBuilder();

        (SandboxResult, string) Finish(string imageId, string exitReason, IReadOnlyList<SandboxTestOutcome> tests, long buildMs, long testMs)
        {
            var text = output.ToString();
            var truncated = text.Length >= job.Limits.OutputBytes;
            var result = new SandboxResult(SandboxResult.Version1, job.JobId, job.TenantId, job.AssessmentId, job.ItemId, job.ScenarioId,
                job.ScenarioVersion, imageId, settings.Isolation, job.SubmissionSha256, SandboxHashing.FileHashes(job.Files), exitReason, tests,
                new SandboxDurations(buildMs, testMs, total.ElapsedMilliseconds), SandboxHashing.Sha256Hex(text), truncated, DateTimeOffset.UtcNow);
            return (result, text);
        }

        if (Problem(job, manifest) is { } problem)
        {
            output.Append(problem);
            return Finish(string.Empty, SandboxExitReasons.InvalidSubmission, notRun, 0, 0);
        }

        var image = await ResolveImageAsync(manifest!.Image, ct);
        var dbImage = manifest.DbImage is null ? null : await ResolveImageAsync(manifest.DbImage, ct);
        if (image is null || (manifest.DbImage is not null && dbImage is null))
        {
            return Finish(image ?? string.Empty, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
        }

        var n = job.JobId.ToString("N");
        var run = "aitr-run-" + n;
        var db = "aitr-db-" + n;
        var net = "aitr-net-" + n;
        var limits = job.Limits;
        var budget = limits.OutputBytes;
        try
        {
            string? dbPassword = null;
            string? dbAddress = null;
            if (dbImage is not null)
            {
                dbPassword = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
                if (!await OkAsync(["network", "create", "--internal", "--label", Label, net], ct) ||
                    !await OkAsync(DbContainerArgs(db, net, dbImage, dbPassword), ct))
                {
                    return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
                }
                // gVisor's own network stack skips Docker's name server, so the runner gets the database's address as a hosts entry.
                var inspect = await docker.RunAsync(["inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", db], CliTimeout, 1 << 12, cancellationToken: ct);
                dbAddress = inspect.Output.Trim();
                if (inspect.ExitCode != 0 || !System.Net.IPAddress.TryParse(dbAddress, out _))
                {
                    return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
                }
            }

            var keepAlive = limits.BuildSeconds + limits.TestSeconds + (int)DbReadyTimeout.TotalSeconds + 60;
            if (!await OkAsync(RunContainerArgs(run, dbImage is null ? "none" : net, image, dbPassword, dbAddress, keepAlive, limits), ct))
            {
                return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
            }

            var setup = await docker.RunAsync(
                ["exec", "-i", "-u", RunUser, "-w", "/work", run, "sh", "-c",
                 "cp -R /scenario/. /work/ && mkdir -p /work/.results /work/.home && tar -x -o -f - -C /work"],
                CliTimeout, 1 << 16, TarOf(job.Files), ct);
            if (setup.ExitCode != 0)
            {
                return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
            }

            if (dbImage is not null && !await WaitForDbAsync(run, ct))
            {
                return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, 0, 0);
            }

            long buildMs = 0;
            if (manifest.Build is { Count: > 0 } build)
            {
                var sw = Stopwatch.StartNew();
                var built = await ExecAsync(run, build, RunUser, [], limits.BuildSeconds, budget - output.Length, ct);
                buildMs = sw.ElapsedMilliseconds;
                output.Append(built.Output);
                if (Failure(built) is { } failure)
                {
                    return Finish(image, failure == SandboxExitReasons.TestsFailed ? SandboxExitReasons.BuildFailed : failure, notRun, buildMs, 0);
                }
            }

            if (manifest.Serve is { Count: > 0 } serve &&
                (await docker.RunAsync(["exec", "-d", "-u", RunUser, "-w", "/work", run, .. serve], CliTimeout, 1 << 16, cancellationToken: ct)).ExitCode != 0)
            {
                return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, buildMs, 0);
            }

            // Black-box scenarios: the tests run as a different user, with their own home and temp folders under /results
            // (owned by that user, mode 0700), so the candidate's running code cannot read or change them.
            var testUser = manifest.TestUser ?? RunUser;
            string[] testEnv = manifest.TestUser is null ? [] :
                ["-e", "HOME=/results/.home", "-e", "DOTNET_CLI_HOME=/results/.home", "-e", "TMPDIR=/results/tmp"];
            if (manifest.TestUser is not null &&
                (await docker.RunAsync(["exec", "-u", testUser, run, "mkdir", "-p", "/results/.home", "/results/tmp"], CliTimeout, 1 << 12, cancellationToken: ct)).ExitCode != 0)
            {
                return Finish(image, SandboxExitReasons.SandboxUnavailable, notRun, buildMs, 0);
            }

            var testWatch = Stopwatch.StartNew();
            var tested = await ExecAsync(run, manifest.Test, testUser, testEnv, limits.TestSeconds, budget - output.Length, ct);
            var testMs = testWatch.ElapsedMilliseconds;
            output.Append(tested.Output);
            if (Failure(tested) is { } testFailure && testFailure != SandboxExitReasons.TestsFailed)
            {
                return Finish(image, testFailure, notRun, buildMs, testMs);
            }

            if (manifest.ServerLog is { } serverLog && budget - output.Length > 200)
            {
                var log = await docker.RunAsync(["exec", "-u", RunUser, run, "tail", "-c", "65536", serverLog], CliTimeout, 1 << 17, cancellationToken: ct);
                if (log.ExitCode == 0 && log.Output.Length > 0)
                {
                    var text = "\n--- Your API's console output ---\n" + log.Output;
                    output.Append(text.Length > budget - output.Length ? text[..(budget - output.Length)] : text);
                }
            }

            var results = await docker.RunAsync(["exec", "-u", testUser, run, "cat", manifest.ResultsFile], CliTimeout, 4 << 20, cancellationToken: ct);
            var reported = results.ExitCode != 0 || results.OutputLimitHit
                ? null
                : manifest.ResultsFormat == ScenarioManifest.FormatTrx ? ResultJudge.ParseTrx(results.Output) : ResultJudge.ParseLines(results.Output);
            var (exitReason, tests) = ResultJudge.Judge(expected, reported, tested.ExitCode);
            return Finish(image, exitReason, tests, buildMs, testMs);
        }
        finally
        {
            await docker.RunAsync(["rm", "-f", run, db], CliTimeout, 1 << 16, cancellationToken: CancellationToken.None);
            if (dbImage is not null)
            {
                await docker.RunAsync(["network", "rm", net], CliTimeout, 1 << 16, cancellationToken: CancellationToken.None);
            }
        }
    }

    private static string? Problem(SandboxJob job, ScenarioManifest? manifest)
    {
        if (job.Contract != SandboxJob.Version1 || job.JobId == Guid.Empty || job.TenantId == Guid.Empty || job.AssessmentId == Guid.Empty ||
            job.ItemId == Guid.Empty || job.Files is null || job.Limits is null)
        {
            return "The job is incomplete (workspace, assessment, item and files are required).";
        }
        if (manifest is null || manifest.Kind != job.Kind)
        {
            return "This task is not available in the sandbox.";
        }
        if (!job.Limits.WithinDefault())
        {
            return "Run limits are above the approved defaults.";
        }
        if (SandboxSubmissionRules.Validate(job.Files, job.Kind, manifest.EditablePaths) is { } rule)
        {
            return rule;
        }
        return SandboxHashing.SubmissionSha256(job.Files) == job.SubmissionSha256 ? null : "The files do not match their fingerprint.";
    }

    /// <summary>Exit reason for a failed step, or null when it succeeded. Non-zero exit = TestsFailed (the caller maps it for builds).</summary>
    private static string? Failure(ProcessOutcome step) => step switch
    {
        { OutputLimitHit: true } => SandboxExitReasons.OutputLimit,
        { TimedOut: true } => SandboxExitReasons.Timeout,
        { ExitCode: 137 } => SandboxExitReasons.MemoryLimit,
        { ExitCode: 0 } => null,
        _ when step.Output.Contains("Resource temporarily unavailable", StringComparison.Ordinal) ||
               step.Output.Contains("can't fork", StringComparison.Ordinal) => SandboxExitReasons.ProcessLimit,
        _ => SandboxExitReasons.TestsFailed,
    };

    private async Task<ProcessOutcome> ExecAsync(string container, IReadOnlyList<string> command, string user, IReadOnlyList<string> env, int seconds,
        int maxChars, CancellationToken ct)
    {
        var outcome = await docker.RunAsync(["exec", "-u", user, .. env, "-w", "/work", container, .. command],
            TimeSpan.FromSeconds(seconds), Math.Max(maxChars, 1), cancellationToken: ct);
        if (outcome.TimedOut || outcome.OutputLimitHit)
        {
            // The CLI client stopping does not stop the container: remove it now so nothing keeps running.
            await docker.RunAsync(["rm", "-f", container], CliTimeout, 1 << 16, cancellationToken: CancellationToken.None);
        }
        return outcome;
    }

    private async Task<bool> WaitForDbAsync(string run, CancellationToken ct)
    {
        var until = Stopwatch.StartNew();
        while (until.Elapsed < DbReadyTimeout)
        {
            var ready = await docker.RunAsync(["exec", "-u", RunUser, run, "pg_isready", "-h", "db", "-U", "postgres", "-q", "-t", "2"], CliTimeout, 1 << 12, cancellationToken: ct);
            if (ready.ExitCode == 0)
            {
                return true;
            }
            await Task.Delay(500, ct);
        }
        return false;
    }

    private async Task<bool> OkAsync(IReadOnlyList<string> args, CancellationToken ct) =>
        (await docker.RunAsync(args, CliTimeout, 1 << 16, cancellationToken: ct)).ExitCode == 0;

    private async Task<string?> ResolveImageAsync(string tag, CancellationToken ct)
    {
        if (_imageIds.TryGetValue(tag, out var id))
        {
            return id;
        }
        var inspect = await docker.RunAsync(["image", "inspect", "--format", "{{.Id}}", tag], CliTimeout, 1 << 12, cancellationToken: ct);
        var value = inspect.Output.Trim();
        if (inspect.ExitCode != 0 || !value.StartsWith("sha256:", StringComparison.Ordinal))
        {
            return null;
        }
        return _imageIds.GetOrAdd(tag, value);
    }

    private List<string> Hardened(string name, int memoryMb, int pids) =>
    [
        "run", "-d", "--name", name, "--pull", "never", "--runtime", settings.Runtime, "--label", Label,
        "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--read-only",
        "--memory", memoryMb + "m", "--memory-swap", memoryMb + "m",
        "--pids-limit", pids.ToString(CultureInfo.InvariantCulture),
        // gVisor does not apply the pids cgroup to processes inside the sandbox; RLIMIT_NPROC does (verified 2026-10-12).
        "--ulimit", $"nproc={pids}:{pids}", "--ulimit", "nofile=1024:1024",
    ];

    private List<string> RunContainerArgs(string name, string network, string image, string? dbPassword, string? dbAddress, int keepAliveSeconds, SandboxLimits l)
    {
        var args = Hardened(name, l.MemoryMb, l.Pids);
        args.AddRange(
        [
            "--cpus", l.Cpus.ToString(CultureInfo.InvariantCulture), "--network", network, "--user", RunUser,
            "--tmpfs", "/work:rw,exec,nosuid,nodev,size=256m,uid=10001,gid=10001",
            "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m,uid=10001,gid=10001",
            "--tmpfs", "/results:rw,nosuid,nodev,size=64m,uid=10002,gid=10002,mode=0700",
            "-e", "HOME=/work/.home", "-e", "DOTNET_CLI_HOME=/work/.home", "-e", "DOTNET_CLI_TELEMETRY_OPTOUT=1", "-e", "DOTNET_NOLOGO=1",
            "-e", "DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1", "-e", "MSBUILDDISABLENODEREUSE=1", "-e", "DOTNET_CLI_UI_LANGUAGE=en",
            // No network in the sandbox: skip the SDK's online workload check (it only printed a confusing warning to candidates).
            "-e", "DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE=1", "-e", "DOTNET_SKIP_WORKLOAD_INTEGRITY_CHECK=1",
        ]);
        if (dbPassword is not null)
        {
            args.AddRange(["--add-host", "db:" + dbAddress, "-e", "PGHOST=db", "-e", "PGUSER=postgres", "-e", "PGDATABASE=assess", "-e", "PGPASSWORD=" + dbPassword]);
        }
        args.AddRange(["-w", "/work", image, "sleep", keepAliveSeconds.ToString(CultureInfo.InvariantCulture)]);
        return args;
    }

    private List<string> DbContainerArgs(string name, string network, string image, string password)
    {
        var args = Hardened(name, 512, 128);
        args.AddRange(
        [
            "--cpus", "1", "--network", network, "--network-alias", "db",
            // The postgres image starts as root and switches to its own user: only the capabilities that needs.
            "--cap-add", "CHOWN", "--cap-add", "SETUID", "--cap-add", "SETGID", "--cap-add", "FOWNER", "--cap-add", "DAC_OVERRIDE",
            "--tmpfs", "/var/lib/postgresql:rw,size=256m", "--tmpfs", "/var/run/postgresql:rw,size=8m", "--tmpfs", "/tmp:rw,size=64m",
            "-e", "POSTGRES_PASSWORD=" + password, "-e", "POSTGRES_DB=assess", image,
        ]);
        return args;
    }

    private static byte[] TarOf(IEnumerable<SandboxFile> files)
    {
        using var stream = new MemoryStream();
        using (var tar = new TarWriter(stream, TarEntryFormat.Ustar, leaveOpen: true))
        {
            foreach (var file in files)
            {
                var entry = new UstarTarEntry(TarEntryType.RegularFile, file.Path)
                {
                    Mode = UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.GroupRead | UnixFileMode.OtherRead,
                    DataStream = new MemoryStream(Encoding.UTF8.GetBytes(file.Content)),
                };
                tar.WriteEntry(entry);
            }
        }
        return stream.ToArray();
    }

    private static string[] Lines(string text) =>
        text.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
