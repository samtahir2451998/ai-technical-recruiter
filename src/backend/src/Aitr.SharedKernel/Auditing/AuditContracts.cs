namespace Aitr.SharedKernel.Auditing;

public static class AuditOutcome
{
    public const string Success = "Success";
    public const string Denied = "Denied";
    public const string Failed = "Failed";
}

/// <summary>
/// Append-only audit trail (P02-08). <see cref="AddTenantEvent"/> records actions inside a workspace (visible to its Owners);
/// <see cref="AddAuthEvent"/> records sign-in and access events that belong to no workspace. Entries are added to the
/// current unit of work, so they commit together with the action; callers save. No plain-text email or code is stored.
/// </summary>
public interface IAuditLog
{
    void AddTenantEvent(string action, string outcome, string? targetType = null, Guid? targetId = null, string? detail = null);

    void AddAuthEvent(string action, string outcome, Guid? userId = null, string? emailHash = null, string? detail = null);
}
