import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Lock } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { activeCls, btn, cardCls, DoneDot, Eyebrow, linkCls, shellCls } from '../../components/auth/bits';
import { FormError, Select } from '../../components/ui/Field';
import { AiSuggest, PageHeader, SampleBadge } from '../../components/ui/Page';
import { myData, phase, soon, transcriptFix, transcriptSample } from '../../demo/candidate';
import { api, ApiError, type Assessment, type CandidateMe } from '../../lib/api';
import { cn } from '../../lib/cn';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * Where the candidate's assessment stands, read once from the real assessment API (no live updates here).
 * `undefined` while loading, `null` when it can't be read; the screens then fall back to the invitation's own state.
 */
export function useAssessmentState(): Assessment['state'] | null | undefined {
  const [state, setState] = useState<Assessment['state'] | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    api.get<Assessment>('/api/v1/candidate/assessment').then(
      (a) => alive && setState(a.state),
      () => alive && setState(null),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

type Tone = 'neutral' | 'info' | 'good' | 'warn';
const toneCls: Record<Tone, string> = {
  neutral: 'border-slate-300 bg-surface text-slate-600',
  info: 'border-indigo-300 bg-indigo-50 text-cyan-700',
  good: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  warn: 'border-amber-300 bg-amber-50 text-amber-800',
};

interface InvitationView {
  status: string;
  tone: Tone;
  action: { label: string; to?: string; primary: boolean; disabledNote?: string } | null;
  left: string;
}

/** Turns the real invitation (and assessment state, when known) into the row shown in A5. */
function describe(me: CandidateMe, state: Assessment['state'] | null): InvitationView {
  const ms = new Date(me.expiresAt).getTime() - Date.now();
  const days = Math.ceil(ms / 86_400_000);
  const left = ms <= 0 ? 'Window closed' : days <= 1 ? 'Less than a day left' : `${days} days left`;
  if (state === 'Completed') return { status: 'Completed', tone: 'good', left, action: { label: 'View status', to: '/candidate/status', primary: false } };
  if (me.invitationStatus === 'Revoked') return { status: 'Cancelled', tone: 'warn', left, action: null };
  if (ms <= 0) return { status: 'Expired', tone: 'warn', left, action: { label: 'Ask for a new link', primary: false, disabledNote: soon('Phase 9') } };
  if (state === 'Stage1' || state === 'Stage2' || state === 'Stage3')
    return { status: `In progress · Stage ${state.slice(-1)} of 3`, tone: 'info', left, action: { label: 'Resume', to: '/candidate/assessment', primary: true } };
  if (!me.onboardingComplete) return { status: 'Not started', tone: 'neutral', left, action: { label: 'Open', to: '/candidate/onboarding', primary: true } };
  return { status: 'Ready to start', tone: 'neutral', left, action: { label: 'Open', to: '/candidate/assessment', primary: true } };
}

/** A5 My invitations: the invitation this session belongs to (real), and the next step for it. */
export function CandidateInvitations() {
  const { me } = useCandidate();
  const navigate = useNavigate();
  const state = useAssessmentState();
  const row = describe(me, state ?? null);
  const completed = state === 'Completed';

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-labelledby="inv-h" className="flex min-w-0 flex-col gap-3.5">
        <h1 id="inv-h" className="m-0 text-2xl font-semibold tracking-[-0.015em]">My invitations</h1>
        <p className="m-0 text-sm text-slate-700">Each company's assessment is separate. Nothing you do for one is shared with another.</p>
        <div className={cn(shellCls, 'overflow-hidden')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="bg-page text-left text-xs text-slate-700">
                  <th scope="col" className="px-4 py-2.5 font-semibold">Company</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Role</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Deadline</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200 hover:bg-violet-50">
                  <td className="px-4 py-3.5 font-semibold">{me.companyName}</td>
                  <td className="px-3 py-3.5 text-slate-700">{me.roleTitle}</td>
                  <td className="px-3 py-3.5">
                    <div className="font-mono text-[13px]">{shortDate(me.expiresAt)}</div>
                    <div className="text-xs text-slate-600">{row.left}</div>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className={cn('whitespace-nowrap rounded border px-2 py-[3px] text-xs font-semibold', toneCls[row.tone])}>{row.status}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {row.action && (
                      <button
                        type="button"
                        aria-label={`${row.action.label}: ${me.companyName}`}
                        className={cn(row.action.primary ? btn.primary : btn.secondary, 'h-[34px] px-3.5 text-[13px] font-semibold')}
                        disabled={!row.action.to}
                        title={row.action.disabledNote}
                        onClick={() => row.action?.to && navigate(row.action.to)}
                      >
                        {row.action.label}
                      </button>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="m-0 border-t border-slate-200 px-4 py-3.5 text-[13px] text-slate-600">
            This sign-in opens the invitation sent to {me.email}. An invitation from another company is opened from its own email.
          </p>
        </div>
      </section>

      <section aria-labelledby="next-h" className={cn(activeCls, 'gap-3.5 motion-safe:animate-fade-up')}>
        <Eyebrow tone="link">Next · {me.companyName}</Eyebrow>
        {completed ? (
          <>
            <h2 id="next-h" className="m-0 text-xl font-semibold">Assessment complete</h2>
            <p className="m-0 text-sm leading-normal text-slate-700">Thank you. A person at {me.companyName} reviews your work before any decision.</p>
            <button type="button" className={cn(btn.primary, 'h-11 w-full text-[15px]')} onClick={() => navigate('/candidate/status')}>View status</button>
          </>
        ) : me.onboardingComplete ? (
          <>
            <h2 id="next-h" className="m-0 text-xl font-semibold">You're all set</h2>
            <p className="m-0 text-sm leading-normal text-slate-700">
              The assessment takes about 30 minutes and saves as you go.
              {me.notices.some((n) => n.kind === 'Choice') && (
                <> You can change your camera choice on the <Link to="/candidate/privacy" className={linkCls}>Privacy</Link> page.</>
              )}
            </p>
            <button type="button" className={cn(btn.primary, 'h-11 w-full text-[15px]')} onClick={() => navigate('/candidate/assessment')}>Open my assessment</button>
          </>
        ) : (
          <>
            <h2 id="next-h" className="m-0 text-xl font-semibold">Before you start</h2>
            <p className="m-0 text-sm leading-normal text-slate-700">Read how your data is used and answer each notice. Nothing starts until you do.</p>
            <button type="button" className={cn(btn.primary, 'h-11 w-full text-[15px]')} onClick={() => navigate('/candidate/onboarding')}>Read and agree</button>
          </>
        )}
        <p className="m-0 text-xs leading-snug text-slate-600">You can take breaks between stages. Your link works until {shortDate(me.expiresAt)}.</p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* V2 Step 4 · Consent + onboarding                                    */
/* ------------------------------------------------------------------ */

function StepDot({ n, state }: { n: number; state: 'done' | 'current' | 'todo' }) {
  if (state === 'done') return <DoneDot />;
  return (
    <span
      aria-hidden
      className={cn('grid size-[22px] shrink-0 place-items-center rounded-full font-mono text-xs',
        state === 'current' ? 'bg-primary font-semibold text-white animate-pulse-ring' : 'border border-slate-400')}
    >
      {n}
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-slate-200 py-2.5 last:border-b-0">
      <span>{label}</span>
      {children}
    </li>
  );
}

/** Plays a short tone so the candidate can hear their speakers work. */
function playTestSound() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
    osc.onended = () => void ctx.close();
  } catch {
    /* no audio available: nothing to play */
  }
}

/** Onboarding (P02-07, design V2 Step 4): every current notice, its version, and an explicit answer. Required notices need "I agree"; camera is a real Yes/No. */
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

  const required = me.notices.filter((n) => n.kind === 'Required');
  const choices = me.notices.filter((n) => n.kind !== 'Required');
  const readDone = required.every((n) => answers[n.key] === 'Accepted');
  const choiceDone = choices.every((n) => answers[n.key] !== undefined);
  const camera = choices[0] ? answers[choices[0].key] : undefined;
  const stepState = (i: number): 'done' | 'current' | 'todo' => {
    const done = [readDone, choiceDone, false, false];
    if (done[i]) return 'done';
    return done.findIndex((d) => !d) === i ? 'current' : 'todo';
  };
  const steps = ['What happens', 'Camera', 'Device check', 'Practice task'];
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  const browserOk = typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices;

  return (
    <>
      <PageHeader
        eyebrow={`${me.roleTitle} · ${me.companyName}`}
        title="Before you start"
        intro="Please read each notice. Your answers are saved with the notice version and the date."
        actions={
          <>
            <button type="button" className={cn(btn.link, 'text-[13px]')} disabled title={soon(phase.status)}>Request an accommodation</button>
            <button type="button" className={cn(btn.link, 'text-[13px]')} disabled title={soon(phase.status)}>Help</button>
          </>
        }
      />
      <ol aria-label="Onboarding steps" className="mb-6 grid list-none grid-cols-2 gap-x-5 gap-y-3 p-0 text-[13px] lg:grid-cols-4">
        {steps.map((s, i) => {
          const st = stepState(i);
          return (
            <li key={s} aria-current={st === 'current' ? 'step' : undefined}
              className={cn('flex items-center gap-2', st === 'done' && 'font-medium text-emerald-700', st === 'current' && 'font-semibold text-cyan-700', st === 'todo' && 'text-slate-700')}>
              <StepDot n={i + 1} state={st} />
              {s}
            </li>
          );
        })}
      </ol>

      <form onSubmit={submit}>
        <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-5">
            {required.map((n) => (
              <section key={n.key} aria-labelledby={`n-${n.key}`} className={cn(cardCls, 'flex-1 gap-3.5')}>
                <div className="flex items-baseline gap-2">
                  <h2 id={`n-${n.key}`} className="m-0 flex-1 text-lg font-semibold">{n.title}</h2>
                  <span className="font-mono text-xs text-slate-600">v {n.version}</span>
                </div>
                {n.answeredOlderVersion && (
                  <p className="m-0 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px]">This notice changed since you last answered. Please read it again.</p>
                )}
                <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-slate-700">{n.text}</p>
                <label className="mt-auto flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" className="size-4 accent-primary" checked={answers[n.key] === 'Accepted'}
                    onChange={(e) => setAnswers((a) => ({ ...a, [n.key]: e.target.checked ? 'Accepted' : undefined }))} />
                  I have read this and agree
                </label>
                {answers[n.key] === 'Accepted' && n.currentChoice === 'Accepted' && !n.answeredOlderVersion && (
                  <span className="whitespace-nowrap text-[13px] font-medium text-emerald-700">✓ Agreed</span>
                )}
              </section>
            ))}
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {choices.map((n) => (
              <section key={n.key} aria-labelledby={`n-${n.key}`} className="flex flex-1 flex-col gap-4 rounded-[10px] border-2 border-primary bg-surface p-[22px] shadow-[0_6px_20px_rgb(79_70_229/0.12)] motion-safe:animate-fade-up">
                <div className="flex items-baseline gap-2">
                  <h2 id={`n-${n.key}`} className="m-0 flex-1 text-[22px] font-semibold leading-snug">{n.title}</h2>
                  <span className="font-mono text-xs text-slate-600">v {n.version}</span>
                </div>
                {n.answeredOlderVersion && (
                  <p className="m-0 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px]">This notice changed since you last answered. Please read it again.</p>
                )}
                <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-slate-700">{n.text}</p>
                {/* Both answers carry equal weight: the camera is optional and off unless the candidate says Yes. */}
                <div role="radiogroup" aria-label={n.title} className="flex flex-col gap-2">
                  {(['Accepted', 'Declined'] as const).map((choice) => {
                    const on = answers[n.key] === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setAnswers((a) => ({ ...a, [n.key]: choice }))}
                        className={cn(on ? btn.primary : btn.secondary, 'h-11 w-full text-[15px] font-semibold')}
                      >
                        {on && <span aria-hidden>✓</span>}
                        {choice === 'Accepted' ? 'Yes' : 'No, continue without camera'}
                      </button>
                    );
                  })}
                </div>
                <p className="m-0 text-[13px] leading-normal text-slate-700">Saying No is allowed. It doesn't change your scores, and you can continue straight away.</p>
                <div role="note" className="mt-auto flex items-start gap-2 rounded-md bg-slate-100 px-3 py-2.5 text-[13px] leading-snug text-ink">
                  <Lock size={14} className="mt-0.5 shrink-0 text-slate-700" aria-hidden />
                  <span>Your choice is recorded with the notice version. You can change it later on the Privacy page.</span>
                </div>
              </section>
            ))}
          </div>

          <section aria-labelledby="ob3" className={cn(cardCls, 'gap-3')}>
            <h2 id="ob3" className="m-0 text-lg font-semibold">Device check</h2>
            <ul className="m-0 flex list-none flex-col p-0 text-sm">
              <Row label="Microphone"><span className="text-right text-slate-700">Checked when the interview starts</span></Row>
              <Row label="Speakers">
                <button type="button" onClick={playTestSound} className="whitespace-nowrap text-sm font-medium text-cyan-700 underline underline-offset-2">Play test sound</button>
              </Row>
              <Row label="Connection">
                {online ? <span className="whitespace-nowrap font-medium text-emerald-700">✓ Online</span> : <span className="font-medium text-amber-800">Offline</span>}
              </Row>
              <Row label="Browser">
                {browserOk ? <span className="whitespace-nowrap font-medium text-emerald-700">✓ Supported</span> : <span className="text-right font-medium text-amber-800">May not support audio</span>}
              </Row>
              <Row label="Camera">
                <span className="text-right text-slate-700">{camera === undefined ? 'Waiting for your choice' : camera === 'Accepted' ? 'Presence check only' : 'Not used'}</span>
              </Row>
            </ul>
            <label className="mt-1 flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked readOnly disabled className="size-4 accent-primary" />
              Show captions during the interview
            </label>
            <p className="m-0 text-xs text-slate-600">Captions are always on: every question is also shown as text.</p>
          </section>

          <section aria-labelledby="ob4" className={cn(cardCls, 'gap-3')}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="ob4" className="m-0 text-lg font-semibold">Practice task</h2>
              <SampleBadge phase={phase.tryIt} />
            </div>
            <p className="m-0 text-sm leading-normal text-slate-700">Try the editor and the agent. Practice doesn't count.</p>
            <pre aria-label="Practice code" className="m-0 whitespace-pre-wrap rounded-md border border-slate-200 bg-page p-3 font-mono text-xs leading-5 text-ink">
              <span className="text-cyan-700">public static int</span> Add(<span className="text-cyan-700">int</span> a, <span className="text-cyan-700">int</span> b){'\n'}    =&gt; a - b;
            </pre>
            <AiSuggest label="AI suggests">
              <span><b className="font-semibold">Agent step 1:</b> change <code className="font-mono text-xs">-</code> to <code className="font-mono text-xs">+</code></span>
              <div className="mt-2 flex gap-1.5">
                <button type="button" className={cn(btn.primary, 'h-[30px] px-3 text-xs font-medium')} disabled title={soon(phase.tryIt)}>Approve</button>
                <button type="button" className={cn(btn.secondary, 'h-[30px] px-3 text-xs')} disabled title={soon(phase.tryIt)}>Reject</button>
              </div>
            </AiSuggest>
            <button type="button" className={cn(btn.secondary, 'mt-auto h-[38px] w-full text-sm')} disabled title={soon(phase.tryIt)}>▶ Run practice test</button>
          </section>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className={cn(btn.primary, 'h-11 px-5 text-[15px]')} disabled={busy || !ready}>{busy ? 'Saving…' : 'Save my answers'}</button>
            <p className="m-0 text-xs text-slate-600">Can't agree to a required notice? Contact the company for an alternative.</p>
          </div>
        </div>
      </form>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* A9 · Privacy                                                        */
/* ------------------------------------------------------------------ */

interface HistoryEntry { noticeKey: string; noticeVersion: string; choice: 'Accepted' | 'Declined'; recordedAt: string }

const stamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

/** A9 Privacy: consent history straight from the consent record (the source of truth); see/correct/delete arrive in Phase 10. */
export function CandidatePrivacy() {
  const { me } = useCandidate();
  const navigate = useNavigate();
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const byKey = Object.fromEntries(me.notices.map((n) => [n.key, n]));
  const hasChoice = me.notices.some((n) => n.kind === 'Choice');
  const later = soon(phase.privacy);

  useEffect(() => {
    api.get<HistoryEntry[]>('/api/v1/candidate/consents').then(setHistory).catch(() => setError('Could not load your consent history.'));
  }, []);

  return (
    <>
      <PageHeader title="Your data and privacy" intro="See what we hold, fix mistakes in your transcript, or ask us to delete it." />
      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="see-h" className={cn(cardCls, 'gap-3')}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="see-h" className="m-0 flex-1 text-base font-semibold">See my data</h2>
              <SampleBadge phase={phase.privacy} />
              <label className="flex items-center gap-2 text-[13px] text-slate-700">
                Company
                <Select size="sm" disabled title={later}><option>{me.companyName}</option></Select>
              </label>
            </div>
            <ul className="m-0 flex list-none flex-col p-0">
              {myData.map((d) => (
                <li key={d.what} className="flex items-center justify-between gap-3 border-b border-slate-200 py-2.5 text-sm last:border-b-0">
                  <span>{d.what}<span className="block text-xs text-slate-600">{d.meta}</span></span>
                  {d.view ? (
                    <button type="button" className={cn(btn.link, 'text-[13px]')} disabled title={later}>View</button>
                  ) : (
                    <span className="whitespace-nowrap text-[13px] text-slate-600">Not released yet</span>
                  )}
                </li>
              ))}
            </ul>
            <button type="button" className={cn(btn.secondary, 'mt-auto h-9 self-start px-3.5 text-sm')} disabled title={later}>Download everything (.zip)</button>
          </section>

          <section aria-labelledby="fix-h" className={cn(cardCls, 'gap-3')}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="fix-h" className="m-0 flex-1 text-base font-semibold">Correct my transcript</h2>
              <SampleBadge phase={phase.privacy} />
            </div>
            <p className="m-0 text-[13px] text-slate-700">A person checks every correction against the audio. The original stays on record next to your fix.</p>
            <div className="mt-auto overflow-hidden rounded-lg border border-slate-200">
              {transcriptSample.map((t) => (
                <div key={t.at} className="border-b border-slate-200 px-3 py-2.5 text-sm leading-normal">
                  <span className="mr-2 font-mono text-xs text-slate-600">{t.at}</span>{t.text}
                </div>
              ))}
              <div className="flex flex-col gap-2 bg-amber-50 px-3 py-2.5 text-sm leading-normal">
                <div><span className="mr-2 font-mono text-xs text-slate-600">{transcriptFix.at}</span><s className="text-amber-800">{transcriptFix.heard}</s></div>
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
                  What you said
                  <input type="text" defaultValue={transcriptFix.fixed} disabled title={later} className="h-9 w-full min-w-0 rounded-md border border-primary bg-surface px-2.5 text-sm font-normal text-ink disabled:cursor-not-allowed" />
                </label>
                <div className="flex gap-2">
                  <button type="button" className={cn(btn.primary, 'h-8 px-3 text-[13px]')} disabled title={later}>Submit correction</button>
                  <button type="button" className={cn(btn.secondary, 'h-8 px-3 text-[13px]')} disabled title={later}>Cancel</button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="ch-h" className={cn(cardCls, 'gap-3')}>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 id="ch-h" className="m-0 flex-1 text-base font-semibold">Consent history</h2>
              <span className="text-xs text-slate-600">From the consent record · read-only</span>
            </div>
            <FormError message={error} />
            {history === null && !error && <p className="m-0 text-sm text-slate-600" role="status">Loading…</p>}
            {history && history.length === 0 && <p className="m-0 text-sm text-slate-600">Nothing recorded yet.</p>}
            {history && history.length > 0 && (
              <ol className="m-0 flex list-none flex-col p-0">
                {history.map((h, i) => {
                  const n = byKey[h.noticeKey];
                  const isChoice = n?.kind === 'Choice';
                  const label = isChoice ? (h.choice === 'Accepted' ? 'Yes' : 'No') : h.choice;
                  return (
                    <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-slate-200 py-3 last:border-b-0">
                      <span className="text-sm font-medium">
                        {n?.title ?? h.noticeKey}: <b className={cn('font-semibold', h.choice === 'Accepted' ? 'text-emerald-700' : 'text-slate-700')}>{label}</b>
                      </span>
                      <span className="text-right font-mono text-xs text-slate-600">v{h.noticeVersion}</span>
                      <span className="col-span-2 text-xs text-slate-600">{me.companyName} · Notice v{h.noticeVersion} · {stamp(h.recordedAt)}</span>
                    </li>
                  );
                })}
              </ol>
            )}
            {hasChoice && <p className="m-0 text-xs text-slate-600">Saying No to the camera never affects your scores.</p>}
            <button type="button" className={cn(btn.secondary, 'mt-auto h-9 self-start px-3.5 text-sm')} onClick={() => navigate('/candidate/onboarding')}>
              Review or change my answers
            </button>
          </section>

          <section aria-labelledby="del-h" className={cn(cardCls, 'gap-3')}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="del-h" className="m-0 flex-1 text-base font-semibold">Request deletion</h2>
              <span className="text-xs text-slate-600">{later}</span>
            </div>
            <p className="m-0 text-[13px] leading-normal text-slate-700">
              We delete your transcript, code, scores and recordings within 30 days. The consent record and a note that a deletion happened are kept, as the law requires.
            </p>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-slate-700">
              Delete data held for
              <Select size="sm" className="w-full" disabled title={later}>
                <option>{me.companyName} · {me.roleTitle}</option>
              </Select>
            </label>
            <button type="button" className={cn(btn.danger, 'h-[38px] self-start px-4 text-sm')} disabled title={later}>Request deletion</button>
            <p className="m-0 text-xs text-slate-600">We'll confirm with an email code before anything is deleted.</p>
          </section>
        </div>
      </div>
    </>
  );
}
