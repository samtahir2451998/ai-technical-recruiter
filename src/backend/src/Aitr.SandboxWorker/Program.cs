using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Aitr.SandboxWorker;
using Aitr.SharedKernel.Execution;

// Sandbox worker (docs/SANDBOX_SECURITY_CONTRACT.md). Commands:
//   keygen <folder>   create the signing key pair and worker token; prints the two values the API needs
//   run               claim jobs from the API forever
//   once              claim and run at most one job, then exit
// Settings come from environment variables (no secrets on the command line, none in git):
//   AITR_SANDBOX_API            API base address, e.g. https://localhost:7160
//   AITR_SANDBOX_TOKEN_FILE     file holding the worker bearer token
//   AITR_SANDBOX_KEY_FILE       file holding the PKCS#8 PEM signing key;  AITR_SANDBOX_KEY_ID (default "worker-1")
//   AITR_SANDBOX_SCENARIOS      folder with scenario manifests (src/sandbox/scenarios)
//   AITR_SANDBOX_DOCKER         container CLI command (default "docker")
//   AITR_SANDBOX_RUNTIME        runsc (gVisor, default) or runc (developer laptop only)

var command = args.Length > 0 ? args[0] : "run";
if (command == "keygen")
{
    return Keys.Generate(args.Length > 1 ? args[1] : ".");
}
if (command is not ("run" or "once"))
{
    await Console.Error.WriteLineAsync("Usage: Aitr.SandboxWorker keygen <folder> | run | once");
    return 2;
}

var api = Setting("AITR_SANDBOX_API");
var token = File.ReadAllText(Setting("AITR_SANDBOX_TOKEN_FILE")).Trim();
using var signingKey = ECDsa.Create();
signingKey.ImportFromPem(File.ReadAllText(Setting("AITR_SANDBOX_KEY_FILE")));
var keyId = Environment.GetEnvironmentVariable("AITR_SANDBOX_KEY_ID") ?? "worker-1";
var runtime = Environment.GetEnvironmentVariable("AITR_SANDBOX_RUNTIME") ?? "runsc";
if (runtime is not ("runsc" or "runsc-ptrace" or "runc"))
{
    await Console.Error.WriteLineAsync("AITR_SANDBOX_RUNTIME must be runsc, runsc-ptrace or runc.");
    return 2;
}

var catalog = ScenarioCatalog.Load(Setting("AITR_SANDBOX_SCENARIOS"));
var runner = new SandboxRunner(DockerCli.FromCommandLine(Environment.GetEnvironmentVariable("AITR_SANDBOX_DOCKER") ?? "docker"), catalog,
    new RunnerSettings(runtime));
using var http = new HttpClient { BaseAddress = new Uri(api), Timeout = TimeSpan.FromSeconds(30) };
http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    stop.Cancel();
};

await runner.CleanupStaleAsync(stop.Token);
Log($"ready: {catalog.All.Count} scenario(s), runtime {runtime}");
do
{
    SandboxJob? job;
    try
    {
        using var claim = await http.PostAsync("/internal/sandbox/v1/claim", null, stop.Token);
        job = claim.StatusCode == HttpStatusCode.NoContent ? null : await claim.EnsureSuccessStatusCode().Content.ReadFromJsonAsync<SandboxJob>(SandboxJson.Options, stop.Token);
    }
    catch (HttpRequestException ex)
    {
        // The reason (e.g. certificate not trusted, connection refused, 401 wrong token) — never candidate data.
        Log($"API not reachable ({(ex.StatusCode is { } code ? (int)code + " " + code : "no response")}): {ex.InnerException?.Message ?? ex.Message}");
        job = null;
    }
    catch (OperationCanceledException)
    {
        break;
    }

    if (job is null)
    {
        if (command == "once")
        {
            break;
        }
        await Task.Delay(TimeSpan.FromSeconds(2), stop.Token).ContinueWith(_ => { }, TaskScheduler.Default);
        continue;
    }

    // Only ids, timings and outcomes are logged — never candidate code, output, names or emails.
    Log($"job {job.JobId} scenario {job.ScenarioId} v{job.ScenarioVersion}: running");
    var (result, output) = await runner.RunAsync(job, stop.Token);
    var envelope = SandboxResultSigning.Sign(result, output, signingKey, keyId);
    using var post = await http.PostAsJsonAsync($"/internal/sandbox/v1/runs/{job.JobId}/result", envelope, SandboxJson.Options, stop.Token);
    Log($"job {job.JobId}: {result.ExitReason} in {result.DurationsMs.Total} ms, API answered {(int)post.StatusCode}");
}
while (command == "run" && !stop.IsCancellationRequested);
return 0;

static string Setting(string name) =>
    Environment.GetEnvironmentVariable(name) is { Length: > 0 } value ? value : throw new InvalidOperationException($"Set {name}.");

static void Log(string message) => Console.WriteLine($"{DateTimeOffset.UtcNow:O} {message}");

internal static class Keys
{
    public static int Generate(string folder)
    {
        Directory.CreateDirectory(folder);
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        File.WriteAllText(Path.Combine(folder, "signing-key.pem"), key.ExportPkcs8PrivateKeyPem());
        File.WriteAllText(Path.Combine(folder, "worker-token.txt"), token);
        var publicPem = key.ExportSubjectPublicKeyInfoPem();
        File.WriteAllText(Path.Combine(folder, "signing-public.pem"), publicPem);
        Console.WriteLine("Wrote signing-key.pem and worker-token.txt (keep secret) and signing-public.pem to " + Path.GetFullPath(folder));
        Console.WriteLine("API settings (user secrets / environment):");
        Console.WriteLine("  Sandbox:WorkerTokenSha256 = " + SandboxHashing.Sha256Hex(token));
        Console.WriteLine("  Sandbox:ResultKeys:worker-1 = <contents of signing-public.pem>");
        return 0;
    }
}
