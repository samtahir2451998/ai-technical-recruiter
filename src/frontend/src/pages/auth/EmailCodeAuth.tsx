import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useSessionState } from '../../auth/session';
import { AsidePanel, AuthShell } from '../../components/auth/AuthShell';
import { activeCls, btn, cardCls, inputCls, labelCls, linkCls } from '../../components/auth/bits';
import { CodeInput } from '../../components/auth/CodeInput';
import { FormError } from '../../components/ui/Field';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';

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
  const changeEmail = () => {
    setStep('email');
    setCode('');
    setError(null);
  };

  /** "2 of 2": the code step. Inactive (greyed, disabled) on the sign-in page until a code was sent. */
  const codeCard = (active: boolean, headingLevel: 1 | 2) => {
    const H = headingLevel === 1 ? 'h1' : 'h2';
    return (
      <form
        onSubmit={verify}
        aria-labelledby="code-h"
        className={cn(active ? activeCls : 'flex min-w-0 flex-col rounded-xl border border-line bg-surface/70 p-6', 'gap-4')}
      >
        <span className={cn('font-mono text-[11px] font-semibold tracking-[0.06em]', active ? 'text-cyan-700' : 'text-slate-500')}>2 OF 2</span>
        <H id="code-h" className={cn('m-0 font-display text-2xl font-semibold', !active && 'text-slate-500')}>Check your email</H>
        {active ? (
          <p className="m-0 text-sm leading-normal text-slate-700">
            We sent a 6-digit code to <b className="font-semibold text-ink">{email}</b>.{' '}
            <button type="button" className={linkCls} onClick={changeEmail}>Change email</button>
          </p>
        ) : (
          <p className="m-0 text-sm leading-normal text-slate-500">Enter your email above first. We'll send the code there.</p>
        )}
        <fieldset disabled={!active} className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 text-[13px] font-medium text-slate-700">6-digit code</legend>
          <CodeInput value={code} onChange={setCode} disabled={busy || !active} />
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-700">
          <span>Code expires in 10 minutes</span>
          {active && resendIn <= 0 ? (
            <button type="button" className="font-semibold text-cyan-700 hover:underline" onClick={() => void sendCode()}>Send a new code</button>
          ) : (
            <button type="button" disabled className="text-slate-600">
              Resend in <span className="font-mono">0:{String(Math.max(resendIn, 0)).padStart(2, '0')}</span>
            </button>
          )}
        </div>
        <label className={cn('flex items-start gap-2.5 text-sm leading-snug', active ? 'cursor-pointer' : 'text-slate-500')}>
          <input type="checkbox" disabled={!active} className="mt-0.5 size-4 accent-primary" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>
            Remember this device for 30 days
            <span className="block text-xs text-slate-600">You can sign out of all devices later.</span>
          </span>
        </label>
        {active && <FormError message={error} />}
        <button type="submit" className={cn(btn.primary, 'mt-auto h-11 w-full text-[15px]')} disabled={!active || busy || code.length !== 6}>
          {busy && active ? 'Checking…' : signUp ? 'Create my account' : 'Sign in'}
        </button>
      </form>
    );
  };

  if (signUp) {
    return (
      <AuthShell
        variant="split"
        aside={
          <AsidePanel
            title="You'll be the Owner"
            numbered
            items={[
              { strong: 'Owners', text: 'manage billing, invite teammates and approve join requests.' },
              { strong: 'Members', text: 'run hiring flows. You choose who can review and confirm scores.' },
              { strong: 'Evaluators', text: 'are free and never use a paid seat.' },
            ]}
            note="If your email domain already has a workspace, you can ask that workspace's Owner to approve you instead."
          />
        }
      >
        {step === 'code' ? (
          codeCard(true, 1)
        ) : (
          <form onSubmit={sendCode} aria-labelledby="su-h" className="flex flex-col gap-[18px]" noValidate>
            <h1 id="su-h" className="m-0 text-[30px] font-semibold leading-tight tracking-[-0.015em]">Create your workspace</h1>
            <p className="m-0 text-[15px] leading-relaxed text-slate-700">Use a work or personal email. We'll send a one-time code. There's no password.</p>
            <label className={labelCls}>
              Email
              <input type="email" autoComplete="email" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
              {fieldErrors.email?.[0] && <span role="alert" className="text-xs font-medium text-danger">{fieldErrors.email[0]}</span>}
            </label>
            <label className={labelCls}>
              Your name
              <input autoComplete="name" required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
              {fieldErrors.displayName?.[0] && <span role="alert" className="text-xs font-medium text-danger">{fieldErrors.displayName[0]}</span>}
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug">
              <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                I agree to the <Link to="/legal" className={linkCls}>terms</Link> and <Link to="/legal" className={linkCls}>privacy notice</Link>.
              </span>
            </label>
            {fieldErrors.acceptTerms && <p className="text-xs text-danger" role="alert">{fieldErrors.acceptTerms[0]}</p>}
            <FormError message={error} />
            <button type="submit" className={cn(btn.primary, 'h-[46px] w-full text-[15px]')} disabled={busy}>
              {busy ? 'Sending…' : 'Email me a code'}
            </button>
            <p className="m-0 text-sm text-slate-700">
              Already have a workspace? <Link to="/sign-in" className={linkCls}>Sign in</Link>
            </p>
          </form>
        )}
      </AuthShell>
    );
  }

  const emailLocked = step === 'code';
  return (
    <AuthShell
      variant="bar"
      aside={
        <AsidePanel
          title="Welcome back"
          items={[
            { strong: 'No password.', text: 'We email a 6-digit code each time.' },
            { strong: 'Your agents kept working.', text: 'Anything waiting for you is on your home screen.' },
            { strong: 'Decisions stay with people.', text: 'Nothing was confirmed while you were away.' },
          ]}
        />
      }
    >
      <form onSubmit={sendCode} aria-labelledby="si1-h" className={cn(cardCls, 'gap-4')} noValidate>
        <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-slate-600">1 OF 2</span>
        <h1 id="si1-h" className="m-0 text-2xl font-semibold tracking-[-0.015em]">Sign in</h1>
        <label className={labelCls}>
          Email
          <input type="email" autoComplete="email" required readOnly={emailLocked} className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          {fieldErrors.email?.[0] && <span role="alert" className="text-xs font-medium text-danger">{fieldErrors.email[0]}</span>}
        </label>
        {!emailLocked && <FormError message={error} />}
        <button type="submit" className={cn(btn.primary, 'h-11 w-full text-[15px]')} disabled={busy || emailLocked}>
          {busy && !emailLocked ? 'Sending…' : emailLocked ? 'Code sent' : 'Send code'}
        </button>
        <p className="m-0 text-[13px] text-slate-600">No password. We email you a 6-digit code every time you sign in.</p>
        <p className="m-0 text-[13px] text-slate-600">
          New here? <Link to="/sign-up" className={linkCls}>Create a workspace</Link>
        </p>
      </form>
      {codeCard(emailLocked, 2)}
    </AuthShell>
  );
}
