import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Clock, Keyboard, ListChecks, Mic, MicOff, PauseCircle, RotateCcw, Timer, Volume2, Wifi, WifiOff } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { api, ApiError, type Assessment as AssessmentState, type AssessmentItem } from '../../lib/api';
import { cn } from '../../lib/cn';
import { useAssessment } from './useAssessment';
import { loadAnswerMode, saveAnswerMode, speak, stopSpeaking, useListener, VOICE, voiceSupported, type AnswerMode, type Transcript } from './useVoice';

const stageNames: Record<number, { title: string; intro: string }> = {
  1: { title: 'Introduction', intro: 'A short conversation with the Interview Agent about your experience.' },
  2: { title: 'Technical questions', intro: 'This stage is timed. Answer what you can; you can skip a question and move on.' },
  3: { title: 'About your own answers', intro: 'The Interview Agent asks how you approached what you wrote.' },
};

function formatTime(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Visible countdown for the timed stage; the server is the source of truth (it closes the stage itself). */
function StageTimer({ secondsLeft, paused }: { secondsLeft: number; paused: boolean }) {
  const [left, setLeft] = useState(secondsLeft);
  useEffect(() => {
    setLeft(secondsLeft);
  }, [secondsLeft]);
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

/** Microphone check before choosing a voice interview: asks permission and shows that we can hear the candidate. */
function MicCheck({ onResult }: { onResult: (ok: boolean) => void }) {
  const [state, setState] = useState<'idle' | 'testing' | 'ok' | 'quiet' | 'blocked'>('idle');
  const [level, setLevel] = useState(0);
  async function test() {
    setState('testing');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      let peak = 0;
      const started = performance.now();
      await new Promise<void>((resolve) => {
        const id = window.setInterval(() => {
          analyser.getFloatTimeDomainData(data);
          const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
          peak = Math.max(peak, rms);
          setLevel(Math.min(1, rms * 12));
          if (performance.now() - started > 4000) { window.clearInterval(id); resolve(); }
        }, 100);
      });
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      const ok = peak > VOICE.minLevel;
      setState(ok ? 'ok' : 'quiet');
      onResult(ok);
    } catch {
      setState('blocked');
      onResult(false);
    }
  }
  return (
    <div className="mt-4 rounded-xl border border-line p-4 text-sm">
      {state === 'testing' ? (
        <div role="status">
          <p className="font-medium">Say a few words…</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line"><div className="h-full bg-primary transition-all" style={{ width: `${level * 100}%` }} /></div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => void test()}><Mic size={16} aria-hidden /> Test my microphone</Button>
          {state === 'ok' && <span className="text-emerald-700" role="status">We can hear you clearly.</span>}
          {state === 'quiet' && <span className="text-amber-700" role="status">We could not hear you. Check the microphone, or choose typing.</span>}
          {state === 'blocked' && <span className="text-danger" role="status">Microphone permission was not given. You can type instead.</span>}
        </div>
      )}
    </div>
  );
}

/** P04-02 preflight: what to expect, choose voice or typing, quick checks, then a deliberate start. */
function Preflight({ assessment, onStart, busy, mode, setMode }: {
  assessment: AssessmentState; onStart: () => void; busy: boolean; mode: AnswerMode; setMode: (m: AnswerMode) => void;
}) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const online = typeof navigator === 'undefined' || navigator.onLine;
  const canVoice = voiceSupported();
  return (
    <div className="stagger max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Before you start</p>
        <h1 className="mt-2 text-3xl font-bold">Your interview{assessment.roleTitle && <> for {assessment.roleTitle}</>}</h1>
        <p className="mt-2 text-ink-muted">About 30 minutes. Your answers save as you go.</p>
      </div>
      <Card title="How it works" icon={ListChecks}>
        <ol className="space-y-3 text-sm">
          <li><strong>1. Introduction</strong> (about 5 minutes): a conversation with the Interview Agent about your experience.</li>
          <li><strong>2. Technical questions</strong> (<strong>{assessment.stage2Minutes} minutes, timed</strong>): explain, and write short code or SQL.</li>
          <li><strong>3. About your own answers</strong> (about 5 minutes): the agent asks how you approached what you wrote.</li>
        </ol>
        <p className="mt-4 text-sm text-ink-muted">AI runs the interview; a person at the company reviews your answers and makes every decision.</p>
      </Card>
      <Card title="How would you like to answer?" icon={Mic}>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Answer mode</legend>
          {([
            ['voice', 'Speak with the agent', 'The agent talks; you answer out loud — no buttons needed. Code and SQL are typed.'],
            ['typing', 'Type my answers', 'Everything in writing. Best for quiet places or if you prefer it.'],
          ] as const).map(([value, title, text]) => (
            <label key={value} className={cn('cursor-pointer rounded-xl border p-4 transition', mode === value ? 'border-primary bg-primary/5' : 'border-line hover:bg-page',
              value === 'voice' && !canVoice && 'pointer-events-none opacity-50')}>
              <input type="radio" name="mode" className="sr-only" checked={mode === value} disabled={value === 'voice' && !canVoice} onChange={() => setMode(value)} />
              <span className="block font-semibold">{title}{value === 'voice' && ' (recommended)'}</span>
              <span className="mt-1 block text-sm text-ink-muted">{text}</span>
            </label>
          ))}
        </fieldset>
        {mode === 'voice' && <MicCheck onResult={() => undefined} />}
        <p className="mt-4 text-xs text-ink-muted">Voice is optional. Your speech is turned into text on our own server and the recording is deleted straight away —
          only the text of your answer is kept. You can switch to typing at any time.</p>
      </Card>
      <Card title="Quick checks" icon={online ? Wifi : WifiOff}>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-success" aria-hidden /> Browser supported</li>
          <li className="flex items-center gap-2">
            {online ? <CheckCircle2 size={16} className="text-success" aria-hidden /> : <WifiOff size={16} className="text-danger" aria-hidden />}
            {online ? 'Connected' : 'You seem to be offline. Reconnect before starting.'}
          </li>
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
          <Button className="h-11" disabled={!ready || busy || !online} onClick={onStart}>{busy ? 'Starting…' : 'Start my interview'}</Button>
        </div>
      )}
    </div>
  );
}

function AgentBubble({ children, thinking }: { children?: ReactNode; thinking?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet to-aqua text-xs font-bold text-white" aria-hidden>AI</span>
      <div className="ai-border max-w-[85%] rounded-2xl rounded-tl-sm bg-surface px-4 py-3 text-[15px] leading-relaxed shadow-sm">
        {thinking ? (
          <span className="inline-flex items-center gap-1" role="status" aria-label="The Interview Agent is thinking">
            {[0, 1, 2].map((i) => <span key={i} className="size-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: `${i * 150}ms` }} />)}
          </span>
        ) : children}
      </div>
    </div>
  );
}

function CandidateBubble({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <div className="flex justify-end">
      <div className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm px-4 py-3 text-[15px] leading-relaxed',
        muted ? 'border border-dashed border-line text-ink-muted' : 'bg-primary/10')}>{children}</div>
    </div>
  );
}

/** Typed answer box (also used to edit a spoken transcript). Autosaves; reports paste size only (#138). */
function TypedComposer({ item, initialText, code, busy, onSubmit, onSkip }: {
  item: AssessmentItem; initialText?: string; code?: boolean; busy: boolean; onSubmit: (text: string) => void; onSkip: () => void;
}) {
  const [text, setText] = useState(initialText ?? item.draft ?? '');
  const [savedAt, setSavedAt] = useState<string | null>(item.draftSavedAt);
  const dirty = useRef(false);
  const latest = useRef(text);
  const url = `/api/v1/candidate/assessment/items/${item.id}`;

  const save = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    try {
      await api.patch(url + '/draft', { text: latest.current });
      setSavedAt(new Date().toISOString());
    } catch {
      dirty.current = true;
    }
  }, [url]);

  useEffect(() => {
    const id = window.setInterval(() => void save(), 5000); // autosave target ≤ 10 s
    return () => window.clearInterval(id);
  }, [save]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (text.trim()) onSubmit(text);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label htmlFor={`a-${item.id}`} className="sr-only">Your answer</label>
      <textarea id={`a-${item.id}`} value={text} disabled={busy} rows={code ? 10 : 5} spellCheck={!code}
        onChange={(e) => { setText(e.target.value); latest.current = e.target.value; dirty.current = true; }}
        onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}
        onPaste={(e: ClipboardEvent<HTMLTextAreaElement>) => {
          void api.post('/api/v1/candidate/assessment/events', { kind: 'paste', value: e.clipboardData.getData('text').length, itemId: item.id }).catch(() => undefined);
        }}
        className={cn('w-full rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed shadow-sm transition focus:border-primary focus:shadow-[0_0_0_4px_rgb(79_70_229/0.15)] focus:outline-none',
          code && 'font-mono')} />
      <p className="text-xs text-ink-muted">{savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : 'Drafts save automatically.'} · Ctrl+Enter to send</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-11" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send answer'}</Button>
        <Button variant="ghost" disabled={busy} onClick={onSkip}>Skip this question</Button>
      </div>
    </form>
  );
}

type VoicePhase = 'speaking' | 'listening' | 'review' | 'retry' | 'error';

/**
 * Hands-free turn (voice mode): the agent speaks the question, the microphone opens by itself, the end of the answer is
 * detected from silence, the speech becomes text, and a clear answer is sent automatically after a short countdown.
 * Unclear speech is never sent without the candidate checking it. Typing is always one tap away.
 */
function VoiceComposer({ item, intro, busy, onSubmit, onSkip, onType }: {
  item: AssessmentItem; intro?: string; busy: boolean; onSubmit: (text: string) => void; onSkip: () => void; onType: (text?: string) => void;
}) {
  const listener = useListener();
  const [phase, setPhase] = useState<VoicePhase>('speaking');
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [countdown, setCountdown] = useState(VOICE.autoSendSeconds);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);
  const greeted = useRef(false); // the greeting is spoken once, before the first question

  const turn = useCallback(async (withQuestion: boolean) => {
    const id = ++run.current;
    setTranscript(null);
    setError(null);
    if (withQuestion && item.question) {
      setPhase('speaking');
      const withIntro = intro && !greeted.current;
      greeted.current = true;
      await speak(withIntro ? `${intro} ${item.question}` : item.question);
      if (id !== run.current) return;
    }
    setPhase('listening');
    try {
      const result = await listener.listen(item.id);
      if (id !== run.current) return;
      if (!result) {
        setPhase('retry');
        return;
      }
      setTranscript(result);
      setCountdown(VOICE.autoSendSeconds);
      setPhase('review');
    } catch (e) {
      if (id !== run.current) return;
      setError(e instanceof ApiError ? e.message : 'The microphone is not available. You can type your answer instead.');
      setPhase('error');
    }
  }, [item.id, item.question, intro, listener]);

  useEffect(() => {
    void turn(true);
    return () => {
      run.current++;
      listener.cancel();
      stopSpeaking();
    };
  }, [item.id]); // one conversation turn per question; later renders must not restart it

  // Clear answers send themselves after a short countdown; unclear ones wait for the candidate.
  useEffect(() => {
    if (phase !== 'review' || !transcript || transcript.lowConfidence) return;
    if (countdown <= 0) {
      onSubmit(transcript.text);
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, transcript, countdown, onSubmit]);

  return (
    <div className="space-y-3" aria-live="polite">
      {phase === 'speaking' && (
        <p className="flex items-center gap-2 text-sm text-ink-muted"><Volume2 size={16} className="animate-pulse text-primary" aria-hidden /> The agent is asking…</p>
      )}
      {phase === 'listening' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <span className={cn('grid size-10 place-items-center rounded-full text-white', listener.state === 'hearing' ? 'bg-primary' : 'bg-primary/60')}>
            <Mic size={18} aria-hidden />
          </span>
          <div className="min-w-40 flex-1">
            <p className="text-sm font-semibold">
              {listener.state === 'transcribing' ? 'Turning your answer into text…' : listener.state === 'hearing' ? 'Listening… pause when you are done' : 'Listening — speak when you are ready'}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full bg-primary transition-[width] duration-100" style={{ width: `${Math.round(listener.level * 100)}%` }} />
            </div>
          </div>
          <span className="font-mono text-xs text-ink-muted">{formatTime(listener.seconds)}</span>
          {listener.state !== 'transcribing' && <Button variant="secondary" className="h-9" onClick={listener.finish}>I'm done</Button>}
        </div>
      )}
      {phase === 'review' && transcript && (
        <>
          <CandidateBubble>{transcript.text}</CandidateBubble>
          {transcript.lowConfidence ? (
            <p className="text-sm text-amber-700" role="status">Some words may not be right. Please check before sending.</p>
          ) : (
            <p className="text-right text-sm text-ink-muted" role="status">Sending in {countdown}…</p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => { run.current++; onType(transcript.text); }}>Edit</Button>
            <Button variant="secondary" onClick={() => void turn(false)}><RotateCcw size={14} aria-hidden /> Say it again</Button>
            <Button disabled={busy} onClick={() => onSubmit(transcript.text)}>Send now</Button>
          </div>
        </>
      )}
      {phase === 'retry' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink-muted">I didn't catch anything. Take your time.</span>
          <Button variant="secondary" className="h-9" onClick={() => void turn(false)}><Mic size={14} aria-hidden /> Listen again</Button>
        </div>
      )}
      {phase === 'error' && <FormError message={error} />}
      <div className="flex flex-wrap gap-2 border-t border-line pt-3 text-sm">
        <Button variant="ghost" className="h-9" onClick={() => { run.current++; listener.cancel(); stopSpeaking(); onType(); }}><Keyboard size={14} aria-hidden /> Type instead</Button>
        <Button variant="ghost" className="h-9" onClick={() => void turn(true)}><Volume2 size={14} aria-hidden /> Repeat the question</Button>
        <Button variant="ghost" className="h-9" disabled={busy} onClick={() => { run.current++; listener.cancel(); stopSpeaking(); onSkip(); }}>Skip</Button>
      </div>
    </div>
  );
}

/** One open question: voice or typed, per mode and question type. */
function Answer({ item, intro, mode, onAssessment, onError }: {
  item: AssessmentItem; intro?: string; mode: AnswerMode; onAssessment: (a: AssessmentState) => void; onError: (m: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState<{ text?: string } | null>(null);
  useEffect(() => {
    setTyping(null);
  }, [item.id]);
  const url = `/api/v1/candidate/assessment/items/${item.id}`;

  const act = useCallback(async (path: string, body?: unknown) => {
    setBusy(true);
    onError(null);
    try {
      onAssessment(await api.post<AssessmentState>(url + path, body));
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'Could not reach the server. Your answer is kept here; try again.');
    } finally {
      setBusy(false);
    }
  }, [url, onAssessment, onError]);
  const submit = useCallback((text: string) => void act('/answer', { text }), [act]);
  const skip = useCallback(() => void act('/skip'), [act]);

  if (mode === 'voice' && !item.writtenAnswer && !typing) {
    return <VoiceComposer key={item.id} item={item} intro={intro} busy={busy} onSubmit={submit} onSkip={skip} onType={(text) => setTyping({ text })} />;
  }
  return (
    <div className="space-y-2">
      {mode === 'voice' && item.writtenAnswer && <p className="text-xs text-ink-muted">This one needs code or SQL, so please type it.</p>}
      <TypedComposer key={item.id + (typing?.text ?? '')} item={item} initialText={typing?.text} code={item.writtenAnswer} busy={busy} onSubmit={submit} onSkip={skip} />
    </div>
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

/** Candidate interview (Phase 4): preflight, spoken or typed conversation, timed technical stage, live updates, technical pause. */
export function Assessment() {
  const navigate = useNavigate();
  const { refresh } = useCandidate();
  const { assessment, setAssessment, error, setError, live } = useAssessment();
  const [busy, setBusy] = useState(false);
  const [mode, setModeState] = useState<AnswerMode>(() => loadAnswerMode() ?? (voiceSupported() ? 'voice' : 'typing'));
  const setMode = (m: AnswerMode) => { setModeState(m); saveAnswerMode(m); if (m === 'typing') stopSpeaking(); };
  const bottom = useRef<HTMLDivElement | null>(null);

  // #138 Integrity hooks: leaving and returning to the page are noted (never used to fail anyone, D28).
  useEffect(() => {
    if (!assessment?.started || assessment.state === 'Completed') return;
    const send = (kind: string) => void api.post('/api/v1/candidate/assessment/events', { kind, value: 0, itemId: assessment.currentItemId }).catch(() => undefined);
    const onVisibility = () => send(document.hidden ? 'focus_lost' : 'focus_returned');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [assessment?.started, assessment?.state, assessment?.currentItemId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [assessment?.currentItemId, assessment?.items.length]);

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

  if (!assessment) return <p className="text-sm text-ink-muted" role="status">{error ?? 'Loading…'}</p>;
  if (!assessment.started) {
    return (
      <>
        <FormError message={error} />
        <Preflight assessment={assessment} busy={busy} mode={mode} setMode={setMode}
          onStart={() => void run(() => api.post<AssessmentState>('/api/v1/candidate/assessment/start'))} />
      </>
    );
  }
  if (assessment.state === 'Completed') {
    return (
      <div className="stagger max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Done</p>
          <h1 className="mt-2 text-3xl font-bold">Thank you — your interview is complete</h1>
        </div>
        <Card title="What happens next" icon={CheckCircle2}>
          <p className="text-sm text-ink-muted">A person at the company reviews your answers and makes the decision. AI helped run the interview but does not decide.
            The company will contact you. You can close this page.</p>
          <div className="mt-auto pt-5"><Button variant="secondary" onClick={() => { void refresh(); navigate('/candidate/invitations'); }}>Back to my invitation</Button></div>
        </Card>
      </div>
    );
  }

  const stage = stageNames[assessment.stage]!;
  const current = assessment.items.find((i) => i.id === assessment.currentItemId);
  const stageItems = assessment.items.filter((i) => i.stage === assessment.stage);
  const firstName = assessment.candidateName?.split(' ')[0];
  const conversational = assessment.stage !== 2;
  const greeting = `Hi${firstName ? ` ${firstName}` : ''}, I'm the Interview Agent${assessment.companyName ? ` for ${assessment.companyName}` : ''}. `
    + `I'll ask you a few questions about your experience — just answer naturally${mode === 'voice' ? ', out loud' : ''}. A person at the company makes every decision.`;
  const firstQuestion = stageItems[0];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="stagger">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Stage {assessment.stage} of 3</p>
          <h1 className="mt-2 text-3xl font-bold">{stage.title}</h1>
          <p className="mt-1 text-ink-muted">{stage.intro}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {assessment.secondsLeft !== null && <StageTimer secondsLeft={assessment.secondsLeft} paused={assessment.systemPaused} />}
          {voiceSupported() && (
            <Button variant="ghost" className="h-8 text-xs" onClick={() => setMode(mode === 'voice' ? 'typing' : 'voice')}>
              {mode === 'voice' ? <><MicOff size={14} aria-hidden /> Switch to typing</> : <><Mic size={14} aria-hidden /> Switch to voice</>}
            </Button>
          )}
        </div>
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

      {conversational ? (
        <section aria-label="Conversation with the Interview Agent" className="space-y-4">
          {assessment.stage === 1 && (
            <AgentBubble>{greeting}</AgentBubble>
          )}
          {stageItems.map((i) => (
            <div key={i.id} className="space-y-3">
              {i.status === 'Generating' ? <AgentBubble thinking /> : i.question && (
                <AgentBubble>
                  {i.question}
                  {i.about && <span className="mt-1 block text-xs text-ink-muted">{i.about}</span>}
                </AgentBubble>
              )}
              {i.status === 'Answered' && i.answer && <CandidateBubble>{i.answer}</CandidateBubble>}
              {i.status !== 'Answered' && i.status !== 'Open' && i.status !== 'Generating' && <CandidateBubble muted>{statusLabel[i.status].label}{i.note ? ` — ${i.note}` : ''}</CandidateBubble>}
              {i.id === current?.id && i.status === 'Open' && (
                <div className="pl-12"><Answer item={i} intro={assessment.stage === 1 && i.id === firstQuestion?.id ? greeting : undefined} mode={mode} onAssessment={setAssessment} onError={setError} /></div>
              )}
            </div>
          ))}
          {!current && <AgentBubble thinking />}
        </section>
      ) : current ? (
        <Card ai={current.byAgent} title="Question" icon={Clock}>
          {current.status === 'Generating' ? <AgentBubble thinking /> : (
            <div className="space-y-4">
              <p className="text-lg font-medium leading-relaxed">{current.question}</p>
              <Answer item={current} mode={mode} onAssessment={setAssessment} onError={setError} />
            </div>
          )}
        </Card>
      ) : (
        <Card title="Please wait" icon={Clock}><p className="text-sm text-ink-muted" role="status">Moving to the next step…</p></Card>
      )}
      <div ref={bottom} />
    </div>
  );
}
