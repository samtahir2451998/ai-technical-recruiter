/**
 * Sample data for the evaluator portal and the Decision Brief / evidence screens.
 * Shown with a "Sample data · Phase 7" badge until Phase 7 connects the review APIs.
 * Names and IDs come from the approved designs. Nothing here is a real candidate.
 */

export const SAMPLE_PHASE = 'Phase 7';
export const phaseNote = `Available in ${SAMPLE_PHASE}`;

/* ------------------------------------------------------------------ */
/* Evaluator: review queue (design B8)                                 */
/* ------------------------------------------------------------------ */

export type Priority = 'HIGH' | 'NORMAL' | 'LOW';

export interface QueueItem {
  id: string; // route id, e.g. c-20498
  candidateId: string;
  priority: Priority;
  job: string;
  effort: string;
  due: string;
  overdue?: boolean;
  reminders?: string;
  blind?: boolean;
  conflict?: string;
  evidenceAssembling?: boolean;
}

export const evaluatorName = 'Sam Ortiz';

export const reviewQueue: QueueItem[] = [
  { id: 'c-20498', candidateId: 'C-20498', priority: 'HIGH', job: 'Sr .NET — Payments · 6 competencies', effort: '≈ 25 min', due: 'Due Oct 9 · overdue', overdue: true, reminders: '2 reminders' },
  {
    id: 'c-20474', candidateId: 'C-20474', priority: 'NORMAL', job: 'Sr .NET — Payments · tie-break on 1 competency', effort: '≈ 8 min', due: 'Due Oct 12',
    conflict: "You and this candidate both list Contoso Logistics, 2021–2023. Declare it or confirm there's no conflict before you start.",
  },
  { id: 'c-20503', candidateId: 'C-20503', priority: 'NORMAL', job: 'Data Platform — SQL · 5 competencies', effort: '≈ 20 min', due: 'Due Oct 13', blind: true },
  { id: 'c-20506', candidateId: 'C-20506', priority: 'LOW', job: '.NET Platform Lead · 6 competencies', effort: '≈ 25 min', due: 'Due Oct 16', evidenceAssembling: true },
];

export const weekStats: [string, string][] = [
  ['Reviews locked', '3'],
  ['Time in queue', '≈ 78 min'],
  ['Median per review', '19 min'],
  ['Agreement with 2nd opinions', '3 of 3'],
];

/* ------------------------------------------------------------------ */
/* Evaluator: code review (design B9) + rubric decision (V2 step 7)    */
/* ------------------------------------------------------------------ */

export type DiffSign = ' ' | '+' | '-';
export interface DiffLine { n: number; s: DiffSign; code: string }
export interface ChangedFile { name: string; path: string; added: number; removed: number; runs: string; lines: DiffLine[] }

export const changedFiles: ChangedFile[] = [
  {
    name: 'OrderRepository.cs', path: 'src/Orders.Api/Data/OrderRepository.cs', added: 2, removed: 2, runs: 'run 5 → run 6',
    lines: [
      { n: 11, s: ' ', code: 'public OrderRepository(IDbConnectionFactory factory) => _factory = factory;' },
      { n: 12, s: ' ', code: '' },
      { n: 13, s: ' ', code: 'public async Task<Order?> GetByIdAsync(int id, CancellationToken ct)' },
      { n: 14, s: ' ', code: '{' },
      { n: 15, s: '-', code: '    var conn = _factory.Create();' },
      { n: 15, s: '+', code: '    await using var conn = _factory.Create();' },
      { n: 16, s: ' ', code: '    await conn.OpenAsync(ct);' },
      { n: 17, s: '-', code: '    // TODO: investigate timeouts reported in prod' },
      { n: 17, s: '+', code: '    // returned to the pool on dispose' },
      { n: 18, s: ' ', code: '    return await conn.QuerySingleOrDefaultAsync<Order>(' },
      { n: 19, s: ' ', code: '        "SELECT * FROM dbo.Orders WITH (NOLOCK) WHERE Id = @id",' },
      { n: 20, s: ' ', code: '        new { id });' },
      { n: 21, s: ' ', code: '}' },
    ],
  },
  {
    name: '004_add_index.sql', path: 'db/migrations/004_add_index.sql', added: 6, removed: 0, runs: 'run 4 → run 5',
    lines: [
      { n: 1, s: '+', code: '-- Covering index for the GetById read path' },
      { n: 2, s: '+', code: 'CREATE NONCLUSTERED INDEX IX_Orders_Id_Status' },
      { n: 3, s: '+', code: '    ON dbo.Orders (Id)' },
      { n: 4, s: '+', code: '    INCLUDE (Status, Total, CreatedAt)' },
      { n: 5, s: '+', code: '    WITH (ONLINE = ON);' },
      { n: 6, s: '+', code: 'GO' },
    ],
  },
  {
    name: 'LoadTests.cs', path: 'tests/Orders.Api.Tests/LoadTests.cs', added: 1, removed: 0, runs: 'run 5 → run 6',
    lines: [
      { n: 40, s: ' ', code: '[Fact]' },
      { n: 41, s: ' ', code: 'public async Task GetById_200ConcurrentRequests_NoErrors()' },
      { n: 42, s: ' ', code: '{' },
      { n: 43, s: '+', code: '    using var _ = new PoolLeakDetector(_factory);' },
      { n: 44, s: ' ', code: '    var results = await RunConcurrent(200, id => _client.GetAsync($"/orders/{id}"));' },
      { n: 45, s: ' ', code: '    Assert.All(results, r => Assert.True(r.IsSuccessStatusCode));' },
      { n: 46, s: ' ', code: '}' },
    ],
  },
];

export const codeFacts = [
  { label: 'Final run', value: '41/44 passed' },
  { label: 'Build', value: 'OK', good: true },
  { label: 'Runs', value: '6' },
  { label: 'Artifact', value: 'sha256:9f3c…a71e', mono: true },
];

export const lockedTests: { name: string; result: string; tone: 'good' | 'bad' | 'plain' }[] = [
  { name: 'Run 1–5 · LoadTests', result: '3 failed', tone: 'bad' },
  { name: 'Run 6 · GetById_200Concurrent', result: 'passed', tone: 'good' },
  { name: 'Run 6 · P95Latency_Under250ms', result: '212 ms', tone: 'good' },
  { name: 'Run 6 · ErrorRate_Below0_1%', result: 'failed', tone: 'bad' },
  { name: 'Run 6 · other', result: '38 passed · 2 failed', tone: 'plain' },
];

export const agentSteps: { n: number; text: string; outcome: string; approved: boolean }[] = [
  { n: 1, text: 'Run LoadTests to reproduce', outcome: 'Approved · 00:22:10', approved: true },
  { n: 2, text: 'Raise Max Pool Size to 500', outcome: 'Rejected · 00:26:12 · "hides the leak"', approved: false },
  { n: 3, text: 'Dispose connection in GetByIdAsync', outcome: 'Approved · 00:30:20 · after asking about pooling', approved: true },
  { n: 4, text: 'Re-run LoadTests, compare p95', outcome: 'Approved · 00:31:30', approved: true },
];

export interface EvidenceRef { id: string; kind: string; text: string; mono?: boolean }

export const rubricCompetency = {
  name: 'SQL query & index design',
  position: 'Competency 3 of 6',
  aiScore: '2',
  aiRange: '±1.0',
  aiSummary: 'Correct covering index for the read path. NOLOCK kept without discussing dirty reads. Wide uncertainty: only one SQL change was made.',
  evidence: [
    { id: 'E3', kind: 'CODE · #c71b02', text: '004_add_index.sql +6', mono: true },
    { id: 'E6', kind: 'QUOTE · 00:24:10', text: '"Read-committed snapshot would avoid the blocking without NOLOCK."' },
    { id: 'E8', kind: 'TEST · RUN 6', text: 'SqlPlanTests.UsesIndexSeek · passed', mono: true },
  ] as EvidenceRef[],
  anchors: [
    { level: '2', text: 'Correct index; isolation trade-offs not considered.' },
    { level: '3', text: 'Correct index verified with the plan; explains at least one isolation trade-off.' },
  ],
  exampleReason: 'E6 at 00:24:10 explains read-committed snapshot. Meets anchor 3.',
};

/* ------------------------------------------------------------------ */
/* Evaluator: my decisions + audit trail (design B11)                  */
/* ------------------------------------------------------------------ */

export interface AuditEntry { what: string; detail?: string; quote?: string; when: string; dot: 'plain' | 'evidence' | 'ai' | 'locked' }
export interface HistoryRow {
  id: string; when: string; candidateId: string; competency: string; ai: string; mine: string; reason: string;
  status: string; disputed?: boolean; audit: AuditEntry[];
}

function trail(day: string, t: [string, string, string, string, string, string], evidence: string, ai: string, decision: string, reason: string, hash: string): AuditEntry[] {
  return [
    { what: 'Assigned', detail: 'by Reminder Agent', when: `${day} ${t[0]}`, dot: 'plain' },
    { what: 'No conflict', detail: 'confirmed', when: `${day} ${t[1]}`, dot: 'plain' },
    { what: 'Evidence opened', detail: evidence, when: `${day} ${t[2]}`, dot: 'evidence' },
    { what: 'AI suggestion viewed', detail: ai, when: `${day} ${t[3]}`, dot: 'ai' },
    { what: `${decision} and locked`, quote: reason, when: `${day} ${t[4]} · #${hash}`, dot: 'locked' },
    { what: 'Used in Decision Brief', detail: 'by Hiring Assistant', when: `${day} ${t[5]}`, dot: 'plain' },
  ];
}

export const decisionHistory: HistoryRow[] = [
  {
    id: 'h1', when: 'Oct 9, 10:48', candidateId: 'C-20474', competency: 'Communicating trade-offs', ai: '2.5 ±0.5', mine: 'Score 3',
    reason: 'Explained the pool-size trade-off unprompted at 00:33:10.', status: 'Disputed · tie-break', disputed: true,
    audit: trail('Oct 9', ['09:30:02', '10:31:15', '10:32–10:44', '10:45:10', '10:48:01', '—'], 'E4, E9', '2.5 ±0.5', 'Scored 3', 'Explained the pool-size trade-off unprompted at 00:33:10.', '7b21e04').slice(0, 5),
  },
  {
    id: 'h2', when: 'Oct 8, 16:20', candidateId: 'C-20466', competency: 'Testing discipline', ai: '3 ±0.5', mine: 'Approved 3',
    reason: 'Added a leak test before the fix (E7). Matches anchor 3.', status: 'Locked',
    audit: trail('Oct 8', ['15:02:11', '16:10:02', '16:11–16:18', '16:18:40', '16:20:05', '16:42:30'], 'E2, E7, E9', '3 ±0.5', 'Approved 3', 'Added a leak test before the fix (E7). Matches anchor 3.', '4c0a91e'),
  },
  {
    id: 'h3', when: 'Oct 8, 16:05', candidateId: 'C-20466', competency: 'SQL query & index design', ai: '2 ±1.0', mine: 'Score 3',
    reason: 'E6 covers isolation trade-off; AI missed it.', status: 'Locked',
    audit: trail('Oct 8', ['15:02:11', '15:44:20', '15:52–16:03', '16:03:31', '16:05:12', '16:42:30'], 'E3, E6, E8', '2 ±1.0', 'Scored 3', 'E6 covers isolation trade-off; AI missed it.', 'a19c3f2'),
  },
  {
    id: 'h4', when: 'Oct 8, 15:51', candidateId: 'C-20466', competency: 'Concurrency & locking', ai: 'No evidence', mine: 'NOT ASSESSED',
    reason: 'Scenario produced no locking evidence.', status: 'Locked',
    audit: trail('Oct 8', ['15:02:11', '15:44:20', '15:45–15:50', '15:50:02', '15:51:40', '16:42:30'], 'none cited', 'No evidence', 'Marked NOT ASSESSED', 'Scenario produced no locking evidence.', '0d5e8b7'),
  },
  {
    id: 'h5', when: 'Oct 6, 11:12', candidateId: 'C-20452', competency: 'Diagnosing incidents', ai: '3 ±0.5', mine: 'Score 2',
    reason: 'Fix found by the agent; candidate approved without testing (E4).', status: 'Locked · 2nd opinion agreed',
    audit: trail('Oct 6', ['09:15:40', '10:58:03', '10:59–11:08', '11:08:50', '11:12:26', '13:05:11'], 'E1, E4', '3 ±0.5', 'Scored 2', 'Fix found by the agent; candidate approved without testing (E4).', 'e60b2d9'),
  },
];

/* ------------------------------------------------------------------ */
/* Decision briefs (V2 step 8) and evidence trail (V2 step 6)          */
/* ------------------------------------------------------------------ */

export interface BriefLine { text: string; cites: string[] }
export interface BriefSection { title: string; notAssessed?: boolean; lines: BriefLine[] }

export interface Brief {
  id: string; // route id, e.g. c-20481
  candidateId: string;
  candidate: string;
  job: string;
  drafted: string;
  aiSuggestion: string;
  rating: string;
  /** Position of the rating on the 0–4 scale, and the uncertainty band, both as % of the bar. */
  ratingPct: number;
  bandPct: [number, number];
  basis: string;
  human: { status: 'pending' } | { status: 'confirmed'; outcome: string; by: string; when: string; reason: string };
  owner: string;
  hash: string;
  reviewers: string;
  facts: string;
  sections: BriefSection[];
  hasEvidenceTrail: boolean;
}

const L = (text: string, ...cites: string[]): BriefLine => ({ text, cites });

export const briefs: Brief[] = [
  {
    id: 'c-20481', candidateId: 'C-20481', candidate: 'Priya Raman', job: 'Senior .NET Engineer — Payments', drafted: 'Oct 9, 13:40',
    aiSuggestion: 'Advance to final interview', rating: '3.1 ±0.4', ratingPct: 77.5, bandPct: [67.5, 20], basis: 'Based on 5 of 6 competencies. 1 not assessed.',
    human: { status: 'pending' }, owner: 'Jon Ellis', hash: 'd20e7b4',
    reviewers: 'Jon Ellis (6/6 locked), Ana Novak (blind, 1)', facts: '41/44 · build ok · #9f3ca71e', hasEvidenceTrail: true,
    sections: [
      { title: 'Strengths', lines: [L('Found the connection pool exhaustion 9 minutes into Stage 2.', 'E2', 'E4'), L("Rejected the coding agent's pool-size increase because it would hide the leak.", 'E5'), L('Explained read-committed snapshot as an alternative to NOLOCK.', 'E6')] },
      { title: 'Gaps', lines: [L('NOLOCK hint left in the final diff.', 'E3'), L('No new test for the disposal fix; relied on existing LoadTests.', 'E2', 'E7')] },
      { title: 'Open questions for the next interview', lines: [L('How would you detect pool exhaustion in production before customers do?', 'E4'), L('When, if ever, is NOLOCK acceptable on the Orders table?', 'E6')] },
      { title: 'NOT ASSESSED', notAssessed: true, lines: [L('Concurrency & locking (SQL Server): the scenario produced no evidence. Cover it in the next interview.', 'P1')] },
      { title: 'Reviewer disagreements', lines: [L('SQL query & index design: AI 2, Jon Ellis 3, blind second opinion (Ana Novak) 3. Locked at 3.', 'R1', 'R2')] },
      { title: 'Integrity Summary', lines: [L('Integrity Agent confidence: High. Presence confirmed for 37m 50s of 38m; one paste matches approved agent step 3.', 'I1', 'I2')] },
    ],
  },
  {
    id: 'c-20474', candidateId: 'C-20474', candidate: 'Tomás Ferreira', job: 'Senior .NET Engineer — Payments', drafted: 'Oct 9, 11:05',
    aiSuggestion: 'Advance to final interview', rating: '3.4 ±0.3', ratingPct: 85, bandPct: [77.5, 15], basis: 'Based on 6 of 6 competencies. 1 tie-break open.',
    human: { status: 'pending' }, owner: 'Maya Okafor', hash: '5a8c1f0',
    reviewers: 'Jon Ellis (6/6 locked), Sam Ortiz (tie-break, 1)', facts: '43/44 · build ok · #2b7e90c4', hasEvidenceTrail: false,
    sections: [
      { title: 'Strengths', lines: [L('Reproduced the timeout with a targeted load test before changing code.', 'E1', 'E3'), L('Explained the pool-size trade-off unprompted.', 'E9')] },
      { title: 'Gaps', lines: [L('Index change not verified against the query plan.', 'E5')] },
      { title: 'Open questions for the next interview', lines: [L('How would you roll this fix out safely under live traffic?', 'E3')] },
      { title: 'Reviewer disagreements', lines: [L('Communicating trade-offs: AI 2.5, Jon Ellis 3. Tie-break assigned to Sam Ortiz.', 'R1')] },
      { title: 'Integrity Summary', lines: [L('Integrity Agent confidence: High. Presence confirmed for the full session.', 'I1')] },
    ],
  },
  {
    id: 'c-20466', candidateId: 'C-20466', candidate: 'Oluwaseun Ade', job: 'Senior .NET Engineer — Payments', drafted: 'Oct 8, 16:42',
    aiSuggestion: 'Advance to final interview', rating: '3.0 ±0.5', ratingPct: 75, bandPct: [62.5, 25], basis: 'Based on 5 of 6 competencies. 1 not assessed.',
    human: { status: 'confirmed', outcome: 'Advanced to final interview', by: 'Maya Okafor', when: 'Oct 8, 17:20', reason: 'Leak test before the fix (E7) and the SQL isolation answer (E6) carry it.' },
    owner: 'Maya Okafor', hash: '91f3d6a', reviewers: 'Sam Ortiz (6/6 locked)', facts: '42/44 · build ok · #77c0e2b1', hasEvidenceTrail: false,
    sections: [
      { title: 'Strengths', lines: [L('Added a leak test before the fix.', 'E7'), L('Explained an isolation trade-off for the read path.', 'E6')] },
      { title: 'Gaps', lines: [L('Did not discuss monitoring for pool exhaustion.', 'E4')] },
      { title: 'NOT ASSESSED', notAssessed: true, lines: [L('Concurrency & locking: the scenario produced no locking evidence.', 'P1')] },
    ],
  },
  {
    id: 'c-20470', candidateId: 'C-20470', candidate: 'Wei Zhang', job: 'Data Platform — SQL', drafted: 'Oct 7, 15:10',
    aiSuggestion: 'Do not advance', rating: '1.6 ±0.6', ratingPct: 40, bandPct: [25, 30], basis: 'Based on 5 of 5 competencies.',
    human: { status: 'confirmed', outcome: 'Declined', by: 'Maya Okafor', when: 'Oct 7, 16:02', reason: 'Build failed on the final run (fact). Partitioning answer did not meet anchor 2 (E2).' },
    owner: 'Maya Okafor', hash: '3e6b0c8', reviewers: 'Jon Ellis (5/5 locked)', facts: '18/31 · build failed · #c40a5d12', hasEvidenceTrail: false,
    sections: [
      { title: 'Strengths', lines: [L('Clear explanation of the existing schema.', 'E1')] },
      { title: 'Gaps', lines: [L('Final build failed; 13 tests did not pass.', 'F1'), L('Partitioning plan did not address hot partitions.', 'E2')] },
    ],
  },
];

export const briefNotDrafted = { candidateId: 'C-20477', candidate: 'Hannah Lee', job: 'Senior .NET Engineer — Payments', reason: 'Waiting for a blind second opinion' };

export function findBrief(id: string | undefined): Brief | undefined {
  return briefs.find((b) => b.id === id?.toLowerCase());
}

/* Evidence trail for C-20481 (V2 step 6). */

export type ChainItem =
  | { kind: 'claim'; label: string; text: string }
  | { kind: 'code'; label: string; removed: string; added: string; note: string }
  | { kind: 'test'; label: string; name: string; result: string }
  | { kind: 'transcript'; label: string; quote: string }
  | { kind: 'anchor'; label: string; text: string };

export interface TrailCompetency {
  name: string;
  short: string;
  score?: string;
  range?: string;
  /** Rating and uncertainty band as % of the 0–4 bar. */
  pct?: number;
  band?: [number, number];
  chain: ChainItem[];
  decision?: { by: string; action: string; when: string; reason: string };
}

export const evidenceTrail = {
  briefId: 'c-20481',
  candidateId: 'C-20481',
  job: 'Senior .NET Engineer — Payments',
  meta: 'blueprint v3 #e81b4d2 · submitted Oct 7, 14:22 UTC',
  replay: 'Session replay (38m)',
  facts: [
    { label: 'Tests', value: '41/44', suffix: 'passed' },
    { label: 'Build', value: 'OK', good: true },
    { label: 'Agent steps', value: '4', suffix: '(3 approved · 1 rejected)' },
    { label: 'Artifact hash', value: 'sha256:9f3c…a71e', mono: true },
  ],
  competencies: [
    {
      name: 'Diagnosing production incidents', short: 'Diagnosing incidents', score: '3', range: '±0.5', pct: 75, band: [62.5, 25],
      chain: [
        { kind: 'claim', label: 'CLAIM · STAGE 1 · 00:09:31', text: '"I\'ve debugged connection pool exhaustion in production before."' },
        { kind: 'code', label: 'CODE ARTIFACT · #9f3ca71e', removed: 'var conn = _factory.Create();', added: 'await using var conn = _factory.Create();', note: 'Agent step 3, approved by candidate at 00:30:20' },
        { kind: 'test', label: 'TEST RUN · RUN 6 · 00:31:42', name: 'LoadTests.GetById_200ConcurrentRequests_NoErrors', result: 'Failed runs 1–5 → passed run 6 on artifact #9f3ca71e' },
        { kind: 'transcript', label: 'TRANSCRIPT · 00:16:08', quote: '"It only fails under load, so I\'d look at the connection pool before the query plan."' },
        { kind: 'anchor', label: 'RUBRIC ANCHOR · r5 · LEVEL 3', text: '"Forms a hypothesis from symptoms and confirms it with a targeted test before changing code."' },
      ],
      decision: { by: 'Jon Ellis', action: 'approved AI score 3', when: 'Oct 8, 10:14 UTC', reason: 'Hypothesis at 00:16 confirmed by run 6. Matches anchor 3.' },
    },
    {
      name: 'Async code & resource handling', short: 'Async & resources', score: '3', range: '±0.5', pct: 75, band: [62.5, 25],
      chain: [
        { kind: 'code', label: 'CODE ARTIFACT · #9f3ca71e', removed: 'var conn = _factory.Create();', added: 'await using var conn = _factory.Create();', note: 'Agent step 3, approved by candidate at 00:30:20' },
        { kind: 'transcript', label: 'TRANSCRIPT · 00:26:12', quote: '"Raising the pool size just hides the leak; the connection is never returned."' },
        { kind: 'anchor', label: 'RUBRIC ANCHOR · r2 · LEVEL 3', text: '"Releases resources deterministically and explains why the leak happens."' },
      ],
      decision: { by: 'Jon Ellis', action: 'approved AI score 3', when: 'Oct 8, 10:20 UTC', reason: 'Rejected the pool-size step for the right reason (00:26:12).' },
    },
    {
      name: 'SQL query & index design', short: 'SQL query & index', score: '3', range: '±0.5', pct: 75, band: [62.5, 25],
      chain: [
        { kind: 'code', label: 'CODE ARTIFACT · #c71b02', removed: '', added: 'CREATE NONCLUSTERED INDEX IX_Orders_Id_Status …', note: 'Typed by the candidate' },
        { kind: 'transcript', label: 'TRANSCRIPT · 00:24:10', quote: '"Read-committed snapshot would avoid the blocking without NOLOCK."' },
        { kind: 'test', label: 'TEST RUN · RUN 6', name: 'SqlPlanTests.UsesIndexSeek', result: 'Passed run 6' },
        { kind: 'anchor', label: 'RUBRIC ANCHOR · r3 · LEVEL 3', text: '"Correct index verified with the plan; explains at least one isolation trade-off."' },
      ],
      decision: { by: 'Jon Ellis', action: 'amended AI score 2 to 3', when: 'Oct 8, 10:31 UTC', reason: 'E6 at 00:24:10 explains read-committed snapshot. Blind second opinion (Ana Novak) also 3.' },
    },
    {
      name: 'Testing discipline', short: 'Testing discipline', score: '2.5', range: '±0.5', pct: 62.5, band: [50, 25],
      chain: [
        { kind: 'test', label: 'TEST RUN · RUN 1–6', name: 'LoadTests (existing suite)', result: 'No new test added for the disposal fix' },
        { kind: 'anchor', label: 'RUBRIC ANCHOR · r4 · LEVEL 2', text: '"Relies on existing tests; does not add a test for the change."' },
      ],
    },
    {
      name: 'Communicating trade-offs', short: 'Communicating trade-offs', score: '2.5', range: '±0.5', pct: 62.5, band: [50, 25],
      chain: [
        { kind: 'transcript', label: 'TRANSCRIPT · 00:26:12', quote: '"Raising the pool size just hides the leak; the connection is never returned."' },
        { kind: 'anchor', label: 'RUBRIC ANCHOR · r6 · LEVEL 3', text: '"Names the trade-off and the reason for the choice without prompting."' },
      ],
    },
    { name: 'Concurrency & locking', short: 'Concurrency & locking', chain: [] },
  ] as TrailCompetency[],
  integrity: {
    confidence: 'High',
    items: [
      { text: 'Presence confirmed 37m 50s of 38m', cite: 'I1' },
      { text: 'One 10s pause, auto-resumed at 00:19:04', cite: 'I2' },
      { text: '214-char paste matches approved agent step 3', cite: 'I3' },
    ],
  },
  consent: [
    ['Camera', 'Yes, presence check'],
    ['Recorded', 'Oct 7, 13:41 UTC'],
    ['Record', 'CR-88213'],
  ] as [string, string][],
};
