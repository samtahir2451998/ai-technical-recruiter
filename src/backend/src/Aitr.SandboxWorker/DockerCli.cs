using System.Diagnostics;
using System.Text;

namespace Aitr.SandboxWorker;

internal sealed record ProcessOutcome(int ExitCode, string Output, bool TimedOut, bool OutputLimitHit);

/// <summary>
/// Runs the container CLI with a time limit and an output cap. The command prefix is configurable so a Windows developer machine can
/// reach Docker inside WSL2 (e.g. <c>wsl.exe -d Ubuntu-24.04 -u root -e docker</c>); on the worker host it is plain <c>docker</c>.
/// Stopping this client does not stop work inside a container, so callers remove the container after a timeout or output cap.
/// </summary>
internal sealed class DockerCli(IReadOnlyList<string> prefix)
{
    public static DockerCli FromCommandLine(string command) =>
        new(command.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

    public async Task<ProcessOutcome> RunAsync(IReadOnlyList<string> args, TimeSpan timeout, int maxOutputChars, byte[]? stdin = null,
        CancellationToken cancellationToken = default)
    {
        var psi = new ProcessStartInfo(prefix[0])
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            RedirectStandardInput = stdin is not null,
            UseShellExecute = false,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        foreach (var part in prefix.Skip(1).Concat(args))
        {
            psi.ArgumentList.Add(part);
        }

        using var process = new Process { StartInfo = psi };
        var output = new StringBuilder();
        var limitHit = false;
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(timeout);

        process.Start();
        if (stdin is not null)
        {
            await process.StandardInput.BaseStream.WriteAsync(stdin, limit.Token);
            process.StandardInput.Close();
        }

        async Task PumpAsync(StreamReader reader)
        {
            var buffer = new char[8192];
            int read;
            while ((read = await reader.ReadAsync(buffer, CancellationToken.None)) > 0)
            {
                lock (output)
                {
                    var room = maxOutputChars - output.Length;
                    if (room <= 0 || read > room)
                    {
                        output.Append(buffer, 0, Math.Max(room, 0));
                        limitHit = true;
                        limit.Cancel();
                        return;
                    }
                    output.Append(buffer, 0, read);
                }
            }
        }

        var pumps = Task.WhenAll(PumpAsync(process.StandardOutput), PumpAsync(process.StandardError));
        var timedOut = false;
        try
        {
            await process.WaitForExitAsync(limit.Token);
            await pumps;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            timedOut = !limitHit;
            Kill(process);
        }

        lock (output)
        {
            return new ProcessOutcome(process.HasExited ? process.ExitCode : -1, output.ToString(), timedOut, limitHit);
        }
    }

    private static void Kill(Process process)
    {
        try
        {
            process.Kill(entireProcessTree: true);
            process.WaitForExit(5000);
        }
        catch (InvalidOperationException)
        {
            // Already exited.
        }
    }
}
