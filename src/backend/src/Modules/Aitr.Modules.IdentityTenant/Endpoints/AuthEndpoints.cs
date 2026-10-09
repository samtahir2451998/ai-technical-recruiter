using Aitr.Modules.IdentityTenant.Domain;
using Aitr.Modules.IdentityTenant.Identity;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Messaging;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.IdentityTenant.Endpoints;

/// <summary>P02-01: passwordless sign-up / sign-in with one-time email codes over ASP.NET Core Identity.</summary>
internal static class AuthEndpoints
{
    public const string RateLimitPolicy = "auth-code";
    private const string CodePurpose = "sign-in";
    private const string GenericFailure = "The code is wrong or has expired. Request a new code and try again.";

    public static void Map(RouteGroupBuilder v1)
    {
        var auth = v1.MapGroup("/auth").WithTags("auth");

        auth.MapPost("/code/request", RequestCodeAsync).AllowAnonymous().RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Email a 6-digit sign-in code. Always 202, whether or not the email has an account.");
        auth.MapPost("/code/verify", VerifyCodeAsync).AllowAnonymous().RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Check the code and start a session (secure cookie).");
        auth.MapPost("/sign-out", SignOutAsync).WithSummary("End this session.");
        auth.MapPost("/sign-out-everywhere", SignOutEverywhereAsync).WithSummary("End every session of this user on every device.");
    }

    private static async Task<Results<Accepted, ValidationProblem>> RequestCodeAsync(
        RequestCodeRequest body, UserManager<AppUser> users, IEmailSender email, IAuditLog audit, EmailFingerprint fingerprint, DbContext db)
    {
        var address = (body.Email ?? string.Empty).Trim().ToLowerInvariant();
        var signUp = string.Equals(body.Purpose, "sign-up", StringComparison.Ordinal);
        var errors = new Dictionary<string, string[]>();
        if (!EmailDomains.LooksValid(address))
        {
            errors["email"] = ["Enter a valid email address."];
        }
        if (!signUp && !string.Equals(body.Purpose, "sign-in", StringComparison.Ordinal))
        {
            errors["purpose"] = ["Purpose must be sign-in or sign-up."];
        }
        if (signUp && (string.IsNullOrWhiteSpace(body.DisplayName) || body.DisplayName.Trim().Length > 200))
        {
            errors["displayName"] = ["Enter your name (up to 200 characters)."];
        }
        if (signUp && !body.AcceptTerms)
        {
            errors["acceptTerms"] = ["You need to agree to the terms and privacy notice."];
        }
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var user = await users.FindByEmailAsync(address);
        if (user is null && signUp)
        {
            user = new AppUser { Id = Guid.NewGuid(), Email = address, DisplayName = body.DisplayName!.Trim() };
            await users.CreateAsync(user);
        }
        else if (user is { EmailConfirmed: false } && signUp)
        {
            user.DisplayName = body.DisplayName!.Trim();
            await users.UpdateAsync(user);
        }

        // Same answer for unknown, disabled and throttled addresses: callers cannot learn who has an account.
        if (user is { Status: UserStatus.Active })
        {
            var code = await users.GenerateUserTokenAsync(user, EmailCodeTokenProvider.Name, CodePurpose);
            if (code.Length > 0)
            {
                await email.SendAsync(new EmailMessage(address, "Your sign-in code: " + code,
                    "Your Technical Recruiter sign-in code is " + code + ".\n\nIt expires in 10 minutes and works once. " +
                    "If you didn't ask for it, you can ignore this email."));
            }
            audit.AddAuthEvent("auth.code.requested", code.Length > 0 ? AuditOutcome.Success : AuditOutcome.Denied, user.Id,
                fingerprint.Of(address), code.Length > 0 ? null : "send limit reached");
        }
        else
        {
            audit.AddAuthEvent("auth.code.requested", AuditOutcome.Denied, user?.Id, fingerprint.Of(address), user is null ? "no account" : "account disabled");
        }
        await db.SaveChangesAsync();
        return TypedResults.Accepted((string?)null);
    }

    private static async Task<Results<Ok<MeResponse>, ProblemHttpResult>> VerifyCodeAsync(
        VerifyCodeRequest body, UserManager<AppUser> users, SignInManager<AppUser> signIn, IAuditLog audit, EmailFingerprint fingerprint,
        DbContext db, TimeProvider clock, Aitr.SharedKernel.Security.RequestContext request)
    {
        var address = (body.Email ?? string.Empty).Trim().ToLowerInvariant();
        var user = EmailDomains.LooksValid(address) ? await users.FindByEmailAsync(address) : null;
        if (user is not { Status: UserStatus.Active } || await users.IsLockedOutAsync(user))
        {
            audit.AddAuthEvent("auth.signin", AuditOutcome.Failed, user?.Id, fingerprint.Of(address), user is null ? "no account" : "disabled or locked");
            await db.SaveChangesAsync();
            return TypedResults.Problem(GenericFailure, statusCode: StatusCodes.Status400BadRequest);
        }

        var ok = await users.VerifyUserTokenAsync(user, EmailCodeTokenProvider.Name, CodePurpose, (body.Code ?? string.Empty).Trim());
        if (!ok)
        {
            await users.AccessFailedAsync(user); // Identity lockout after repeated failures
            audit.AddAuthEvent("auth.signin", AuditOutcome.Failed, user.Id, fingerprint.Of(address), "wrong or expired code");
            await db.SaveChangesAsync();
            return TypedResults.Problem(GenericFailure, statusCode: StatusCodes.Status400BadRequest);
        }

        await users.ResetAccessFailedCountAsync(user);
        user.EmailConfirmed = true;
        user.LastSignInAt = clock.GetUtcNow();
        await users.UpdateAsync(user);
        await signIn.SignInAsync(user, isPersistent: body.RememberDevice);
        request.SetUser(user.Id);

        audit.AddAuthEvent("auth.signin", AuditOutcome.Success, user.Id, fingerprint.Of(address), body.RememberDevice ? "remember device" : null);
        await db.SaveChangesAsync();
        return TypedResults.Ok(await MeEndpoints.BuildMeAsync(db, user));
    }

    private static async Task<NoContent> SignOutAsync(SignInManager<AppUser> signIn, IAuditLog audit, DbContext db, Aitr.SharedKernel.Security.RequestContext request)
    {
        await signIn.SignOutAsync();
        audit.AddAuthEvent("auth.signout", AuditOutcome.Success, request.UserId);
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }

    private static async Task<NoContent> SignOutEverywhereAsync(
        UserManager<AppUser> users, SignInManager<AppUser> signIn, IAuditLog audit, DbContext db, HttpContext http)
    {
        var user = await users.GetUserAsync(http.User);
        if (user is not null)
        {
            await users.UpdateSecurityStampAsync(user); // every other session fails its next stamp check
            audit.AddAuthEvent("auth.signout_everywhere", AuditOutcome.Success, user.Id);
            await db.SaveChangesAsync();
        }
        await signIn.SignOutAsync();
        return TypedResults.NoContent();
    }
}
