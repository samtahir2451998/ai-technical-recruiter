/**
 * Sample data for recruiter screens whose features have no API yet (designs V3B B1–B10, V2 Steps 2, 3, 9).
 * Fictional people and company (Northwind Talent). Replaced by real data in the phase each screen names.
 * Never mixed with real candidate records.
 */

export type AgentState = 'working' | 'waiting' | 'done';

// ---------- B1 Overview ----------
export const overviewKpis = { needDecision: 4, agentActions: 212, openRoles: 3, credits: 26, creditsTotal: 60 };

export interface DecisionItem {
  title: string;
  detail?: string;
  aiSuggests?: string;
  action: string;
  primary?: boolean;
  /** Path under the recruiter portal, or undefined when the action is not built yet. */
  to?: string;
}

export const needsDecision: DecisionItem[] = [
  { title: 'Decision Brief · Tomás Ferreira, C-20474', aiSuggests: 'Advance · 3.4 ±0.3', action: 'Open brief', primary: true, to: 'briefs/c-20474' },
  { title: 'Reviewer and AI disagree · Hannah Lee, C-20477', detail: 'SQL query & index design: AI 1, reviewer 3. Assign a blind second opinion.', action: 'Assign reviewer', to: 'reviews' },
  { title: 'Accommodation request · Lucía Méndez, C-20509', detail: '+25% time and typed answers. Never shown to reviewers.', action: 'Review request' },
  { title: 'Blueprint v4 ready · Senior .NET Engineer — Payments', detail: 'Blueprint Agent proposed 3 changes. Publishing needs your approval.', action: 'Review changes', to: 'jobs/senior-net-payments' },
];

export const agentFeed: { time: string; agent: string; text: string; state: AgentState }[] = [
  { time: '14:26', agent: 'Interview Agent', text: 'Asked a follow-up citing line 15 · Marek Zielinski', state: 'working' },
  { time: '14:23', agent: 'Evidence Agent', text: 'Linked 14 evidence items to the rubric for Priya Raman', state: 'done' },
  { time: '14:20', agent: 'Blueprint Agent', text: 'Proposed v4 for Senior .NET Engineer — Payments', state: 'done' },
  { time: '14:17', agent: 'Hiring Assistant', text: 'Drafted Decision Brief for Tomás Ferreira', state: 'done' },
  { time: '14:14', agent: 'Reminder Agent', text: 'Reminded Kenji Watanabe, day 5 of 7', state: 'done' },
  { time: '14:11', agent: 'Integrity Agent', text: 'Paused Grace Mensah: out of frame. Resumed after 40s.', state: 'waiting' },
  { time: '14:08', agent: 'Interview Agent', text: 'Finished Stage 1 with Marek Zielinski · 3 claims captured', state: 'working' },
];

// ---------- B2 Jobs ----------
export interface Job {
  id: string;
  title: string;
  owner: string;
  opened: string;
  status: 'Live' | 'Draft' | 'Closed';
  blueprint?: string;
  proposal?: string;
  drafting?: string;
  /** Invited / Assessing / With reviewer / Decision */
  steps?: [number, number, number, number];
  barWidth?: string;
  summary?: string;
  inFlow?: number;
  withReviewer?: number;
  deadline?: string;
}

export const jobs: Job[] = [
  { id: 'senior-net-payments', title: 'Senior .NET Engineer — Payments', owner: 'Maya Okafor', opened: 'opened Sep 12', status: 'Live', blueprint: 'v3 · #e81b4d2', proposal: 'v4 proposed by Blueprint Agent', steps: [3, 2, 2, 2], barWidth: '100%', inFlow: 9, withReviewer: 2, deadline: 'Oct 31' },
  { id: 'data-platform-sql', title: 'Data Platform Engineer — SQL', owner: 'Jon Ellis', opened: 'opened Sep 30', status: 'Live', blueprint: 'v1 · #31aa7c0', steps: [2, 1, 1, 1], barWidth: '62%', inFlow: 5, withReviewer: 1, deadline: 'Nov 14' },
  { id: 'net-platform-lead', title: '.NET Platform Lead', owner: 'Maya Okafor', opened: 'opened Oct 6', status: 'Live', blueprint: 'v1 · #0be4d19', steps: [3, 0, 0, 0], barWidth: '30%', inFlow: 3, withReviewer: 0, deadline: 'Nov 28' },
  { id: 'backend-integrations', title: 'Backend Engineer — Integrations', owner: 'Rita Sandoval', opened: 'created Oct 8', status: 'Draft', drafting: 'drafting v1', summary: 'No candidates yet' },
  { id: 'senior-sql-developer', title: 'Senior SQL Developer', owner: '', opened: 'Closed Sep 1 · 1 hire', status: 'Closed', blueprint: 'v2 · #8d1f6a3', summary: '14 assessed · 1 hired' },
];

// ---------- V2 Step 2 Role blueprint ----------
export const jobDescription =
  "We're hiring a senior engineer to own the Payments API (.NET 8, ASP.NET Core) and its SQL Server data layer. You'll lead incident response, tune T-SQL under load, and mentor two engineers. Experience with deploy pipelines is a plus.";

export interface Proposal { kind: 'Competency' | 'Scenario pack' | 'Rubric'; name: string; from?: string; note?: string; details?: string; target: string }

export const pendingProposals: Proposal[] = [
  { kind: 'Competency', name: 'Concurrency & locking (SQL Server)', from: '"SQL Server data layer"', target: 'target 2' },
  { kind: 'Scenario pack', name: '.NET/SQL incident: API returns 500 under load', details: 'pack v2.4 · #7c1e9a0', target: '5 of 6 skills' },
  { kind: 'Rubric', name: '.NET/SQL Senior rubric r6', details: 'r5 → r6 · #b4d02f1', note: 'Adds an anchor for isolation-level trade-offs. 0–4 scale unchanged.', target: '0–4 scale' },
];

export const acceptedProposals = [
  { name: 'Diagnosing production incidents', from: '"lead incident response"', target: 'target 3' },
  { name: 'Async & resource management in .NET', from: '".NET 8, ASP.NET Core"', target: 'target 3' },
  { name: 'SQL query & index design', from: '"tune T-SQL under load"', target: 'target 3' },
  { name: 'Communicating trade-offs', from: '"mentor two engineers"', target: 'target 3' },
];

export const rejectedProposals = [{ name: 'Deploy pipeline operations', from: '"deploy pipelines"', target: 'weak match' }];

// ---------- B3 sample columns (real list comes from the API) ----------
// (No sample candidates are mixed into the real invitation list.)

// ---------- B4 Invite: agent-drafted email preview (Phase 9) ----------
export const invitationEmailDraft = `Hi {first name},

Thanks for your interest in the Senior .NET Engineer role on our Payments team at Northwind Talent.

The next step is a practical assessment, about 78 minutes in total. You'll talk with an AI interviewer about your experience, then fix a real bug in a small .NET and SQL Server project. A person reviews every score before any decision is made.

You have 7 days, until Oct 16, and you can take breaks between stages. If you need more time, captions or typed answers, just let us know.

Best,
Maya Okafor`;

// ---------- B5 Sessions ----------
export type Integrity = 'ok' | 'paused' | 'declined' | 'off';
export interface Session {
  name: string; id: string; job: string; stage: 0 | 1 | 2; stageLabel: string; elapsed: string;
  status: 'Live' | 'Paused' | 'Stopped'; integrity: Integrity; now: string; retake?: string; accommodation?: string;
}

export const sessions: Session[] = [
  { name: 'Marek Zielinski', id: 'C-20488', job: 'Sr .NET — Payments', stage: 2, stageLabel: 'Stage 2 · .NET/SQL incident', elapsed: '34:12', status: 'Live', integrity: 'ok', now: 'Coding Agent: waiting for step 3 approval' },
  { name: 'Grace Mensah', id: 'C-20491', job: 'Data Platform — SQL', stage: 2, stageLabel: 'Stage 2 · SQL tuning', elapsed: '31:00', status: 'Paused', integrity: 'paused', now: 'Timer paused for 00:40' },
  { name: 'Lucía Méndez', id: 'C-20509', job: 'Sr .NET — Payments', stage: 1, stageLabel: 'Stage 1 · Introduction', elapsed: '06:52', status: 'Live', integrity: 'declined', now: 'Interview Agent: asking follow-up', accommodation: '+25% time' },
  { name: 'Daniel Osei', id: 'C-20511', job: 'Sr .NET — Payments', stage: 0, stageLabel: 'Onboarding · device check', elapsed: '01:35', status: 'Live', integrity: 'ok', now: 'Onboarding: mic check passed' },
  { name: 'Wei Chen', id: 'C-20495', job: 'Data Platform — SQL', stage: 2, stageLabel: 'Stage 2 · stopped at 21:04', elapsed: '21:04', status: 'Stopped', integrity: 'off', now: 'Build runner failed on our side', retake: 'Free retake issued · same credit, no extra charge' },
];

// ---------- B6 Reviews ----------
export const reviewKpis = { open: 4, blind: 1, disagreements: 2, overdue: 1 };

export interface ReviewRow {
  id: string; type: 'Review' | 'Blind 2nd opinion' | 'Disagreement'; candidate: string; candidateId: string; topic?: string;
  evaluator: string; evaluatorNote?: string; aiScore?: string; progress?: { label: string; pct: number }; progressText?: string;
  due: string; dueNote?: string; overdue?: boolean; action: 'Reassign' | 'Open' | 'Resolve';
}

export const reviewRows: ReviewRow[] = [
  { id: 'r-samuel-park', type: 'Review', candidate: 'Samuel Park', candidateId: 'C-20498', evaluator: 'Sam Ortiz', evaluatorNote: '· free', progress: { label: '0/6', pct: 0 }, due: 'Oct 9 · overdue', dueNote: '2 reminders sent', overdue: true, action: 'Reassign' },
  { id: 'r-priya-raman', type: 'Review', candidate: 'Priya Raman', candidateId: 'C-20481', evaluator: 'Jon Ellis', progress: { label: '4/6', pct: 66 }, due: 'Oct 10', dueNote: 'Reminder sent 09:00', action: 'Open' },
  { id: 'r-hannah-lee-blind', type: 'Blind 2nd opinion', candidate: 'Hannah Lee', candidateId: 'C-20477', topic: 'SQL query & index', evaluator: 'Ana Novak', evaluatorNote: '· guest, link 6d left', progress: { label: 'Evidence 2/3 opened', pct: 66 }, due: 'Oct 11', action: 'Open' },
  { id: 'r-hannah-lee-sql', type: 'Disagreement', candidate: 'Hannah Lee', candidateId: 'C-20477', topic: 'SQL query & index', evaluator: 'Jon Ellis 3', aiScore: 'AI 1', progressText: 'Waiting for blind 2nd opinion', due: 'Oct 11', action: 'Open' },
  { id: 'r-tomas-ferreira-tradeoffs', type: 'Disagreement', candidate: 'Tomás Ferreira', candidateId: 'C-20474', topic: 'Communicating trade-offs', evaluator: 'Jon Ellis 2 vs Sam Ortiz 3', progressText: 'Needs an Owner to break the tie', due: 'Oct 12', action: 'Resolve' },
];

export const reminderLog = [
  { time: '09:00', who: 'Jon Ellis', text: ['Reminded ', ': Priya Raman due tomorrow'] },
  { time: '09:00', who: 'Sam Ortiz', text: ['Reminded ', ', 2nd time: Samuel Park overdue'] },
  { time: '08:30', who: 'Maya Okafor', text: ['Told ', ' a tie-break is needed for Tomás Ferreira'] },
  { time: 'Yest.', who: 'Ana Novak', text: ['Sent guest link to ', ', expires in 7 days'] },
] as const;

// ---------- B10 Adjudication ----------
export interface Adjudication {
  competency: string; candidateId: string; revealed: string; difference: string;
  a: { reviewer: string; score: number; quote: string; cites: string[]; locked: string };
  b: { reviewer: string; score: number; quote: string; cites: string[]; onlyHere?: string; locked: string };
  ai: { score: number; band: number };
  reasonDraft: string;
}

export const adjudication: Adjudication = {
  competency: 'Communicating trade-offs',
  candidateId: 'C-20474',
  revealed: 'Oct 9, 11:02',
  difference: 'Difference 1.0 · threshold 0.5',
  a: { reviewer: 'Jon Ellis', score: 2, quote: "Explained the NOLOCK choice but only when asked. Didn't weigh alternatives on their own.", cites: ['E6', 'E9'], locked: 'Evidence opened 3/3 · locked Oct 8, 17:40' },
  b: { reviewer: 'Sam Ortiz', score: 3, quote: 'Explained the pool-size trade-off unprompted at 00:33:10 and named a measurable alternative.', cites: ['E6'], onlyHere: 'E11', locked: 'Evidence opened 3/3 · locked Oct 9, 10:48' },
  ai: { score: 2.5, band: 0.5 },
  reasonDraft: "E11 at 00:33:10 shows an unprompted trade-off. A didn't cite it.",
};

// ---------- B7 Settings ----------
export const notificationPrefs = [
  { when: 'A Decision Brief is ready', key: 'Decision Brief ready', email: true, app: true },
  { when: 'Reviewers disagree', key: 'reviewers disagree', email: true, app: true },
  { when: 'Integrity Agent pauses a session', key: 'session paused', email: false, app: true },
  { when: 'Platform failure and free retake', key: 'platform failure', email: true, app: true },
  { when: 'Daily digest of agent activity, 08:00', key: 'daily digest', email: true, app: false },
];

export const emailTemplates: { name: string; approved?: string; draft?: 'waiting' | 'drafting'; note?: string }[] = [
  { name: 'Invitation', approved: 'Approved by Maya Okafor · Oct 3' },
  { name: 'Reminder · day 3', approved: 'Approved by Maya Okafor · Oct 3' },
  { name: 'Reminder · day 6', approved: 'Approved by Jon Ellis · Oct 4' },
  { name: 'Link expired · new link sent', draft: 'waiting', note: 'Drafted by Outreach Agent · waiting for approval' },
  { name: 'Results released', draft: 'drafting', note: "Follows each job's results policy" },
];

// ---------- V2 Step 3 Flow board ----------
export interface FlowCard {
  name: string; id: string; holder: string; time: string; reminder?: string;
  agent?: { state: AgentState; name: string; text: string };
  rating?: string; suggest?: string; human?: string; brief?: string;
}

export const flowColumns: { title: 'Invited' | 'Assessing' | 'With reviewer' | 'Decision'; cards: FlowCard[] }[] = [
  { title: 'Invited', cards: [
    { name: 'Aisha Bello', id: 'C-20502', holder: 'Candidate', time: '2d 4h', reminder: 'Auto-reminder sent Oct 8' },
    { name: 'Kenji Watanabe', id: 'C-20505', holder: 'Candidate', time: '5d 1h', reminder: '2nd auto-reminder sent today' },
    { name: 'Lucía Méndez', id: 'C-20509', holder: 'Candidate', time: '6h' },
  ] },
  { title: 'Assessing', cards: [
    { name: 'Marek Zielinski', id: 'C-20488', holder: 'Interview Agent', time: '34m', agent: { state: 'working', name: 'Interview Agent', text: 'asking follow-up' } },
    { name: 'Grace Mensah', id: 'C-20491', holder: 'Integrity Agent', time: '41m', agent: { state: 'waiting', name: 'Integrity Agent', text: 'paused – candidate out of frame, waiting' } },
  ] },
  { title: 'With reviewer', cards: [
    { name: 'Priya Raman', id: 'C-20481', holder: 'Jon Ellis', time: '1d 2h', reminder: 'Auto-reminder sent to reviewer today', rating: '3.2 ±0.4', suggest: 'Advance' },
    { name: 'Hannah Lee', id: 'C-20477', holder: 'Ana Novak (2nd)', time: '5h', rating: '2.1 ±0.8', suggest: 'Hold' },
  ] },
  { title: 'Decision', cards: [
    { name: 'Tomás Ferreira', id: 'C-20474', holder: 'Maya Okafor', time: '3h', agent: { state: 'done', name: 'Hiring Assistant', text: 'Decision Brief drafted' }, rating: '3.4 ±0.3', suggest: 'Advance', brief: 'c-20474' },
    { name: 'Oluwaseun Ade', id: 'C-20466', holder: 'Closed', time: '—', rating: '3.0 ±0.5', suggest: 'Advance', human: 'Advanced · M. Okafor' },
  ] },
];

export const flowActivity: { agent: string; text: string; state: AgentState; rel: string; needs?: string }[] = [
  { agent: 'Interview Agent', text: 'Asked a follow-up on connection pool sizing · C‑20488', state: 'working', rel: 'just now' },
  { agent: 'Integrity Agent', text: 'Paused C‑20491: candidate out of frame. Waiting for return.', state: 'waiting', rel: '4 min ago' },
  { agent: 'Hiring Assistant', text: 'Drafted Decision Brief for C‑20474', state: 'done', rel: '22 min ago', needs: 'c-20474' },
  { agent: 'Reminder Agent', text: 'Reminded Kenji Watanabe, day 5 of 7', state: 'done', rel: '1 h ago' },
  { agent: 'Hiring Assistant', text: 'Requested blind second opinion for C‑20477: reviewer and AI 1.5 apart', state: 'done', rel: '2 h ago' },
  { agent: 'Reminder Agent', text: 'Reminded Jon Ellis: review open for 1 day', state: 'done', rel: '5 h ago' },
];

// ---------- V2 Step 9 Signal health ----------
export const signalKpis = [
  { label: 'Completion rate', value: '73%', hint: '108 of 148 invited' },
  { label: 'Median time to review', value: '1.4d', hint: 'submitted → all scores locked' },
  { label: 'Reviewer agreement', value: '0.78', hint: 'blind second opinions, within ±0.5' },
  { label: 'NOT ASSESSED rate', value: '6%', hint: 'mostly Concurrency & locking' },
];

export const dropOff = [
  ['Invited', 148], ['Consent + onboarding', 131], ['Stage 1 · Claims', 126], ['Stage 2 · Incident', 112], ['Stage 3 · Follow-up', 109], ['Submitted', 108],
].map(([label, n]) => ({ label: label as string, n: n as number, pct: Math.round(((n as number) / 148) * 100) }));

export const agentWeek = [
  ['Mon', 118, 310], ['Tue', 142, 365], ['Wed', 131, 340], ['Thu', 160, 410], ['Fri', 149, 388], ['Sat', 38, 95], ['Sun', 22, 60],
].map(([day, actions, minutes]) => ({ day: day as string, actions: actions as number, minutes: minutes as number }));
