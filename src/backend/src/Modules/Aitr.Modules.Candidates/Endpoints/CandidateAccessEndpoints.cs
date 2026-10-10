using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Candidates.Domain;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Messaging;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.Candidates.Endpoints;

/// <summary>
/// P02-06 candidate side (D07): invitation link + one-time email code, no password. Opening the link alone does nothing —
/// so email link-scanners cannot use it up — the candidate must ask for a code, which goes only to the invited address.
/// A verified code starts a 12-hour candidate session bound to this one invitation.
/// </summary>
internal static class CandidateAccessEndpoints
{
    private const string GenericFailure = "The code is wrong or has expired. Request a new code and try again.";

    public static void Map(RouteGroupBuilder v1, string rateLimitPolicy)
    {
        var g = v1.MapGroup("/candidate-access").WithTags("candidate-access").AllowAnonymous().RequireRateLimiting(rateLimitPolicy);
        g.MapPost("/open", OpenAsync).WithSummary("What this link is for (company, role, expiry, masked email). Sends nothing.");
        g.MapPost("/code", SendCodeAsync).WithSummary("Email a 6-digit code to the invited address.");
        g.MapPost("/verify", VerifyAsync).WithSummary("Check the code and start a candidate session (secure cookie).");
    }

    private sealed record Resolved(Guid InvitationId, Guid TenantId);

    /// <summary>
    /// Finds the invitation for a link token. The lookup runs through a narrow SECURITY DEFINER database function that
    /// returns only the ids for an exact hash match — the only read that happens before the tenant is known. Everything
    /// after it runs inside that tenant (EF filter + RLS).
    /// </summary>
    private static async Task<CandidateInvitation?> ResolveAsync(string? token, DbContext db, CandidateAccessSecurity security, RequestContext request)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length is < 40 or > 64)
        {
            return null;
        }
        var hash = security.HashToken(token.Trim());
        var hit = (await db.Database
            .SqlQuery<Resolved>($"SELECT invitation_id AS \"InvitationId\", tenant_id AS \"TenantId\" FROM app.resolve_candidate_invitation({hash})")
            .ToListAsync()).SingleOrDefault();
        if (hit is null)
        {
            return null;
        }
        request.UseTenant(hit.TenantId);
        return await db.Set<CandidateInvitation>().SingleOrDefaultAsync(i => i.Id == hit.InvitationId);
    }

    /// <summary>404 with a reason the candidate can act on (A12): invalid, expired or cancelled.</summary>
    private static ProblemHttpResult Unusable(CandidateInvitation? invitation, DateTimeOffset now)
    {
        var (reason, detail) = invitation switch
        {
            null => ("invalid", "This link doesn't work. Check you used the latest invitation email."),
            { Status: InvitationStatus.Revoked } => ("revoked", "This invitation was cancelled by the company."),
            _ when invitation.ExpiresAt <= now => ("expired", "This link has expired. Ask the company to send you a new one."),
            _ => ("invalid", "This link doesn't work."),
        };
        return TypedResults.Problem(detail, statusCode: StatusCodes.Status404NotFound, title: "Invitation not available",
            extensions: new Dictionary<string, object?> { ["reason"] = reason });
    }

    private static async Task<Results<Ok<InvitationPreview>, ProblemHttpResult>> OpenAsync(
        InvitationTokenRequest body, DbContext db, CandidateAccessSecurity security, RequestContext request, IWorkspaceDirectory workspaces, TimeProvider clock)
    {
        var now = clock.GetUtcNow();
        var invitation = await ResolveAsync(body.Token, db, security, request);
        var company = invitation is null ? null : await workspaces.ActiveNameAsync(invitation.TenantId);
        if (invitation is null || !invitation.IsUsable(now) || company is null)
        {
            return Unusable(company is null ? null : invitation, now);
        }
        var candidate = await db.Set<Candidate>().SingleAsync(c => c.Id == invitation.CandidateId);
        return TypedResults.Ok(new InvitationPreview(company, invitation.RoleTitle, invitation.ExpiresAt, EmailMask.Of(candidate.Email)));
    }

    private static async Task<Results<Accepted, ProblemHttpResult>> SendCodeAsync(
        InvitationTokenRequest body, DbContext db, CandidateAccessSecurity security, RequestContext request, IWorkspaceDirectory workspaces,
        IEmailSender email, IAuditLog audit, TimeProvider clock)
    {
        var now = clock.GetUtcNow();
        var invitation = await ResolveAsync(body.Token, db, security, request);
        var company = invitation is null ? null : await workspaces.ActiveNameAsync(invitation.TenantId);
        if (invitation is null || !invitation.IsUsable(now) || company is null)
        {
            return Unusable(company is null ? null : invitation, now);
        }

        var code = await security.NewCodeAsync(invitation);
        audit.AddTenantEvent("candidate.code_requested", code.Length > 0 ? AuditOutcome.Success : AuditOutcome.Denied,
            "candidate_invitation", invitation.Id, code.Length > 0 ? null : "send limit reached");
        await db.SaveChangesAsync();
        if (code.Length > 0)
        {
            var candidate = await db.Set<Candidate>().SingleAsync(c => c.Id == invitation.CandidateId);
            await email.SendAsync(new EmailMessage(candidate.Email, "Your assessment code: " + code,
                "Your code for the " + company + " assessment is " + code + ".\n\nIt expires in 10 minutes and works once. " +
                "If you didn't ask for it, you can ignore this email."));
        }
        return TypedResults.Accepted((string?)null);
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> VerifyAsync(
        VerifyCandidateCodeRequest body, DbContext db, CandidateAccessSecurity security, RequestContext request, IWorkspaceDirectory workspaces,
        IAuditLog audit, HttpContext http, IOptions<CandidateAccessOptions> options, TimeProvider clock)
    {
        var now = clock.GetUtcNow();
        var invitation = await ResolveAsync(body.Token, db, security, request);
        if (invitation is null || !invitation.IsUsable(now) || await workspaces.ActiveNameAsync(invitation.TenantId) is null)
        {
            return TypedResults.Problem(GenericFailure, statusCode: StatusCodes.Status400BadRequest);
        }

        bool ok;
        try
        {
            ok = await security.VerifyCodeAsync(invitation, (body.Code ?? string.Empty).Trim());
        }
        catch (DbUpdateConcurrencyException)
        {
            ok = false; // the same code checked twice at once: only the first check can use it
        }
        if (!ok)
        {
            db.ChangeTracker.Clear();
            audit.AddTenantEvent("candidate.signin", AuditOutcome.Failed, "candidate_invitation", invitation.Id, "wrong or expired code");
            await db.SaveChangesAsync();
            return TypedResults.Problem(GenericFailure, statusCode: StatusCodes.Status400BadRequest);
        }

        if (invitation.Status == InvitationStatus.Sent)
        {
            invitation.Status = InvitationStatus.Opened;
            invitation.FirstOpenedAt = now;
        }
        audit.AddTenantEvent("candidate.signin", AuditOutcome.Success, "candidate_invitation", invitation.Id);
        await db.SaveChangesAsync();

        await http.SignInAsync(CandidateAuth.Scheme, CandidateAuth.Principal(invitation), new AuthenticationProperties
        {
            IsPersistent = false,
            AllowRefresh = false,
            ExpiresUtc = now + options.Value.SessionLifetime,
        });
        return TypedResults.NoContent();
    }
}
