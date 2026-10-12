import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Building2, Mail, Users } from 'lucide-react';
import { portalsFor, useSessionState } from '../../auth/session';
import { btn, cardCls, Eyebrow, inputCls, labelCls, shellCls } from '../../components/auth/bits';
import { AgentChip } from '../../components/ui/AgentChip';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { AiSuggest, HumanDecision, PageHeader, SampleBadge } from '../../components/ui/Page';
import { phase, sampleReport, soon } from '../../demo/candidate';
import { api, ApiError, type MyMembership } from '../../lib/api';
import { cn } from '../../lib/cn';
import { JoinRequestPanel, joinBtn, SignedInFrame } from './parts';

/** Where a role lands inside its workspace. */
export function homeFor(m: Pick<MyMembership, 'tenantId' | 'role' | 'canReviewScores'>): string {
  const portals = portalsFor(m);
  if (portals.includes('admin')) return `/org/${m.tenantId}/admin/team`;
  if (portals.includes('recruiter')) return `/org/${m.tenantId}/recruiter/overview`;
  return `/org/${m.tenantId}/evaluator/queue`;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

/** After sign-in: open a workspace, answer invitations, ask to join your company's workspace, or create one. */
export function Welcome() {
  const { me, loading, refresh } = useSessionState();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  if (!me) return <Navigate to="/sign-in" replace />;

  const active = me.memberships.filter((m) => m.status === 'Active');
  const invited = me.memberships.filter((m) => m.status === 'Invited');
  const pending = me.joinRequests[0];

  if (active.length === 1 && invited.length === 0) return <Navigate to={homeFor(active[0]!)} replace />;
  if (active.length === 0 && invited.length === 0 && !pending && !me.domainWorkspace) return <Navigate to="/workspace/new" replace />;

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  if (pending) {
    // A4 with the real request.
    return (
      <SignedInFrame>
        <JoinRequestPanel
          workspace={pending.tenantName}
          domain={me.email.split('@')[1] ?? me.email}
          steps={[
            { text: 'Email confirmed with code', at: when(pending.createdAt), done: true },
            { text: 'Request sent to the Owners', at: when(pending.createdAt), done: true },
            { text: 'Owner approves and picks your role', at: 'Waiting', done: false },
          ]}
          reminder="will remind Owners if there's no reply"
          error={error}
          actions={
            <>
              <button type="button" className={joinBtn.cancel} disabled={busy} onClick={() => void act(() => api.post(`/api/v1/me/join-requests/${pending.joinRequestId}/cancel`))}>
                Cancel request
              </button>
              <Link to="/workspace/new" className="inline-flex h-[38px] items-center px-1 text-sm font-medium text-cyan-700 underline underline-offset-2">
                Create a separate workspace instead
              </Link>
            </>
          }
        />
      </SignedInFrame>
    );
  }

  return (
    <SignedInFrame>
      <div className="mx-auto max-w-5xl">
        <PageHeader eyebrow="Welcome" title={`Hi${me.displayName ? `, ${me.displayName.split(' ')[0]}` : ''}`} intro="Choose where to go." />
        <FormError message={error} />
        <div className="stagger mt-6 grid gap-6 md:grid-cols-2">
          {invited.map((m) => (
            <Card key={m.membershipId} title={`Invitation to ${m.tenantName}`} icon={Mail} meta={m.role}>
              <p className="text-sm text-ink-muted">You were invited as {m.role}. Accept to open the workspace.</p>
              <div className="mt-auto flex gap-3 pt-6">
                <Button disabled={busy} onClick={() => void act(() => api.post(`/api/v1/me/memberships/${m.membershipId}/accept`))}>Accept</Button>
                <Button variant="secondary" disabled={busy} onClick={() => void act(() => api.post(`/api/v1/me/memberships/${m.membershipId}/decline`))}>Decline</Button>
              </div>
            </Card>
          ))}
          {active.map((m) => (
            <Card key={m.membershipId} title={m.tenantName} icon={Building2} meta={m.role}>
              <p className="text-sm text-ink-muted">Your workspace.</p>
              <div className="mt-auto pt-6"><Button onClick={() => navigate(homeFor(m))}>Open</Button></div>
            </Card>
          ))}
          {me.domainWorkspace && (
            <Card title={`Join ${me.domainWorkspace.name}`} icon={Users}>
              <p className="text-sm text-ink-muted">Your email domain already has a workspace. Ask its Owner to let you in. Nobody joins automatically.</p>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-6">
                <Button disabled={busy} onClick={() => void act(() => api.post('/api/v1/me/join-request'))}>Ask to join</Button>
                <Link to="/workspace/new" className="text-sm font-semibold text-cyan-700 underline">Create a separate workspace</Link>
              </div>
            </Card>
          )}
        </div>
      </div>
    </SignedInFrame>
  );
}

/** A3: name the workspace (the creator becomes its Owner); beside it, the "try it yourself" sample report (Phase 8). */
export function CreateWorkspace() {
  const { me, loading, refresh } = useSessionState();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  if (!me) return <Navigate to="/sign-in?next=/workspace/new" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ws = await api.post<{ tenantId: string }>('/api/v1/workspaces', { name });
      await refresh();
      navigate(`/org/${ws.tenantId}/admin/team`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SignedInFrame>
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <form onSubmit={submit} aria-labelledby="cw-h" className={cn(cardCls, 'gap-[18px]')}>
          <h1 id="cw-h" className="m-0 text-2xl font-semibold tracking-[-0.015em]">Set up your workspace</h1>
          <label className={labelCls}>
            Workspace name
            <input required minLength={2} maxLength={200} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Northwind Talent" />
            <span className="text-xs font-normal text-slate-600">Candidates see this name on invitations.</span>
          </label>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 text-[13px] font-medium text-slate-700">Team mode</legend>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border-2 border-primary bg-violet-50 p-3">
              <input type="radio" name="mode" defaultChecked className="mt-0.5 size-4 accent-primary" />
              <span>
                <span className="block text-sm font-semibold">Simple</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-slate-700">Two roles, Owner and Member, plus free Evaluators. Best for most teams.</span>
              </span>
            </label>
            <label className="flex cursor-not-allowed items-start gap-2.5 rounded-lg border border-slate-300 p-3" title={soon('Phase 9')}>
              <input type="radio" name="mode" disabled className="mt-0.5 size-4 accent-primary" />
              <span>
                <span className="block text-sm font-medium">Advanced <span className="text-xs font-normal text-slate-500">· Available in Phase 9</span></span>
                <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">Custom roles and approval chains. You can switch later.</span>
              </span>
            </label>
          </fieldset>
          <FormError message={error} />
          <button type="submit" className={cn(btn.primary, 'mt-auto h-11 w-full text-[15px]')} disabled={busy || name.trim().length < 2}>
            {busy ? 'Creating…' : 'Create workspace'}
          </button>
        </form>

        <section aria-labelledby="try-h" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="try-h" className="m-0 text-xl font-semibold">Try it yourself first</h2>
                <SampleBadge phase={phase.tryIt} />
              </div>
              <p className="mt-1 text-sm text-slate-700">Take the candidate side of the assessment, then see the report your reviewers would get.</p>
            </div>
            <button type="button" className={cn(btn.outline, 'h-11 px-[18px] text-[15px]')} disabled title={soon(phase.tryIt)}>
              Take a 10-minute sample assessment
            </button>
          </div>
          <article aria-label="Sample report preview" className={cn(shellCls, 'flex-1 overflow-hidden')}>
            <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-page px-[18px] py-3">
              <Eyebrow>Sample report · preview</Eyebrow>
              <span className="ml-auto"><AgentChip agent="Hiring Assistant" activity="Decision Brief drafted" state="done" /></span>
            </div>
            <div className="grid grid-cols-3 bg-gradient-to-br from-sidebar to-sidebar-2 text-white">
              {sampleReport.facts.map((f, i) => (
                <div key={f.label} className={cn('min-w-0 px-[18px] py-3', i < 2 && 'border-r border-indigo-700')}>
                  <div className="text-xs text-slate-300">{f.label}</div>
                  <div className={cn(f.mono ? 'mt-[3px] truncate font-mono text-sm font-medium' : 'font-display text-lg font-bold', f.good && 'text-emerald-300')}>{f.value}</div>
                </div>
              ))}
            </div>
            <div className="grid gap-3.5 px-[18px] py-4 sm:grid-cols-2">
              <AiSuggest label="AI suggests · competencies">
                <div className="flex flex-col gap-2.5">
                  {sampleReport.competencies.map((c) =>
                    c.score ? (
                      <div key={c.name} className="flex items-baseline justify-between gap-2 text-[13px] leading-snug">
                        <span className="min-w-0">{c.name}</span>
                        <span className="font-mono font-semibold">{c.score}</span>
                      </div>
                    ) : (
                      <div key={c.name} className="-mx-1.5 flex justify-between gap-2 rounded px-1.5 py-1 text-[13px] [background:repeating-linear-gradient(135deg,#fff_0_7px,#F1F5F9_7px_14px)]">
                        <span>{c.name}</span>
                        <span className="font-mono text-[11px] font-semibold">NOT ASSESSED</span>
                      </div>
                    ),
                  )}
                </div>
              </AiSuggest>
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-1 rounded-lg border border-slate-200 p-3">
                  <Eyebrow tone="link">Evidence · {sampleReport.evidence.at}</Eyebrow>
                  <span className="text-[13px] leading-snug">{sampleReport.evidence.quote}</span>
                </div>
                <HumanDecision status="pending" />
              </div>
            </div>
            <p className="m-0 px-[18px] pb-4 text-xs text-slate-600">Sample assessments are free and don't use credits.</p>
          </article>
        </section>
      </div>
    </SignedInFrame>
  );
}
