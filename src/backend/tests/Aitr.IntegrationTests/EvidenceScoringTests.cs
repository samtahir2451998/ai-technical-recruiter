using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.Modules.EvidenceScoring.Scoring;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.SharedKernel.Evidence;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Aitr.IntegrationTests;

/// <summary>
/// P07-01/02/03/05 (ADR-0017) — the rules that keep a report honest: a judgement cannot exist without evidence,
/// facts cannot be rewritten, and a locked rubric cannot change under a result that already used it.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class EvidenceScoringTests(PostgresFixture postgres)
{
    private static readonly Guid Tenant = Guid.Parse("11111111-1111-1111-1111-111111111111");

    private sealed class Fixed(Guid tenantId) : ITenantContext
    {
        public Guid? TenantId { get; } = tenantId;

        public Guid? UserId { get; }
    }

    /// <summary>A scoring context on a migrated database, with the tenant set so RLS lets us through.</summary>
    private async Task<(DbContext Db, string Cs)> ContextAsync()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var options = new DbContextOptionsBuilder<Aitr.Infrastructure.Persistence.AitrDbContext>()
            .UseNpgsql(cs).Options;
        var db = new Aitr.Infrastructure.Persistence.AitrDbContext(options, Aitr.Api.Persistence.AitrModel.Sources, new Fixed(Tenant));
        return (db, cs);
    }

    private static (RubricVersion Version, RubricCompetency Competency) Rubric(string allowedKinds)
    {
        var version = new RubricVersion { TenantId = Tenant, RubricId = "backend", Number = 1, Title = "Backend engineer" };
        var competency = new RubricCompetency
        {
            TenantId = Tenant,
            RubricVersionId = version.Id,
            Code = "sql_correctness",
            Name = "SQL correctness",
            AnchorsJson = """{"0":"No working query","2":"Works for the simple case","4":"Correct and efficient"}""",
            AllowedEvidenceKinds = allowedKinds,
            Ordinal = 1,
        };
        return (version, competency);
    }

    private static EvidenceItem Evidence(Guid assessmentId, string kind, string label) => new()
    {
        TenantId = Tenant,
        AssessmentId = assessmentId,
        Kind = kind,
        SourceTable = "sandbox_runs",
        SourceId = Guid.NewGuid(),
        Sha256 = Hashing.Of(label),
        Label = label,
        OccurredAt = DateTimeOffset.UtcNow,
        IndexedAt = DateTimeOffset.UtcNow,
    };

    /// <summary>
    /// The rule the whole phase rests on: a score with no evidence is refused before it reaches storage, so
    /// "no score without a citation" is true by construction and not by remembering to check in the UI.
    /// </summary>
    [Fact]
    public async Task A_score_without_evidence_is_refused_and_never_stored()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        db.AddRange(version, competency);
        await db.SaveChangesAsync();

        var writer = new ScoreWriter(db, TimeProvider.System);
        var refusal = await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 4, 0, ScoreSource.Human, null, "Looked good to me", []));

        Assert.Contains("cite at least one", refusal, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(await db.Set<CompetencyScore>().Where(s => s.AssessmentId == assessment).ToListAsync());
    }

    /// <summary>Competency mapping: a focus-lost signal cannot be made to support a claim about SQL.</summary>
    [Fact]
    public async Task Evidence_of_the_wrong_kind_cannot_support_a_competency()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        var integrity = Evidence(assessment, EvidenceKinds.IntegritySignal, "The assessment window lost focus");
        db.AddRange(version, competency, integrity);
        await db.SaveChangesAsync();

        var writer = new ScoreWriter(db, TimeProvider.System);
        var refusal = await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 3, 1, ScoreSource.Human, null, "They seemed distracted",
            [(integrity.Id, null)]));

        Assert.Contains("cannot support", refusal, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(await db.Set<CompetencyScore>().Where(s => s.AssessmentId == assessment).ToListAsync());
    }

    /// <summary>Evidence from someone else's assessment is not available to cite, and the refusal does not confirm it exists.</summary>
    [Fact]
    public async Task Evidence_from_another_assessment_cannot_be_cited()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var mine = Guid.NewGuid();
        var theirs = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        var elsewhere = Evidence(theirs, EvidenceKinds.TestRun, "4 of 4 tests passed");
        db.AddRange(version, competency, elsewhere);
        await db.SaveChangesAsync();

        var writer = new ScoreWriter(db, TimeProvider.System);
        var refusal = await writer.WriteAsync(mine, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 4, 0, ScoreSource.Human, null, null, [(elsewhere.Id, null)]));

        Assert.Contains("does not belong to this assessment", refusal, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// NOT_ASSESSED is a first-class answer, not a zero. It needs no evidence and must never carry a number —
    /// a 0 would read as "bad", which is a different claim entirely.
    /// </summary>
    [Fact]
    public async Task Not_assessed_needs_no_evidence_and_can_never_carry_a_number()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        db.AddRange(version, competency);
        await db.SaveChangesAsync();
        var writer = new ScoreWriter(db, TimeProvider.System);

        Assert.Null(await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.NotAssessed, null, 0, ScoreSource.Human, null, "They never got to the SQL task", [])));
        await db.SaveChangesAsync();

        var stored = await db.Set<CompetencyScore>().SingleAsync(s => s.AssessmentId == assessment);
        Assert.Equal((ScoreOutcome.NotAssessed, (int?)null), (stored.Outcome, stored.Score));

        var refusal = await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.NotAssessed, 0, 0, ScoreSource.Human, null, null, []));
        Assert.Contains("cannot carry a score", refusal, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Replacing a judgement replaces its citations, so an old citation can never make a new score look checked.</summary>
    [Fact]
    public async Task Rescoring_replaces_the_old_citations()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        var first = Evidence(assessment, EvidenceKinds.TestRun, "2 of 4 tests passed");
        var second = Evidence(assessment, EvidenceKinds.TestRun, "4 of 4 tests passed");
        db.AddRange(version, competency, first, second);
        await db.SaveChangesAsync();
        var writer = new ScoreWriter(db, TimeProvider.System);

        Assert.Null(await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 2, 1, ScoreSource.Human, null, null, [(first.Id, null)])));
        await db.SaveChangesAsync();
        Assert.Null(await writer.WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 4, 0, ScoreSource.Human, null, "Re-read it properly", [(second.Id, null)])));
        await db.SaveChangesAsync();

        var score = await db.Set<CompetencyScore>().SingleAsync(s => s.AssessmentId == assessment);
        var citations = await db.Set<ScoreCitation>().Where(c => c.CompetencyScoreId == score.Id).ToListAsync();
        Assert.Equal(4, score.Score);
        Assert.Equal(second.Id, Assert.Single(citations).EvidenceItemId);
    }

    /// <summary>
    /// Facts are not editable. A report that cites evidence has to be able to trust the evidence did not change
    /// underneath it, so the database refuses the rewrite — not just the application.
    /// </summary>
    [Fact]
    public async Task Evidence_cannot_be_rewritten_and_a_used_rubric_cannot_be_changed()
    {
        var (db, cs) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var (version, competency) = Rubric(EvidenceKinds.TestRun);
        version.LockedAt = DateTimeOffset.UtcNow;
        var item = Evidence(assessment, EvidenceKinds.TestRun, "4 of 4 tests passed");
        db.AddRange(version, competency, item);
        await db.SaveChangesAsync();

        await using var raw = new NpgsqlConnection(cs);
        await raw.OpenAsync();
        await using (var setTenant = new NpgsqlCommand($"set app.tenant_id = '{Tenant}'", raw))
        {
            await setTenant.ExecuteNonQueryAsync();
        }

        await using var editEvidence = new NpgsqlCommand($"update app.evidence_items set label = 'all passed' where id = '{item.Id}'", raw);
        var evidenceError = await Assert.ThrowsAsync<PostgresException>(() => editEvidence.ExecuteNonQueryAsync());
        Assert.Contains("append-only", evidenceError.MessageText, StringComparison.OrdinalIgnoreCase);

        await using var editRubric = new NpgsqlCommand($"update app.rubric_versions set title = 'Changed' where id = '{version.Id}'", raw);
        var rubricError = await Assert.ThrowsAsync<PostgresException>(() => editRubric.ExecuteNonQueryAsync());
        Assert.Contains("locked", rubricError.MessageText, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// P07-03: a result that cannot be trusted produces no number at all. An unsigned or NOT_ASSESSED run is not
    /// a zero — zero would say the candidate failed, which is a claim we have no basis for.
    /// </summary>
    [Fact]
    public async Task An_untrustworthy_run_produces_no_score_rather_than_a_zero()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var good = Guid.NewGuid();
        var bad = Guid.NewGuid();
        var indexer = new EvidenceIndexer(db, TimeProvider.System);

        await indexer.IndexAsync(assessment, [
            new EvidenceCandidate(EvidenceKinds.TestRun, "sandbox_runs", good, good, Hashing.Of("good"), "4 of 4 tests passed", DateTimeOffset.UtcNow),
            new EvidenceCandidate(EvidenceKinds.TestRun, "sandbox_runs", bad, bad, Hashing.Of("bad"), "Not assessed", DateTimeOffset.UtcNow),
        ]);
        await db.SaveChangesAsync();

        var computed = await indexer.ComputeDeterministicAsync(assessment, [
            new RunFacts(good, good, "orders-api-bugfix@2", 4, 4, Trustworthy: true),
            new RunFacts(bad, bad, "sql-weekly-report@1", 0, 0, Trustworthy: false),
        ]);
        await db.SaveChangesAsync();

        Assert.Equal(1, computed);
        var stored = Assert.Single(await db.Set<DeterministicResult>().Where(d => d.AssessmentId == assessment).ToListAsync());
        Assert.Equal(("orders-api-bugfix@2", 4, 4), (stored.ScenarioKey, stored.TestsPassed, stored.TestsRun));
    }

    /// <summary>A stored number that no longer matches its run is reported, never quietly corrected.</summary>
    [Fact]
    public async Task A_stored_result_that_no_longer_matches_its_run_is_reported()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var run = Guid.NewGuid();
        var indexer = new EvidenceIndexer(db, TimeProvider.System);

        await indexer.IndexAsync(assessment, [
            new EvidenceCandidate(EvidenceKinds.TestRun, "sandbox_runs", run, run, Hashing.Of("x"), "4 of 4 tests passed", DateTimeOffset.UtcNow),
        ]);
        await db.SaveChangesAsync();
        await indexer.ComputeDeterministicAsync(assessment, [new RunFacts(run, run, "orders-api-bugfix@2", 4, 4, true)]);
        await db.SaveChangesAsync();

        var problems = await indexer.VerifyAsync(assessment, [new RunFacts(run, run, "orders-api-bugfix@2", 2, 4, true)]);
        Assert.Contains("stored 4/4, recomputed 2/4", Assert.Single(problems), StringComparison.Ordinal);
    }

    /// <summary>Indexing the same assessment twice adds nothing: evidence is a record, not a growing pile of copies.</summary>
    [Fact]
    public async Task Indexing_twice_does_not_duplicate_evidence()
    {
        var (db, _) = await ContextAsync();
        await using var _db = db;
        var assessment = Guid.NewGuid();
        var source = Guid.NewGuid();
        var indexer = new EvidenceIndexer(db, TimeProvider.System);
        EvidenceCandidate[] one = [
            new(EvidenceKinds.Submission, "interview_items", source, source, Hashing.Of("code"), "Code submitted for stage 2", DateTimeOffset.UtcNow),
        ];

        Assert.Equal(1, await indexer.IndexAsync(assessment, one));
        await db.SaveChangesAsync();
        Assert.Equal(0, await indexer.IndexAsync(assessment, one));
        await db.SaveChangesAsync();

        Assert.Single(await db.Set<EvidenceItem>().Where(e => e.AssessmentId == assessment).ToListAsync());
    }
}
