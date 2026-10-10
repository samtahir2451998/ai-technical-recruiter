import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { CalendarClock, LinkIcon, Mail } from 'lucide-react';
import { AsideSteps, AuthShell } from '../../components/auth/AuthShell';
import { CodeInput } from '../../components/auth/CodeInput';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { api, ApiError, type InvitationPreview } from '../../lib/api';

const unusable: Record<string, { title: string; text: string }> = {
  expired: { title: 'This link has expired', text: 'Ask the company that invited you to send a new link. Your new link will work straight away.' },
  revoked: { title: 'This invitation was cancelled', text: 'The company cancelled this invitation. If you think this is a mistake, reply to their email.' },
  invalid: { title: "This link doesn't work", text: 'Check that you opened the newest invitation email. Older links stop working when a new one is sent.' },
  busy: { title: 'Too many attempts', text: 'For your security we limit how often a link can be tried. Wait a minute, then reload this page.' },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Candidate entry (P02-06, D07): the private link from the email, then a one-time code to the invited address.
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
    <AsideSteps
      title="Before you start"
      items={[
        { strong: 'No password.', text: 'Your private link plus a one-time email code proves it is you.' },
        { strong: 'Agents run the assessment.', text: 'They ask, listen and cite evidence for everything they suggest.' },
        { strong: 'People decide.', text: 'A person at the company reviews the evidence and makes every decision.' },
      ]}
      note="Please don't forward your link. It works only for the email address it was sent to."
    />
  );

  if (problem) {
    const copy = unusable[problem] ?? { title: 'Something went wrong', text: 'Could not reach the server. Check your connection and reload the page.' };
    return (
      <AuthShell eyebrow="Your invitation" title={copy.title} aside={aside}>
        <Card title="What to do next" icon={LinkIcon}>
          <p className="text-sm text-ink-muted">{copy.text}</p>
        </Card>
      </AuthShell>
    );
  }

  if (!preview) {
    return (
      <AuthShell eyebrow="Your invitation" title="Opening your invitation…" aside={aside}>
        <p className="text-sm text-ink-muted" role="status">Loading…</p>
      </AuthShell>
    );
  }

  if (step === 'code') {
    return (
      <AuthShell
        eyebrow={preview.companyName}
        title="Check your email"
        intro={<>We sent a 6-digit code to <strong className="text-ink">{preview.maskedEmail}</strong>.</>}
        aside={aside}
      >
        <form onSubmit={verify} className="space-y-5">
          <CodeInput value={code} onChange={setCode} disabled={busy} />
          <div className="flex justify-between text-sm text-ink-muted">
            <span>Code expires in 10 minutes</span>
            {resendIn > 0 ? (
              <span className="font-mono">Resend in 0:{String(resendIn).padStart(2, '0')}</span>
            ) : (
              <button type="button" className="font-semibold text-primary" onClick={() => void sendCode()}>Send a new code</button>
            )}
          </div>
          <FormError message={error} />
          <Button type="submit" className="h-11 w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : 'Continue'}
          </Button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Your invitation"
      title={`${preview.companyName} invited you`}
      intro={<>Technical assessment for <strong className="text-ink">{preview.roleTitle}</strong>.</>}
      aside={aside}
    >
      <ul className="mb-6 space-y-3 text-sm">
        <li className="flex items-center gap-3"><Mail size={16} className="text-primary" aria-hidden /> Sent to {preview.maskedEmail}</li>
        <li className="flex items-center gap-3"><CalendarClock size={16} className="text-primary" aria-hidden /> Link works until {formatDate(preview.expiresAt)}</li>
      </ul>
      <FormError message={error} />
      <Button className="h-11 w-full" disabled={busy} onClick={() => void sendCode()}>
        {busy ? 'Sending…' : 'Email me a code'}
      </Button>
      <p className="mt-4 text-xs text-ink-muted">Nothing starts yet. Next you'll read how your data is used and choose about the camera.</p>
    </AuthShell>
  );
}
