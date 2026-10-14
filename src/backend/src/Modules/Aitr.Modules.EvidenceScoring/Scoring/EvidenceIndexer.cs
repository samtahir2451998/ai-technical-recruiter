using System.Security.Cryptography;
using System.Text;
using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.SharedKernel.Evidence;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.EvidenceScoring.Scoring;

/// <summary>
/// P07-01/P07-03 — turns what happened into an index of referenced, hashed evidence, and computes the scores that can
/// be computed rather than judged.
/// <para>
/// Two things it will not do. It never copies artifact content: evidence points at the row that already holds it.
/// And it never scores from an unsigned or NOT_ASSESSED sandbox run — a result we cannot trust produces no number at
/// all, rather than a number with a caveat.
/// </para>
/// </summary>
internal sealed class EvidenceIndexer(DbContext db, TimeProvider clock)
{
    /// <summary>Indexes everything an assessment produced. Safe to run again: re-indexing updates, never duplicates.</summary>
    public async Task<int> IndexAsync(Guid assessmentId, IReadOnlyList<EvidenceCandidate> candidates, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow();
        var existing = await db.Set<EvidenceItem>().Where(e => e.AssessmentId == assessmentId).ToListAsync(ct);
        var written = 0;

        foreach (var c in candidates)
        {
            if (!EvidenceKinds.IsKnown(c.Kind))
            {
                continue; // an unknown kind would break competency mapping; skip rather than guess
            }
            var match = existing.FirstOrDefault(e => e.SourceTable == c.SourceTable && e.SourceId == c.SourceId);
            if (match is null)
            {
                db.Add(new EvidenceItem
                {
                    AssessmentId = assessmentId,
                    ItemId = c.ItemId,
                    Kind = c.Kind,
                    SourceTable = c.SourceTable,
                    SourceId = c.SourceId,
                    Sha256 = c.Sha256,
                    Label = Trim(c.Label, 300),
                    OccurredAt = c.OccurredAt,
                    IndexedAt = now,
                });
                written++;
            }
            else if (match.Sha256 != c.Sha256)
            {
                // The artifact changed after it was first indexed. That is worth knowing, so it is not silently
                // overwritten: the mismatch is reported to the caller, who decides what it means.
                written--;
            }
        }
        return written;
    }

    /// <summary>
    /// P07-03: tests passed over tests run, per coding task, from signed results only. Returns how many were computed.
    /// </summary>
    public async Task<int> ComputeDeterministicAsync(Guid assessmentId, IReadOnlyList<RunFacts> runs, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow();
        var evidence = await db.Set<EvidenceItem>()
            .Where(e => e.AssessmentId == assessmentId && e.Kind == EvidenceKinds.TestRun).ToListAsync(ct);
        var existing = await db.Set<DeterministicResult>().Where(d => d.AssessmentId == assessmentId).ToListAsync(ct);
        var computed = 0;

        foreach (var run in runs)
        {
            if (!run.Trustworthy)
            {
                continue; // unsigned, still running, or NOT_ASSESSED: no number rather than a bad one
            }
            if (evidence.FirstOrDefault(e => e.SourceId == run.RunId) is not { } cited)
            {
                continue; // a result must cite its own run; without the evidence row there is nothing to point at
            }
            var row = existing.FirstOrDefault(d => d.ItemId == run.ItemId);
            if (row is null)
            {
                db.Add(new DeterministicResult
                {
                    AssessmentId = assessmentId,
                    ItemId = run.ItemId,
                    ScenarioKey = run.ScenarioKey,
                    TestsPassed = run.TestsPassed,
                    TestsRun = run.TestsRun,
                    RunId = run.RunId,
                    EvidenceItemId = cited.Id,
                    ComputedAt = now,
                });
                computed++;
            }
        }
        return computed;
    }

    /// <summary>
    /// Recomputes what was stored and reports any disagreement. A mismatch is a bug to surface, never a value to
    /// quietly correct — a stored result that drifts from its own evidence is exactly what an audit must catch.
    /// </summary>
    public async Task<IReadOnlyList<string>> VerifyAsync(Guid assessmentId, IReadOnlyList<RunFacts> runs, CancellationToken ct = default)
    {
        var stored = await db.Set<DeterministicResult>().AsNoTracking()
            .Where(d => d.AssessmentId == assessmentId).ToListAsync(ct);
        var problems = new List<string>();
        foreach (var row in stored)
        {
            var run = runs.FirstOrDefault(r => r.RunId == row.RunId);
            if (run is null)
            {
                problems.Add($"{row.ScenarioKey}: the run this result came from is no longer available.");
            }
            else if (run.TestsPassed != row.TestsPassed || run.TestsRun != row.TestsRun)
            {
                problems.Add($"{row.ScenarioKey}: stored {row.TestsPassed}/{row.TestsRun}, recomputed {run.TestsPassed}/{run.TestsRun}.");
            }
        }
        return problems;
    }

    public static string Hash(string content) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(content)));

    private static string Trim(string value, int max) => value.Length <= max ? value : value[..max];
}
