using System.Security.Cryptography;
using System.Text;
using Aitr.Modules.IdentityTenant.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.IdentityTenant.Identity;

/// <summary>Secrets and limits for email-code sign-in. <see cref="CodeHmacKey"/> comes from user secrets / environment, never git.</summary>
public sealed class EmailCodeOptions
{
    public const string Section = "Auth";

    /// <summary>Base64 key (at least 32 bytes) used to hash codes and email fingerprints.</summary>
    public string CodeHmacKey { get; set; } = string.Empty;

    public TimeSpan CodeLifetime { get; set; } = TimeSpan.FromMinutes(10);

    public int MaxAttemptsPerCode { get; set; } = 5;

    /// <summary>At most this many codes per user in <see cref="SendWindow"/>; more requests are silently ignored.</summary>
    public int MaxCodesPerWindow { get; set; } = 5;

    public TimeSpan SendWindow { get; set; } = TimeSpan.FromMinutes(15);

    internal byte[] Key() => Convert.FromBase64String(CodeHmacKey);
}

internal sealed class EmailCodeOptionsValidator : IValidateOptions<EmailCodeOptions>
{
    public ValidateOptionsResult Validate(string? name, EmailCodeOptions options)
    {
        try
        {
            return Convert.FromBase64String(options.CodeHmacKey ?? string.Empty).Length >= 32
                ? ValidateOptionsResult.Success
                : ValidateOptionsResult.Fail("Auth:CodeHmacKey must be a base64 key of at least 32 bytes (user secrets or environment).");
        }
        catch (FormatException)
        {
            return ValidateOptionsResult.Fail("Auth:CodeHmacKey is not valid base64.");
        }
    }
}

/// <summary>
/// ASP.NET Core Identity token provider for 6-digit email codes. Unlike Identity's built-in TOTP email provider,
/// codes are stored hashed, single use, expire after <see cref="EmailCodeOptions.CodeLifetime"/> and allow a limited number of attempts.
/// </summary>
internal sealed class EmailCodeTokenProvider(DbContext db, IOptions<EmailCodeOptions> options, TimeProvider clock)
    : IUserTwoFactorTokenProvider<AppUser>
{
    public const string Name = "EmailCode";

    private EmailCodeOptions Options => options.Value;

    public Task<bool> CanGenerateTwoFactorTokenAsync(UserManager<AppUser> manager, AppUser user) => Task.FromResult(true);

    /// <summary>Returns a new code, or an empty string when the send limit for this user is reached.</summary>
    public async Task<string> GenerateAsync(string purpose, UserManager<AppUser> manager, AppUser user)
    {
        var now = clock.GetUtcNow();
        var codes = db.Set<EmailCode>();
        var recent = await codes.CountAsync(c => c.UserId == user.Id && c.CreatedAt > now - Options.SendWindow);
        if (recent >= Options.MaxCodesPerWindow)
        {
            return string.Empty;
        }

        // A new code replaces older unused ones for the same purpose.
        await codes.Where(c => c.UserId == user.Id && c.Purpose == purpose && c.ConsumedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.ConsumedAt, now));

        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", System.Globalization.CultureInfo.InvariantCulture);
        var entity = new EmailCode
        {
            UserId = user.Id,
            Purpose = purpose,
            CreatedAt = now,
            ExpiresAt = now + Options.CodeLifetime,
            CodeHash = Hash(user.Id, purpose, code),
        };
        codes.Add(entity);
        await db.SaveChangesAsync();
        return code;
    }

    public async Task<bool> ValidateAsync(string purpose, string token, UserManager<AppUser> manager, AppUser user)
    {
        var now = clock.GetUtcNow();
        var candidate = await db.Set<EmailCode>()
            .Where(c => c.UserId == user.Id && c.Purpose == purpose && c.ConsumedAt == null && c.ExpiresAt > now)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();
        if (candidate is null || candidate.Attempts >= Options.MaxAttemptsPerCode)
        {
            return false;
        }

        candidate.Attempts++;
        var match = token.Length == 6 && CryptographicOperations.FixedTimeEquals(candidate.CodeHash, Hash(user.Id, purpose, token));
        if (match)
        {
            candidate.ConsumedAt = now;
        }
        await db.SaveChangesAsync();
        return match;
    }

    private byte[] Hash(Guid userId, string purpose, string code) =>
        HMACSHA256.HashData(Options.Key(), Encoding.UTF8.GetBytes(userId.ToString("N") + "|" + purpose + "|" + code));
}

/// <summary>Short, non-reversible email fingerprint for audit entries (no plain-text email in logs or audit).</summary>
internal sealed class EmailFingerprint(IOptions<EmailCodeOptions> options)
{
    public string Of(string email) =>
        Convert.ToHexString(HMACSHA256.HashData(options.Value.Key(), Encoding.UTF8.GetBytes(email.Trim().ToLowerInvariant())))[..16];
}
