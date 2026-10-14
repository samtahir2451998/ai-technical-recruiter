using Aitr.Modules.Assessments.Domain;
using Aitr.Modules.Assessments.Endpoints;
using Aitr.Modules.Assessments.Engine;
using Aitr.SharedKernel.Candidates;
using Aitr.SharedKernel.Evidence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Assessments;

/// <summary>Phase 4 typed interview: state machine, Interview Agent worker, candidate endpoints and live updates.</summary>
public static class AssessmentsModule
{
    public const string HubPath = "/hubs/assessment";

    public static IServiceCollection AddAssessmentsModule(this IServiceCollection services)
    {
        services.AddSignalR();
        services.AddSingleton<SessionLocks>();
        services.AddSingleton<GenerationQueue>();
        services.AddSingleton<AssessmentNotifier>();
        services.AddHostedService<InterviewWorker>();
        services.AddScoped<IAssessmentStatusQuery, AssessmentStatusQuery>();
        services.AddScoped<CodingSupport>();
        services.AddScoped<AgentArenaService>();
        services.AddScoped<OversightRubric>();
        services.AddScoped<IntegritySummaryBuilder>();
        services.AddScoped<IEvidenceSource, AssessmentEvidenceSource>();
        return services;
    }

    /// <summary>Candidate interview endpoints go on the protected candidate group; the hub accepts only the candidate cookie policy.</summary>
    public static void MapAssessmentsEndpoints(RouteGroupBuilder candidate, IEndpointRouteBuilder app, string candidatePolicy, string corsPolicy)
    {
        AssessmentEndpoints.Map(candidate);
        app.MapHub<AssessmentHub>(HubPath).RequireAuthorization(candidatePolicy).RequireCors(corsPolicy);
    }
}

/// <summary>Recruiter list status per invitation, in plain words.</summary>
internal sealed class AssessmentStatusQuery(DbContext db) : IAssessmentStatusQuery
{
    public async Task<IReadOnlyDictionary<Guid, string>> GetStatusesAsync(IReadOnlyCollection<Guid> invitationIds, CancellationToken cancellationToken = default) =>
        await db.Set<AssessmentSession>().AsNoTracking().Where(s => invitationIds.Contains(s.InvitationId))
            .ToDictionaryAsync(s => s.InvitationId, s => s.SystemPausedAt != null ? "Paused" : s.State, cancellationToken);
}
