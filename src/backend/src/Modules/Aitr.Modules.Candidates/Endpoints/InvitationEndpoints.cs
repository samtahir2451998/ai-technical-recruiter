using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Candidates.Domain;
using Aitr.SharedKernel.Auditing;
using Aitr.SharedKernel.Messaging;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.Candidates.Endpoints;

/// <summary>
/// P02-06 recruiter side, inside <c>/api/v1/tenants/{tenantId}</c>: invite a candidate, list, resend, revoke.
/// The host has proved membership and set the tenant scope; every endpoint needs <see cref="Permissions.InviteCandidates"/>.
/// Inviting is free — a credit is used only when the candidate starts the real assessment (D15).
/// </summary>
internal static class InvitationEndpoints
{
    public static void Map(RouteGroupBuilder tenant)
    {
        var g = tenant.MapGroup("/candidate-invitations").WithTags("candidates")
            .WithMetadata(new PermissionRequirement(Permissions.InviteCandidates));
        g.MapGet("", ListAsync);
        g.MapPost("", InviteAsync).WithSummary("Email a candidate a private link. The link is never returned by the API.");
        g.MapPost("/{invitationId:guid}/resend", ResendAsync).WithSummary("Email a new link (the old one stops working) with a new expiry.");
        g.MapPost("/{invitationId:guid}/revoke", RevokeAsync).WithSummary("Cancel the invitation; open candidate sessions end at once.");
    }

    internal static string StatusOf(CandidateInvitation i, DateTimeOffset now) =>
        i.Status == InvitationStatus.Revoked ? InvitationStatus.Revoked : i.ExpiresAt <= now ? "Expired" : i.Status;

    private static async Task<Ok<List<InvitationResponse>>> ListAsync(DbContext db, TimeProvider clock, ICandidateNoticeCatalog notices,
        IWorkspaceDirectory workspaces, RequestContext request, Aitr.SharedKernel.Candidates.IAssessmentStatusQuery assessments)
    {
        var now = clock.GetUtcNow();
        var current = await Onboarding.NoticesForAsync(notices, workspaces, request.TenantId!.Value);
        var invitations = await db.Set<CandidateInvitation>().AsNoTracking().OrderByDescending(i => i.CreatedAt).Take(500).ToListAsync();
        var candidateIds = invitations.Select(i => i.CandidateId).Distinct().ToList();
        var people = await db.Set<Candidate>().AsNoTracking().Where(c => candidateIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id);
        var consents = (await db.Set<ConsentRecord>().AsNoTracking().Where(c => candidateIds.Contains(c.CandidateId)).ToListAsync())
            .GroupBy(c => c.CandidateId)
            .ToDictionary(g => g.Key, g => g.GroupBy(c => c.NoticeKey).ToDictionary(k => k.Key, k => k.OrderByDescending(c => c.RecordedAt).First()));

        var progress = await assessments.GetStatusesAsync(invitations.Select(i => i.Id).ToList());
        return TypedResults.Ok(invitations.Select(i => new InvitationResponse(
            i.Id, i.CandidateId, people[i.CandidateId].Email, people[i.CandidateId].DisplayName, i.RoleTitle, StatusOf(i, now),
            i.ExpiresAt, i.CreatedAt, i.FirstOpenedAt,
            consents.TryGetValue(i.CandidateId, out var latest) && Onboarding.IsComplete(current, latest),
            progress.TryGetValue(i.Id, out var status) ? status : "NotStarted")).ToList());
    }

    private static async Task<Results<Created<InvitationResponse>, ValidationProblem>> InviteAsync(
        InviteCandidateRequest body, RequestContext request, DbContext db, CandidateAccessSecurity security, IAuditLog audit,
        IEmailSender email, IConfiguration config, IWorkspaceDirectory workspaces, IOptions<CandidateAccessOptions> options, TimeProvider clock)
    {
        var address = (body.Email ?? string.Empty).Trim().ToLowerInvariant();
        var role = (body.RoleTitle ?? string.Empty).Trim();
        var name = string.IsNullOrWhiteSpace(body.DisplayName) ? null : body.DisplayName.Trim();
        var errors = new Dictionary<string, string[]>();
        if (!LooksLikeEmail(address))
        {
            errors["email"] = ["Enter a valid email address."];
        }
        if (role.Length is < 2 or > 200)
        {
            errors["roleTitle"] = ["Enter the role (2–200 characters)."];
        }
        if (name is { Length: > 200 })
        {
            errors["displayName"] = ["Name can be up to 200 characters."];
        }
        if (!TryDays(body.ExpiresInDays, options.Value, out var days))
        {
            errors["expiresInDays"] = ["Choose between 1 and " + options.Value.MaxInvitationDays + " days."];
        }
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var candidate = await db.Set<Candidate>().SingleOrDefaultAsync(c => c.Email == address);
        if (candidate is null)
        {
            candidate = new Candidate { Email = address, DisplayName = name };
            db.Add(candidate);
        }
        else if (name is not null)
        {
            candidate.DisplayName = name;
        }

        var token = CandidateAccessSecurity.NewToken();
        var invitation = new CandidateInvitation
        {
            CandidateId = candidate.Id,
            RoleTitle = role,
            TokenHash = security.HashToken(token),
            ExpiresAt = clock.GetUtcNow().AddDays(days),
            InvitedByUserId = request.UserId,
        };
        db.Add(invitation);
        audit.AddTenantEvent("candidate.invited", AuditOutcome.Success, "candidate_invitation", invitation.Id, days + " days");
        await db.SaveChangesAsync();

        await SendLinkAsync(email, config, workspaces, request.TenantId!.Value, candidate, invitation, token);
        return TypedResults.Created("/api/v1/tenants/" + request.TenantId + "/candidate-invitations/" + invitation.Id,
            new InvitationResponse(invitation.Id, candidate.Id, candidate.Email, candidate.DisplayName, invitation.RoleTitle,
                invitation.Status, invitation.ExpiresAt, invitation.CreatedAt, null, false, "NotStarted"));
    }

    private static async Task<Results<NoContent, NotFound, ValidationProblem, ProblemHttpResult>> ResendAsync(
        Guid invitationId, ResendInvitationRequest? body, RequestContext request, DbContext db, CandidateAccessSecurity security, IAuditLog audit,
        IEmailSender email, IConfiguration config, IWorkspaceDirectory workspaces, IOptions<CandidateAccessOptions> options, TimeProvider clock)
    {
        var invitation = await db.Set<CandidateInvitation>().SingleOrDefaultAsync(i => i.Id == invitationId);
        if (invitation is null)
        {
            return TypedResults.NotFound();
        }
        if (invitation.Status == InvitationStatus.Revoked)
        {
            return TypedResults.Problem("This invitation was cancelled. Send a new invitation instead.", statusCode: StatusCodes.Status409Conflict);
        }
        if (!TryDays(body?.ExpiresInDays, options.Value, out var days))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["expiresInDays"] = ["Choose between 1 and " + options.Value.MaxInvitationDays + " days."],
            });
        }

        var token = CandidateAccessSecurity.NewToken();
        invitation.TokenHash = security.HashToken(token); // the previous link stops working
        invitation.ExpiresAt = clock.GetUtcNow().AddDays(days);
        audit.AddTenantEvent("candidate.invitation_resent", AuditOutcome.Success, "candidate_invitation", invitation.Id, days + " days");
        await db.SaveChangesAsync();

        var candidate = await db.Set<Candidate>().SingleAsync(c => c.Id == invitation.CandidateId);
        await SendLinkAsync(email, config, workspaces, request.TenantId!.Value, candidate, invitation, token);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> RevokeAsync(Guid invitationId, DbContext db, IAuditLog audit)
    {
        var invitation = await db.Set<CandidateInvitation>().SingleOrDefaultAsync(i => i.Id == invitationId);
        if (invitation is null)
        {
            return TypedResults.NotFound();
        }
        if (invitation.Status != InvitationStatus.Revoked)
        {
            invitation.Status = InvitationStatus.Revoked;
            invitation.SessionStamp = Guid.NewGuid().ToString("N"); // every open candidate session fails its next check
            audit.AddTenantEvent("candidate.invitation_revoked", AuditOutcome.Success, "candidate_invitation", invitation.Id);
            await db.SaveChangesAsync();
        }
        return TypedResults.NoContent();
    }

    private static bool TryDays(int? requested, CandidateAccessOptions options, out int days)
    {
        days = requested ?? options.DefaultInvitationDays;
        return days >= 1 && days <= options.MaxInvitationDays;
    }

    private static bool LooksLikeEmail(string email)
    {
        var at = email.LastIndexOf('@');
        return email.Length <= 320 && at > 0 && at < email.Length - 3 && email.IndexOf('.', at) > at + 1 && !email.Any(char.IsWhiteSpace);
    }

    /// <summary>The token travels only in this email, after <c>#</c>: browsers never send the fragment to servers or in Referer headers.</summary>
    private static async Task SendLinkAsync(IEmailSender email, IConfiguration config, IWorkspaceDirectory workspaces, Guid tenantId,
        Candidate candidate, CandidateInvitation invitation, string token)
    {
        var company = await workspaces.ActiveNameAsync(tenantId) ?? "A company";
        var link = (config["App:PublicBaseUrl"] ?? string.Empty).TrimEnd('/') + "/invite#" + token;
        var greeting = candidate.DisplayName is { } n ? "Hi " + n + ",\n\n" : "Hi,\n\n";
        await email.SendAsync(new EmailMessage(candidate.Email, company + " invited you to a technical assessment",
            greeting + company + " invited you to a technical assessment for the role " + invitation.RoleTitle + ".\n\n" +
            "Open your private link: " + link + "\n\n" +
            "For your security we'll email you a one-time code when you open it. The link works until " +
            invitation.ExpiresAt.ToString("d MMMM yyyy", System.Globalization.CultureInfo.InvariantCulture) + " (UTC). " +
            "Please don't forward it.\n\nAI helps run the assessment; people at " + company + " make every decision."));
    }
}
