import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Building2, Check, Clock, Mail, Users } from 'lucide-react';
import { portalsFor, useSessionState } from '../../auth/session';
import { Logo } from '../../components/layout/Logo';
import { AgentChip } from '../../components/ui/AgentChip';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field, FormError, TextInput } from '../../components/ui/Field';
import { api, ApiError, type MyMembership } from '../../lib/api';

function Frame({ step, children }: { step: string; children: ReactNode }) {
  const { me, signOut } = useSessionState();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center gap-3 border-b border-line bg-surface px-8">
        <Logo />
        <span className="rounded-md bg-sidebar px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-white">{step}</span>
        {me && (
          <div className="ml-auto flex items-center gap-4 text-sm">
            <span className="text-ink-muted">{me.email}</span>
            <button className="font-semibold text-primary" onClick={() => void signOut().then(() => navigate('/sign-in'))}>Sign out</button>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-5xl px-8 py-12">{children}</main>
    </div>
  );
}

/** Where a role lands inside its workspace. */
export function homeFor(m: Pick<MyMembership, 'tenantId' | 'role' | 'canReviewScores'>): string {
  const portals = portalsFor(m);
  if (portals.includes('admin')) return `/org/${m.tenantId}/admin/team`;
  if (portals.includes('recruiter')) return `/org/${m.tenantId}/recruiter/overview`;
  return `/org/${m.tenantId}/evaluator/queue`;
}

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
    return (
      <Frame step="Step A4 – New teammate">
        <div className="mx-auto max-w-xl">
          <Card title={`Request sent to ${pending.tenantName}`} icon={Clock}>
            <span className="mb-4 inline-flex w-fit rounded-md border border-waiting/50 bg-waiting/10 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-amber-700">Waiting for owner approval</span>
            <p className="text-sm text-ink-muted">Your email domain already has a workspace. People can't join automatically, so an Owner needs to approve you.</p>
            <ul className="my-5 divide-y divide-line text-sm">
              <li className="flex items-center gap-3 py-2"><Check size={16} className="text-success" /> Email confirmed with code</li>
              <li className="flex items-center gap-3 py-2"><Check size={16} className="text-success" /> Request sent to the Owners</li>
              <li className="flex items-center gap-3 py-2 font-semibold"><Clock size={16} className="text-waiting" /> Owner approves and picks your role</li>
            </ul>
            <AgentChip agent="Reminder Agent" activity="will remind Owners if there's no reply" state="working" />
            <p className="mt-4 text-sm text-ink-muted">We'll email you when you're approved. You can close this page.</p>
            <FormError message={error} />
            <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-line pt-5">
              <Button variant="secondary" disabled={busy} onClick={() => void act(() => api.post(`/api/v1/me/join-requests/${pending.joinRequestId}/cancel`))}>Cancel request</Button>
              <Link to="/workspace/new" className="text-sm font-semibold text-primary underline">Create a separate workspace instead</Link>
            </div>
          </Card>
        </div>
      </Frame>
    );
  }

  return (
    <Frame step="Welcome">
      <h1 className="text-3xl font-bold">Hi{me.displayName ? `, ${me.displayName.split(' ')[0]}` : ''}</h1>
      <p className="mt-2 text-ink-muted">Choose where to go.</p>
      <FormError message={error} />
      <div className="stagger mt-8 grid gap-6 md:grid-cols-2">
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
              <Link to="/workspace/new" className="text-sm font-semibold text-primary underline">Create a separate workspace</Link>
            </div>
          </Card>
        )}
      </div>
    </Frame>
  );
}

/** A3: name the workspace; the creator becomes its Owner. */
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
    <Frame step="Step A3 – Owner">
      <div className="grid gap-8 md:grid-cols-2">
        <Card title="Set up your workspace" icon={Building2}>
          <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
            <Field label="Workspace name" hint="Candidates see this name on invitations.">
              <TextInput required minLength={2} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} placeholder="Northwind Talent" />
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Team mode</legend>
              <div className="rounded-xl border-2 border-primary bg-primary/5 p-4">
                <p className="font-semibold">Simple</p>
                <p className="text-sm text-ink-muted">Owner and Member, plus free Evaluators. Best for most teams.</p>
              </div>
              <div className="mt-2 rounded-xl border border-line p-4 opacity-60">
                <p className="font-semibold">Advanced <span className="text-xs font-normal">(coming later)</span></p>
                <p className="text-sm text-ink-muted">Custom roles and approval chains.</p>
              </div>
            </fieldset>
            <FormError message={error} />
            <Button type="submit" className="mt-auto h-11" disabled={busy || name.trim().length < 2}>{busy ? 'Creating…' : 'Create workspace'}</Button>
          </form>
        </Card>
        <Card ai title="What happens next" icon={Users}>
          <ol className="space-y-4 text-sm">
            <li><strong>1. Invite your team.</strong> Members use a paid seat; Evaluators are free.</li>
            <li><strong>2. Draft a Role Blueprint.</strong> An agent proposes skills and a scenario from your job description; you accept or reject each.</li>
            <li><strong>3. Invite candidates.</strong> Agents run the assessment; a person confirms every decision.</li>
          </ol>
          <p className="mt-auto pt-6 text-xs text-ink-muted">Steps 2 and 3 arrive in later releases.</p>
        </Card>
      </div>
    </Frame>
  );
}
