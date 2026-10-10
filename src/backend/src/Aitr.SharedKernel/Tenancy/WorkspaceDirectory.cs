namespace Aitr.SharedKernel.Tenancy;

/// <summary>Read-only workspace facts other modules may show (e.g. the company name on a candidate invitation).</summary>
public interface IWorkspaceDirectory
{
    /// <summary>Name of an active workspace, or null when it does not exist or is suspended.</summary>
    Task<string?> ActiveNameAsync(Guid tenantId, CancellationToken cancellationToken = default);
}
