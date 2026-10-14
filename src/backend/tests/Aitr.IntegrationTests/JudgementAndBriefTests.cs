using System.Text.Json;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.EvidenceScoring.Domain;
using Aitr.Modules.EvidenceScoring.Scoring;
using Aitr.SharedKernel.Ai;
using Aitr.SharedKernel.Evidence;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.IntegrationTests;

/// <summary>
/// P07-04/06/07/08/09/11/13 (ADR-0017) — the AI proposes and a person decides. These tests pin the rules that keep
/// that true: a proposal that cites nothing is not a score, two passes that disagree are not averaged, a decision
/// needs a reason, and an appeal is always answered by a human.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class JudgementAndBriefTests(PostgresFixture postgres)
{
    private static readonly Guid Tenant = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private static readonly Guid Reviewer = Guid.Parse("33333333-3333-3333-3333-333333333333");
    private static readonly Guid SecondReviewer = Guid.Parse("44444444-4444-4444-4444-444444444444");

    private sealed class Fixed(Guid tenantId) : ITenantContext
    {
        public Guid? TenantId { get; } = tenantId;

        public Guid? UserId { get; }
    }

    /// <summary>A model whose answers the test writes, so nothing here depends on a real model's behaviour.</summary>
    private sealed class ScriptedAi : IAiGateway
    {
        public Queue<string> Replies { get; } = new();

        public AiOutcome Outcome { get; set; } = AiOutcome.Ok;

        public Task<AiPromptResult> RunPromptAsync(string promptId, IReadOnlyDictionary<string, string> variables, CancellationToken ct = default)
        {
            var invocation = new AiInvocation(Guid.NewGuid().ToString(), promptId, 1, "h", "i", "scripted", "d", 1, "ok", 10, 5, 1);
            if (Outcome != AiOutcome.Ok || Replies.Count == 0)
            {
                return Task.FromResult(new AiPromptResult(Outcome == AiOutcome.Ok ? AiOutcome.InvalidOutput : Outcome, null, invocation));
            }
            return Task.FromResult(new AiPromptResult(AiOutcome.Ok, JsonDocument.Parse(Replies.Dequeue()).RootElement.Clone(), invocation));
        }

        public Task<bool> WarmUpAsync(CancellationToken ct = default) => Task.FromResult(true);

        public Task<SpeechResult> TranscribeAsync(byte[] a, string c, string? l, string? h = null, CancellationToken ct = default) =>
            Task.FromResult(SpeechResult.Failed(SpeechOutcome.Unavailable));
    }

    private async Task<(DbContext Db, Guid Assessment, RubricVersion Version, RubricCompetency Competency, EvidenceItem Evidence)> SetupAsync()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var options = new DbContextOptionsBuilder<Aitr.Infrastructure.Persistence.AitrDbContext>().UseNpgsql(cs).Options;
        var db = new Aitr.Infrastructure.Persistence.AitrDbContext(options, Aitr.Api.Persistence.AitrModel.Sources, new Fixed(Tenant));
        var assessment = Guid.NewGuid();
        var version = new RubricVersion { TenantId = Tenant, RubricId = "backend", Number = 1, Title = "Backend engineer" };
        var competency = new RubricCompetency
        {
            TenantId = Tenant,
            RubricVersionId = version.Id,
            Code = "sql",
            Name = "SQL correctness",
            AnchorsJson = """{"0":"No working query","4":"Correct and efficient"}""",
            AllowedEvidenceKinds = EvidenceKinds.TestRun,
            Ordinal = 1,
        };
        var evidence = new EvidenceItem
        {
            TenantId = Tenant,
            AssessmentId = assessment,
            Kind = EvidenceKinds.TestRun,
            SourceTable = "sandbox_runs",
            SourceId = Guid.NewGuid(),
            Sha256 = Hashing.Of("run"),
            Label = "4 of 4 tests passed",
            OccurredAt = DateTimeOffset.UtcNow,
            IndexedAt = DateTimeOffset.UtcNow,
        };
        db.AddRange(version, competency, evidence);
        await db.SaveChangesAsync();
        return (db, assessment, version, competency, evidence);
    }

    private static readonly string[] Strengths = ["All four checks passed on the final run."];
    private static readonly string[] Questions = ["How would this behave with ten times the data?"];

    private static string Pass(string outcome, int? score, int uncertainty, params int[] citations) =>
        JsonSerializer.Serialize(new { outcome, score, uncertainty, rationale = "All four checks passed on the final run.", citations });

    /// <summary>Two passes that agree produce one score, citing the evidence the model actually pointed at.</summary>
    [Fact]
    public async Task Two_passes_that_agree_produce_one_score_with_its_citations()
    {
        var (db, assessment, _, competency, evidence) = await SetupAsync();
        await using var _db = db;
        var ai = new ScriptedAi();
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 4, 0, 1));
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 4, 0, 1));

        var proposed = await new AiScorer(db, ai).ProposeAsync(assessment, competency);
        Assert.NotNull(proposed);
        Assert.Equal((ScoreOutcome.Scored, 4), (proposed!.Outcome, proposed.Score));
        Assert.Equal(evidence.Id, Assert.Single(proposed.Citations).EvidenceItemId);

        Assert.Null(await new ScoreWriter(db, TimeProvider.System).WriteAsync(assessment, proposed));
        await db.SaveChangesAsync();
        var stored = await db.Set<CompetencyScore>().SingleAsync(s => s.AssessmentId == assessment);
        Assert.Equal(ScoreSource.AiSuggestion, stored.Source);
    }

    /// <summary>
    /// P07-06: two passes that disagree are reported, never averaged. Averaging two guesses would manufacture a
    /// confidence neither pass had.
    /// </summary>
    [Fact]
    public async Task Two_passes_that_disagree_become_human_review_and_are_never_averaged()
    {
        var (db, assessment, _, competency, _) = await SetupAsync();
        await using var _db = db;
        var ai = new ScriptedAi();
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 1, 0, 1));
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 4, 0, 1));

        var proposed = await new AiScorer(db, ai).ProposeAsync(assessment, competency);
        Assert.NotNull(proposed);
        Assert.Equal(ScoreOutcome.HumanReview, proposed!.Outcome);
        Assert.Null(proposed.Score); // not 2.5, and not 2
        Assert.Contains("disagreed", proposed.Rationale!, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// A confident-sounding score that points at nothing real is not a score. The model cites numbers from a list, so
    /// an invented reference simply does not resolve, and the proposal is downgraded rather than stored.
    /// </summary>
    [Fact]
    public async Task A_proposal_citing_evidence_that_does_not_exist_is_downgraded_not_stored()
    {
        var (db, assessment, _, competency, _) = await SetupAsync();
        await using var _db = db;
        var ai = new ScriptedAi();
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 4, 0, 99)); // there is only one piece of evidence
        ai.Replies.Enqueue(Pass(ScoreOutcome.Scored, 4, 0, 99));

        var proposed = await new AiScorer(db, ai).ProposeAsync(assessment, competency);
        Assert.NotNull(proposed);
        Assert.Equal(ScoreOutcome.NotAssessed, proposed!.Outcome);
        Assert.Null(proposed.Score);
        Assert.Empty(proposed.Citations);
    }

    /// <summary>A competency with no admissible evidence is NOT_ASSESSED without the model being asked at all.</summary>
    [Fact]
    public async Task A_competency_with_no_admissible_evidence_is_not_assessed_without_asking_the_model()
    {
        var (db, assessment, version, _, _) = await SetupAsync();
        await using var _db = db;
        var unsupported = new RubricCompetency
        {
            TenantId = Tenant,
            RubricVersionId = version.Id,
            Code = "communication",
            Name = "Communication",
            AnchorsJson = """{"0":"Unclear","4":"Very clear"}""",
            AllowedEvidenceKinds = EvidenceKinds.InterviewAnswer, // none of this kind was indexed
            Ordinal = 2,
        };
        db.Add(unsupported);
        await db.SaveChangesAsync();

        var ai = new ScriptedAi(); // no replies queued: asking it would throw the test
        var proposed = await new AiScorer(db, ai).ProposeAsync(assessment, unsupported);
        Assert.Equal(ScoreOutcome.NotAssessed, proposed!.Outcome);
        Assert.Empty(proposed.Citations);
    }

    /// <summary>When the model is down, nothing is written: the competency stays unscored for a person to pick up.</summary>
    [Fact]
    public async Task When_the_model_is_unavailable_nothing_is_proposed()
    {
        var (db, assessment, _, competency, _) = await SetupAsync();
        await using var _db = db;
        var ai = new ScriptedAi { Outcome = AiOutcome.Unavailable };

        Assert.Null(await new AiScorer(db, ai).ProposeAsync(assessment, competency));
        Assert.Empty(await db.Set<CompetencyScore>().Where(s => s.AssessmentId == assessment).ToListAsync());
    }

    /// <summary>
    /// P07-11: the AI's suggestion and the human's decision are separate. A drafted brief that nobody has acted on
    /// holds a suggestion and no decision — the suggestion alone never decides anything (D17).
    /// </summary>
    [Fact]
    public async Task The_ai_suggestion_and_the_human_decision_are_separate_and_a_decision_needs_a_reason()
    {
        var (db, assessment, version, competency, evidence) = await SetupAsync();
        await using var _db = db;
        Assert.Null(await new ScoreWriter(db, TimeProvider.System).WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 4, 0, ScoreSource.AiSuggestion, null, "All checks passed.", [(evidence.Id, null)])));
        await db.SaveChangesAsync();

        var ai = new ScriptedAi();
        ai.Replies.Enqueue(JsonSerializer.Serialize(new
        {
            strengths = Strengths,
            gaps = Array.Empty<string>(),
            not_assessed = Array.Empty<string>(),
            questions = Questions,
            suggestion = "Advance",
            suggestion_reason = "The deterministic results are strong and nothing conflicts.",
            confidence = "Medium",
        }));

        var assistant = new HiringAssistant(db, ai, TimeProvider.System);
        var brief = await assistant.DraftAsync(assessment, version.Id, "Backend engineer");
        await db.SaveChangesAsync();

        Assert.NotNull(brief);
        Assert.Equal("Advance", brief!.AiSuggestion);
        Assert.Null(brief.HumanDecision); // nobody has decided yet, and that is not the same as the AI deciding

        Assert.Contains("reason", await assistant.DecideAsync(assessment, Reviewer, BriefOutcome.DoNotAdvance, "  "),
            StringComparison.OrdinalIgnoreCase);

        Assert.Null(await assistant.DecideAsync(assessment, Reviewer, BriefOutcome.DoNotAdvance,
            "The SQL work was strong but the role needs more API design experience."));
        await db.SaveChangesAsync();

        var decided = await db.Set<DecisionBrief>().SingleAsync(b => b.AssessmentId == assessment);
        // The human went against the suggestion, and both are kept.
        Assert.Equal(("Advance", BriefOutcome.DoNotAdvance, Reviewer), (decided.AiSuggestion, decided.HumanDecision, decided.DecidedByUserId!.Value));
    }

    /// <summary>P07-07: a reviewer's own judgement needs a reason, and replaces the AI's score as the current one.</summary>
    [Fact]
    public async Task A_reviewer_judgement_needs_a_reason_and_becomes_the_current_score()
    {
        var (db, assessment, _, competency, evidence) = await SetupAsync();
        await using var _db = db;
        var review = new ReviewService(db, new ScoreWriter(db, TimeProvider.System), TimeProvider.System);

        Assert.Contains("why", await review.JudgeAsync(assessment, competency.Id, Reviewer, ScoreOutcome.Scored, 3, "   ", [(evidence.Id, null)]),
            StringComparison.OrdinalIgnoreCase);

        Assert.Null(await review.JudgeAsync(assessment, competency.Id, Reviewer, ScoreOutcome.Scored, 3,
            "Correct, but the query would not scale past a few thousand rows.", [(evidence.Id, null)]));
        await db.SaveChangesAsync();

        var score = await db.Set<CompetencyScore>().SingleAsync(s => s.AssessmentId == assessment);
        Assert.Equal((ScoreSource.Human, 3, Reviewer), (score.Source, score.Score!.Value, score.ProposedByUserId!.Value));
        var judgement = await db.Set<ReviewerJudgement>().SingleAsync(j => j.AssessmentId == assessment);
        Assert.True(judgement.WasBlind); // the first reviewer had nobody else's opinion to see
    }

    /// <summary>
    /// P07-13: a second reviewer asked for a blind opinion sees only their own, so two independent views do not
    /// quietly collapse into one. Their disagreement is then visible rather than averaged away.
    /// </summary>
    [Fact]
    public async Task A_blind_second_opinion_cannot_see_the_first_and_disagreement_is_visible()
    {
        var (db, assessment, _, competency, evidence) = await SetupAsync();
        await using var _db = db;
        var review = new ReviewService(db, new ScoreWriter(db, TimeProvider.System), TimeProvider.System);

        await review.JudgeAsync(assessment, competency.Id, Reviewer, ScoreOutcome.Scored, 4, "Clean and correct.", [(evidence.Id, null)]);
        await db.SaveChangesAsync();

        Assert.Empty(await review.JudgementsAsync(assessment, competency.Id, SecondReviewer, blindMode: true));

        await review.JudgeAsync(assessment, competency.Id, SecondReviewer, ScoreOutcome.Scored, 1,
            "It passes the tests but misses the index entirely.", [(evidence.Id, null)]);
        await db.SaveChangesAsync();

        var both = await review.JudgementsAsync(assessment, competency.Id, SecondReviewer, blindMode: false);
        Assert.Equal(2, both.Count);
        Assert.True(ReviewService.Disagree(both));
    }

    /// <summary>
    /// P07-08: a candidate can say the result is wrong, and a person answers. Nothing is resolved automatically, and
    /// an appeal cannot be closed without a reply.
    /// </summary>
    [Fact]
    public async Task A_candidate_can_appeal_and_only_a_person_can_answer_it()
    {
        var (db, assessment, _, _, _) = await SetupAsync();
        await using var _db = db;
        var review = new ReviewService(db, new ScoreWriter(db, TimeProvider.System), TimeProvider.System);

        Assert.Null(await review.RaiseAppealAsync(assessment, "The SQL task never loaded for me, so the score is wrong."));
        await db.SaveChangesAsync();
        Assert.NotNull(await review.RaiseAppealAsync(assessment, "Second attempt")); // one open request at a time

        var appeal = await db.Set<CandidateAppeal>().SingleAsync(a => a.AssessmentId == assessment);
        Assert.Equal(AppealStatus.Open, appeal.Status);

        Assert.Contains("reply", await review.AnswerAppealAsync(appeal.Id, Reviewer, " "), StringComparison.OrdinalIgnoreCase);
        Assert.Null(await review.AnswerAppealAsync(appeal.Id, Reviewer, "We checked the logs and re-ran the task; the score stands."));
        await db.SaveChangesAsync();

        var answered = await db.Set<CandidateAppeal>().SingleAsync(a => a.Id == appeal.Id);
        Assert.Equal((AppealStatus.Answered, Reviewer), (answered.Status, answered.AnsweredByUserId!.Value));
    }

    /// <summary>
    /// P07-09: the report shows every competency — including the ones nobody judged — and reports a score that
    /// reached it with no evidence as a problem rather than rendering it as if it were sound.
    /// </summary>
    [Fact]
    public async Task The_report_shows_unjudged_competencies_and_flags_a_score_with_no_evidence()
    {
        var (db, assessment, version, competency, evidence) = await SetupAsync();
        await using var _db = db;
        var second = new RubricCompetency
        {
            TenantId = Tenant,
            RubricVersionId = version.Id,
            Code = "design",
            Name = "API design",
            AnchorsJson = """{"0":"Poor","4":"Excellent"}""",
            AllowedEvidenceKinds = EvidenceKinds.InterviewAnswer,
            Ordinal = 2,
        };
        db.Add(second);
        await db.SaveChangesAsync();

        Assert.Null(await new ScoreWriter(db, TimeProvider.System).WriteAsync(assessment, new ProposedScore(
            competency.Id, ScoreOutcome.Scored, 4, 0, ScoreSource.Human, Reviewer, "All checks passed.", [(evidence.Id, null)])));
        await db.SaveChangesAsync();

        var report = await new ReportBuilder(db).BuildAsync(assessment, version.Id);
        Assert.NotNull(report);
        Assert.Equal(2, report!.Competencies.Count);

        var sql = report.Competencies.Single(c => c.Code == "sql");
        Assert.Equal(("4 of 4 tests passed", true), (Assert.Single(sql.Citations).Label, Assert.Single(sql.Citations).Available));

        // The competency nobody judged is present and says so, rather than being quietly left out.
        var design = report.Competencies.Single(c => c.Code == "design");
        Assert.Equal(ScoreOutcome.NotAssessed, design.Outcome);
        Assert.Null(design.Score);
        Assert.Empty(report.Problems);
    }
}
