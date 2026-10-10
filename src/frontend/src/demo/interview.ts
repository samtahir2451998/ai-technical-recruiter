/**
 * Sample data for the DEVELOPMENT-ONLY interview design preview (pages/preview/InterviewPreview.tsx).
 * Reproduces the approved designs: V3A A6 (Stage 1 interview), V2 Step 5 (agent supervision arena and
 * auto-pause) and V3A A7 (Stage 3 explain your own code). Nothing here is real; candidates never see it.
 */

export type StageState = 'done' | 'current' | 'upcoming';

// ---------- A6 · Stage 1 introduction interview ----------
export const stage1 = {
  stage: 1,
  title: 'Introduction interview',
  timeLeft: '06:18',
  timeLeftLabel: 'Time left in stage 1: 6 minutes 18 seconds',
  progress: ['current', 'upcoming', 'upcoming'] as StageState[],
  agentActivity: 'listening',
  eyebrow: 'QUESTION 3 OF 5 · EXPERIENCE',
  question: 'Tell me about a time a production system failed under load. What did you check first, and why?',
  transcript:
    '"We had an orders API that only failed above about 150 requests per second, so I looked at the connection pool before the query plan…"',
  answerClock: '01:12',
  hint: 'There are no right or wrong stories. Pauses are fine. Say "repeat" to hear the question again.',
  claims: [
    { at: '03:41', text: 'Diagnosed connection pool exhaustion in production', check: 'Checked by: Stage 2 incident', testable: true },
    { at: '02:10', text: 'Designed index strategy for a 2 TB orders database', check: 'Checked by: Stage 2 SQL task', testable: true },
    { at: '00:58', text: 'Led a migration from EF6 to EF Core', check: 'Not testable in the task. Asked about in Stage 3.', testable: false },
  ],
};

// ---------- V2 Step 5 · Stage 2 agent supervision arena ----------
export const stage2 = {
  stage: 2,
  title: 'Incident: API returns 500 under load',
  timeLeft: '31:42',
  timeLeftLabel: 'Time remaining: 31 minutes 42 seconds',
  autosaved: 'Autosaved 4s ago',
  files: [
    { name: '▾ src/Orders.Api/', depth: 0 },
    { name: '▸ Controllers/', depth: 1 },
    { name: '▾ Data/', depth: 1 },
    { name: 'OrderRepo….cs', depth: 2, current: true, mark: 'M' },
    { name: 'DbConnection….cs', depth: 2 },
    { name: 'Program.cs', depth: 1 },
    { name: '▾ tests/', depth: 0 },
    { name: 'LoadTests.cs', depth: 1 },
    { name: 'OrderRepoTests.cs', depth: 1 },
    { name: '▸ db/migrations/', depth: 0 },
  ] as { name: string; depth: number; current?: boolean; mark?: string }[],
  fileTab: 'OrderRepository.cs',
  firstLine: 13,
  highlightLine: 15,
  /** Code lines; tokens of kind 'kw' are keywords, 'str' strings. */
  code: [
    [{ t: '    ' }, { t: 'public async', k: 'kw' }, { t: ' Task<Order?> GetByIdAsync(' }, { t: 'int', k: 'kw' }, { t: ' id, CancellationToken ct)' }],
    [{ t: '    {' }],
    [{ t: '        ' }, { t: 'var', k: 'kw' }, { t: ' conn = _factory.Create();' }],
    [{ t: '        ' }, { t: 'await', k: 'kw' }, { t: ' conn.OpenAsync(ct);' }],
    [{ t: '        ' }, { t: 'return await', k: 'kw' }, { t: ' conn.QuerySingleOrDefaultAsync<Order>(' }],
    [{ t: '            ' }, { t: '"SELECT Id, CustomerId, Total FROM dbo.Orders WHERE Id = @id"', k: 'str' }, { t: ',' }],
    [{ t: '            ' }, { t: 'new', k: 'kw' }, { t: ' { id });' }],
    [{ t: '    }' }],
    [{ t: '' }],
    [{ t: '    ' }, { t: 'public async', k: 'kw' }, { t: ' Task<IReadOnlyList<OrderLine>> GetLinesAsync(' }, { t: 'int', k: 'kw' }, { t: ' orderId, CancellationToken ct)' }],
    [{ t: '    {' }],
    [{ t: '        ' }, { t: 'using var', k: 'kw' }, { t: ' conn = _factory.Create();' }],
  ] as { t: string; k?: 'kw' | 'str' }[][],
  lineTag: 'step 3 targets this line',
  caption: 'You rejected step 2. What would a larger pool have hidden?',
  agentStatus: 'waiting for your approval on step 3',
  mode: 'Assisted mode',
  steps: [
    { n: 1, text: 'Reproduce: run LoadTests at 200 concurrent requests', status: 'Approved' as const },
    { n: 2, text: 'Raise Max Pool Size to 500', reason: 'Your reason: hides the leak', status: 'Rejected' as const },
  ],
  proposed: {
    n: 3,
    text: 'Dispose the connection in GetByIdAsync',
    where: 'OrderRepository.cs · L15 · +1 −1',
    minus: '− var conn = _factory.Create();',
    plus: '+ await using var conn = _factory.Create();',
  },
  queued: { n: 4, text: 'Re-run LoadTests and compare p95 latency', status: 'Queued' },
  addStepPlaceholder: 'e.g. Add a test that fails if a connection leaks',
  log: [
    '00:29:55 agent proposed step 3',
    '00:26:12 you rejected step 2 · reason given',
    '00:22:40 agent ran LoadTests · 3 failed',
    '00:22:10 you approved step 1',
  ],
  tests: { summary: '41/44', run: 'Run 5 · 00:27:02 · 6.4s · build ok' },
  testLines: [
    { tag: 'Passed', text: '41 tests in OrderRepositoryTests, ApiContractTests' },
    { tag: 'Failed', text: 'LoadTests.GetById_200ConcurrentRequests_NoErrors       [30.0 s]' },
    { tag: '', text: 'Timeout expired obtaining a connection from the pool.' },
    { tag: 'Failed', text: 'LoadTests.P95Latency_Under250ms                        [30.0 s]' },
    { tag: 'Failed', text: 'LoadTests.ErrorRate_Below0_1Percent                    [30.0 s]' },
  ] as { tag: '' | 'Passed' | 'Failed'; text: string }[],
};

// ---------- A7 · Stage 3 explain your own code ----------
export const stage3 = {
  stage: 3,
  title: 'Explain your own code',
  timeLeft: '09:05',
  timeLeftLabel: 'Time left in stage 3: 9 minutes 05 seconds',
  progress: ['done', 'done', 'current'] as StageState[],
  file: 'OrderRepository.cs',
  artifact: '#9f3ca71e',
  diff: [
    { n: 13, text: '  public async Task<Order?> GetByIdAsync(…)' },
    { n: 14, text: '  {' },
    { n: 15, text: '−   var conn = _factory.Create();', kind: 'del' },
    { n: 15, text: '+   await using var conn = _factory.Create();', kind: 'add', tag: 'Q2' },
    { n: 16, text: '    await conn.OpenAsync(ct);' },
    { n: 19, text: '    "SELECT … WITH (NOLOCK) …"', kind: 'flag', tag: 'Q3' },
  ] as { n: number; text: string; kind?: 'del' | 'add' | 'flag'; tag?: string }[],
  facts: [
    { label: 'Run 6 · LoadTests, 200 concurrent', value: 'Passed', good: true },
    { label: 'P95 latency', value: '212 ms', mono: true },
    { label: 'Tests overall', value: '41/44', mono: true },
  ] as { label: string; value: string; good?: boolean; mono?: boolean }[],
  followUps: [
    { text: 'Q1 Why you rejected the pool-size step', state: 'done' },
    { text: 'Q2 Line 15 at 10× load', state: 'current' },
    { text: 'Q3 The NOLOCK hint on line 19', state: 'upcoming' },
  ] as { text: string; state: StageState }[],
  agentActivity: 'asking follow-up',
  difficulty: 3,
  difficultyNote: "Raised after your answer to Q1. It adjusts to you; it isn't a score.",
  eyebrow: 'Q2 · CITES YOUR WORK',
  citations: ['L15', 'Run 6'],
  question: 'On line 15 you switched to await using, and run 6 passed at 200 concurrent requests. What breaks first at 2,000?',
  answer:
    "The pool itself, probably. Disposal fixes the leak, but at 2,000 requests the default max of 100 connections queues up. I'd measure wait time before raising it, and look at whether GetLinesAsync can share the connection",
  answerNote: 'Typed and spoken answers are scored the same way.',
};

// ---------- V2 Step 5b · auto-pause ----------
export const autoPause = {
  pausedAt: '31:42',
  integrity: 'paused – candidate out of frame, waiting',
  tag: 'TEST PAUSED',
  title: "We can't see you – the test is paused and will resume when you return",
  body: 'Your timer stopped at 31:42 and your code is saved. Pauses are noted for the reviewer and do not change your scores.',
  note: 'Turning the camera off is allowed. Your choice is recorded.',
};
