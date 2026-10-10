using Aitr.Modules.IdentityTenant.Domain;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.IdentityTenant.Identity;

internal sealed class WorkspaceDirectory(DbContext db) : IWorkspaceDirectory
{
    public Task<string?> ActiveNameAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        db.Set<Tenant>().Where(t => t.Id == tenantId && t.Status == TenantStatus.Active).Select(t => (string?)t.Name).SingleOrDefaultAsync(cancellationToken);

    public Task<bool> CameraPresenceEnabledAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        db.Set<Tenant>().Where(t => t.Id == tenantId).Select(t => t.CameraPresenceEnabled).SingleOrDefaultAsync(cancellationToken);
}
