import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { CalendarClock, Mail } from 'lucide-react';
import { AsidePanel, AuthShell } from '../../components/auth/AuthShell';
import { activeCls, btn, cardCls, Eyebrow } from '../../components/auth/bits';
import { CodeInput } from '../../components/auth/CodeInput';
import { FormError } from '../../components/ui/Field';
import { api, ApiError, type InvitationPreview } from '../../lib/api';
import { cn } from '../../lib/cn';
import { StateCard } from '../Simple';

const unusable: Record<string, { title: string; text: string; label: string; art: 'clock' | 'lock' | 'error' }> = {
  expired: { label: 'Link expired', art: 'clock', title: 'This link has expired', text: 'Ask the company that invited you to send a new link. Your new link will work straight away.' },
  revoked: { label: 'Invitation cancelled', art: 'lock', title: 'This invitation was cancelled', text: 'The company cancelled this invitation. If you think this is a mistake, reply to their email.' },
  invalid: { label: 'Link not valid', art: 'lock', title: "This link doesn't work", text: 'Check that you opened the newest invitation email. Older links stop working when a new one is sent.' },
  busy: { label: 'Please wait', art: 'clock', title: 'Too many attempts', text: 'For your security we limit how often a link can be tried. Wait a minute, then reload this page.' },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Candidate entry (P02-06, D07): the private link from the email, then a one-time code to the invited address
 * (design A5 "Confirm it's you" panel).
 * The token sits after "#" so it never reaches any server log; opening the page sends nothing by itself.
 */
export function OpenInvitation() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const token = hash.replace(/^#/, '');
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [problem, setProblem] = useState<string | null>(token ? null : 'invalid');
  const [step, setStep] = useState<'intro' | 'code'>('intro');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (!token) return;
    api
      .post<InvitationPreview>('/api/v1/candidate-access/open', { token })
      .then(setPreview)
      .catch((e) =>
        setProblem(e instanceof ApiError && e.status === 404 ? (e.reason ?? 'invalid') : e instanceof ApiError && e.status === 429 ? 'busy' : 'network'),
      );
  }, [token]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendIn]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/v1/candidate-access/code', { token });
      setStep('code');
      setCode('');
      setResendIn(45);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setProblem(e.reason ?? 'invalid');
      else setError(e instanceof ApiError && e.status === 429 ? 'Too many attempts. Wait a minute and try again.' : 'Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/v1/candidate-access/verify', { token, code });
      navigate('/candidate/invitations', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection.');
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  const aside = (
    <AsidePanel
      title="Before you start"
      agents={false}
      items={[
        { strong: 'No password.', text: 'Your private link plus a one-time email code proves it is you.' },
        { strong: 'Agents run the assessment.', text: 'They ask, listen and cite evidence for everything they suggest.' },
        { strong: 'People decide.', text: 'A person at the company reviews the evidence and makes every decision.' },
      ]}
      note="Please don't forward your link. It works only for the email address it was sent to."
    />
  );

  if (problem) {
    const copy = unusable[problem] ?? { label: 'Error', art: 'error' as const, title: 'Something went wrong', text: 'Could not reach the server. Check your connection and reload the page.' };
    return (
      <AuthShell aside={aside}>
        <StateCard art={copy.art} label={copy.label} title={copy.title}>
          <p className="m-0 text-sm leading-relaxed text-slate-700">{copy.text}</p>
        </StateCard>
      </AuthShell>
    );
  }

  if (!preview) {
    return (
      <AuthShell aside={aside}>
        <section className={cn(cardCls, 'gap-3')}>
          <Eyebrow>Your invitation</Eyebrow>
          <h1 className="m-0 text-2xl font-semibold">Opening your invitation…</h1>
          <p className="m-0 text-sm text-slate-600" role="status">Loading…</p>
        </section>
      </AuthShell>
    );
  }

  const codeSent = step === 'code';
  return (
    <AuthShell aside={aside}>
      <section aria-labelledby="inv-h" className={cn(cardCls, 'gap-4')}>
        <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-slate-600">1 OF 2</span>
        <h1 id="inv-h" className="m-0 text-2xl font-semibold tracking-[-0.015em]">{preview.companyName} invited you</h1>
        <p className="m-0 text-sm text-slate-700">Technical assessment for <b className="font-semibold text-ink">{preview.roleTitle}</b>.</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm text-slate-700">
          <li className="flex items-center gap-2.5"><Mail size={16} className="shrink-0 text-cyan-700" aria-hidden /> Sent to {preview.maskedEmail}</li>
          <li className="flex items-center gap-2.5"><CalendarClock size={16} className="shrink-0 text-cyan-700" aria-hidden /> Link works until {formatDate(preview.expiresAt)}</li>
        </ul>
        {!codeSent && <FormError message={error} />}
        <button type="button" className={cn(btn.primary, 'h-11 w-full text-[15px]')} disabled={busy || codeSent} onClick={() => void sendCode()}>
          {busy && !codeSent ? 'Sending…' : codeSent ? 'Code sent' : 'Email me a code'}
        </button>
        <p className="m-0 text-xs text-slate-600">Nothing starts yet. Next you'll read how your data is used before anything begins.</p>
      </section>

      <form
        onSubmit={verify}
        aria-labelledby="open-h"
        className={cn(codeSent ? activeCls : 'flex min-w-0 flex-col rounded-xl border border-line bg-surface/70 p-6', 'gap-3.5')}
      >
        <Eyebrow tone={codeSent ? 'link' : 'muted'}>Opening · {preview.companyName}</Eyebrow>
        <h2 id="open-h" className={cn('m-0 text-xl font-semibold', !codeSent && 'text-slate-500')}>Confirm it's you</h2>
        <p className={cn('m-0 text-sm leading-normal', codeSent ? 'text-slate-700' : 'text-slate-500')}>
          {codeSent ? (
            <>You opened this from the invitation link. We sent a 6-digit code to <b className="font-semibold text-ink">{preview.maskedEmail}</b>.</>
          ) : (
            <>Ask for a code above. We'll send it to the address the invitation went to.</>
          )}
        </p>
        <fieldset disabled={!codeSent} className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 text-[13px] font-medium text-slate-700">6-digit code</legend>
          <CodeInput size="sm" value={code} onChange={setCode} disabled={busy || !codeSent} />
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-700">
          <span>Expires in 10 minutes</span>
          {codeSent && resendIn <= 0 ? (
            <button type="button" className="font-semibold text-cyan-700 hover:underline" onClick={() => void sendCode()}>Send a new code</button>
          ) : (
            <button type="button" disabled className="text-slate-600">
              Resend in <span className="font-mono">0:{String(Math.max(resendIn, 0)).padStart(2, '0')}</span>
            </button>
          )}
        </div>
        {codeSent && <FormError message={error} />}
        <button type="submit" className={cn(btn.primary, 'h-11 w-full text-[15px]')} disabled={!codeSent || busy || code.length !== 6}>
          {busy && codeSent ? 'Checking…' : 'Continue'}
        </button>
      </form>
    </AuthShell>
  );
}
