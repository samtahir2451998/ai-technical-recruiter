using System.Data.Common;
using Aitr.SharedKernel.Security;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Aitr.Infrastructure.Persistence;

/// <summary>
/// Second lock for tenant isolation (P02-03): every time EF opens a connection it sets the PostgreSQL session settings
/// <c>app.tenant_id</c> and <c>app.user_id</c>, which the row-level security policies read. EF filters remain the first lock.
/// </summary>
public sealed class TenantSessionInterceptor(ITenantContext tenant, IUserContext user) : DbConnectionInterceptor
{
    private const string Sql = "SELECT set_config('app.tenant_id', @t, false), set_config('app.user_id', @u, false)";

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        ArgumentNullException.ThrowIfNull(connection);
        using var cmd = Build(connection);
        cmd.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(DbConnection connection, ConnectionEndEventData eventData, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(connection);
        await using var cmd = Build(connection);
        await cmd.ExecuteNonQueryAsync(cancellationToken);
    }

    private DbCommand Build(DbConnection connection)
    {
        var cmd = connection.CreateCommand();
        cmd.CommandText = Sql;
        AddParameter(cmd, "t", tenant.TenantId?.ToString() ?? string.Empty);
        AddParameter(cmd, "u", user.UserId?.ToString() ?? string.Empty);
        return cmd;
    }

    private static void AddParameter(DbCommand cmd, string name, string value)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = name;
        p.Value = value;
        cmd.Parameters.Add(p);
    }
}
