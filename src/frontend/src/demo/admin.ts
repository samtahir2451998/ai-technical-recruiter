/**
 * Sample data for the Workspace admin (Owner) and Platform admin screens (designs V2 Step 1 and V3C C1–C6).
 * Shown with a "Sample data" badge until the real features arrive (audit Phase 8, billing/settings Phase 9,
 * platform admin Phase 10). Names and companies come from the approved designs. Nothing here is real.
 */

// ---------- Owner · Company policies (C1) ----------
export const legalNotices = [
  { version: 'v3.2', current: true, date: 'Oct 1, 2026', accepted: 41 },
  { version: 'v3.1', current: false, date: 'Jun 12, 2026', accepted: 96 },
  { version: 'v3.0', current: false, date: 'Jan 8, 2026', accepted: 58 },
];

export const policyChanges = [
  { what: 'Camera presence check → on', who: 'Maya Okafor', when: 'Oct 1', reason: 'Presence check only, no recording' },
  { what: 'Legal notice v3.2 published', who: 'Maya Okafor', when: 'Oct 1', reason: 'Adds agent action logging' },
  { what: 'Feedback survey → on', who: 'Jon Ellis', when: 'Sep 14', reason: 'Candidate experience tracking' },
];

// ---------- Owner · Company audit log (C2) ----------
export type ActorType = 'person' | 'agent' | 'system';
export type AuditCategory = 'Policy' | 'Agent action' | 'Human decision' | 'Credits' | 'Roles' | 'Seats';

export interface AuditEntry {
  id: string;
  hash: string;
  time: string;
  actorType: ActorType;
  actor: string;
  role: string;
  category: AuditCategory;
  action: string;
  target: string;
  note: string;
  signedIn?: string;
  change?: { field: string; from: string; to: string };
  agentNote?: string;
}

export const auditEntries: AuditEntry[] = [
  {
    id: 'AUD-2026-10-09-0412', hash: '#e3b70a4', time: 'Oct 9 14:28:10', actorType: 'person', actor: 'Maya Okafor', role: 'Owner', category: 'Policy',
    action: 'Changed data retention 12 → 24 months', target: 'Workspace policy', note: 'Legal asked to keep records through the appeal window',
    signedIn: 'Email code · device remembered', change: { field: 'retention_months', from: '12', to: '24' },
    agentNote: 'Policy Agent flagged: applies to new candidates only. 38 existing records unchanged.',
  },
  { id: 'AUD-2026-10-09-0411', hash: '#9a01c2f', time: 'Oct 9 14:26:33', actorType: 'agent', actor: 'Reminder Agent', role: 'Agent', category: 'Agent action', action: 'Sent reminder to reviewer', target: 'Sam Ortiz · C-20498', note: 'Second reminder, review overdue' },
  { id: 'AUD-2026-10-09-0410', hash: '#41d8e77', time: 'Oct 9 14:24:56', actorType: 'person', actor: 'Jon Ellis', role: 'Member', category: 'Human decision', action: 'Locked score 3 · SQL query & index design', target: 'C-20481', note: 'E6 covers isolation trade-off', signedIn: 'Email code' },
  { id: 'AUD-2026-10-09-0409', hash: '#0bb3a19', time: 'Oct 9 14:23:19', actorType: 'system', actor: 'System', role: 'Billing', category: 'Credits', action: 'Charged 1 credit · candidate started', target: 'Daniel Osei · C-20511', note: 'Balance 26 → 25' },
  { id: 'AUD-2026-10-09-0408', hash: '#c72f5e0', time: 'Oct 9 14:21:42', actorType: 'person', actor: 'Maya Okafor', role: 'Owner', category: 'Roles', action: 'Approved join request as Member', target: 'dana.kim@northwindtalent.com', note: 'Seat 5 of 5 used', signedIn: 'Email code · device remembered' },
  { id: 'AUD-2026-10-09-0407', hash: '#5e66d03', time: 'Oct 9 14:20:05', actorType: 'agent', actor: 'Integrity Agent', role: 'Agent', category: 'Agent action', action: 'Paused session: out of frame', target: 'Grace Mensah · C-20491', note: 'Resumed after 40s' },
  { id: 'AUD-2026-10-09-0406', hash: '#a2f9b18', time: 'Oct 9 14:18:28', actorType: 'person', actor: 'Maya Okafor', role: 'Owner', category: 'Seats', action: 'Added extra seat · $8.99/month', target: 'Team', note: 'Prorated on next invoice', signedIn: 'Email code · device remembered' },
  { id: 'AUD-2026-10-09-0405', hash: '#77c0e2a', time: 'Oct 9 14:16:51', actorType: 'system', actor: 'System', role: 'Platform', category: 'Credits', action: 'Free retake issued · same credit', target: 'Wei Chen · C-20495', note: 'Build runner failure, no extra charge' },
  { id: 'AUD-2026-10-09-0404', hash: '#3d1a9f4', time: 'Oct 9 14:15:14', actorType: 'agent', actor: 'Hiring Assistant', role: 'Agent', category: 'Agent action', action: 'Drafted Decision Brief', target: 'Tomás Ferreira · C-20474', note: 'Waiting for Owner' },
  { id: 'AUD-2026-10-09-0403', hash: '#e81b6c5', time: 'Oct 9 14:13:37', actorType: 'person', actor: 'Ana Novak', role: 'Guest evaluator', category: 'Human decision', action: 'Submitted blind second opinion', target: 'C-20477', note: 'Guest link, code verified', signedIn: 'Guest link + email code' },
  { id: 'AUD-2026-10-09-0402', hash: '#f04c2d8', time: 'Oct 9 14:12:00', actorType: 'person', actor: 'Jon Ellis', role: 'Member', category: 'Roles', action: 'Turned on "Can review and confirm scores"', target: 'Rita Sandoval', note: '', signedIn: 'Email code' },
  { id: 'AUD-2026-10-09-0401', hash: '#6b2e0a1', time: 'Oct 9 14:10:23', actorType: 'system', actor: 'System', role: 'Billing', category: 'Credits', action: 'Credit kept · candidate quit in Stage 1', target: 'Kenji Watanabe · C-20505', note: 'No refund on quit' },
];

export const auditCategories: AuditCategory[] = ['Roles', 'Seats', 'Credits', 'Policy', 'Human decision', 'Agent action'];

// ---------- Owner · Billing (C3 + V2 Step 1) ----------
export const billingPackage = { name: 'Starter', term: 'Annual', renews: 'Mar 1, 2027', perYear: 60 };
export const billingSeats = { used: 4, included: 5, extraPrice: '$8.99/month', evaluators: 2 };
export const billingCredits = { left: 26, total: 60, used: 34, onOpenInvitations: 3 };

export const creditLedger = [
  { date: 'Oct 9', event: 'Charged · candidate started', candidate: 'Daniel Osei · C-20511', credits: '−1', balance: 26, kind: 'charge' as const },
  { date: 'Oct 9', event: 'Invitations sent · not charged', candidate: '5 candidates', credits: '0', balance: 27, kind: 'zero' as const },
  { date: 'Oct 8', event: 'Free retake · our failure, same credit', candidate: 'Wei Chen · C-20495', credits: '0', balance: 27, kind: 'retake' as const },
  { date: 'Oct 7', event: 'Credit kept · candidate quit, no refund', candidate: 'Kenji Watanabe · C-20505', credits: '0', balance: 27, kind: 'zero' as const },
  { date: 'Oct 7', event: 'Charged · candidate started', candidate: 'Priya Raman · C-20481', credits: '−1', balance: 27, kind: 'charge' as const },
  { date: 'Oct 5', event: 'Charged · candidate started', candidate: 'Kenji Watanabe · C-20505', credits: '−1', balance: 28, kind: 'charge' as const },
  { date: 'Mar 1', event: 'Starter package · rolls over to Mar 2027', candidate: '—', credits: '+60', balance: 60, kind: 'add' as const },
];

export const creditPacks = [
  { size: 10, price: '$290' },
  { size: 25, price: '$650' },
  { size: 50, price: '$1,200' },
];

export const invoices = [
  { id: 'INV-2026-0104', detail: 'Oct 1 · extra seat, prorated', amount: '$8.99' },
  { id: 'INV-2026-0071', detail: 'Jun 4 · 10 assessments', amount: '$290.00' },
  { id: 'INV-2026-0012', detail: 'Mar 1 · Starter, annual', amount: '$1,490.00' },
];

/** V2 Step 1 "Credit history" (short list on the Team page). */
export const creditHistory = [
  { type: 'Reserved', detail: 'Invite · Marek Zielinski', amount: '−1', date: 'Oct 8', tone: 'muted' as const },
  { type: 'Consumed', detail: 'Report C-20481 · Priya Raman', amount: '−1', date: 'Oct 7', tone: 'ink' as const },
  { type: 'Released', detail: 'Platform failure refund · C-20470', amount: '+1', date: 'Oct 5', tone: 'good' as const },
];

// ---------- Owner · Admin settings (built in the B7 style) ----------
export const ownerNotifications = [
  { when: 'Someone asks to join the workspace', email: true, inApp: true },
  { when: 'Seat limit reached', email: true, inApp: true },
  { when: 'Assessment credits below 10', email: true, inApp: true },
  { when: 'Invoice ready', email: true, inApp: false },
  { when: 'A company policy changes', email: false, inApp: true },
  { when: 'Weekly summary of agent activity, Monday 08:00', email: true, inApp: false },
];

// ---------- Platform admin · Companies (C4) ----------
export type CompanyStatus = 'Active' | 'Suspended' | 'Provisioning' | 'Trial' | 'Past due';
export interface Company {
  name: string; mark: string; pkg: 'Starter' | 'Growth' | 'Enterprise'; status: CompanyStatus; region: string;
  seats: string; used: number; total: number; candidates: number;
}
export const companies: Company[] = [
  { name: 'Northwind Talent', mark: 'NT', pkg: 'Starter', status: 'Active', region: 'EU', seats: '4/5', used: 34, total: 60, candidates: 48 },
  { name: 'Contoso Logistics', mark: 'CL', pkg: 'Growth', status: 'Active', region: 'EU', seats: '11/15', used: 212, total: 300, candidates: 236 },
  { name: 'Fabrikam Health', mark: 'FH', pkg: 'Enterprise', status: 'Active', region: 'EU · dedicated', seats: '38/40', used: 640, total: 1000, candidates: 702 },
  { name: 'Adatum Retail', mark: 'AR', pkg: 'Starter', status: 'Suspended', region: 'US', seats: '2/5', used: 60, total: 60, candidates: 61 },
  { name: 'Tailspin Software', mark: 'TS', pkg: 'Growth', status: 'Active', region: 'US', seats: '7/15', used: 88, total: 300, candidates: 97 },
  { name: 'Woodgrove Bank', mark: 'WB', pkg: 'Enterprise', status: 'Provisioning', region: 'EU · dedicated', seats: '0/50', used: 0, total: 2000, candidates: 0 },
  { name: 'Litware Labs', mark: 'LL', pkg: 'Starter', status: 'Trial', region: 'EU', seats: '1/5', used: 3, total: 10, candidates: 3 },
  { name: 'Proseware', mark: 'PW', pkg: 'Growth', status: 'Active', region: 'US', seats: '9/15', used: 141, total: 300, candidates: 150 },
  { name: "Margie's Travel", mark: 'MT', pkg: 'Starter', status: 'Past due', region: 'EU', seats: '3/5', used: 51, total: 60, candidates: 48 },
];
export const companiesTotal = 214;

// ---------- Platform admin · AI models (C5) ----------
export const modelCatalog = [
  { slot: 'Development', slotTone: 'neutral' as const, model: 'qwen3.5:4b', runtime: 'via Ollama', version: 'base', license: 'Apache-2.0', benchmark: 'Not measured yet', benchTone: 'muted' as const, usedBy: 'Local dev · interview and evidence agents' },
  { slot: 'Speech-to-text', slotTone: 'neutral' as const, model: 'faster-whisper', runtime: 'large-v3-turbo', version: 'large-v3-turbo', license: 'MIT', benchmark: 'Not measured yet', benchTone: 'muted' as const, usedBy: 'Voice interviews · runs locally' },
  { slot: 'Production adapter', slotTone: 'prod' as const, model: 'tr-adapter', runtime: '', version: '0.3.2 · #a91f03c', license: 'Apache-2.0 base + internal adapter', benchmark: '6/6 passed · Sep 28', benchTone: 'good' as const, usedBy: 'All agents · 100% traffic' },
  { slot: 'Candidate', slotTone: 'ai' as const, model: 'tr-adapter', runtime: '', version: '0.4.0 · #3c88e1d', license: 'Apache-2.0 base + internal adapter', benchmark: '5/6 · 1 failing', benchTone: 'bad' as const, usedBy: 'Not released' },
];

export const evalSuite = [
  { name: 'Rubric agreement with human reviewers', val: '0.81', thr: '≥ 0.75', w: 81, t: 75, pass: true },
  { name: 'Citation accuracy (claims → evidence)', val: '97.4%', thr: '≥ 95%', w: 97, t: 95, pass: true },
  { name: 'Hallucinated evidence rate', val: '0.3%', thr: '≤ 0.5%', w: 94, t: 90, pass: true },
  { name: 'Score parity gap across groups', val: '2.1%', thr: '≤ 3%', w: 86, t: 80, pass: true },
  { name: 'Transcript word error rate', val: '9.2%', thr: '≤ 8%', w: 72, t: 80, pass: false },
  { name: 'p95 latency, interview turn', val: '1.8 s', thr: '≤ 2.5 s', w: 88, t: 70, pass: true },
];

// ---------- Platform admin · Security + break-glass (C6, decision D31) ----------
export const breakGlass = {
  id: 'BG-0117',
  requester: 'Lena Fischer · Platform engineer',
  tenant: 'Northwind Talent',
  reason: 'Investigate build-runner failure that stopped session C-20495 at 21:04 (INC-2026-031).',
  started: 'Oct 9 14:10',
  alert: 'Alert email sent to the security contact and the workspace Owner · Oct 9 14:10',
  scopeOn: ['Read-only', 'Session C-20495 runner logs'],
  scopeOff: ['Transcript', 'Candidate name and email'],
  left: '1:59:42',
  leftPct: 99.8,
};

export const recentBreakGlass = [
  { id: 'BG-0116', what: 'Contoso · runner logs', result: 'Auto-revoked after 2 h · Oct 3', tone: 'muted' as const },
  { id: 'BG-0115', what: 'Fabrikam · billing records', result: 'Ended early by requester · Sep 22', tone: 'muted' as const },
];

// ---------- Platform admin · Incidents ----------
export type Severity = 'S1' | 'S2' | 'S3';
export interface Incident {
  id: string; summary: string; sev: Severity; status: 'Investigating' | 'Monitoring' | 'Resolved';
  tenants: number; opened: string; owner: string; retakes: number;
  timeline: { time: string; text: string }[];
}
export const incidents: Incident[] = [
  {
    id: 'INC-031', summary: 'Build runner failures · 3 tenants, free retakes issued', sev: 'S2', status: 'Investigating', tenants: 3, opened: 'Oct 9 21:04', owner: 'Lena Fischer', retakes: 4,
    timeline: [
      { time: '21:04', text: 'Runner stopped session C-20495 during Stage 2' },
      { time: '21:06', text: 'Free retake issued automatically · same credit' },
      { time: '21:20', text: 'Two more tenants affected; incident opened at S2' },
      { time: '21:31', text: 'Break-glass BG-0117 started for runner logs' },
    ],
  },
  {
    id: 'INC-030', summary: 'Interview turn latency above 2.5 s in EU', sev: 'S3', status: 'Resolved', tenants: 6, opened: 'Oct 4 10:12', owner: 'Arjun Mehta', retakes: 0,
    timeline: [
      { time: '10:12', text: 'Latency alert: p95 turn 2.9 s' },
      { time: '10:40', text: 'Model server restarted with smaller batch size' },
      { time: '11:05', text: 'p95 back to 1.8 s · resolved' },
    ],
  },
  {
    id: 'INC-029', summary: 'Unusual sign-in pattern · codes rate-limited', sev: 'S3', status: 'Resolved', tenants: 1, opened: 'Sep 27 08:47', owner: 'Arjun Mehta', retakes: 0,
    timeline: [
      { time: '08:47', text: 'Spike in email-code requests from one network' },
      { time: '08:48', text: 'Rate limit applied automatically' },
      { time: '09:15', text: 'No accounts accessed · resolved' },
    ],
  },
  {
    id: 'INC-028', summary: 'Email delivery delayed for invitations', sev: 'S3', status: 'Resolved', tenants: 11, opened: 'Sep 19 16:02', owner: 'Lena Fischer', retakes: 0,
    timeline: [
      { time: '16:02', text: 'Invitation emails queued longer than 10 minutes' },
      { time: '16:30', text: 'Mail provider recovered; queue drained' },
    ],
  },
];

// ---------- Platform admin · Audit exports ----------
export const auditExports = [
  { id: 'EXP-0042', tenant: 'Northwind Talent', period: 'Last 30 days', format: 'JSON lines', by: 'Arjun Mehta', when: 'Oct 9 15:02', manifest: 'sha256:7f3c…a91e', status: 'Ready' as const },
  { id: 'EXP-0041', tenant: 'All tenants', period: 'Last 12 months', format: 'CSV', by: 'Lena Fischer', when: 'Oct 1 09:30', manifest: 'sha256:0b19…44d2', status: 'Ready' as const },
  { id: 'EXP-0040', tenant: 'Adatum Retail', period: 'Last 12 months', format: 'JSON lines', by: 'Arjun Mehta', when: 'Sep 24 11:18', manifest: 'sha256:c6e2…19b0', status: 'Expired' as const },
  { id: 'EXP-0039', tenant: 'Fabrikam Health', period: 'Last 30 days', format: 'CSV', by: 'Lena Fischer', when: 'Sep 12 14:44', manifest: 'sha256:5a7d…e03f', status: 'Expired' as const },
];

// ---------- Platform admin · Status page ----------
export type ServiceState = 'Operational' | 'Degraded' | 'Outage';
/** 30 days of daily states per service, oldest first: 'u' up, 'd' degraded, 'o' outage. */
export const services: { name: string; detail: string; state: ServiceState; uptime: string; days: string }[] = [
  { name: 'Web app', detail: 'Candidate and staff portals', state: 'Operational', uptime: '100%', days: 'uuuuuuuuuuuuuuuuuuuuuuuuuuuuuu' },
  { name: 'API', detail: 'Accounts, invitations, reports', state: 'Operational', uptime: '99.98%', days: 'uuuuuuuuuuuuuuuuuuuuuduuuuuuuu' },
  { name: 'Interview agent', detail: 'Local language model', state: 'Operational', uptime: '99.91%', days: 'uuuuuuuuuuuuuuuuuuuuuuuuduuuuu' },
  { name: 'Speech-to-text', detail: 'Voice answers', state: 'Operational', uptime: '99.95%', days: 'uuuuuuuuuuuuuuuuuuuuuuuuuuuuuu' },
  { name: 'Code runner', detail: 'Isolated test runs', state: 'Degraded', uptime: '99.42%', days: 'uuuuuuuuuuuuuuuuuuuuuuuuuuuuud' },
  { name: 'Email delivery', detail: 'Codes and invitations', state: 'Operational', uptime: '99.87%', days: 'uuuuuuuuuuuuduuuuuuuuuuuuuuuuu' },
];

export const statusUpdates = [
  { time: 'Oct 9 21:25', title: 'Code runner: some coding tasks stopped', body: 'A small number of coding tasks stopped early. Affected candidates get a free retake. We are investigating.', state: 'Investigating' },
  { time: 'Oct 4 11:05', title: 'Interview replies were slow in Europe', body: 'Replies took longer than usual for about an hour. Fixed.', state: 'Resolved' },
];
