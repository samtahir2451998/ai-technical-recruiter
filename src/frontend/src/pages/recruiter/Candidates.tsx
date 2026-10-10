import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { MailPlus, Users } from 'lucide-react';
import { ActionsMenu } from '../../components/ui/ActionsMenu';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field, FormError, Select, TextInput } from '../../components/ui/Field';
import { StatusChip, type Status } from '../../components/ui/StatusChip';
import { api, ApiError } from '../../lib/api';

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

const assessmentChip: Record<Invitation['assessmentStatus'], { status: Status; label: string }> = {
  NotStarted: { status: 'pending', label: 'Not started' },
  Stage1: { status: 'pending', label: 'Stage 1 of 3' },
  Stage2: { status: 'pending', label: 'Stage 2 of 3' },
  Stage3: { status: 'pending', label: 'Stage 3 of 3' },
  Paused: { status: 'not-assessed', label: 'Technical pause' },
  Completed: { status: 'accepted', label: 'Completed' },
};

const chip: Record<Invitation['status'], { status: Status; label: string }> = {
  Sent: { status: 'pending', label: 'Invited' },
  Opened: { status: 'accepted', label: 'Opened' },
  Expired: { status: 'rejected', label: 'Link expired' },
  Revoked: { status: 'rejected', label: 'Cancelled' },
};

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * B3/B4 subset (P02-06): invite a candidate by email and follow each invitation. The full candidates board,
 * CSV import and agent-drafted emails arrive with Phase 8. Inviting is free; a credit is used only when the candidate starts.
 */
export function Candidates() {
  const { tenantId = '' } = useParams();
  const base = `/api/v1/tenants/${tenantId}/candidate-invitations`;
  const [rows, setRows] = useState<Invitation[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [days, setDays] = useState('14');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState<string | null>(null);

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

  async function invite(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    await act(async () => {
      try {
        await api.post(base, { email, displayName: name || null, roleTitle: role, expiresInDays: Number(days) });
      } catch (err) {
        if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
        throw err;
      }
      setEmail('');
      setName('');
    }, `Invitation emailed to ${email}.`);
  }

  return (
    <div className="space-y-6">
      <div className="stagger">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Hiring</p>
        <h1 className="mt-2 text-3xl font-bold">Candidates</h1>
        <p className="mt-1 text-ink-muted">Invite candidates with a private link. They prove their email with a one-time code; no password.</p>
      </div>

      <Card title="Invite a candidate" icon={MailPlus} meta="Free to invite · a credit is used only when the candidate starts">
        <form onSubmit={invite} className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1.2fr_auto_auto] xl:items-start" noValidate>
          <Field label="Email" error={fieldErrors.email?.[0]}>
            <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="candidate@example.com" />
          </Field>
          <Field label="Name (optional)" error={fieldErrors.displayName?.[0]}>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Role" error={fieldErrors.roleTitle?.[0]}>
            <TextInput required value={role} onChange={(e) => setRole(e.target.value)} placeholder="Senior .NET Engineer" />
          </Field>
          <Field label="Link works for" error={fieldErrors.expiresInDays?.[0]}>
            <Select className="w-32" value={days} onChange={(e) => setDays(e.target.value)}>
              {['3', '7', '14', '30', '60'].map((d) => <option key={d} value={d}>{d} days</option>)}
            </Select>
          </Field>
          <div className="xl:pt-[1.625rem]">
            <Button type="submit" className="h-11" disabled={busy}>Send invitation</Button>
          </div>
        </form>
      </Card>

      <FormError message={error} />
      {notice && <p role="status" className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-emerald-700">{notice}</p>}

      <Card title="Invitations" icon={Users} meta={rows.length ? `${rows.length} total` : undefined}>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-muted">No candidates invited yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3 font-semibold">Candidate</th>
                <th className="py-2 pr-3 font-semibold">Role</th>
                <th className="py-2 pr-3 font-semibold">Link</th>
                <th className="py-2 pr-3 font-semibold">Notices</th>
                <th className="py-2 pr-3 font-semibold">Assessment</th>
                <th className="py-2 pr-3 font-semibold">Expires</th>
                <th className="py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="stagger">
              {rows.map((r) => (
                <tr key={r.invitationId} className="border-b border-line/70 transition hover:bg-page">
                  <td className="py-3 pr-3">
                    <span className="block font-semibold">{r.displayName ?? r.email}</span>
                    {r.displayName && <span className="block text-xs text-ink-muted">{r.email}</span>}
                  </td>
                  <td className="py-3 pr-3">{r.roleTitle}</td>
                  <td className="py-3 pr-3"><StatusChip {...chip[r.status]} /></td>
                  <td className="py-3 pr-3">
                    <StatusChip status={r.onboardingComplete ? 'accepted' : 'pending'} label={r.onboardingComplete ? 'Agreed' : 'Not yet'} />
                  </td>
                  <td className="py-3 pr-3"><StatusChip {...assessmentChip[r.assessmentStatus]} /></td>
                  <td className="whitespace-nowrap py-3 pr-3">{date(r.expiresAt)}</td>
                  <td className="w-10 py-3 text-right">
                    {r.status !== 'Revoked' && (
                      <ActionsMenu
                        label={`Actions for ${r.email}`}
                        actions={[
                          {
                            label: 'Send a new link',
                            disabled: busy,
                            onSelect: () => void act(() => api.post(`${base}/${r.invitationId}/resend`, { expiresInDays: Number(days) }), `New link emailed to ${r.email}. The old link no longer works.`),
                          },
                          {
                            label: 'Cancel invitation',
                            danger: true,
                            disabled: busy,
                            onSelect: () => void act(() => api.post(`${base}/${r.invitationId}/revoke`), 'Invitation cancelled. The candidate is signed out.'),
                          },
                        ]}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
