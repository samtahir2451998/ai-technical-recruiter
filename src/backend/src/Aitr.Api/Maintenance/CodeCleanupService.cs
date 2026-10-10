using Microsoft.EntityFrameworkCore;

namespace Aitr.Api.Maintenance;

/// <summary>
/// Deletes one-time sign-in and candidate codes 30 days after they expired (DATA_CLASSIFICATION retention).
/// Runs shortly after start-up and then once a day; a failed run is logged and retried the next day.
/// </summary>
internal sealed partial class CodeCleanupService(IServiceScopeFactory scopes, TimeProvider clock, ILogger<CodeCleanupService> logger) : BackgroundService
{
    internal static readonly TimeSpan KeepAfterExpiry = TimeSpan.FromDays(30);

    [LoggerMessage(Level = LogLevel.Information, Message = "Deleted {Count} expired one-time codes.")]
    private static partial void LogPurged(ILogger logger, int count);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Expired-code clean-up failed; will retry tomorrow.")]
    private static partial void LogFailed(ILogger logger, Exception exception);

    /// <summary>Runs one clean-up; returns the number of deleted codes.</summary>
    internal static async Task<int> PurgeAsync(DbContext db, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var cutoff = now - KeepAfterExpiry;
        return (await db.Database.SqlQuery<int>($"SELECT app.purge_expired_codes({cutoff}) AS \"Value\"").ToListAsync(cancellationToken)).Single();
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromMinutes(1), clock, stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var count = await PurgeAsync(scope.ServiceProvider.GetRequiredService<DbContext>(), clock.GetUtcNow(), stoppingToken);
                LogPurged(logger, count);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }
            await Task.Delay(TimeSpan.FromDays(1), clock, stoppingToken);
        }
    }
}
