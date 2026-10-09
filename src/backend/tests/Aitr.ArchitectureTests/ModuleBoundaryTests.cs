using System.Reflection;

namespace Aitr.ArchitectureTests;

/// <summary>
/// Enforces the modular-monolith boundaries from ADR-0001:
/// modules depend only on SharedKernel; SharedKernel depends on nothing internal;
/// no module or kernel depends on Infrastructure or the Api host.
/// </summary>
public class ModuleBoundaryTests
{
    private static readonly Assembly[] Modules =
    [
        typeof(Modules.IdentityTenant.IdentityTenantModuleMarker).Assembly,
        typeof(Modules.Jobs.JobsModuleMarker).Assembly,
        typeof(Modules.Candidates.CandidatesModuleMarker).Assembly,
        typeof(Modules.Assessments.AssessmentsModuleMarker).Assembly,
        typeof(Modules.Scenarios.ScenariosModuleMarker).Assembly,
        typeof(Modules.Execution.ExecutionModuleMarker).Assembly,
        typeof(Modules.AiInterview.AiInterviewModuleMarker).Assembly,
        typeof(Modules.EvidenceScoring.EvidenceScoringModuleMarker).Assembly,
        typeof(Modules.Reviews.ReviewsModuleMarker).Assembly,
        typeof(Modules.Compliance.ComplianceModuleMarker).Assembly,
        typeof(Modules.Integrations.IntegrationsModuleMarker).Assembly,
        typeof(Modules.Billing.BillingModuleMarker).Assembly,
        typeof(Modules.Audit.AuditModuleMarker).Assembly,
    ];

    private static IEnumerable<string> InternalReferences(Assembly assembly) =>
        assembly.GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .Where(n => n.StartsWith("Aitr.", StringComparison.Ordinal));

    [Fact]
    public void All_thirteen_modules_are_covered()
    {
        Assert.Equal(13, Modules.Distinct().Count());
    }

    public static TheoryData<string> ModuleNames()
    {
        var data = new TheoryData<string>();
        foreach (var m in Modules)
        {
            data.Add(m.GetName().Name!);
        }
        return data;
    }

    [Theory]
    [MemberData(nameof(ModuleNames))]
    public void Module_references_only_SharedKernel(string moduleName)
    {
        var module = Modules.Single(m => m.GetName().Name == moduleName);

        var forbidden = InternalReferences(module)
            .Where(n => n != "Aitr.SharedKernel")
            .ToList();

        Assert.True(forbidden.Count == 0,
            $"{moduleName} must not reference {string.Join(", ", forbidden)} (modules talk via SharedKernel contracts only).");
    }

    [Fact]
    public void SharedKernel_has_no_internal_dependencies()
    {
        var kernel = typeof(SharedKernel.SharedKernelMarker).Assembly;
        Assert.Empty(InternalReferences(kernel));
    }

    [Fact]
    public void Infrastructure_depends_on_SharedKernel_only()
    {
        var infrastructure = typeof(Infrastructure.InfrastructureMarker).Assembly;
        var forbidden = InternalReferences(infrastructure).Where(n => n != "Aitr.SharedKernel").ToList();
        Assert.True(forbidden.Count == 0, $"Infrastructure must not reference {string.Join(", ", forbidden)}.");
    }

    [Fact]
    public void Boundary_check_detects_a_forbidden_reference()
    {
        // Negative control: this test assembly references modules and Infrastructure,
        // so the same rule applied to it must report violations. Proves the check can fail.
        var self = typeof(ModuleBoundaryTests).Assembly;
        var violations = InternalReferences(self).Where(n => n != "Aitr.SharedKernel").ToList();
        Assert.NotEmpty(violations);
    }
}
