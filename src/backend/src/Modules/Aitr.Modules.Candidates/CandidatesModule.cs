using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Candidates.Endpoints;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Candidates;

/// <summary>Candidate invitations, link + email-code access (P02-06) and onboarding consent (P02-07).</summary>
public static class CandidatesModule
{
    public static IServiceCollection AddCandidatesModule(this IServiceCollection services)
    {
        services.AddOptions<CandidateAccessOptions>().BindConfiguration(CandidateAccessOptions.Section);
        services.AddScoped<CandidateAccessSecurity>();
        services.AddSingleton<ICandidateNoticeCatalog, DraftCandidateNoticeCatalog>();
        services.AddScoped<Aitr.SharedKernel.Candidates.ICandidateInvitations, CandidateInvitationsQuery>();
        services.AddScoped<Aitr.SharedKernel.Candidates.ICandidateSessionValidator, CandidateSessionValidator>();
        return services;
    }

    /// <summary>
    /// Anonymous link flow and candidate endpoints on v1; recruiter invitation endpoints on the tenant group.
    /// Returns the protected candidate group (candidate cookie + session check) for other modules' candidate endpoints.
    /// </summary>
    public static RouteGroupBuilder MapCandidatesEndpoints(RouteGroupBuilder v1, RouteGroupBuilder tenant, string rateLimitPolicy)
    {
        CandidateAccessEndpoints.Map(v1, rateLimitPolicy);
        InvitationEndpoints.Map(tenant);
        return CandidatePortalEndpoints.Map(v1);
    }
}
