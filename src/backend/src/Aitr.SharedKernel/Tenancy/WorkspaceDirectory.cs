namespace Aitr.SharedKernel.Tenancy;

/// <summary>Read-only workspace facts other modules may show (e.g. the company name on a candidate invitation).</summary>
public interface IWorkspaceDirectory
{
    /// <summary>Name of an active workspace, or null when it does not exist or is suspended.</summary>
    Task<string?> ActiveNameAsync(Guid tenantId, CancellationToken cancellationToken = default);

    /// <summary>Whether the workspace asks candidates about the camera presence check (D34: off unless an Owner enables it).</summary>
    Task<bool> CameraPresenceEnabledAsync(Guid tenantId, CancellationToken cancellationToken = default);

    /// <summary>
    /// P06-01: how much the Stage 2 coding agent may do in this workspace — "off", "assisted" or "review_only"
    /// (ADR-0016). A scenario may pin a stricter mode; it can never widen this one.
    /// </summary>
    Task<string> AssistanceModeAsync(Guid tenantId, CancellationToken cancellationToken = default);
}
