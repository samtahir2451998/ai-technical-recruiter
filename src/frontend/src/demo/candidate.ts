/**
 * Sample data for the sign-in, candidate and guest screens (design V3A A1–A12 and V2 Step 4).
 * Shown with a "Sample data" badge, and actions stay disabled, until the phase that connects them:
 * try-it-yourself, candidate status/profile and support Phase 8, guest review Phase 7, join-request
 * management Phase 9, data export/correction/deletion Phase 10. Names come from the approved designs. Nothing here is real.
 */

export const phase = { tryIt: 'Phase 8', status: 'Phase 8', profile: 'Phase 8', guest: 'Phase 7', joinRequest: 'Phase 9', privacy: 'Phase 10' } as const;
export const soon = (p: string) => `Available in ${p}`;

// ---------- A1/A2 · agents shown on the sign-up / sign-in panel (illustration of what agents do) ----------
export const authAgents = [
  { agent: 'Blueprint Agent', text: 'ready to draft your first role', tone: 'working' as const },
  { agent: 'Interview Agent', text: 'waiting for your first candidate', tone: 'waiting' as const },
  { agent: 'Hiring Assistant', text: 'drafts Decision Briefs for you to confirm', tone: 'idle' as const },
];

// ---------- A3 · sample report preview ("Try it yourself first") ----------
export const sampleReport = {
  facts: [
    { label: 'Tests', value: '11/12' },
    { label: 'Build', value: 'OK', good: true },
    { label: 'Artifact', value: '#2b81e0c', mono: true },
  ],
  competencies: [
    { name: 'Diagnosing incidents', score: '3 ±0.5' },
    { name: 'SQL query & index', score: '2 ±1.0' },
    { name: 'Concurrency & locking', score: null },
  ],
  evidence: { at: '00:04:12', quote: '"Only fails under load, so I\'d check the pool first."' },
};

// ---------- A4 · join request (sample when there is no real pending request) ----------
export const sampleJoin = {
  email: 'dana.kim@northwindtalent.com',
  domain: 'northwindtalent.com',
  workspace: 'Northwind Talent',
  steps: [
    { text: 'Email confirmed with code', at: 'Oct 9, 13:02', done: true },
    { text: 'Request sent to 2 Owners', at: 'Oct 9, 13:02', done: true },
    { text: 'Owner approves and picks your role', at: 'Waiting', done: false },
  ],
  reminder: "will remind Owners tomorrow at 09:00 if there's no reply",
};

// ---------- A8 · status after completion ----------
export const statusTimeline = [
  { text: 'You submitted your work', at: 'Oct 7', state: 'done' as const },
  { text: 'Agents linked your code, tests and answers to the rubric', at: 'Oct 7', state: 'done' as const },
  { text: 'A person reviews and confirms every score', note: 'No decision is made by AI alone.', at: 'In progress', state: 'current' as const },
  { text: '{company} decides', at: '', state: 'todo' as const },
  { text: 'You hear back by email', at: 'By Oct 21', state: 'todo' as const },
];
export const resultsPolicy = "you'll get the outcome within 10 business days. Scores and the evidence summary are shared on request.";
export const supportTopics = ['Technical problem during the assessment', 'Question about results', 'Accommodation', 'Something else'];

// ---------- A9 · privacy ----------
export const myData = [
  { what: 'Interview transcript', meta: 'Stages 1 and 3 · 214 lines', view: true },
  { what: 'Code and test runs', meta: 'Artifact #9f3ca71e · 6 runs', view: true },
  { what: 'Agent action log', meta: '4 coding agent steps you approved or rejected', view: true },
  { what: 'Scores', meta: "Shared according to the company's results policy", view: false },
];
export const transcriptSample = [
  { at: '00:16:08', text: "It only fails under load, so I'd look at the connection pool before the query plan." },
];
export const transcriptFix = { at: '00:24:10', heard: 'Read committed snap shop would avoid the blocking.', fixed: 'Read-committed snapshot would avoid the blocking.' };

// ---------- A10 · profile ----------
export const sampleResume = { file: 'priya-raman-cv.pdf', meta: '182 KB · uploaded Oct 6, 2026', topics: 6 };

// ---------- A11 · guest reviewer ----------
export const guest = {
  workspace: 'Northwind Talent',
  email: 'ana.novak@contoso-eng.com',
  candidate: 'C-20481',
  competency: 'SQL query & index design',
  expiresInSeconds: 6 * 86400 + 23 * 3600 + 59 * 60 + 42,
  facts: [
    { label: 'Tests', value: '41/44' },
    { label: 'Build', value: 'OK', good: true },
    { label: 'Artifact', value: 'sha256:9f3c…a71e', mono: true },
  ],
  evidence: [
    { id: 'E3', kind: 'CODE · #c71b02', text: '004_add_index.sql +6', mono: true },
    { id: 'E6', kind: 'QUOTE · 00:24:10', text: '"Read-committed snapshot would avoid the blocking without NOLOCK."', mono: false },
    { id: 'E8', kind: 'TEST · RUN 6', text: 'SqlPlanTests.UsesIndexSeek · passed', mono: true },
  ],
  log: [
    { t: '13:02:10', e: 'Opened link · email code verified' },
    { t: '13:02:41', e: 'Viewed evidence E3 · code diff' },
    { t: '13:04:05', e: 'Viewed evidence E6 · transcript 00:24:10' },
    { t: '13:05:30', e: 'Viewed evidence E8 · test run 6' },
  ],
  reason: 'E6 shows they understand the isolation trade-off. Index in E3 matches the access pattern; E8 confirms the seek.',
};
