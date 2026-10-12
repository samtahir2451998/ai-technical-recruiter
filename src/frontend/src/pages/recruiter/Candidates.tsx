import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { UserRound } from 'lucide-react';
import { ActionsMenu } from '../../components/ui/ActionsMenu';
import { FormError } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/Page';
import { StatusChip, type Status } from '../../components/ui/StatusChip';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { FilterSelect, LaterButton, Panel, btn, th, td, useRecruiterBase } from './kit';

interface Invitation {
  invitationId: string;
  email: string;
  displayName: string | null;
  roleTitle: string;
  status: 'Sent' | 'Opened' | 'Expired' | 'Revoked';
  expiresAt: string;
  firstOpenedAt: string | null;
  onboardingComplete: boolean;
  assessmentStatus: 'NotStarted' | 'Stage1' | 'Stage2' | 'Stage3' | 'Paused' | 'Completed';
}

type Assessment = Invitation['assessmentStatus'];

/** Step pill per assessment state (colours follow design B3's step pills). */
const stepPill: Record<Assessment, { label: string; className: string; group: string }> = {
  NotStarted: { label: 'Not started', className: 'bg-slate-200 text-slate-700', group: 'not-started' },
  Stage1: { label: 'Stage 1 of 3', className: 'bg-indigo-50 text-cyan-700', group: 'in-progress' },
  Stage2: { label: 'Stage 2 of 3', className: 'bg-indigo-50 text-cyan-700', group: 'in-progress' },
  Stage3: { label: 'Stage 3 of 3', className: 'bg-indigo-50 text-cyan-700', group: 'in-progress' },
  Paused: { label: 'Technical pause', className: 'bg-amber-50 text-amber-800', group: 'paused' },
  Completed: { label: 'Completed', className: 'bg-slate-100 text-ink', group: 'completed' },
};

/** Who holds the next move while the assessment runs. Reviews and decisions arrive in Phase 7. */
const holder: Record<Assessment, string> = {
  NotStarted: 'Candidate',
  Stage1: 'Interview Agent',
  Stage2: 'Coding Agent',
  Stage3: 'Interview Agent',
  Paused: 'Candidate',
  Completed: '—',
};

const chip: Record<Invitation['status'], { status: Status; label: string }> = {
  Sent: { status: 'pending', label: 'Invited' },
  Opened: { status: 'accepted', label: 'Opened' },
  Expired: { status: 'rejected', label: 'Link expired' },
  Revoked: { status: 'rejected', label: 'Cancelled' },
};

/** A new link from "Resend invitation" works for this many days (the invite page lets you choose for first links). */
const RESEND_DAYS = 14;

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * B3 Recruiter · Candidates (P02-06, real data): every invitation with its assessment progress; resend or cancel.
 * Inviting lives on B4 (candidates/invite). AI ratings and human decisions appear once reviews exist (Phase 7);
 * until then they show "Not yet" / "—" and are never invented.
 */
export function Candidates() {
  const { tenantId = '' } = useParams();
  const portal = useRecruiterBase();
  const base = `/api/v1/tenants/${tenantId}/candidate-invitations`;
  const [rows, setRows] = useState<Invitation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [job, setJob] = useState('all');
  const [step, setStep] = useState('any');

  const load = useCallback(async () => {
    try {
      setRows(await api.get<Invitation[]>(base));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load invitations.');
    }
  }, [base]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (done) setNotice(done);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const roles = useMemo(() => [...new Set(rows.map((r) => r.roleTitle))].sort(), [rows]);
  const shown = rows.filter((r) => (job === 'all' || r.roleTitle === job) && (step === 'any' || stepPill[r.assessmentStatus].group === step));

  return (
    <div>
      <PageHeader
        eyebrow="Hiring"
        title="Candidates"
        intro="Invite candidates with a private link. They prove their email with a one-time code; no password."
        actions={
          <>
            <LaterButton phase="Phase 8">Import CSV</LaterButton>
            <Link to={`${portal}/candidates/invite`} className={cn(btn('primary'), 'px-4!')}>Invite candidates</Link>
          </>
        }
      />

      <div role="search" aria-label="Filter candidates" className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <FilterSelect label="Job" value={job} onChange={setJob} className="sm:min-w-[200px]">
          <option value="all">All jobs</option>
          {roles.map((r) => <option key={r} value={r}>{r}</option>)}
        </FilterSelect>
        <FilterSelect label="Step" value={step} onChange={setStep} className="sm:min-w-[150px]">
          <option value="any">Any step</option>
          <option value="not-started">Not started</option>
          <option value="in-progress">In progress</option>
          <option value="paused">Technical pause</option>
          <option value="completed">Completed</option>
        </FilterSelect>
        <FilterSelect label={<><UserRound size={12} aria-hidden />Human decision</>} disabledPhase="Phase 7" className="sm:min-w-[150px]">
          <option>Any</option><option>Pending</option>
        </FilterSelect>
        <FilterSelect label="Signals" disabledPhase="Phase 8" className="sm:min-w-[150px]">
          <option>Any</option>
        </FilterSelect>
        <div className="hidden flex-1 sm:block" />
        <FilterSelect label="Sort" disabledPhase="Phase 8" className="col-span-2 sm:min-w-[180px]">
          <option>Time in step</option><option>AI rating (with uncertainty)</option><option>Completion date</option><option>Tests passed</option>
        </FilterSelect>
      </div>

      <div className="mb-4 space-y-3 empty:hidden">
        <FormError message={error} />
        {notice && <p role="status" className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
      </div>

      <Panel className="overflow-x-auto xl:overflow-visible">
        <table className="w-full min-w-[960px] text-sm">
          <caption className="border-b border-[#E2E8F0] px-4 py-2.5 text-left text-xs text-ink-muted">
            AI ratings are drafts. When sorted by AI rating, the uncertainty band stays visible: overlapping bands mean no clear difference.
            {rows.length > 0 && <span className="ml-1 text-slate-700">· {shown.length} of {rows.length} shown</span>}
          </caption>
          <thead className="bg-page">
            <tr>
              <th scope="col" className={th}>Candidate</th>
              <th scope="col" className={th}>Job · step</th>
              <th scope="col" className={th}>AI rating</th>
              <th scope="col" className={th}>AI suggests</th>
              <th scope="col" className={cn(th, 'border-l-2 border-[#E2E8F0]')}>
                <span className="inline-flex items-center gap-1"><UserRound size={12} aria-hidden />Human decision</span>
              </th>
              <th scope="col" className={th}>Current holder</th>
              <th scope="col" className={cn(th, 'text-right')}>Actions</th>
            </tr>
          </thead>
          <tbody className="stagger">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-sm text-ink-muted">
                  No candidates invited yet. <Link to={`${portal}/candidates/invite`} className="font-medium text-cyan-700 hover:underline">Invite candidates</Link>
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-sm text-ink-muted">No candidates match these filters.</td></tr>
            ) : (
              shown.map((r) => {
                const name = r.displayName ?? r.email;
                const pill = stepPill[r.assessmentStatus];
                return (
                  <tr key={r.invitationId} className="border-t border-[#E2E8F0] transition hover:bg-page">
                    <td className={cn(td, 'py-3')}>
                      <div className="whitespace-nowrap font-semibold">{name}</div>
                      {r.displayName && <div className="whitespace-nowrap font-mono text-xs text-ink-muted">{r.email}</div>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusChip {...chip[r.status]} />
                        <StatusChip status={r.onboardingComplete ? 'accepted' : 'pending'} label={r.onboardingComplete ? 'Notices agreed' : 'Notices not yet'} />
                        <span className="whitespace-nowrap text-xs text-ink-muted">Expires {date(r.expiresAt)}</span>
                      </div>
                    </td>
                    <td className={cn(td, 'py-3')}>
                      <div className="text-[13px] text-slate-700">{r.roleTitle}</div>
                      <span className={cn('mt-1 inline-block whitespace-nowrap rounded px-1.5 py-px text-xs font-semibold', pill.className)}>{pill.label}</span>
                    </td>
                    <td className={cn(td, 'py-3 text-[13px] text-ink-muted')}>Not yet</td>
                    <td className={cn(td, 'py-3')}><span className="sr-only">No AI suggestion yet</span></td>
                    <td className={cn(td, 'border-l-2 border-[#E2E8F0] py-3 text-[13px] text-ink-muted')}>—</td>
                    <td className={cn(td, 'whitespace-nowrap py-3 text-[13px] text-slate-700')}>{r.status === 'Revoked' || r.status === 'Expired' ? '—' : holder[r.assessmentStatus]}</td>
                    <td className={cn(td, 'py-2')}>
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" disabled title="Available in Phase 8" aria-label={`Open ${name}`} className={btn('secondary', 'sm')}>Open</button>
                        {r.status !== 'Revoked' ? (
                          <ActionsMenu
                            label={`Actions for ${r.email}`}
                            actions={[
                              {
                                label: 'Resend invitation',
                                disabled: busy,
                                onSelect: () => void act(() => api.post(`${base}/${r.invitationId}/resend`, { expiresInDays: RESEND_DAYS }), `New link emailed to ${r.email}. The old link no longer works.`),
                              },
                              {
                                label: 'Revoke access',
                                danger: true,
                                disabled: busy,
                                onSelect: () => void act(() => api.post(`${base}/${r.invitationId}/revoke`), 'Invitation cancelled. The candidate is signed out.'),
                              },
                            ]}
                          />
                        ) : (
                          <span className="size-8" aria-hidden />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
