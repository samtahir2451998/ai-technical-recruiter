using Aitr.Modules.Execution.Endpoints;
using Aitr.SharedKernel.Execution;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.Modules.Execution;

/// <summary>Phase 5 sandbox runs: queue, worker endpoints and verified results (docs/SANDBOX_SECURITY_CONTRACT.md).</summary>
public static class ExecutionModule
{
    public static IServiceCollection AddExecutionModule(this IServiceCollection services)
    {
        services.AddOptions<SandboxOptions>().BindConfiguration(SandboxOptions.Section);
        services.AddScoped<ISandboxRuns, SandboxRunService>();
        return services;
    }

    public static void MapExecutionEndpoints(IEndpointRouteBuilder app) => SandboxWorkerEndpoints.Map(app);
}
