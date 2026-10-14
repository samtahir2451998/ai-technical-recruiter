/**
 * Minimal API client. In development Vite proxies /api to the local ASP.NET API (same origin, so the
 * __Host- session cookie works). In production VITE_PUBLIC_API_BASE_URL points at the API on the same site.
 * Cookies are sent with every call; state-changing calls add the anti-forgery header the API requires.
 */
const base = (import.meta.env.VITE_PUBLIC_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fieldErrors: Record<string, string[]> = {},
    /** Machine-readable reason some problems carry, e.g. 'expired' for an invitation link. */
    public readonly reason?: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-AITR-CSRF'] = '1';

  const res = await fetch(base + path, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204 || res.status === 202) return undefined as T;
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : undefined;
  if (!res.ok) {
    const fields = (data?.errors ?? {}) as Record<string, string[]>;
    const first = Object.values(fields)[0]?.[0];
    throw new ApiError(res.status, first ?? data?.detail ?? data?.title ?? 'Something went wrong. Please try again.', fields, data?.reason);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = void>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T = void>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: <T = void>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T = void>(path: string) => request<T>('DELETE', path),
};

export interface MyMembership {
  membershipId: string;
  tenantId: string;
  tenantName: string;
  role: 'Owner' | 'Member' | 'Evaluator';
  canReviewScores: boolean;
  status: 'Invited' | 'Active' | 'Disabled';
}

export interface Me {
  id: string;
  email: string;
  displayName: string | null;
  memberships: MyMembership[];
  joinRequests: { joinRequestId: string; tenantId: string; tenantName: string; status: string; createdAt: string }[];
  domainWorkspace: { tenantId: string; name: string } | null;
}

/** Candidate session (separate cookie, bound to one invitation). */
export interface CandidateNotice {
  key: string;
  version: string;
  title: string;
  text: string;
  kind: 'Required' | 'Choice';
  currentChoice: 'Accepted' | 'Declined' | null;
  answeredOlderVersion: boolean;
}

export interface CandidateMe {
  companyName: string;
  roleTitle: string;
  displayName: string | null;
  email: string;
  invitationStatus: string;
  expiresAt: string;
  onboardingComplete: boolean;
  notices: CandidateNotice[];
}

export interface InvitationPreview {
  companyName: string;
  roleTitle: string;
  expiresAt: string;
  maskedEmail: string;
}

/** Typed interview (Phase 4). Future questions are never sent before their turn. */
export interface AssessmentItem {
  id: string;
  stage: number;
  kind: 'Fixed' | 'Conversation' | 'CodeFollowUp';
  status: 'Generating' | 'Open' | 'Answered' | 'Skipped' | 'TimedOut' | 'NotAssessed';
  question: string | null;
  about: string | null;
  byAgent: boolean;
  answer: string | null;
  draft: string | null;
  draftSavedAt: string | null;
  note: string | null;
  /** Code or SQL: typed even in a voice interview. */
  writtenAnswer: boolean;
  /** Sandbox coding task ("id@version") — answered in the coding screen, not as text. */
  scenario: string | null;
}

export interface Assessment {
  started: boolean;
  canStart: boolean;
  cannotStartReason: string | null;
  state: 'NotStarted' | 'Stage1' | 'Stage2' | 'Stage3' | 'Completed';
  stage: number;
  systemPaused: boolean;
  secondsLeft: number | null;
  stage2Minutes: number;
  currentItemId: string | null;
  items: AssessmentItem[];
  roleTitle: string;
  contentVersion: string;
  candidateName: string | null;
  companyName: string | null;
}

/** Phase 5 coding task (Stage 2). Results come only from the sandbox worker's signed run. */
export interface CodingFile {
  path: string;
  content: string;
  editable: boolean;
}

export interface CodingTest {
  name: string;
  description: string;
  outcome: 'Passed' | 'Failed' | 'NotRun';
}

export interface CodingRun {
  runId: string;
  requestedAt: string;
  final: boolean;
  /** NotAssessed = the test system had a problem; never counted against the candidate. */
  status: 'Queued' | 'Running' | 'Completed' | 'NotAssessed';
  exitReason: string | null;
  summary: string;
  tests: CodingTest[];
  output: string | null;
}

/** P06-02/04: one change the coding agent proposes. Nothing is applied until the candidate approves it. */
export interface AgentStep {
  stepId: string;
  ordinal: number;
  title: string;
  rationale: string;
  path: string;
  proposedContent: string;
  decision: 'Pending' | 'Approved' | 'Rejected' | 'Expired';
  decisionReason: string | null;
}

export interface AgentTurn {
  turnId: string;
  ordinal: number;
  prompt: string;
  status: 'Planned' | 'Refused';
  refusalReason: string | null;
  steps: AgentStep[];
}

export interface AgentView {
  itemId: string;
  /** What the agent may do here: off, propose changes to approve, or comment only. */
  mode: 'off' | 'assisted' | 'review_only';
  turnsUsed: number;
  maxTurns: number;
  turns: AgentTurn[];
}

export interface CodingTask {
  itemId: string;
  scenario: string;
  title: string;
  summary: string;
  instructions: string[];
  language: 'csharp' | 'sql';
  files: CodingFile[];
  savedAt: string | null;
  canEdit: boolean;
  runsUsed: number;
  maxRuns: number;
  runs: CodingRun[];
  /** P06-07: a requirement that arrived partway through the task, or null while the brief is unchanged. */
  addedRequirement: string | null;
}
