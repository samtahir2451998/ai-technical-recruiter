using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Aitr.Modules.Candidates.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.Candidates.Access;

/// <summary>
/// Limits for candidate invitation links and codes. The HMAC key is the same <c>Auth:CodeHmacKey</c> secret the staff
/// sign-in uses (user secrets / environment, never git); every hash is domain-separated by a prefix.
/// </summary>
public sealed class CandidateAccessOptions
{
    public const string Section = "Auth";

    public string CodeHmacKey { get; set; } = string.Empty;

    /// <summary>Default link life when the recruiter does not choose (14 days, market norm; see COMPETITOR_UI_RESEARCH).</summary>
    public int DefaultInvitationDays { get; set; } = 14;

    public int MaxInvitationDays { get; set; } = 60;

    public TimeSpan CodeLifetime { get; set; } = TimeSpan.FromMinutes(10);

    public int MaxAttemptsPerCode { get; set; } = 5;

    public int MaxCodesPerWindow { get; set; } = 5;

    public TimeSpan SendWindow { get; set; } = TimeSpan.FromMinutes(15);

    /// <summary>Candidate sessions last 12 hours; after that, or on a new device, a new email code is needed (owner 2026-10-10).</summary>
    public TimeSpan SessionLifetime { get; set; } = TimeSpan.FromHours(12);

    internal byte[] Key() => Convert.FromBase64String(CodeHmacKey);
}

/// <summary>Cookie scheme and claims for candidate sessions. Separate from staff sessions: neither cookie opens the other's API.</summary>
public static class CandidateAuth
{
    public const string Scheme = "Candidate";
    public const string CookieName = "__Host-aitr-c";
    public const string Policy = "candidate";

    internal const string InvitationClaim = "aitr:inv";
    internal const string TenantClaim = "aitr:ten";
    internal const string CandidateClaim = "aitr:cand";
    internal const string StampClaim = "aitr:stamp";

    internal static ClaimsPrincipal Principal(CandidateInvitation invitation) =>
        new(new ClaimsIdentity(
            [
                new Claim(InvitationClaim, invitation.Id.ToString()),
                new Claim(TenantClaim, invitation.TenantId.ToString()),
                new Claim(CandidateClaim, invitation.CandidateId.ToString()),
                new Claim(StampClaim, invitation.SessionStamp),
            ],
            Scheme));
}

/// <summary>Creates invitation tokens and email codes and checks them. Only keyed hashes are ever stored.</summary>
internal sealed class CandidateAccessSecurity(IOptions<CandidateAccessOptions> options, DbContext db, TimeProvider clock)
{
    private CandidateAccessOptions Options => options.Value;

    /// <summary>32 random bytes, base64url (43 characters). Shown once, in the invitation email.</summary>
    public static string NewToken() => Base64Url(RandomNumberGenerator.GetBytes(32));

    public byte[] HashToken(string token) => Hmac("invite|" + token);

    /// <summary>Returns a new code, or an empty string when the send limit for this invitation is reached.</summary>
    public async Task<string> NewCodeAsync(CandidateInvitation invitation)
    {
        var now = clock.GetUtcNow();
        var codes = db.Set<CandidateAccessCode>();
        var recent = await codes.CountAsync(c => c.InvitationId == invitation.Id && c.CreatedAt > now - Options.SendWindow);
        if (recent >= Options.MaxCodesPerWindow)
        {
            return string.Empty;
        }

        foreach (var old in await codes.Where(c => c.InvitationId == invitation.Id && c.ConsumedAt == null).ToListAsync())
        {
            old.ConsumedAt = now; // a new code replaces older unused ones
        }

        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        codes.Add(new CandidateAccessCode { InvitationId = invitation.Id, CodeHash = HashCode(invitation.Id, code), ExpiresAt = now + Options.CodeLifetime });
        return code;
    }

    /// <summary>
    /// Checks the newest unused code. A match consumes it. The row's concurrency token makes two parallel checks of the
    /// same code race: only one save wins, the other throws <see cref="DbUpdateConcurrencyException"/> (caller treats as failure).
    /// </summary>
    public async Task<bool> VerifyCodeAsync(CandidateInvitation invitation, string code)
    {
        var now = clock.GetUtcNow();
        var candidate = await db.Set<CandidateAccessCode>()
            .Where(c => c.InvitationId == invitation.Id && c.ConsumedAt == null && c.ExpiresAt > now)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();
        if (candidate is null || candidate.Attempts >= Options.MaxAttemptsPerCode)
        {
            return false;
        }

        candidate.Attempts++;
        var match = code.Length == 6 && CryptographicOperations.FixedTimeEquals(candidate.CodeHash, HashCode(invitation.Id, code));
        if (match)
        {
            candidate.ConsumedAt = now;
        }
        await db.SaveChangesAsync();
        return match;
    }

    private byte[] HashCode(Guid invitationId, string code) => Hmac("candidate-code|" + invitationId.ToString("N") + "|" + code);

    private byte[] Hmac(string value) => HMACSHA256.HashData(Options.Key(), Encoding.UTF8.GetBytes(value));

    private static string Base64Url(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

internal static class EmailMask
{
    /// <summary>"maya.okafor@example.com" → "m•••@example.com": enough for the candidate to recognise, not to harvest.</summary>
    public static string Of(string email)
    {
        var at = email.LastIndexOf('@');
        return at <= 0 ? "•••" : email[0] + "•••" + email[at..];
    }
}
