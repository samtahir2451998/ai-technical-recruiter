using System.Reflection;
using Aitr.Infrastructure.Persistence;

namespace Aitr.Api.Persistence;

/// <summary>Composition root for the EF model: lists module assemblies that contribute entity configurations.</summary>
internal static class AitrModel
{
    public static ModelSources Sources { get; } = new(
    [
        typeof(Aitr.Modules.IdentityTenant.IdentityTenantModuleMarker).Assembly,
        typeof(Aitr.Modules.Audit.AuditModuleMarker).Assembly,
        typeof(Aitr.Modules.Candidates.CandidatesModuleMarker).Assembly,
        typeof(Aitr.Modules.Assessments.AssessmentsModuleMarker).Assembly,
        typeof(Aitr.Modules.Execution.ExecutionModuleMarker).Assembly,
        typeof(Aitr.Modules.EvidenceScoring.EvidenceScoringModuleMarker).Assembly,
    ]);

    public static Assembly MigrationsAssembly => typeof(AitrModel).Assembly;
}
