using Aitr.Modules.Candidates.Domain;
using Aitr.Modules.Candidates.Endpoints;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Candidates.Access;

/// <summary>
/// P02-07: onboarding is complete when the candidate's latest answer to every current notice is for the current version,
/// and every required notice is accepted. A new notice version therefore re-opens onboarding; history is never rewritten.
/// </summary>
internal static class Onboarding
{
    /// <summary>The notices this workspace shows: the camera notice only when an Owner switched the presence check on (D34).</summary>
    public static async Task<IReadOnlyList<CandidateNotice>> NoticesForAsync(ICandidateNoticeCatalog catalog, Aitr.SharedKernel.Tenancy.IWorkspaceDirectory workspaces, Guid tenantId) =>
        await workspaces.CameraPresenceEnabledAsync(tenantId)
            ? catalog.Current
            : catalog.Current.Where(n => n.Key != NoticeKeys.CameraPresence).ToList();

    public static async Task<Dictionary<string, ConsentRecord>> LatestAnswersAsync(DbContext db, Guid candidateId) =>
        (await db.Set<ConsentRecord>().AsNoTracking().Where(c => c.CandidateId == candidateId).ToListAsync())
            .GroupBy(c => c.NoticeKey)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(c => c.RecordedAt).ThenByDescending(c => c.CreatedAt).First());

    public static List<NoticeState> States(IReadOnlyList<CandidateNotice> notices, IReadOnlyDictionary<string, ConsentRecord> latest) =>
        notices.Select(n =>
        {
            latest.TryGetValue(n.Key, out var answer);
            var current = answer is not null && answer.NoticeVersion == n.Version;
            return new NoticeState(n.Key, n.Version, n.Title, n.Text, n.Kind.ToString(), current ? answer!.Choice : null, answer is not null && !current);
        }).ToList();

    public static bool IsComplete(IReadOnlyList<CandidateNotice> notices, IReadOnlyDictionary<string, ConsentRecord> latest) =>
        notices.All(n => latest.TryGetValue(n.Key, out var a) && a.NoticeVersion == n.Version &&
            (n.Kind == NoticeKind.Choice || a.Choice == ConsentChoice.Accepted));
}
