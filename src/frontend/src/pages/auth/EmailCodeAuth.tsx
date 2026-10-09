import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useSessionState } from '../../auth/session';
import { AsideSteps, AuthShell } from '../../components/auth/AuthShell';
import { CodeInput } from '../../components/auth/CodeInput';
import { Button } from '../../components/ui/Button';
import { Field, FormError, TextInput } from '../../components/ui/Field';
import { api, ApiError } from '../../lib/api';

type Mode = 'sign-in' | 'sign-up';

/** A1 Sign up and A2 Sign in: no passwords — email, then a 6-digit code (P02-01). */
export function EmailCodeAuth({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useSessionState();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendIn]);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await api.post('/api/v1/auth/code/request', { email, purpose: mode, displayName: name, acceptTerms: agree });
      setStep('code');
      setCode('');
      setResendIn(45);
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.status === 429 ? 'Too many attempts. Wait a minute and try again.' : Object.keys(err.fieldErrors).length ? null : err.message);
      } else setError('Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/v1/auth/code/verify', { email, code, rememberDevice: remember });
      await refresh();
      navigate(params.get('next') ?? '/welcome', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection.');
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  const signUp = mode === 'sign-up';
  const aside = signUp ? (
    <AsideSteps
      title="You'll be the Owner"
      items={[
        { strong: 'Owners', text: 'manage billing, invite teammates and approve join requests.' },
        { strong: 'Members', text: 'run hiring flows. You choose who can review and confirm scores.' },
        { strong: 'Evaluators', text: 'are free and never use a paid seat.' },
      ]}
      note="If your email domain already has a workspace, you can ask its Owner to let you in instead."
    />
  ) : (
    <AsideSteps
      title="Welcome back"
      items={[
        { strong: 'No password.', text: 'We email you a 6-digit code each time.' },
        { strong: 'Your agents kept working.', text: 'Anything waiting for you is on your home screen.' },
        { strong: 'Decisions stay with people.', text: 'Nothing was confirmed while you were away.' },
      ]}
    />
  );

  if (step === 'code') {
    return (
      <AuthShell
        step={signUp ? 'Step A1 – New user' : 'Step A2 – Returning user'}
        title="Check your email"
        intro={<>We sent a 6-digit code to <strong className="text-ink">{email}</strong>. <button className="text-primary underline" onClick={() => setStep('email')}>Change email</button></>}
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
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>
              Remember this device for 30 days
              <span className="block text-xs text-ink-muted">You can sign out of all devices later.</span>
            </span>
          </label>
          <FormError message={error} />
          <Button type="submit" className="h-11 w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : signUp ? 'Create my account' : 'Sign in'}
          </Button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      step={signUp ? 'Step A1 – New user' : 'Step A2 – Returning user'}
      title={signUp ? 'Create your workspace' : 'Sign in'}
      intro={signUp ? "Use a work or personal email. We'll send a one-time code. There's no password." : 'No password. We email you a 6-digit code.'}
      aside={aside}
    >
      <form onSubmit={sendCode} className="space-y-5" noValidate>
        <Field label="Email" error={fieldErrors.email?.[0]}>
          <TextInput type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
        </Field>
        {signUp && (
          <>
            <Field label="Your name" error={fieldErrors.displayName?.[0]}>
              <TextInput autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-primary" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                I agree to the <Link to="/legal" className="text-primary underline">terms</Link> and{' '}
                <Link to="/legal" className="text-primary underline">privacy notice</Link>.
              </span>
            </label>
            {fieldErrors.acceptTerms && <p className="text-xs text-danger">{fieldErrors.acceptTerms[0]}</p>}
          </>
        )}
        <FormError message={error} />
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? 'Sending…' : 'Email me a code'}
        </Button>
        <p className="text-sm text-ink-muted">
          {signUp ? (
            <>Already have a workspace? <Link to="/sign-in" className="font-semibold text-primary">Sign in</Link></>
          ) : (
            <>New here? <Link to="/sign-up" className="font-semibold text-primary">Create a workspace</Link></>
          )}
        </p>
      </form>
    </AuthShell>
  );
}
