import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Circle, Keyboard, ListChecks, Mic, PauseCircle, RotateCcw, Volume2, Wifi, WifiOff } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { AgentChip, type AgentState } from '../../components/ui/AgentChip';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { api, ApiError, type Assessment as AssessmentState, type AssessmentItem } from '../../lib/api';
import { cn } from '../../lib/cn';
import { useAssessment } from './useAssessment';
import { loadAnswerMode, saveAnswerMode, speak, stopSpeaking, useListener, VOICE, voiceSupported, type AnswerMode, type Transcript } from './useVoice';

/** The coding screen (Monaco editor) loads only when a coding task opens. */
const CodingArena = lazy(() => import('./CodingArena').then((m) => ({ default: m.CodingArena })));

const stageNames: Record<number, { title: string; intro: string }> = {
  1: { title: 'Introduction interview', intro: 'A short conversation with the Interview Agent about your experience.' },
  2: { title: 'Technical questions', intro: 'This stage is timed. Answer what you can; you can skip a question and move on.' },
  3: { title: 'About your own answers', intro: 'The Interview Agent asks how you approached what you wrote.' },
};

const CAPTIONS_KEY = 'aitr.captions';

function loadCaptions(): boolean {
  try {
    return localStorage.getItem(CAPTIONS_KEY) !== 'off';
  } catch {
    return true;
  }
}

function saveCaptions(on: boolean) {
  try {
    localStorage.setItem(CAPTIONS_KEY, on ? 'on' : 'off');
  } catch {
    /* not remembered — the page still works */
  }
}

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
    <div className={cn('inline-flex h-[34px] shrink-0 items-center gap-2 rounded-md px-3',
      paused ? 'bg-line text-ink' : left <= 60 ? 'bg-danger text-white' : 'bg-gradient-to-br from-sidebar to-sidebar-2 text-white')}>
      <span className={cn('text-xs', paused ? 'text-ink-muted' : 'text-white/75')}>{paused ? 'Paused at' : 'Time left'}</span>
      <span className="font-mono text-[15px] font-semibold" aria-label={`Time left ${formatTime(left)}${paused ? ', paused' : ''}`}>{formatTime(left)}</span>
      <span className="sr-only" aria-live="polite">{announce}</span>
    </div>
  );
}

/** Three-segment stage progress (done, current, upcoming). */
function Steps({ stage }: { stage: number }) {
  return (
    <ol className="flex shrink-0 gap-1" aria-label="Stages">
      {[1, 2, 3].map((n) => (
        <li key={n} aria-current={n === stage ? 'step' : undefined}
          aria-label={`Stage ${n}, ${stageNames[n]!.title}: ${n < stage ? 'done' : n === stage ? 'current' : 'upcoming'}`}
          className={cn('h-1.5 w-8 overflow-hidden rounded-full sm:w-10', n < stage ? 'bg-primary' : n === stage ? 'bg-primary/20' : 'bg-line')}>
          {n === stage && <span className="block h-full w-1/2 rounded-full bg-primary" />}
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
          <li><strong>1. Introduction interview</strong> (about 5 minutes): a conversation with the Interview Agent about your experience.</li>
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

/** "The Interview Agent is thinking" dots. */
function Thinking() {
  return (
    <span className="inline-flex items-center gap-1" role="status" aria-label="The Interview Agent is writing the next question">
      {[0, 1, 2].map((i) => <span key={i} className="size-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: `${i * 150}ms` }} />)}
    </span>
  );
}

/** White panel used for the question, the answer and the side columns. */
function Panel({ children, className, ai, label }: { children: ReactNode; className?: string; ai?: boolean; label?: string }) {
  return (
    <section aria-label={label}
      className={cn('flex flex-col gap-3.5 rounded-[var(--radius-card)] bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6', ai ? 'ai-border' : 'border border-line', className)}>
      {children}
    </section>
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
        className={cn('w-full resize-y rounded-lg border border-line bg-surface px-3.5 py-3 text-[15px] leading-relaxed transition focus:border-primary focus:shadow-[0_0_0_4px_rgb(79_70_229/0.15)] focus:outline-none',
          code && 'font-mono text-sm')} />
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-40 flex-1 text-xs text-ink-muted">{savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : 'Drafts save automatically.'} · Ctrl+Enter to send</p>
        <Button variant="ghost" disabled={busy} onClick={onSkip}>Skip this question</Button>
        <Button type="submit" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send answer'}</Button>
      </div>
    </form>
  );
}

type VoicePhase = 'speaking' | 'listening' | 'review' | 'retry' | 'error';
/** What the voice turn is doing right now, plus the words being spoken (for captions). */
type VoiceStatus = { activity: VoicePhase | 'hearing' | 'transcribing' | 'typing'; caption: string | null };

/** Sound bars driven by the real microphone level. */
function LevelBars({ level }: { level: number }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1" aria-hidden>
      {[0.45, 0.8, 1, 0.7, 0.9, 0.5].map((f, i) => (
        <span key={i} className="w-1 rounded-full bg-primary transition-[height] duration-100" style={{ height: `${Math.max(6, Math.round(36 * Math.min(1, level * f * 1.4)))}px` }} />
      ))}
    </div>
  );
}

/**
 * Hands-free turn (voice mode): the agent speaks the question, the microphone opens by itself, the end of the answer is
 * detected from silence, the speech becomes text, and a clear answer is sent automatically after a short countdown.
 * Unclear speech is never sent without the candidate checking it. Typing is always one tap away.
 */
function VoiceComposer({ item, intro, busy, onSubmit, onSkip, onType, onStatus }: {
  item: AssessmentItem; intro?: string; busy: boolean; onSubmit: (text: string) => void; onSkip: () => void; onType: (text?: string) => void;
  onStatus?: (s: VoiceStatus) => void;
}) {
  const listener = useListener();
  const [phase, setPhase] = useState<VoicePhase>('speaking');
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [countdown, setCountdown] = useState(VOICE.autoSendSeconds);
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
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
      const words = withIntro ? `${intro} ${item.question}` : item.question;
      setCaption(words);
      await speak(words);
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

  // Tell the page what the agent is doing (status chip and captions). Display only.
  useEffect(() => {
    const activity = phase === 'listening' && (listener.state === 'hearing' || listener.state === 'transcribing') ? listener.state : phase;
    onStatus?.({ activity, caption: phase === 'speaking' ? caption : null });
  }, [phase, listener.state, caption, onStatus]);

  return (
    <div className="space-y-3" aria-live="polite">
      {phase === 'speaking' && (
        <p className="flex items-center gap-2 text-sm text-ink-muted"><Volume2 size={16} className="animate-pulse text-primary" aria-hidden /> The agent is asking…</p>
      )}
      {phase === 'listening' && (
        <div className="flex flex-wrap items-start gap-4">
          {listener.state !== 'transcribing' ? (
            <div className="flex flex-col items-center gap-1">
              <button type="button" onClick={listener.finish} aria-label="I'm done — send what I said" title="I'm done"
                className={cn('grid size-14 place-items-center rounded-full bg-gradient-to-br from-primary to-violet text-white transition hover:brightness-110 active:scale-[0.97]',
                  listener.state === 'hearing' && 'animate-pulse-ring')}>
                <span className="size-4 rounded-[3px] bg-white" aria-hidden />
              </button>
              <span className="text-xs font-semibold text-primary" aria-hidden>I'm done</span>
            </div>
          ) : (
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/60 text-white"><Mic size={20} aria-hidden /></span>
          )}
          <LevelBars level={listener.level} />
          <div className="min-w-48 flex-1 self-stretch rounded-[10px] bg-page px-4 py-3.5 text-sm leading-relaxed text-slate-700">
            <p className="font-semibold text-ink">
              {listener.state === 'transcribing' ? 'Turning your answer into text…' : listener.state === 'hearing' ? 'Listening… pause when you are done' : 'Listening — speak when you are ready'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Your words appear here for you to check before they are sent.</p>
          </div>
          <span className="pt-1 font-mono text-[13px] text-ink-muted">{formatTime(listener.seconds)}</span>
        </div>
      )}
      {phase === 'review' && transcript && (
        <>
          <div className="whitespace-pre-wrap rounded-[10px] bg-page px-4 py-3.5 text-[15px] leading-relaxed" aria-label="Your answer, as we heard it">{transcript.text}</div>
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

/** Speak / Type switch for the whole interview (same as the earlier "Switch to typing / voice" button). */
function ModeSwitch({ speaking, onChange }: { speaking: boolean; onChange: (m: AnswerMode) => void }) {
  const base = 'h-[34px] whitespace-nowrap px-3.5 text-[13px] transition active:scale-[0.97]';
  return (
    <div role="group" aria-label="Answer by" className="flex overflow-hidden rounded-md border border-slate-300 bg-surface">
      <button type="button" aria-pressed={speaking} onClick={() => onChange('voice')}
        className={cn(base, 'border-r border-slate-300', speaking ? 'bg-primary/10 font-semibold text-cyan-700' : 'text-slate-700 hover:bg-page')}>
        <Mic size={13} className="mr-1.5 inline" aria-hidden />Speak
      </button>
      <button type="button" aria-pressed={!speaking} onClick={() => onChange('typing')}
        className={cn(base, !speaking ? 'bg-primary/10 font-semibold text-cyan-700' : 'text-slate-700 hover:bg-page')}>
        <Keyboard size={13} className="mr-1.5 inline" aria-hidden />Type
      </button>
    </div>
  );
}

/** One open question: voice or typed, per mode and question type, inside the "Your answer" card. */
function Answer({ item, intro, mode, setMode, hint, onAssessment, onError, onStatus }: {
  item: AssessmentItem; intro?: string; mode: AnswerMode; setMode: (m: AnswerMode) => void; hint?: string;
  onAssessment: (a: AssessmentState) => void; onError: (m: string | null) => void; onStatus: (s: VoiceStatus) => void;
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

  const voice = mode === 'voice' && !item.writtenAnswer && !typing;
  useEffect(() => {
    if (!voice) onStatus({ activity: 'typing', caption: null });
  }, [voice, onStatus]);

  return (
    <Panel label="Your answer" className="min-h-0">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-[15px] font-semibold">Your answer</h2>
        {voiceSupported() && !item.writtenAnswer && (
          <ModeSwitch speaking={voice} onChange={(m) => { setMode(m); if (m === 'voice') setTyping(null); }} />
        )}
      </div>
      {voice ? (
        <VoiceComposer key={item.id} item={item} intro={intro} busy={busy} onSubmit={submit} onSkip={skip} onType={(text) => setTyping({ text })} onStatus={onStatus} />
      ) : (
        <div className="space-y-2">
          {mode === 'voice' && item.writtenAnswer && <p className="text-xs text-ink-muted">This one needs code or SQL, so please type it.</p>}
          <TypedComposer key={item.id + (typing?.text ?? '')} item={item} initialText={typing?.text} code={item.writtenAnswer} busy={busy} onSubmit={submit} onSkip={skip} />
        </div>
      )}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </Panel>
  );
}

const statusLabel: Record<AssessmentItem['status'], string> = {
  Answered: 'Answered',
  Skipped: 'Skipped',
  TimedOut: 'Time ran out',
  NotAssessed: 'Left out',
  Open: 'Open',
  Generating: 'Being written',
};

/** Dark caption strip: the words the agent is speaking right now (voice mode). */
function Captions({ text }: { text: string }) {
  return (
    <div role="region" aria-label="Captions of what the agent is saying"
      className="flex items-start gap-2.5 rounded-md bg-gradient-to-br from-sidebar to-sidebar-2 px-3 py-1.5 text-[13px] leading-5 text-white">
      <span className="mt-0.5 shrink-0 rounded-[3px] border border-slate-500 px-1 font-mono text-[10px] font-semibold text-slate-200" aria-hidden>CC</span>
      <span className="mt-[3px] flex h-3.5 shrink-0 items-center gap-0.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-3.5 w-[3px] animate-pulse rounded-sm bg-cyan-300" style={{ animationDelay: `${i * 150}ms` }} />)}
      </span>
      <span className="min-w-0"><span className="font-semibold text-cyan-300">Speaking · </span>{text}</span>
    </div>
  );
}

/** One line in a side list: question, then the candidate's own answer or what happened to it. */
function HistoryItem({ item, index, current }: { item: AssessmentItem; index: number; current: boolean }) {
  const done = item.status === 'Answered';
  return (
    <li aria-current={current ? 'step' : undefined} className={cn('rounded-lg border bg-surface px-3.5 py-3', current ? 'border-primary/50' : 'border-line')}>
      <div className="flex items-start gap-2 text-[13px]">
        {done ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />
          : current ? <span className="mt-[5px] size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          : <Circle size={15} className="mt-0.5 shrink-0 text-ink-muted" aria-hidden />}
        <span className={cn('min-w-0 flex-1', current && 'font-semibold')}>
          <span className="text-ink-muted">Q{index} · </span>
          {item.status === 'Generating' ? 'Being written…' : <span className="line-clamp-2">{item.question}</span>}
        </span>
        {!done && !current && <span className="shrink-0 text-xs text-ink-muted">{statusLabel[item.status]}{item.note ? ` — ${item.note}` : ''}</span>}
      </div>
      {done && item.answer && <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap pl-[23px] text-[13px] text-slate-700">{item.answer}</p>}
    </li>
  );
}

/** Stage 3, left column: the candidate's own Stage 2 answers and the list of follow-up questions. */
function Stage2Work({ items, followUps, currentId }: { items: AssessmentItem[]; followUps: AssessmentItem[]; currentId: string | undefined }) {
  return (
    <aside aria-labelledby="yw-h" className="flex flex-col gap-3.5 rounded-[var(--radius-card)] border border-line bg-page p-5">
      <h2 id="yw-h" className="text-[15px] font-semibold">Your Stage 2 work</h2>
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">No Stage 2 answers to show.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((i, n) => (
            <li key={i.id} className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="flex items-start justify-between gap-3 border-b border-line px-3 py-2 text-xs text-slate-700">
                <span className="line-clamp-2 min-w-0"><span className="font-mono text-ink-muted">Q{n + 1} · </span>{i.question}</span>
                <span className="shrink-0 text-ink-muted">{statusLabel[i.status]}</span>
              </div>
              {i.status === 'Answered' && i.answer ? (
                <pre className={cn('max-h-64 overflow-auto whitespace-pre-wrap bg-page px-3 py-2 text-[12.5px] leading-[21px] text-ink', i.writtenAnswer ? 'font-mono' : 'font-sans')}>{i.answer}</pre>
              ) : (
                <p className="px-3 py-2 text-xs text-ink-muted">No answer{i.note ? ` — ${i.note}` : ''}</p>
              )}
            </li>
          ))}
        </ol>
      )}
      {followUps.length > 0 && (
        <section aria-labelledby="fu-h" className="mt-auto flex flex-col gap-1.5 pt-2">
          <h3 id="fu-h" className="font-sans text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Follow-ups</h3>
          <ol className="flex flex-col gap-1 text-[13px]">
            {followUps.map((f, n) => {
              const current = f.id === currentId;
              return (
                <li key={f.id} aria-current={current ? 'step' : undefined} className={cn('flex gap-2', current ? 'font-semibold' : 'text-slate-700')}>
                  <span aria-hidden className={f.status === 'Answered' ? 'text-emerald-700' : current ? 'text-primary' : 'text-ink-muted'}>
                    {f.status === 'Answered' ? '✓' : current ? '●' : '○'}
                  </span>
                  <span className="min-w-0 truncate">Q{n + 1} {f.status === 'Generating' ? 'Being written…' : f.question}</span>
                  {f.status !== 'Answered' && f.status !== 'Open' && f.status !== 'Generating' && <span className="ml-auto shrink-0 text-xs font-normal text-ink-muted">{statusLabel[f.status]}</span>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </aside>
  );
}

const activityText: Record<VoiceStatus['activity'], string> = {
  speaking: 'asking',
  listening: 'listening',
  hearing: 'listening',
  transcribing: 'turning your answer into text',
  review: 'waiting for you to check your answer',
  retry: 'waiting for you',
  error: 'waiting for you',
  typing: 'waiting for your answer',
};

/** Candidate interview (Phase 4): preflight, spoken or typed conversation, timed technical stage, live updates, technical pause. */
export function Assessment() {
  const navigate = useNavigate();
  const { refresh } = useCandidate();
  const { assessment, setAssessment, error, setError, live } = useAssessment();
  const [busy, setBusy] = useState(false);
  const [mode, setModeState] = useState<AnswerMode>(() => loadAnswerMode() ?? (voiceSupported() ? 'voice' : 'typing'));
  const setMode = (m: AnswerMode) => { setModeState(m); saveAnswerMode(m); if (m === 'typing') stopSpeaking(); };
  const [captions, setCaptionsState] = useState(loadCaptions);
  const setCaptions = (on: boolean) => { setCaptionsState(on); saveCaptions(on); };
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>({ activity: 'typing', caption: null });
  const questionRef = useRef<HTMLDivElement | null>(null);

  // #138 Integrity hooks: leaving and returning to the page are noted (never used to fail anyone, D28).
  useEffect(() => {
    if (!assessment?.started || assessment.state === 'Completed') return;
    const send = (kind: string) => void api.post('/api/v1/candidate/assessment/events', { kind, value: 0, itemId: assessment.currentItemId }).catch(() => undefined);
    const onVisibility = () => send(document.hidden ? 'focus_lost' : 'focus_returned');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [assessment?.started, assessment?.state, assessment?.currentItemId]);

  // Bring the new question into view when it changes.
  useEffect(() => {
    questionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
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
  const greeting = `Hi${firstName ? ` ${firstName}` : ''}, I'm the Interview Agent${assessment.companyName ? ` for ${assessment.companyName}` : ''}. `
    + `I'll ask you a few questions about your experience — just answer naturally${mode === 'voice' ? ', out loud' : ''}. A person at the company makes every decision.`;
  const firstQuestion = stageItems[0];
  const currentIndex = current ? stageItems.findIndex((i) => i.id === current.id) + 1 : 0;
  // Stage 2 answers any non-generating current item (as before); conversational stages answer open items only.
  const answerable = !!current && current.status !== 'Generating' && (assessment.stage === 2 || current.status === 'Open');
  const status = voiceStatus;

  let chip: { state: AgentState; activity: string };
  if (assessment.systemPaused) chip = { state: 'waiting', activity: 'paused for a technical problem' };
  else if (!current) chip = { state: 'working', activity: 'moving to the next step' };
  else if (current.status === 'Generating') chip = { state: 'working', activity: 'writing the next question' };
  else if (answerable) chip = { state: status.activity === 'typing' || status.activity === 'review' || status.activity === 'retry' || status.activity === 'error' ? 'waiting' : 'working', activity: activityText[status.activity] };
  else chip = { state: 'working', activity: 'moving to the next step' };

  const eyebrow = current
    ? assessment.stage === 3 && current.kind === 'CodeFollowUp'
      ? `Question ${currentIndex} · About your Stage 2 work`
      : `Question ${currentIndex} · ${stage.title}`
    : stage.title;
  const showCaptions = mode === 'voice' && captions && answerable && status.activity === 'speaking' && !!status.caption;

  const questionColumn = (
    <div ref={questionRef} className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <AgentChip agent="Interview Agent" activity={chip.activity} state={chip.state} />
      </div>

      {assessment.systemPaused && (
        <section role="alert" className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          <span className="self-start rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-800">
            <PauseCircle size={12} className="mr-1 inline" aria-hidden />Technical pause
          </span>
          <h2 className="text-xl font-semibold leading-snug">Something went wrong on our side — your interview is paused</h2>
          <p className="text-[15px] leading-relaxed text-slate-700">Your time is stopped and nothing is lost. Try again in a moment.</p>
          <div>
            <Button className="h-[42px]" disabled={busy} onClick={() => void run(() => api.post<AssessmentState>('/api/v1/candidate/assessment/resume'))}>Try again</Button>
          </div>
        </section>
      )}

      <Panel label="Question" ai={current?.byAgent}>
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">{eyebrow}</span>
        {!current ? (
          <p className="text-sm text-ink-muted" role="status">Moving to the next step…</p>
        ) : current.status === 'Generating' ? (
          <Thinking />
        ) : (
          <>
            <h2 className="text-xl leading-[1.35] font-semibold text-pretty sm:text-2xl">{current.question}</h2>
            {current.about && <p className="text-sm text-ink-muted">{current.about}</p>}
            {showCaptions && <Captions text={status.caption!} />}
          </>
        )}
      </Panel>

      {answerable && current && (
        <Answer item={current} mode={mode} setMode={setMode}
          intro={assessment.stage === 1 && current.id === firstQuestion?.id ? greeting : undefined}
          hint={assessment.stage === 1 ? 'There are no right or wrong stories. Pauses are fine — take your time.' : undefined}
          onAssessment={setAssessment} onError={setError} onStatus={setVoiceStatus} />
      )}
    </div>
  );

  const earlier = stageItems.filter((i) => i.id !== current?.id);
  // Stage 1 lists earlier turns only; Stage 2 lists every question of the stage with the current one marked.
  const sideItems = assessment.stage === 2 ? stageItems : earlier;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-card)] sm:px-5">
        <Steps stage={assessment.stage} />
        <h1 className="min-w-0 text-[15px] font-semibold">
          <span className="font-medium text-ink-muted">Stage {assessment.stage} of 3 ·</span> {stage.title}
        </h1>
        <div className="hidden flex-1 sm:block" />
        {mode === 'voice' && (
          <div className="flex items-center gap-2 text-[13px] text-slate-700">
            <span id="cc-label">Captions</span>
            <button type="button" role="switch" aria-checked={captions} aria-labelledby="cc-label" onClick={() => setCaptions(!captions)}
              className={cn('relative h-5 w-9 shrink-0 rounded-full transition', captions ? 'bg-gradient-to-br from-primary to-violet' : 'bg-slate-300')}>
              <span className={cn('absolute top-0.5 size-4 rounded-full bg-white transition-all', captions ? 'left-[18px]' : 'left-0.5')} />
            </button>
          </div>
        )}
        {assessment.secondsLeft !== null && <StageTimer secondsLeft={assessment.secondsLeft} paused={assessment.systemPaused} />}
      </header>
      <p className="text-sm text-ink-muted">{stage.intro}</p>

      {!live && <p className="flex items-center gap-2 text-xs text-ink-muted"><WifiOff size={14} aria-hidden /> Live updates unavailable — checking every few seconds.</p>}
      <FormError message={error} />

      {assessment.stage === 2 && current?.scenario && answerable && !assessment.systemPaused ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <AgentChip agent="Interview Agent" activity="waiting while you code" state="waiting" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Question {currentIndex} · Coding task</span>
          </div>
          <p className="text-[15px] font-medium">{current.question}</p>
          <Suspense fallback={<p className="text-sm text-ink-muted" role="status">Loading the code editor…</p>}>
            <CodingArena key={current.id} item={current} onAssessment={setAssessment} onError={setError} />
          </Suspense>
        </div>
      ) : assessment.stage === 3 ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="order-2 min-w-0 lg:order-1">
            <Stage2Work items={assessment.items.filter((i) => i.stage === 2)} followUps={stageItems} currentId={current?.id} />
          </div>
          <div className="order-1 min-w-0 lg:order-2">{questionColumn}</div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {questionColumn}
          <aside aria-labelledby="side-h" className="flex min-w-0 flex-col gap-3.5 lg:border-l lg:border-line lg:pl-6">
            <div>
              <h2 id="side-h" className="text-base font-semibold">{assessment.stage === 1 ? 'This conversation' : 'This stage'}</h2>
              <p className="mt-1 text-[13px] leading-snug text-slate-700">
                {assessment.stage === 1
                  ? 'Your earlier answers in this stage. A person at the company reviews them and makes every decision.'
                  : 'Your answers save as you go. You can skip a question and move on.'}
              </p>
            </div>
            {assessment.stage === 1 && (
              <div className="ai-border rounded-lg bg-surface px-3.5 py-3 text-[13px] leading-relaxed">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Interview Agent</span>
                {greeting}
              </div>
            )}
            {sideItems.length > 0 && (
              <ol className="flex flex-col gap-2.5">
                {sideItems.map((i) => <HistoryItem key={i.id} item={i} index={stageItems.indexOf(i) + 1} current={i.id === current?.id} />)}
              </ol>
            )}
            {assessment.stage === 1 && earlier.length === 0 && <p className="text-[13px] text-ink-muted">Your answers will appear here as you go.</p>}
          </aside>
        </div>
      )}
    </div>
  );
}
