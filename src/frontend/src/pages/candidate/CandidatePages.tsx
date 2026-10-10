import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Briefcase, FileCheck2, History, ShieldCheck } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { StatusChip } from '../../components/ui/StatusChip';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';

function Header({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: ReactNode }) {
  return (
    <div className="stagger mb-8">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      {intro && <p className="mt-2 text-ink-muted">{intro}</p>}
    </div>
  );
}

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** A5 My invitation: the one invitation this session belongs to, and the next step. */
export function CandidateInvitations() {
  const { me } = useCandidate();
  const navigate = useNavigate();
  return (
    <>
      <Header eyebrow="Welcome" title={`Hi${me.displayName ? `, ${me.displayName.split(' ')[0]}` : ''}`} intro="Here is your invitation and what comes next." />
      <div className="max-w-2xl">
        <Card title={me.companyName} icon={Briefcase} meta={<StatusChip status={me.onboardingComplete ? 'accepted' : 'pending'} label={me.onboardingComplete ? 'Ready' : 'Read notices'} />}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-ink-muted">Role</dt>
            <dd className="font-medium">{me.roleTitle}</dd>
            <dt className="text-ink-muted">Link works until</dt>
            <dd className="font-medium">{date(me.expiresAt)}</dd>
          </dl>
          <div className="mt-6 border-t border-line pt-5">
            {me.onboardingComplete ? (
              <>
                <p className="text-sm text-ink-muted">
                  You're all set. The assessment takes about 30 minutes and saves as you go.
                  {me.notices.some((n) => n.kind === 'Choice') && (
                    <> You can change your camera choice on the{' '}
                      <Link to="/candidate/privacy" className="font-semibold text-primary underline">Privacy</Link> page.</>
                  )}
                </p>
                <div className="mt-4"><Button onClick={() => navigate('/candidate/assessment')}>Open my assessment</Button></div>
              </>
            ) : (
              <Button onClick={() => navigate('/candidate/onboarding')}>Read and agree</Button>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

/** Onboarding (P02-07): every current notice, its version, and an explicit answer. Required notices need "I agree"; camera is a real Yes/No. */
export function CandidateOnboarding() {
  const { me, refresh } = useCandidate();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Record<string, 'Accepted' | 'Declined' | undefined>>(
    () => Object.fromEntries(me.notices.map((n) => [n.key, n.currentChoice ?? undefined])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = me.notices.every((n) => (n.kind === 'Required' ? answers[n.key] === 'Accepted' : answers[n.key] !== undefined));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Only new or changed answers become records; unchanged ones are already current.
      const changed = me.notices.filter((n) => answers[n.key] !== n.currentChoice);
      if (changed.length > 0) {
        await api.post('/api/v1/candidate/consents', {
          answers: changed.map((n) => ({ key: n.key, version: n.version, choice: answers[n.key] })),
        });
        await refresh();
      }
      navigate('/candidate/invitations');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) await refresh();
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header eyebrow={me.companyName} title="Before you start" intro="Please read each notice. Your answers are saved with the notice version and the date." />
      <form onSubmit={submit} className="stagger max-w-3xl space-y-6">
        {me.notices.map((n) => (
          <Card key={n.key} title={n.title} icon={n.kind === 'Required' ? FileCheck2 : ShieldCheck} meta={<span className="font-mono text-xs">v {n.version}</span>}>
            {n.answeredOlderVersion && (
              <p className="mb-3 rounded-lg border border-waiting/40 bg-waiting/5 px-3 py-2 text-sm">This notice changed since you last answered. Please read it again.</p>
            )}
            <p className="text-sm leading-relaxed text-ink-muted">{n.text}</p>
            <div className="mt-5">
              {n.kind === 'Required' ? (
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" className="size-4 accent-primary" checked={answers[n.key] === 'Accepted'}
                    onChange={(e) => setAnswers((a) => ({ ...a, [n.key]: e.target.checked ? 'Accepted' : undefined }))} />
                  I have read this and agree
                </label>
              ) : (
                <fieldset className="flex flex-wrap gap-3">
                  <legend className="sr-only">{n.title}</legend>
                  {(['Accepted', 'Declined'] as const).map((choice) => (
                    <label key={choice} className={cn('flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition',
                      answers[n.key] === choice ? 'border-primary bg-primary/5' : 'border-line hover:bg-page')}>
                      <input type="radio" name={n.key} className="accent-primary" checked={answers[n.key] === choice}
                        onChange={() => setAnswers((a) => ({ ...a, [n.key]: choice }))} />
                      {choice === 'Accepted' ? 'Yes, use the camera presence check' : 'No camera'}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
          </Card>
        ))}
        <FormError message={error} />
        <div className="flex items-center gap-4">
          <Button type="submit" className="h-11" disabled={busy || !ready}>{busy ? 'Saving…' : 'Save my answers'}</Button>
          <p className="text-xs text-ink-muted">Can't agree to a required notice? Contact the company for an alternative.</p>
        </div>
      </form>
    </>
  );
}

interface HistoryEntry { noticeKey: string; noticeVersion: string; choice: 'Accepted' | 'Declined'; recordedAt: string }

/** A9 Privacy: consent history straight from the consent record (the source of truth), and camera choice. */
export function CandidatePrivacy() {
  const { me } = useCandidate();
  const navigate = useNavigate();
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const titles = Object.fromEntries(me.notices.map((n) => [n.key, n.title]));

  useEffect(() => {
    api.get<HistoryEntry[]>('/api/v1/candidate/consents').then(setHistory).catch(() => setError('Could not load your consent history.'));
  }, []);

  return (
    <>
      <Header eyebrow="Privacy" title="Your data and choices" intro={`What you agreed to with ${me.companyName}, exactly as recorded.`} />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Consent history" icon={History}>
          <FormError message={error} />
          {history && history.length === 0 && <p className="text-sm text-ink-muted">Nothing recorded yet.</p>}
          {history && history.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="whitespace-nowrap border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                  <th className="py-2 pr-3 font-semibold">Notice</th>
                  <th className="py-2 pr-3 font-semibold">Version</th>
                  <th className="py-2 pr-3 font-semibold">Answer</th>
                  <th className="py-2 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} className="border-b border-line/70">
                    <td className="py-3 pr-3 font-medium">{titles[h.noticeKey] ?? h.noticeKey}</td>
                    <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs">{h.noticeVersion}</td>
                    <td className="py-3 pr-3"><StatusChip status={h.choice === 'Accepted' ? 'accepted' : 'rejected'} label={h.choice === 'Accepted' ? 'Yes' : 'No'} /></td>
                    <td className="whitespace-nowrap py-3">{new Date(h.recordedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Change an answer" icon={ShieldCheck}>
            <p className="text-sm text-ink-muted">
              {me.notices.some((n) => n.kind === 'Choice') ? 'You can change your camera choice at any time.' : 'You can read the notices again at any time.'} Earlier answers stay in the history.
            </p>
            <div className="mt-auto pt-5"><Button variant="secondary" onClick={() => navigate('/candidate/onboarding')}>Review notices</Button></div>
          </Card>
          <Card title="See, correct or delete my data" icon={FileCheck2}>
            <p className="text-sm text-ink-muted">Requests from this page arrive in a later release. Until then, reply to the company's invitation email.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
