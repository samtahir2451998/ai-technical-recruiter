using System.Security.Claims;
using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Candidates.Domain;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Candidates;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Candidates.Endpoints;

/// <summary>
/// Candidate's own endpoints under <c>/api/v1/candidate</c>: only the candidate cookie is accepted (staff sessions get 401),
/// and <see cref="CandidateSessionFilter"/> re-checks the invitation on every call. P02-07 onboarding and consent.
/// </summary>
internal static class CandidatePortalEndpoints
{
    /// <summary>Maps the candidate endpoints and returns the protected group so other modules can add candidate endpoints.</summary>
    public static RouteGroupBuilder Map(RouteGroupBuilder v1)
    {
        var g = v1.MapGroup("/candidate").WithTags("candidate")
            .RequireAuthorization(CandidateAuth.Policy)
            .AddEndpointFilter<CandidateSessionFilter>();
        g.MapGet("/me", GetMeAsync).WithSummary("This invitation, and the notices to read with your current answers.");
        g.MapPost("/consents", RecordAsync).WithSummary("Record answers to the current notices (adds records; never edits old ones).");
        g.MapGet("/consents", HistoryAsync).WithSummary("Everything you agreed to or declined, newest first.");
        g.MapPost("/sign-out", SignOutAsync);
        return g;
    }

    private static async Task<Ok<CandidateMeResponse>> GetMeAsync(RequestContext request, DbContext db, IWorkspaceDirectory workspaces,
        ICandidateNoticeCatalog notices, TimeProvider clock)
    {
        var access = request.Candidate!;
        var invitation = await db.Set<CandidateInvitation>().AsNoTracking().SingleAsync(i => i.Id == access.InvitationId);
        var candidate = await db.Set<Candidate>().AsNoTracking().SingleAsync(c => c.Id == access.CandidateId);
        var latest = await Onboarding.LatestAnswersAsync(db, candidate.Id);
        var current = await Onboarding.NoticesForAsync(notices, workspaces, access.TenantId);
        return TypedResults.Ok(new CandidateMeResponse(
            await workspaces.ActiveNameAsync(access.TenantId) ?? string.Empty,
            invitation.RoleTitle,
            candidate.DisplayName,
            candidate.Email,
            InvitationEndpoints.StatusOf(invitation, clock.GetUtcNow()),
            invitation.ExpiresAt,
            Onboarding.IsComplete(current, latest),
            Onboarding.States(current, latest)));
    }

    private static async Task<Results<NoContent, ValidationProblem, ProblemHttpResult>> RecordAsync(
        RecordConsentsRequest body, RequestContext request, DbContext db, ICandidateNoticeCatalog notices, IWorkspaceDirectory workspaces,
        IAuditLog audit, TimeProvider clock)
    {
        var access = request.Candidate!;
        var answers = body.Answers ?? [];
        var errors = new Dictionary<string, string[]>();
        var current = (await Onboarding.NoticesForAsync(notices, workspaces, access.TenantId)).ToDictionary(n => n.Key);

        if (answers.Count == 0 || answers.Select(a => a.Key).Distinct().Count() != answers.Count)
        {
            errors["answers"] = ["Answer each notice once."];
        }
        foreach (var a in answers)
        {
            if (!current.TryGetValue(a.Key ?? string.Empty, out var notice))
            {
                errors[a.Key ?? "?"] = ["Unknown notice."];
            }
            else if (a.Choice is not (ConsentChoice.Accepted or ConsentChoice.Declined))
            {
                errors[a.Key!] = ["Choose Accepted or Declined."];
            }
            else if (notice.Kind == NoticeKind.Required && a.Choice != ConsentChoice.Accepted)
            {
                errors[a.Key!] = ["You need to accept \"" + notice.Title + "\" to take the assessment. If you can't, contact the company for an alternative."];
            }
        }
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }
        if (answers.Any(a => current[a.Key].Version != a.Version))
        {
            // The wording changed while the page was open: the candidate must read the new version first.
            return TypedResults.Problem("A notice was updated while you were reading. Please review it again.",
                statusCode: StatusCodes.Status409Conflict, title: "Notice updated");
        }

        var now = clock.GetUtcNow();
        foreach (var a in answers)
        {
            var notice = current[a.Key];
            db.Add(new ConsentRecord
            {
                CandidateId = access.CandidateId,
                InvitationId = access.InvitationId,
                NoticeKey = notice.Key,
                NoticeVersion = notice.Version,
                NoticeHash = notice.Hash,
                Choice = a.Choice,
                RecordedAt = now,
            });
            audit.AddTenantEvent("candidate.consent_recorded", AuditOutcome.Success, "candidate", access.CandidateId,
                notice.Key + " " + notice.Version + " " + a.Choice);
        }
        await db.SaveChangesAsync();
        return TypedResults.NoContent();
    }

    private static async Task<Ok<List<ConsentHistoryEntry>>> HistoryAsync(RequestContext request, DbContext db) =>
        TypedResults.Ok(await db.Set<ConsentRecord>().AsNoTracking()
            .Where(c => c.CandidateId == request.Candidate!.CandidateId)
            .OrderByDescending(c => c.RecordedAt)
            .Select(c => new ConsentHistoryEntry(c.NoticeKey, c.NoticeVersion, c.Choice, c.RecordedAt))
            .ToListAsync());

    private static async Task<NoContent> SignOutAsync(HttpContext http, RequestContext request, IAuditLog audit, DbContext db)
    {
        audit.AddTenantEvent("candidate.signout", AuditOutcome.Success, "candidate_invitation", request.Candidate!.InvitationId);
        await db.SaveChangesAsync();
        await http.SignOutAsync(CandidateAuth.Scheme);
        return TypedResults.NoContent();
    }
}

/// <summary>
/// Every candidate request: the cookie's invitation must still exist in that workspace, be usable (not cancelled or
/// expired) and carry the current session stamp — otherwise the cookie is cleared and the answer is 401.
/// Then the tenant scope is set from the invitation, never from client input.
/// </summary>
internal sealed class CandidateSessionFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        var access = await http.RequestServices.GetRequiredService<ICandidateSessionValidator>().ValidateAsync(http.User, http.RequestAborted);
        if (access is null)
        {
            await http.SignOutAsync(CandidateAuth.Scheme);
            return Results.Problem("Your session has ended. Open the link from your invitation email again.",
                statusCode: StatusCodes.Status401Unauthorized);
        }
        return await next(context);
    }
}

/// <summary>Shared by the candidate API filter and the live-updates hub: one place decides whether a candidate session is valid.</summary>
internal sealed class CandidateSessionValidator(RequestContext request, DbContext db, TimeProvider clock) : ICandidateSessionValidator
{
    public async Task<CandidateSessionAccess?> ValidateAsync(ClaimsPrincipal user, CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(user.FindFirst(CandidateAuth.InvitationClaim)?.Value, out var invitationId) ||
            !Guid.TryParse(user.FindFirst(CandidateAuth.TenantClaim)?.Value, out var tenantId) ||
            !Guid.TryParse(user.FindFirst(CandidateAuth.CandidateClaim)?.Value, out var candidateId))
        {
            return null;
        }

        var access = new CandidateSessionAccess(tenantId, candidateId, invitationId);
        request.SetCandidate(access);
        var invitation = await db.Set<CandidateInvitation>().AsNoTracking().SingleOrDefaultAsync(i => i.Id == invitationId, cancellationToken);
        return invitation is not null && invitation.CandidateId == candidateId && invitation.IsUsable(clock.GetUtcNow()) &&
               invitation.SessionStamp == user.FindFirst(CandidateAuth.StampClaim)?.Value
            ? access
            : null;
    }
}
