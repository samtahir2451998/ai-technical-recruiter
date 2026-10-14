using Aitr.Modules.EvidenceScoring.Scoring;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.EvidenceScoring;

/// <summary>
/// P07 evidence and scoring (ADR-0017): the index of what happened, the scores that are computed rather than judged,
/// and the gate every judgement passes through.
/// </summary>
public static class EvidenceScoringModule
{
    public static IServiceCollection AddEvidenceScoringModule(this IServiceCollection services)
    {
        services.AddScoped<EvidenceIndexer>();
        services.AddScoped<ScoreWriter>();
        services.AddScoped<AssessmentEvidenceBuilder>();
        services.AddScoped<AiScorer>();
        services.AddScoped<HiringAssistant>();
        services.AddScoped<ReviewService>();
        services.AddScoped<ReportBuilder>();
        return services;
    }
}
