using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Aitr.SharedKernel.Execution;

/// <summary>
/// Which candidate files may enter a run (contract §4). Checked by the API on submit and again by the worker,
/// which also applies the scenario's editable-path list. Returns a plain-language reason, or null when the files are acceptable.
/// </summary>
public static partial class SandboxSubmissionRules
{
    public const int MaxFiles = 200;
    public const int MaxTotalBytes = 512 * 1024;
    public const int MaxFileBytes = 128 * 1024;
    public const int MaxPathLength = 200;

    [GeneratedRegex("^[A-Za-z0-9_./-]+$", RegexOptions.CultureInvariant)]
    private static partial Regex SafePath();

    // psql meta-commands (\! runs a shell, \copy reads files, \i includes files) are never allowed in SQL answers.
    [GeneratedRegex(@"^\s*\\", RegexOptions.Multiline | RegexOptions.CultureInvariant)]
    private static partial Regex PsqlMetaCommand();

    public static string? Validate(IReadOnlyList<SandboxFile> files, string kind, IReadOnlyList<string>? editablePaths = null)
    {
        ArgumentNullException.ThrowIfNull(files);
        if (!SandboxKinds.IsKnown(kind))
        {
            return "Unknown task type.";
        }
        if (files.Count == 0)
        {
            return "Nothing was submitted.";
        }
        if (files.Count > MaxFiles)
        {
            return $"Too many files (most allowed: {MaxFiles}).";
        }

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var total = 0;
        foreach (var file in files)
        {
            if (file?.Path is null || file.Content is null)
            {
                return "A file is missing its name or content.";
            }
            if (PathProblem(file.Path) is { } problem)
            {
                return problem;
            }
            if (!seen.Add(file.Path))
            {
                return $"The file '{file.Path}' appears twice.";
            }
            if (editablePaths is not null && !editablePaths.Any(glob => GlobMatches(glob, file.Path)))
            {
                return $"The file '{file.Path}' cannot be changed in this task.";
            }
            if (file.Content.Contains('\0', StringComparison.Ordinal))
            {
                return $"The file '{file.Path}' is not plain text.";
            }
            var bytes = Encoding.UTF8.GetByteCount(file.Content);
            if (bytes > MaxFileBytes)
            {
                return $"The file '{file.Path}' is too large (most allowed: {MaxFileBytes / 1024} KB).";
            }
            total += bytes;
            if (kind == SandboxKinds.SqlPostgres && PsqlMetaCommand().IsMatch(file.Content))
            {
                return "SQL answers cannot contain backslash commands (for example \\! or \\copy).";
            }
        }
        return total > MaxTotalBytes ? $"The submission is too large (most allowed: {MaxTotalBytes / 1024} KB)." : null;
    }

    private static string? PathProblem(string path)
    {
        if (path.Length == 0 || path.Length > MaxPathLength || !SafePath().IsMatch(path))
        {
            return "File names may only use letters, digits, '_', '-', '.' and '/'.";
        }
        if (path.StartsWith('/') || path.EndsWith('/'))
        {
            return $"The file name '{path}' is not allowed.";
        }
        foreach (var segment in path.Split('/'))
        {
            if (segment.Length == 0 || segment == "." || segment == "..")
            {
                return $"The file name '{path}' is not allowed.";
            }
        }
        return null;
    }

    /// <summary>Glob with <c>*</c> (inside one folder) and <c>**</c> (any folders, including none).</summary>
    public static bool GlobMatches(string glob, string path)
    {
        ArgumentNullException.ThrowIfNull(glob);
        var pattern = new StringBuilder("^");
        for (var i = 0; i < glob.Length; i++)
        {
            if (glob[i] == '*' && i + 1 < glob.Length && glob[i + 1] == '*')
            {
                var slash = i + 2 < glob.Length && glob[i + 2] == '/';
                pattern.Append(slash ? "(?:.*/)?" : ".*");
                i += slash ? 2 : 1;
            }
            else if (glob[i] == '*')
            {
                pattern.Append("[^/]*");
            }
            else
            {
                pattern.Append(Regex.Escape(glob[i].ToString()));
            }
        }
        pattern.Append('$');
        return Regex.IsMatch(path, pattern.ToString(), RegexOptions.CultureInvariant, TimeSpan.FromSeconds(1));
    }
}

/// <summary>Submission fingerprints (P05-09): SHA-256 per file and one hash over the whole submission.</summary>
public static class SandboxHashing
{
    public static string Sha256Hex(string text) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text ?? string.Empty)));

    public static IReadOnlyList<SandboxFileHash> FileHashes(IEnumerable<SandboxFile> files) =>
        files.OrderBy(f => f.Path, StringComparer.Ordinal).Select(f => new SandboxFileHash(f.Path, Sha256Hex(f.Content))).ToList();

    /// <summary>Order-independent: files are sorted by path, then "path\nsha256\n" lines are hashed.</summary>
    public static string SubmissionSha256(IEnumerable<SandboxFile> files)
    {
        var sb = new StringBuilder();
        foreach (var h in FileHashes(files))
        {
            sb.Append(h.Path).Append('\n').Append(h.Sha256).Append('\n');
        }
        return Sha256Hex(sb.ToString());
    }
}

/// <summary>
/// Result signatures (contract §7): ECDSA P-256 / SHA-256 over the exact result JSON bytes. The worker holds the private key;
/// the API holds only public keys, by key id.
/// </summary>
public static class SandboxResultSigning
{
    public static SignedSandboxResult Sign(SandboxResult result, string output, ECDsa privateKey, string keyId)
    {
        ArgumentNullException.ThrowIfNull(privateKey);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(result, SandboxJson.Options);
        var signature = privateKey.SignData(bytes, HashAlgorithmName.SHA256);
        return new SignedSandboxResult(Convert.ToBase64String(bytes), Convert.ToBase64String(signature), keyId, output);
    }

    /// <summary>Returns the result only when the signature, the contract version and the output hash all check out.</summary>
    public static SandboxResult? Verify(SignedSandboxResult envelope, ECDsa publicKey)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        ArgumentNullException.ThrowIfNull(publicKey);
        try
        {
            var bytes = Convert.FromBase64String(envelope.Payload);
            var signature = Convert.FromBase64String(envelope.Signature);
            if (!publicKey.VerifyData(bytes, signature, HashAlgorithmName.SHA256))
            {
                return null;
            }
            var result = JsonSerializer.Deserialize<SandboxResult>(bytes, SandboxJson.Options);
            return result is { Contract: SandboxResult.Version1 } && result.OutputSha256 == SandboxHashing.Sha256Hex(envelope.Output ?? string.Empty)
                ? result
                : null;
        }
        catch (FormatException)
        {
            return null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
