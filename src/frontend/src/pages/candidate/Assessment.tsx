import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Clock, ListChecks, MessageSquareText, PauseCircle, Timer, Wifi, WifiOff } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { AgentChip } from '../../components/ui/AgentChip';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { StatusChip } from '../../components/ui/StatusChip';
import { api, ApiError, type Assessment as AssessmentState, type AssessmentItem } from '../../lib/api';
import { cn } from '../../lib/cn';
import { useAssessment } from './useAssessment';

const stageNames: Record<number, { title: string; intro: string }> = {
  1: { title: 'Introduction', intro: 'Tell us about your experience in your own words. There are no wrong answers here.' },
  2: { title: 'Technical questions', intro: 'This stage is timed. Answer what you can; you can skip a question and move on.' },
  3: { title: 'About your own answers', intro: 'The Interview Agent asks about what you wrote, so you can explain your thinking.' },
};

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Visible countdown for the timed stage; the server is the source of truth (it closes the stage itself). */
function StageTimer({ secondsLeft, paused }: { secondsLeft: number; paused: boolean }) {
  const [left, setLeft] = useState(secondsLeft);
  useEffect(() => setLeft(secondsLeft), [secondsLeft]);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [paused]);
  const minutes = Math.ceil(left / 60);
  const announce = left > 0 && [10, 5, 1].includes(minutes) && left % 60 === 0 ? `${minutes} minute${minutes > 1 ? 's' : ''} left` : '';
  return (
    <div className={cn('inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-lg font-semibold',
      left <= 60 ? 'border-danger/40 bg-danger/5 text-danger' : 'border-line bg-surface')}>
      <Timer size={18} aria-hidden />
      <span aria-label={`Time left ${formatTime(left)}`}>{formatTime(left)}</span>
      {paused && <span className="font-sans text-xs font-medium text-ink-muted">paused</span>}
      <span className="sr-only" aria-live="polite">{announce}</span>
    </div>
  );
}

function Steps({ stage }: { stage: number }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Stages">
      {[1, 2, 3].map((n) => (
        <li key={n} aria-current={n === stage ? 'step' : undefined}
          className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold',
            n < stage ? 'border-success/40 bg-success/5 text-emerald-700' : n === stage ? 'border-primary bg-primary/5 text-primary' : 'border-line text-ink-muted')}>
          {n < stage ? <CheckCircle2 size={14} aria-hidden /> : <span aria-hidden>{n}</span>}
          {stageNames[n]!.title}
        </li>
      ))}
    </ol>
  );
}

/** P04-02 preflight: what to expect, quick checks, then a deliberate start. */
function Preflight({ assessment, onStart, busy }: { assessment: AssessmentState; onStart: () => void; busy: boolean }) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const online = typeof navigator === 'undefined' || navigator.onLine;
  return (
    <div className="stagger max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Before you start</p>
        <h1 className="mt-2 text-3xl font-bold">Your assessment{assessment.roleTitle && <> for {assessment.roleTitle}</>}</h1>
        <p className="mt-2 text-ink-muted">About 30 minutes. Everything is typed, and your answers save automatically.</p>
      </div>
      <Card title="How it works" icon={ListChecks}>
        <ol className="space-y-3 text-sm">
          <li><strong>1. Introduction</strong> (about 5 minutes, not timed): a few questions about your experience.</li>
          <li><strong>2. Technical questions</strong> (<strong>{assessment.stage2Minutes} minutes, timed</strong>): explain or write short code or SQL.</li>
          <li><strong>3. About your own answers</strong> (about 5 minutes): the Interview Agent asks how you approached what you wrote.</li>
        </ol>
        <p className="mt-4 text-sm text-ink-muted">AI helps run the interview; a person at the company reviews your answers and makes every decision.</p>
      </Card>
      <Card title="Quick checks" icon={online ? Wifi : WifiOff}>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-success" aria-hidden /> Browser supported</li>
          <li className="flex items-center gap-2">
            {online ? <CheckCircle2 size={16} className="text-success" aria-hidden /> : <WifiOff size={16} className="text-danger" aria-hidden />}
            {online ? 'Connected' : 'You seem to be offline. Reconnect before starting.'}
          </li>
          <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-success" aria-hidden /> Works with keyboard only and screen readers</li>
        </ul>
        <p className="mt-4 text-sm text-ink-muted">Need extra time or another format? Contact the company <strong>before</strong> you start.
          If a technical problem happens on our side, your time stops and you can continue later.</p>
      </Card>
      {assessment.cannotStartReason ? (
        <div className="space-y-3">
          <FormError message={assessment.cannotStartReason} />
          <Button onClick={() => navigate('/candidate/onboarding')}>Read the notices</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={ready} onChange={(e) => setReady(e.target.checked)} />
            <span>I have about 30 minutes and I'm ready. Once I start, this is my attempt.</span>
          </label>
          <Button className="h-11" disabled={!ready || busy || !online} onClick={onStart}>{busy ? 'Starting…' : 'Start my assessment'}</Button>
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, onAnswered, onError }: { item: AssessmentItem; onAnswered: (a: AssessmentState) => void; onError: (m: string | null) => void }) {
  const [text, setText] = useState(item.draft ?? '');
  const [savedAt, setSavedAt] = useState<string | null>(item.draftSavedAt);
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);
  const latest = useRef(text);
  const url = `/api/v1/candidate/assessment/items/${item.id}`;

  useEffect(() => {
    setText(item.draft ?? '');
    setSavedAt(item.draftSavedAt);
    dirty.current = false;
  }, [item.id]); // reset only when the question changes, never while the candidate is typing

  const save = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    try {
      await api.patch(url + '/draft', { text: latest.current });
      setSavedAt(new Date().toISOString());
    } catch {
      dirty.current = true; // try again on the next tick
    }
  }, [url]);

  useEffect(() => {
    const id = window.setInterval(() => void save(), 5000); // autosave target ≤ 10 s
    return () => window.clearInterval(id);
  }, [save]);

  async function act(path: string, body?: unknown) {
    setBusy(true);
    onError(null);
    try {
      onAnswered(await api.post<AssessmentState>(url + path, body));
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'Could not reach the server. Your text is kept here; try again.');
    } finally {
      setBusy(false);
    }
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (text.trim()) void act('/answer', { text });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
  }

  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    // #138 Integrity hook: only the size of the paste is sent, never the content.
    const size = e.clipboardData.getData('text').length;
    void api.post('/api/v1/candidate/assessment/events', { kind: 'paste', value: size, itemId: item.id }).catch(() => undefined);
  }

  if (item.status === 'Generating') {
    return (
      <Card ai title="Interview Agent" icon={MessageSquareText}>
        <AgentChip agent="Interview Agent" activity={item.kind === 'CodeFollowUp' ? 'reading your answer and writing a question' : 'writing a question about your experience'} state="working" />
        <div className="mt-5 space-y-2" aria-hidden>
          <div className="h-3 w-3/4 animate-pulse rounded bg-line" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-line" />
        </div>
        <p className="mt-4 text-sm text-ink-muted" role="status">This usually takes a few seconds.</p>
        <div className="mt-auto pt-5"><Button variant="ghost" disabled={busy} onClick={() => void act('/skip')}>Skip this question</Button></div>
      </Card>
    );
  }

  return (
    <Card ai={item.byAgent} title={item.byAgent ? 'Interview Agent asks' : 'Question'} icon={MessageSquareText}>
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <p id={`q-${item.id}`} className="text-lg font-medium leading-relaxed">{item.question}</p>
        {item.about && <p className="mt-2 text-sm text-ink-muted">About: {item.about}</p>}
        <label htmlFor={`a-${item.id}`} className="sr-only">Your answer</label>
        <textarea id={`a-${item.id}`} aria-describedby={`q-${item.id} hint-${item.id}`} value={text} disabled={busy} rows={9}
          onChange={(e) => { setText(e.target.value); latest.current = e.target.value; dirty.current = true; }}
          onKeyDown={onKeyDown} onPaste={onPaste} spellCheck
          className="mt-5 w-full rounded-xl border border-line bg-surface p-4 font-mono text-sm leading-relaxed shadow-sm transition focus:border-primary focus:shadow-[0_0_0_4px_rgb(79_70_229/0.15)] focus:outline-none" />
        <p id={`hint-${item.id}`} className="mt-2 text-xs text-ink-muted">
          {savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : 'Drafts save automatically.'} · Ctrl+Enter to submit
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" className="h-11" disabled={busy || !text.trim()}>{busy ? 'Saving…' : 'Submit answer'}</Button>
          <Button variant="ghost" disabled={busy} onClick={() => void act('/skip')}>Skip this question</Button>
        </div>
      </form>
    </Card>
  );
}

const statusLabel: Record<AssessmentItem['status'], { status: 'accepted' | 'pending' | 'rejected' | 'not-assessed'; label: string }> = {
  Answered: { status: 'accepted', label: 'Answered' },
  Skipped: { status: 'rejected', label: 'Skipped' },
  TimedOut: { status: 'rejected', label: 'Time ran out' },
  NotAssessed: { status: 'not-assessed', label: 'Left out' },
  Open: { status: 'pending', label: 'Open' },
  Generating: { status: 'pending', label: 'Being written' },
};

/** Candidate typed interview (Phase 4): preflight, three stages, live updates, autosave, technical pause, finish. */
export function Assessment() {
  const navigate = useNavigate();
  const { refresh } = useCandidate();
  const { assessment, setAssessment, error, setError, live } = useAssessment();
  const [busy, setBusy] = useState(false);

  // #138 Integrity hooks: leaving and returning to the page are noted (never used to fail anyone, D28).
  useEffect(() => {
    if (!assessment?.started || assessment.state === 'Completed') return;
    const send = (kind: string) => void api.post('/api/v1/candidate/assessment/events', { kind, value: 0, itemId: assessment.currentItemId }).catch(() => undefined);
    const onVisibility = () => send(document.hidden ? 'focus_lost' : 'focus_returned');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [assessment?.started, assessment?.state, assessment?.currentItemId]);

  async function run(fn: () => Promise<AssessmentState>) {
    setBusy(true);
    setError(null);
    try {
      setAssessment(await fn());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  if (!assessment) {
    return <p className="text-sm text-ink-muted" role="status">{error ?? 'Loading…'}</p>;
  }
  if (!assessment.started) {
    return <><FormError message={error} /><Preflight assessment={assessment} busy={busy} onStart={() => void run(() => api.post<AssessmentState>('/api/v1/candidate/assessment/start'))} /></>;
  }
  if (assessment.state === 'Completed') {
    return (
      <div className="stagger max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Done</p>
          <h1 className="mt-2 text-3xl font-bold">Thank you — your assessment is complete</h1>
        </div>
        <Card title="What happens next" icon={CheckCircle2}>
          <p className="text-sm text-ink-muted">A person at the company reviews your answers and makes the decision. AI helped run the interview but does not decide.
            The company will contact you. You can close this page.</p>
          <div className="mt-auto pt-5"><Button variant="secondary" onClick={() => { void refresh(); navigate('/candidate/invitations'); }}>Back to my invitation</Button></div>
        </Card>
      </div>
    );
  }

  const current = assessment.items.find((i) => i.id === assessment.currentItemId);
  const stage = stageNames[assessment.stage]!;
  const done = assessment.items.filter((i) => i.id !== assessment.currentItemId && i.stage === assessment.stage);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="stagger">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Stage {assessment.stage} of 3</p>
          <h1 className="mt-2 text-3xl font-bold">{stage.title}</h1>
          <p className="mt-1 text-ink-muted">{stage.intro}</p>
        </div>
        {assessment.secondsLeft !== null && <StageTimer secondsLeft={assessment.secondsLeft} paused={assessment.systemPaused} />}
      </div>
      <Steps stage={assessment.stage} />

      {assessment.systemPaused && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-waiting/50 bg-waiting/10 p-4 text-sm">
          <PauseCircle size={20} className="text-amber-700" aria-hidden />
          <span className="flex-1"><strong>Technical pause.</strong> Something went wrong on our side. Your time is stopped and nothing is lost.</span>
          <Button className="h-9" disabled={busy} onClick={() => void run(() => api.post<AssessmentState>('/api/v1/candidate/assessment/resume'))}>Try again</Button>
        </div>
      )}
      {!live && <p className="flex items-center gap-2 text-xs text-ink-muted"><WifiOff size={14} aria-hidden /> Live updates unavailable — checking every few seconds.</p>}
      <FormError message={error} />

      {current ? (
        <ItemCard item={current} onAnswered={setAssessment} onError={setError} />
      ) : (
        <Card title="Please wait" icon={Clock}><p className="text-sm text-ink-muted" role="status">Moving to the next step…</p></Card>
      )}

      {done.length > 0 && (
        <details className="rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer text-sm font-semibold">Earlier in this stage ({done.length})</summary>
          <ul className="mt-4 space-y-4">
            {done.map((i) => (
              <li key={i.id} className="border-t border-line pt-4 text-sm">
                <div className="mb-1 flex items-start justify-between gap-3">
                  <p className="font-medium">{i.question ?? i.note}</p>
                  <StatusChip {...statusLabel[i.status]} />
                </div>
                {i.answer && <p className="whitespace-pre-wrap font-mono text-xs text-ink-muted">{i.answer}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
