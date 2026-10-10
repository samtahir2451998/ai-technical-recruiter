import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { CreditCard, Users, UsersRound, WalletCards } from 'lucide-react';
import { useSessionState } from '../../auth/session';
import { CountUp } from '../../components/motion/Motion';
import { ActionsMenu } from '../../components/ui/ActionsMenu';
import { FormError, Select } from '../../components/ui/Field';
import { PageHeader, SampleBadge } from '../../components/ui/Page';
import { StatusChip } from '../../components/ui/StatusChip';
import { billingCredits, billingPackage, creditHistory } from '../../demo/admin';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Btn, inputCls, Meter, Panel, SeatBars, SwitchTrack, Tag } from './kit';

interface Workspace { tenantId: string; name: string; seatLimit: number; seatsUsed: number; role: string }
interface Member { membershipId: string; userId: string; email: string; displayName: string | null; role: string; canReviewScores: boolean; status: string; usesSeat: boolean }
interface JoinRequest { joinRequestId: string; email: string; displayName: string | null; createdAt: string }

function initials(text: string) {
  const parts = text.split(/[\s@.]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : text.slice(0, 2)).toUpperCase();
}

/**
 * Team (P02-04), design V2 Step 1 "Workspace home + billing" in the V3C style: who is in the workspace, what they
 * can do, seats and join requests. Owners only (server-enforced). Credits panel is sample data until Phase 9.
 */
export function Team() {
  const { tenantId = '' } = useParams();
  const { session } = useSessionState();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [busy, setBusy] = useState(false);
  const base = `/api/v1/tenants/${tenantId}`;

  const load = useCallback(async () => {
    try {
      const [w, m, r] = await Promise.all([
        api.get<Workspace>(base),
        api.get<Member[]>(`${base}/members`),
        api.get<JoinRequest[]>(`${base}/join-requests`),
      ]);
      setWs(w);
      setMembers(m);
      setRequests(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load the team.');
    }
  }, [base]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    await act(async () => {
      await api.post(`${base}/members`, { email: inviteEmail, role: inviteRole, canReviewScores: inviteRole !== 'Member' });
      setInviteEmail('');
    });
  }

  const me = session?.userId;
  const evaluators = members.filter((m) => !m.usesSeat).length;
  const nextSeat = ws ? ws.seatsUsed + 1 : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={ws?.name ?? 'Workspace'}
        title="Team"
        intro="Invite people, choose what they can do, and approve join requests."
      />
      <FormError message={error} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Team */}
        <section aria-labelledby="team-h" className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <Users size={16} />
              </span>
              <h2 id="team-h" className="font-display text-base font-semibold">Team</h2>
              <span className="text-[13px] text-ink-muted">Owners and Members use paid seats. Evaluators are free and never use a paid seat.</span>
            </div>
            <form onSubmit={invite} aria-label="Invite teammate" className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Invite by email
                <input type="email" required placeholder="name@company.com" aria-label="Invite by email" className={inputCls}
                  value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Role
                <Select size="sm" aria-label="Role" className="w-40" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  <option value="Member">Member</option>
                  <option value="Owner">Owner</option>
                  <option value="Evaluator">Evaluator (free)</option>
                </Select>
              </label>
              <Btn type="submit" variant="primary" className="text-sm" disabled={busy}>Send invite</Btn>
            </form>
          </div>

          {requests.length > 0 && (
            <div className="space-y-2 px-4 pt-4 sm:px-5" aria-live="polite">
              {requests.map((r) => (
                <div key={r.joinRequestId} role="region" aria-label={`Join request from ${r.email}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 dark:bg-amber-500/10">
                  <div className="min-w-0 flex-[1_1_16rem] text-[13px] leading-snug">
                    <p className="font-semibold text-ink">Join request · {r.displayName ? `${r.displayName} · ` : ''}<span className="break-all">{r.email}</span></p>
                    <p className="text-amber-800 dark:text-amber-300">
                      Same email domain. Owner approval required, no auto-join.
                      {ws && ` Approving as Member uses seat ${nextSeat} of ${ws.seatLimit}.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Btn size="sm" disabled={busy}
                      onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/decline`))}>Decline</Btn>
                    <Btn size="sm" disabled={busy}
                      onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/approve`, { role: 'Evaluator', canReviewScores: true }))}>Approve as Evaluator</Btn>
                    <Btn size="sm" variant="primary" disabled={busy}
                      onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/approve`, { role: 'Member', canReviewScores: false }))}>Approve as Member</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="whitespace-nowrap text-left text-xs text-slate-700 dark:text-slate-300">
                  <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">Person</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Role</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Seat</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Can review and confirm scores</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="py-2.5 pr-4"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="stagger">
                {members.map((m) => (
                  <tr key={m.membershipId} className="border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10">
                    <td className="px-4 py-3 sm:px-5">
                      <div className="flex items-center gap-2.5">
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-slate-300 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-200">
                          {initials(m.displayName ?? m.email)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium">{m.displayName ?? m.email}</span>
                          <span className="block text-xs text-ink-muted">{m.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {m.userId === me ? (
                        <span className="inline-flex h-8 items-center whitespace-nowrap text-sm font-medium">
                          {m.role} <span className="ml-1.5 text-xs font-normal text-ink-muted">· you</span>
                        </span>
                      ) : (
                        <Select size="sm" aria-label={`Role for ${m.email}`} className="w-[7.5rem]" value={m.role} disabled={busy}
                          onChange={(e) => void act(() => api.patch(`${base}/members/${m.membershipId}`, { role: e.target.value }))}>
                          <option>Owner</option>
                          <option>Member</option>
                          <option>Evaluator</option>
                        </Select>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[13px]">
                      {m.usesSeat ? <span className="font-medium text-slate-700 dark:text-slate-300">Paid seat</span> : <span className="font-medium text-emerald-700">Free · no seat</span>}
                    </td>
                    <td className="px-3 py-3">
                      {m.role === 'Member' ? (
                        <label className="inline-flex cursor-pointer items-center gap-2.5">
                          <input type="checkbox" className="peer sr-only" checked={m.canReviewScores} disabled={busy}
                            aria-label={`${m.displayName ?? m.email} can review and confirm scores`}
                            onChange={(e) => void act(() => api.patch(`${base}/members/${m.membershipId}`, { canReviewScores: e.target.checked }))} />
                          <SwitchTrack />
                          <span className="text-[13px] text-slate-700 dark:text-slate-300">{m.canReviewScores ? 'Yes' : 'No'}</span>
                        </label>
                      ) : (
                        <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-[13px] text-slate-700 dark:text-slate-300" title={`Always on for ${m.role}s`}>
                          <span aria-hidden className="relative h-[22px] w-10 shrink-0 rounded-full bg-slate-500 after:absolute after:left-[21px] after:top-[3px] after:size-4 after:rounded-full after:bg-white" />
                          Always on for {m.role}s
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <StatusChip status={m.status === 'Active' ? 'accepted' : m.status === 'Invited' ? 'pending' : 'rejected'} label={m.status} />
                    </td>
                    <td className="w-10 py-3 pr-4 text-right">
                      {m.userId !== me && (
                        <ActionsMenu
                          label={`Actions for ${m.email}`}
                          actions={[
                            {
                              label: m.status === 'Disabled' ? 'Enable access' : 'Disable access',
                              disabled: busy,
                              onSelect: () => void act(() => api.patch(`${base}/members/${m.membershipId}`, { status: m.status === 'Disabled' ? 'Active' : 'Disabled' })),
                            },
                            {
                              label: 'Remove from workspace',
                              danger: true,
                              disabled: busy,
                              onSelect: () => void act(() => api.del(`${base}/members/${m.membershipId}`)),
                            },
                          ]}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {requests.length === 0 && ws && (
            <p className="border-t border-line px-4 py-3 text-xs text-ink-muted sm:px-5">
              No join requests waiting. People with your company email can ask to join; nobody joins automatically.
            </p>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          {/* Team seats: real numbers */}
          <Panel id="seats-h" title="Team seats" icon={UsersRound} tone="violet">
            {ws ? (
              <>
                <p className="font-display text-[28px] font-bold leading-tight">
                  <CountUp to={ws.seatsUsed} /> <span className="text-[15px] font-normal text-slate-700 dark:text-slate-300">of {ws.seatLimit} included</span>
                </p>
                <SeatBars used={ws.seatsUsed} total={ws.seatLimit} />
                <div className="mt-1 flex justify-between text-[13px] text-slate-700 dark:text-slate-300">
                  <span>Extra seat</span><span className="font-mono text-ink">$8.99/month</span>
                </div>
                <div className="flex justify-between text-[13px] text-slate-700 dark:text-slate-300">
                  <span>Evaluators (free, no seat)</span><span className="font-mono text-ink">{evaluators}</span>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-muted" aria-live="polite">Loading seats…</p>
            )}
          </Panel>

          {/* Credits: sample until Phase 9 */}
          <Panel id="credits-h" title="Assessment credits" icon={CreditCard} tone="indigo"
            meta={<><SampleBadge phase="Phase 9" /><Tag>{billingPackage.name.toUpperCase()}</Tag></>}>
            <div>
              <p className="text-sm text-slate-700 dark:text-slate-300">Assessments used</p>
              <p className="mt-0.5 font-display text-[28px] font-bold leading-tight">
                {billingCredits.used} <span className="text-[15px] font-normal text-slate-700 dark:text-slate-300">of {billingCredits.total}</span>
              </p>
            </div>
            <Meter value={billingCredits.used} max={billingCredits.total} label="Assessments used" />
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="flex-1 text-[13px] text-slate-700 dark:text-slate-300">Credits roll over 12 months.</span>
              <Btn variant="primary" disabled title="Available in Phase 9">Upgrade</Btn>
            </div>
          </Panel>

          <Panel id="hist-h" title="Credit history" icon={WalletCards} tone="cyan" flush meta={<SampleBadge phase="Phase 9" />}>
            <ol>
              {creditHistory.map((h) => (
                <li key={h.detail} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-b border-line px-5 py-3">
                  <span className="text-sm font-medium">{h.type}</span>
                  <span className={cn('text-right font-mono text-sm font-semibold', h.tone === 'good' ? 'text-emerald-700' : h.tone === 'muted' ? 'text-slate-600 dark:text-slate-400' : 'text-ink')}>{h.amount}</span>
                  <span className="text-xs text-ink-muted">{h.detail}</span>
                  <span className="text-right font-mono text-xs text-ink-muted">{h.date}</span>
                </li>
              ))}
            </ol>
            <Link to={`/org/${tenantId}/admin/billing`} className="block px-5 py-3 text-[13px] font-medium text-primary hover:underline">View all transactions</Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
