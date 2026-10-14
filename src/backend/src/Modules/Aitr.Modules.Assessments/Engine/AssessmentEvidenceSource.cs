using Aitr.Modules.Assessments.Domain;
using Aitr.SharedKernel.Evidence;
using Aitr.SharedKernel.Execution;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Engine;

/// <summary>
/// P07-01: hands the evidence module references to what this assessment produced — answers, submitted code, signed
/// test runs, agent decisions and integrity signals.
/// <para>
/// Only references, hashes and short labels leave here. The content stays in this module's tables, so indexing never
/// creates a second copy of candidate data to retain, export and delete.
/// </para>
/// </summary>
internal sealed class AssessmentEvidenceSource(DbContext db, ISandboxRuns runs) : IEvidenceSource
{
    public async Task<IReadOnlyList<EvidenceCandidate>> CollectAsync(Guid assessmentId, CancellationToken ct = default)
    {
        var items = await db.Set<InterviewItem>().AsNoTracking()
            .Where(i => i.SessionId == assessmentId).OrderBy(i => i.Ordinal).ToListAsync(ct);
        var found = new List<EvidenceCandidate>();

        foreach (var item in items.Where(i => i.Status == ItemStatus.Answered && i.Answer is not null))
        {
            var isCoding = InterviewContent.ScenarioOf(item.ContentKey) is not null;
            found.Add(new EvidenceCandidate(
                isCoding ? EvidenceKinds.Submission : EvidenceKinds.InterviewAnswer,
                "interview_items", item.Id, item.Id,
                Hashing.Of(item.Answer!),
                isCoding ? $"Code submitted for stage {item.Stage}" : $"Answer to a stage {item.Stage} question",
                item.AnsweredAt ?? DateTimeOffset.MinValue));
        }

        foreach (var claim in await db.Set<CandidateClaim>().AsNoTracking().Where(c => c.SessionId == assessmentId).ToListAsync(ct))
        {
            found.Add(new EvidenceCandidate(
                EvidenceKinds.Claim, "candidate_claims", claim.Id, null,
                Hashing.Of(claim.Claim), "Claim made in stage 1 (unverified unless corroborated)", claim.CreatedAt));
        }

        foreach (var link in await db.Set<CodingRun>().AsNoTracking().Where(r => r.SessionId == assessmentId).ToListAsync(ct))
        {
            if (await runs.GetAsync(link.RunId, ct) is not { Verified: true, Result: { } result })
            {
                continue; // an unsigned run is not evidence of anything
            }
            var passed = result.Tests.Count(t => t.Outcome == SandboxTestOutcomes.Passed);
            found.Add(new EvidenceCandidate(
                EvidenceKinds.TestRun, "sandbox_runs", link.RunId, link.ItemId,
                result.SubmissionSha256.Replace("sha256:", "", StringComparison.OrdinalIgnoreCase),
                $"{passed} of {result.Tests.Count} tests passed", result.FinishedAt));
        }

        foreach (var step in await db.Set<AgentStep>().AsNoTracking()
                     .Where(s => s.SessionId == assessmentId && s.Decision != StepDecision.Pending).ToListAsync(ct))
        {
            found.Add(new EvidenceCandidate(
                EvidenceKinds.AgentDecision, "agent_steps", step.Id, step.ItemId, step.ContentHash,
                $"{step.Decision} a suggested change to {step.Path}", step.DecidedAt ?? DateTimeOffset.MinValue));
        }

        foreach (var e in await db.Set<SessionEvent>().AsNoTracking().Where(e => e.SessionId == assessmentId).ToListAsync(ct))
        {
            // Integrity signals are evidence a person reads, never a reason to reject anyone (D28).
            found.Add(new EvidenceCandidate(
                EvidenceKinds.IntegritySignal, "session_events", e.Id, e.ItemId,
                Hashing.Of($"{e.Kind}:{e.Value}:{e.OccurredAt:O}"),
                e.Kind switch
                {
                    SessionEventKind.Paste => $"Pasted {e.Value} characters",
                    SessionEventKind.FocusLost => "The assessment window lost focus",
                    SessionEventKind.FocusReturned => "The assessment window came back",
                    SessionEventKind.CameraLost => "The camera stopped sending a picture",
                    SessionEventKind.CameraReturned => "The camera picture came back",
                    _ => e.Kind,
                },
                e.OccurredAt));
        }
        return found;
    }

    public async Task<IReadOnlyList<RunFacts>> RunFactsAsync(Guid assessmentId, CancellationToken ct = default)
    {
        var facts = new List<RunFacts>();
        var links = await db.Set<CodingRun>().AsNoTracking().Where(r => r.SessionId == assessmentId).ToListAsync(ct);
        var items = await db.Set<InterviewItem>().AsNoTracking().Where(i => i.SessionId == assessmentId).ToListAsync(ct);

        // Only the final run of each task counts: practice runs are the candidate working, not their answer.
        foreach (var link in links.Where(l => l.IsFinal))
        {
            var scenario = items.FirstOrDefault(i => i.Id == link.ItemId) is { } item
                ? InterviewContent.ScenarioOf(item.ContentKey)?.Key ?? "unknown"
                : "unknown";
            var view = await runs.GetAsync(link.RunId, ct);
            var trustworthy = view is { Verified: true, Status: SandboxRunStatus.Completed, Result: not null };
            facts.Add(new RunFacts(link.ItemId, link.RunId, scenario,
                trustworthy ? view!.Result!.Tests.Count(t => t.Outcome == SandboxTestOutcomes.Passed) : 0,
                trustworthy ? view!.Result!.Tests.Count : 0,
                trustworthy));
        }
        return facts;
    }
}
