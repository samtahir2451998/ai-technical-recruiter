import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { Armchair, MailPlus, UserCheck, Users } from 'lucide-react';
import { useSessionState } from '../../auth/session';
import { CountUp } from '../../components/motion/Motion';
import { ActionsMenu } from '../../components/ui/ActionsMenu';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError, Select, TextInput } from '../../components/ui/Field';
import { StatusChip } from '../../components/ui/StatusChip';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';

interface Workspace { tenantId: string; name: string; seatLimit: number; seatsUsed: number; role: string }
interface Member { membershipId: string; userId: string; email: string; displayName: string | null; role: string; canReviewScores: boolean; status: string; usesSeat: boolean }
interface JoinRequest { joinRequestId: string; email: string; displayName: string | null; createdAt: string }

/** 2a Team (P02-04): who is in the workspace, what they can do, seats and join requests. Owners only (server-enforced). */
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

  return (
    <div className="space-y-6">
      <div className="stagger">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">{ws?.name ?? 'Workspace'}</p>
        <h1 className="mt-2 text-3xl font-bold">Team</h1>
        <p className="mt-1 text-ink-muted">Invite people, choose what they can do, and approve join requests.</p>
      </div>
      <FormError message={error} />

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Team" icon={Users} meta="Owners and Members use paid seats. Evaluators are free.">
          <form onSubmit={invite} className="mb-5 flex flex-wrap gap-2">
            <TextInput type="email" required placeholder="name@company.com" aria-label="Invite by email" className="min-w-56 flex-1"
              value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            <Select aria-label="Role" className="w-36" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
              <option>Member</option>
              <option>Evaluator</option>
              <option>Owner</option>
            </Select>
            <Button type="submit" className="h-11" disabled={busy}><MailPlus size={16} aria-hidden /> Send invite</Button>
          </form>

          <div>
            <table className="w-full text-sm">
              <thead>
                <tr className="whitespace-nowrap border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                  <th className="py-2 pr-3 font-semibold">Person</th>
                  <th className="py-2 pr-3 font-semibold">Role</th>
                  <th className="py-2 pr-3 font-semibold">Seat</th>
                  <th className="py-2 pr-3 font-semibold">Reviews scores</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="stagger">
                {members.map((m) => (
                  <tr key={m.membershipId} className="border-b border-line/70 transition hover:bg-page">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-aqua text-xs font-bold text-white">
                          {(m.displayName ?? m.email).slice(0, 2).toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-semibold">{m.displayName ?? m.email}</span>
                          <span className="block text-xs text-ink-muted">{m.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      {m.userId === me ? (
                        <span className="inline-flex h-9 items-center whitespace-nowrap text-sm font-medium">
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
                    <td className="whitespace-nowrap py-3 pr-3">
                      {m.usesSeat ? <span className="font-medium">Paid seat</span> : <span className="font-medium text-emerald-700">Free · no seat</span>}
                    </td>
                    <td className="py-3 pr-3">
                      {m.role === 'Member' ? (
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input type="checkbox" className="peer sr-only" checked={m.canReviewScores} disabled={busy}
                            onChange={(e) => void act(() => api.patch(`${base}/members/${m.membershipId}`, { canReviewScores: e.target.checked }))} />
                          <span className="relative h-6 w-11 rounded-full bg-line transition peer-checked:bg-primary after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
                          <span className="text-xs">{m.canReviewScores ? 'Yes' : 'No'}</span>
                        </label>
                      ) : (
                        <span className="whitespace-nowrap text-xs text-ink-muted" title={`Always on for ${m.role}s`}>Always</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusChip status={m.status === 'Active' ? 'accepted' : m.status === 'Invited' ? 'pending' : 'rejected'} label={m.status} />
                    </td>
                    <td className="w-10 py-3 text-right">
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
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Team seats" icon={Armchair}>
            {ws && (
              <>
                <p className="font-display text-4xl font-extrabold">
                  <CountUp to={ws.seatsUsed} /> <span className="text-base font-medium text-ink-muted">of {ws.seatLimit} included</span>
                </p>
                <div className="mt-4 flex gap-1" aria-hidden>
                  {Array.from({ length: ws.seatLimit }, (_, i) => (
                    <span key={i} className={cn('h-2 flex-1 rounded-full transition-colors duration-700', i < ws.seatsUsed ? 'bg-gradient-to-r from-primary to-violet' : 'bg-line')} />
                  ))}
                </div>
                <p className="mt-4 text-sm text-ink-muted">Extra seat $8.99/month · Evaluators free</p>
              </>
            )}
          </Card>

          <Card title="Join requests" icon={UserCheck} meta={requests.length ? `${requests.length} waiting` : undefined}>
            {requests.length === 0 ? (
              <p className="text-sm text-ink-muted">No one is waiting. People with your company email can ask to join; nobody joins automatically.</p>
            ) : (
              <ul className="space-y-4">
                {requests.map((r) => (
                  <li key={r.joinRequestId} className="rounded-xl border border-waiting/40 bg-waiting/5 p-4">
                    <p className="font-semibold">{r.displayName ?? r.email}</p>
                    <p className="text-xs text-ink-muted">{r.email}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button className="h-9" disabled={busy} onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/approve`, { role: 'Member', canReviewScores: false }))}>Approve as Member</Button>
                      <Button className="h-9" variant="secondary" disabled={busy} onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/approve`, { role: 'Evaluator', canReviewScores: true }))}>As Evaluator</Button>
                      <Button className="h-9" variant="ghost" disabled={busy} onClick={() => void act(() => api.post(`${base}/join-requests/${r.joinRequestId}/decline`))}>Decline</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
