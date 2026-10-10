import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { CalendarClock, Users } from 'lucide-react';
import { Field, FormError, Select, TextInput } from '../../components/ui/Field';
import { PageHeader, SampleBadge } from '../../components/ui/Page';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { invitationEmailDraft } from '../../demo/recruiter';
import { AgentPill, LaterButton, Panel, PanelHead, btn, useRecruiterBase } from './kit';

const tabs = [
  { label: 'One candidate', phase: undefined },
  { label: 'Paste emails', phase: 'Phase 8' },
  { label: 'Upload CSV', phase: 'Phase 8' },
] as const;

/**
 * B4 Recruiter · Invite candidates (P02-06, real): invite one candidate by email with a private link.
 * Bulk paste, CSV upload, auto-reminders and agent-drafted emails are shown but arrive later (Phase 8/9).
 * Inviting is free; a credit is used only when the candidate starts.
 */
export function InviteCandidates() {
  const { tenantId = '' } = useParams();
  const portal = useRecruiterBase();
  const base = `/api/v1/tenants/${tenantId}/candidate-invitations`;
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [days, setDays] = useState('14');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState<string | null>(null);

  async function invite(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      try {
        await api.post(base, { email, displayName: name || null, roleTitle: role, expiresInDays: Number(days) });
      } catch (err) {
        if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
        throw err;
      }
      setEmail('');
      setName('');
      setNotice(`Invitation emailed to ${email}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={invite} noValidate>
      <nav aria-label="Breadcrumb" className="mb-1 text-[13px] text-ink-muted">
        <Link to={`${portal}/candidates`} className="text-cyan-700 hover:underline">Candidates</Link> / Invite
      </nav>
      <PageHeader
        eyebrow="Hiring"
        title="Invite candidates"
        intro="Each candidate gets a private link and proves their email with a one-time code. Nothing is sent until you press Send."
        actions={
          <>
            <Link to={`${portal}/candidates`} className={cn(btn('link'), 'h-[38px]!')}>Cancel</Link>
            <button type="submit" disabled={busy} className={cn(btn('primary'), 'h-[38px]! px-[18px]!')}>
              {busy ? 'Sending…' : 'Send invitation'}
            </button>
          </>
        }
      />

      <div className="mb-4 space-y-3 empty:hidden">
        <FormError message={error} />
        {notice && (
          <p role="status" className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-emerald-700">
            {notice} <Link to={`${portal}/candidates`} className="font-medium underline">See all candidates</Link>
          </p>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel aria-labelledby="who-h" className="flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <PanelHead id="who-h" icon={Users} tone="aqua" title="Who" className="min-w-[8rem] flex-1" />
              <div role="tablist" aria-label="Add candidates by" className="flex h-8 overflow-hidden rounded-md border border-slate-300">
                {tabs.map((t, i) => (
                  <button
                    key={t.label}
                    type="button"
                    role="tab"
                    aria-selected={i === 0}
                    disabled={!!t.phase}
                    title={t.phase ? `Available in ${t.phase}` : undefined}
                    className={cn('whitespace-nowrap px-3 text-[13px] disabled:cursor-not-allowed disabled:opacity-60',
                      i > 0 && 'border-l border-slate-300',
                      i === 0 ? 'bg-indigo-50 font-semibold text-cyan-700' : 'bg-surface text-slate-700')}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email" error={fieldErrors.email?.[0]}>
                <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="candidate@example.com" />
              </Field>
              <Field label="Name (optional)" error={fieldErrors.displayName?.[0]}>
                <TextInput value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
            <p className="text-xs text-ink-muted">Inviting many at once (paste a list or upload a CSV) arrives in Phase 8. Already-invited addresses will be skipped automatically.</p>
          </Panel>

          <Panel aria-labelledby="what-h" className="flex flex-col gap-3.5 p-6">
            <PanelHead id="what-h" icon={CalendarClock} tone="violet" title="What and when" />
            <Field label="Role" error={fieldErrors.roleTitle?.[0]} hint="Choosing a published role blueprint arrives in Phase 8.">
              <TextInput required value={role} onChange={(e) => setRole(e.target.value)} placeholder="Senior .NET Engineer" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Link works for" error={fieldErrors.expiresInDays?.[0]}>
                <Select className="w-full" value={days} onChange={(e) => setDays(e.target.value)}>
                  {['3', '7', '14', '30', '60'].map((d) => <option key={d} value={d}>{d} days</option>)}
                </Select>
              </Field>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Auto-reminders</span>
                <Select className="w-full" disabled title="Available in Phase 8">
                  <option>Day 3 and day 6</option><option>Off</option>
                </Select>
                <span className="mt-1 block text-xs text-ink-muted">Available in Phase 8</span>
              </label>
            </div>
            <div role="note" className="flex items-start gap-3 rounded-lg bg-slate-100 px-3.5 py-3 text-[13px] leading-normal">
              <span className="font-display text-lg font-bold">1</span>
              <span>
                <b className="font-semibold">Credits are charged when the candidate starts</b>, not when you invite. If our platform fails, the candidate retakes on the same credit at no extra charge.
              </span>
            </div>
          </Panel>
        </div>

        <section aria-labelledby="mail-h" className="ai-border relative flex min-w-0 flex-col gap-3.5 rounded-xl p-6">
          <span aria-hidden className="absolute -top-2 right-3 z-[1] h-4 rounded-full bg-gradient-to-br from-violet-700 to-cyan-700 px-[7px] text-[10px] font-semibold leading-4 tracking-[0.04em] text-white">✦ AI</span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="mail-h" className="flex-1 text-base font-semibold">Invitation email</h2>
            <SampleBadge phase="Phase 9" />
          </div>
          <AgentPill agent="Outreach Agent" state="done" className="self-start">drafts each email from the role blueprint (Phase 9)</AgentPill>
          <p className="rounded-lg border border-line bg-page px-3 py-2 text-[13px] text-slate-700">
            Today every candidate receives the standard invitation email with their secure link. The agent-drafted email below is a preview of what arrives in Phase 9.
          </p>
          <dl className="grid grid-cols-[70px_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-b border-[#E2E8F0] pb-3 text-[13px]">
            <dt className="text-ink-muted">From</dt><dd>Maya Okafor via Northwind Talent</dd>
            <dt className="text-ink-muted">Subject</dt><dd className="font-semibold">Next step: Senior .NET Engineer assessment</dd>
          </dl>
          <div className="whitespace-pre-wrap text-sm leading-[1.55] text-ink-muted">{invitationEmailDraft}</div>
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E2E8F0] bg-page px-3 py-2.5 text-[13px]">
            <span className="flex-1">The secure link and an email code prompt are added automatically.</span>
            <span className="font-mono text-xs text-ink-muted">{'{first name}'} filled per candidate</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <LaterButton phase="Phase 9" size="sm">Edit draft</LaterButton>
            <LaterButton phase="Phase 9" size="sm">Regenerate</LaterButton>
            <LaterButton phase="Phase 9" size="sm" variant="link" className="underline">Preview as candidate</LaterButton>
          </div>
          <p className="text-xs text-ink-muted">Nothing is sent until you press Send.</p>
        </section>
      </div>
    </form>
  );
}
