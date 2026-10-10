import { useState, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { Button } from '../../components/ui/Button';
import { AiSuggest, Label, Mono, Pill, SampleBadge } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { autoPause, stage1, stage2, stage3, type StageState } from '../../demo/interview';

/**
 * DEVELOPMENT-ONLY design preview of the full interview screens with sample data (route /preview/interview,
 * registered only when import.meta.env.DEV). Reproduces V3A A6, V2 Step 5 arena, V3A A7 and V2 Step 5 auto-pause.
 * Every button is visual only. The live interview (pages/candidate/Assessment.tsx) is separate and unchanged.
 */

type View = 'stage1' | 'stage2' | 'stage3' | 'pause';

const views: { id: View; label: string }[] = [
  { id: 'stage1', label: 'Stage 1' },
  { id: 'stage2', label: 'Stage 2 arena' },
  { id: 'stage3', label: 'Stage 3' },
  { id: 'pause', label: 'Auto-pause' },
];

/** Small animations used by the designs (sound wave, equaliser). Switched off by the global reduced-motion rule. */
const keyframes = `
@keyframes iv-wave { 0%,100% { transform: scaleY(.35) } 50% { transform: scaleY(1) } }
@keyframes iv-eq { 0%,100% { transform: scaleY(.3) } 50% { transform: scaleY(1) } }
@keyframes iv-fill { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes iv-blink { 50% { opacity: 0 } }
`;

export function InterviewPreview() {
  const [view, setView] = useState<View>('stage1');
  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-8 sm:px-6">
      <style>{keyframes}</style>
      <div role="note" className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-amber-500/60 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <SampleBadge />
        <p className="font-semibold">Design preview · sample data · development only — candidates never see this page.</p>
      </div>

      <div>
        <h1 className="text-[26px] font-bold">Interview screens</h1>
        <p className="mt-1 max-w-3xl text-ink-muted">
          Every designed part of the three interview stages and the auto-pause state. Buttons here do nothing.
        </p>
      </div>

      <div role="tablist" aria-label="Interview screen" className="flex flex-wrap gap-2">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            id={`ivtab-${v.id}`}
            aria-selected={view === v.id}
            aria-controls="iv-panel"
            onClick={() => setView(v.id)}
            className={cn(
              'h-9 rounded-lg border px-4 text-sm font-semibold transition',
              view === v.id ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:bg-page',
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div id="iv-panel" role="tabpanel" aria-labelledby={`ivtab-${view}`}>
        {view === 'stage1' && <Stage1 />}
        {view === 'stage2' && <Stage2 />}
        {view === 'stage3' && <Stage3 />}
        {view === 'pause' && <Pause />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- shared frame pieces

function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]', className)}>
      {children}
    </div>
  );
}

function Logo() {
  return (
    <div aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-primary font-mono text-xs font-semibold text-white">
      TR
    </div>
  );
}

function StageProgress({ states }: { states: StageState[] }) {
  return (
    <ol aria-label="Assessment progress" className="flex shrink-0 gap-1">
      {states.map((s, i) => (
        <li
          key={i}
          aria-label={`Stage ${i + 1} ${s === 'done' ? 'complete' : s}`}
          aria-current={s === 'current' ? 'step' : undefined}
          className={cn('h-1.5 w-10 overflow-hidden rounded-[3px]', s === 'done' ? 'bg-primary' : s === 'current' ? 'bg-indigo-100' : 'bg-slate-200')}
        >
          {s === 'current' && (
            <span className="block h-full origin-left bg-primary" style={{ animation: 'iv-fill 4s ease-in-out infinite' }} />
          )}
        </li>
      ))}
    </ol>
  );
}

function StageTitle({ stage, title }: { stage: number; title: string }) {
  return (
    <h2 className="min-w-0 text-[15px] font-semibold">
      <span className="font-medium text-ink-muted">Stage {stage} of 3 ·</span> {title}
    </h2>
  );
}

function IntegrityChip({ text = 'presence OK', paused = false }: { text?: string; paused?: boolean }) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
        paused ? 'border-amber-300 bg-amber-50' : 'border-slate-300 bg-page',
      )}
    >
      <span aria-hidden className={cn('size-[7px] shrink-0 rounded-full', paused ? 'animate-breathe bg-waiting' : 'bg-green-700')} />
      <span className="truncate"><b className="font-semibold">Integrity Agent:</b> {text}</span>
    </span>
  );
}

function CaptionsToggle({ id }: { id: string }) {
  const [on, setOn] = useState(true);
  return (
    <div className="flex items-center gap-2 text-[13px] text-slate-700">
      <span id={id}>Captions</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        onClick={() => setOn((v) => !v)}
        className={cn('relative h-5 w-9 shrink-0 rounded-full transition', on ? 'bg-gradient-to-br from-primary to-violet' : 'bg-slate-300')}
      >
        <span className={cn('absolute top-0.5 size-4 rounded-full bg-white transition-all', on ? 'left-[18px]' : 'left-0.5')} />
      </button>
    </div>
  );
}

function Timer({ value, label, text = 'Time left' }: { value: string; label: string; text?: string }) {
  return (
    <div role="timer" aria-label={label} className="flex h-[34px] shrink-0 items-center gap-2 rounded-md bg-gradient-to-br from-sidebar to-sidebar-2 px-3 text-white">
      <span className="text-xs text-slate-300">{text}</span>
      <span className="font-mono text-[15px] font-semibold">{value}</span>
    </div>
  );
}

function TopBar({ children }: { children: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-slate-200 px-4 py-3 sm:px-5 lg:min-h-14 lg:py-2.5">
      {children}
    </header>
  );
}

function Spacer() {
  return <div className="hidden flex-1 lg:block" />;
}

function Wave({ bars = 5 }: { bars?: number }) {
  return (
    <span aria-hidden className="inline-flex h-3.5 shrink-0 items-center gap-0.5">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="h-3.5 w-[3px] rounded-sm bg-cyan-300" style={{ animation: `iv-wave 1s ease-in-out ${i * 0.15}s infinite` }} />
      ))}
    </span>
  );
}

function CaptionStrip({ text }: { text: string }) {
  return (
    <div
      role="region"
      aria-label="Live captions, shown while the agent speaks"
      aria-live="polite"
      className="flex max-w-full items-center gap-2.5 overflow-hidden rounded-md bg-gradient-to-br from-sidebar to-sidebar-2 px-3 py-1.5 text-[13px] leading-5 text-white"
    >
      <span className="shrink-0 rounded-[3px] border border-slate-500 px-1 font-mono text-[10px] font-semibold text-slate-200">CC</span>
      <Wave />
      <span className="min-w-0 truncate">
        <span className="font-semibold text-cyan-300">Speaking · </span>
        {text}
      </span>
    </div>
  );
}

/** "✦ AI" tag placed on the gradient-bordered AI blocks. */
function AiTag() {
  return (
    <span className="pointer-events-none absolute -top-2 right-3 z-[1] inline-flex h-4 items-center gap-1 rounded-full bg-gradient-to-br from-violet-700 to-cyan-700 px-[7px] text-[10px] font-semibold tracking-[0.04em] text-white">
      <Sparkles size={9} aria-hidden /> AI
    </span>
  );
}

function AnswerSwitch({ value, onChange, typeLabel }: { value: 'speak' | 'type'; onChange: (v: 'speak' | 'type') => void; typeLabel: string }) {
  const tab = (id: 'speak' | 'type', label: string, last: boolean) => (
    <button
      type="button"
      role="tab"
      aria-selected={value === id}
      onClick={() => onChange(id)}
      className={cn(
        'whitespace-nowrap px-3.5 text-[13px]',
        !last && 'border-r border-slate-300',
        value === id ? 'bg-indigo-50 font-semibold text-cyan-700' : 'bg-white text-slate-700',
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="tablist" aria-label="Answer by" className="flex h-[34px] shrink-0 overflow-hidden rounded-md border border-slate-300">
      {tab('speak', 'Speak', false)}
      {tab('type', typeLabel, true)}
    </div>
  );
}

// ---------------------------------------------------------------- Stage 1 (V3A A6)

function Stage1() {
  const [mode, setMode] = useState<'speak' | 'type'>('speak');
  const d = stage1;
  return (
    <Frame>
      <TopBar>
        <Logo />
        <StageProgress states={d.progress} />
        <StageTitle stage={d.stage} title={d.title} />
        <Spacer />
        <IntegrityChip />
        <CaptionsToggle id="iv1cc" />
        <Timer value={d.timeLeft} label={d.timeLeftLabel} />
      </TopBar>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-[22px] bg-page px-4 py-6 sm:px-8 lg:px-14 lg:py-8">
          <div className="self-start">
            <AgentChip agent="Interview Agent" activity={d.agentActivity} state="working" />
          </div>

          <section aria-labelledby="iv1-q" className="flex flex-col gap-3.5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <Label>{d.eyebrow}</Label>
            <h3 id="iv1-q" className="text-xl font-semibold leading-snug sm:text-2xl">{d.question}</h3>
            <CaptionStrip text={d.question} />
          </section>

          <section aria-labelledby="iv1-a" className="flex flex-col gap-3.5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h3 id="iv1-a" className="flex-1 text-[15px] font-semibold">Your answer</h3>
              <AnswerSwitch value={mode} onChange={setMode} typeLabel="Type instead of speak" />
            </div>
            {mode === 'speak' ? (
              <div className="flex flex-wrap items-start gap-[18px] sm:flex-nowrap">
                <button
                  type="button"
                  aria-label="Stop recording"
                  className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-violet animate-pulse-ring"
                >
                  <span aria-hidden className="size-4 rounded-[3px] bg-white" />
                </button>
                <div aria-hidden className="flex h-9 items-center gap-1 pt-2.5">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className="h-9 w-1 rounded-sm bg-primary" style={{ animation: `iv-eq .9s ease-in-out ${i * 0.15}s infinite` }} />
                  ))}
                </div>
                <Mono className="pt-4 text-[13px] text-ink-muted sm:order-last">{d.answerClock}</Mono>
                <div aria-label="Live transcript" className="min-w-0 basis-full rounded-[10px] bg-page px-4 py-3.5 text-sm leading-relaxed text-slate-700 sm:flex-1 sm:basis-auto">
                  {d.transcript}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label htmlFor="iv1-type" className="text-sm font-medium">Type your answer</label>
                <textarea id="iv1-type" rows={4} defaultValue="" placeholder="Type here…" className="w-full resize-y rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" />
              </div>
            )}
            <p className="text-xs text-ink-muted">{d.hint}</p>
          </section>
        </div>

        <aside aria-labelledby="iv1-claims" className="flex flex-col gap-3.5 border-t border-slate-200 p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div>
            <h3 id="iv1-claims" className="text-base font-semibold">Claims captured</h3>
            <p className="mt-1 text-[13px] leading-snug text-slate-700">
              The agent notes what you say you've done. Each claim stays unverified until your work in Stage 2 or 3 backs it up.
            </p>
          </div>
          <ol className="flex flex-1 flex-col justify-evenly gap-4">
            {d.claims.map((c) => (
              <li key={c.at}>
                <AiSuggest label="Unverified until evidence">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm leading-snug">{c.text}</span>
                    <Mono className="text-ink-muted">{c.at}</Mono>
                  </div>
                  <p className={cn('mt-1.5 text-xs', c.testable ? 'text-cyan-700' : 'text-slate-700')}>{c.check}</p>
                </AiSuggest>
              </li>
            ))}
          </ol>
          <p className="mt-auto text-[13px] text-slate-700">
            Did the agent get something wrong?{' '}
            <button type="button" className="font-medium text-primary underline">Correct a claim</button>
          </p>
        </aside>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- Stage 2 arena (V2 Step 5)

function Stage2() {
  const d = stage2;
  const [step, setStep] = useState('');
  return (
    <Frame>
      <TopBar>
        <Logo />
        <StageTitle stage={d.stage} title={d.title} />
        <Spacer />
        <IntegrityChip />
        <span role="status" className="text-[13px] text-ink-muted">{d.autosaved}</span>
        <CaptionsToggle id="iv2cc" />
        <Button variant="secondary" className="h-[34px] rounded-md px-3 text-[13px] font-medium">Type instead of speak</Button>
        <Timer value={d.timeLeft} label={d.timeLeftLabel} />
      </TopBar>

      <div className="grid lg:grid-cols-[200px_minmax(0,1fr)_440px] lg:grid-rows-[minmax(0,1fr)_220px]">
        {/* File tree */}
        <nav aria-label="Project files" className="overflow-x-auto border-b border-slate-200 bg-page px-2 py-3 font-mono text-[13px] leading-[26px] text-slate-700 lg:border-b-0 lg:border-r">
          <Label className="px-2 pb-1.5 font-sans">Files</Label>
          {d.files.map((f) => (
            <div
              key={f.name}
              aria-current={f.current ? 'true' : undefined}
              className={cn('flex justify-between gap-1.5 whitespace-nowrap rounded pr-1.5', f.current && 'bg-indigo-50 font-medium text-cyan-700')}
              style={{ paddingLeft: 8 + f.depth * 14 }}
            >
              {f.name}
              {f.mark && <span>{f.mark}</span>}
            </div>
          ))}
        </nav>

        {/* Editor */}
        <div className="flex min-w-0 flex-col bg-white">
          <div className="flex h-[38px] items-center self-start border-b border-slate-200 bg-page px-4 font-mono text-[13px] font-medium shadow-[inset_0_-2px_0_var(--color-primary)]">
            {d.fileTab} ●
          </div>
          <div className="relative flex-1 overflow-x-auto py-3 font-mono text-[13px] leading-[21px]">
            <div className="min-w-max pb-24">
              {d.code.map((line, i) => {
                const n = d.firstLine + i;
                const hl = n === d.highlightLine;
                return (
                  <div key={n} className={cn('flex', hl && 'bg-[#FEF6E7]')}>
                    <span aria-hidden className="w-[52px] shrink-0 select-none pr-3.5 text-right text-slate-500">{n}</span>
                    <pre className="m-0 font-[inherit] text-ink">
                      {line.map((tok, j) => (
                        <span key={j} className={tok.k === 'kw' ? 'text-cyan-700' : tok.k === 'str' ? 'text-orange-800' : undefined}>{tok.t}</span>
                      ))}
                      {hl && (
                        <span className="ml-3 rounded-[3px] bg-amber-800 px-1.5 py-px font-sans text-[11px] font-semibold text-white">{d.lineTag}</span>
                      )}
                    </pre>
                  </div>
                );
              })}
            </div>
            <div
              role="region"
              aria-label="Live captions"
              aria-live="polite"
              className="sticky bottom-0 mx-3 flex items-start gap-3 rounded-lg bg-gradient-to-br from-sidebar to-sidebar-2 px-4 py-3 font-sans text-[15px] leading-snug text-white sm:mx-6 lg:absolute lg:inset-x-6 lg:bottom-4 lg:mx-0"
            >
              <span className="shrink-0 rounded-[3px] border border-slate-500 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-200">CC</span>
              <span><span className="font-semibold text-cyan-300">Interview Agent</span> {d.caption}</span>
            </div>
          </div>
        </div>

        {/* Coding Agent plan */}
        <aside aria-labelledby="iv2-plan" className="flex min-h-0 flex-col border-t border-slate-200 bg-page lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-t-0">
          <div className="flex flex-col gap-1.5 border-b border-slate-200 bg-white px-[18px] pb-2.5 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="iv2-plan" className="text-[15px] font-semibold">Coding Agent plan</h3>
              <span className="text-xs text-slate-700">{d.mode}</span>
            </div>
            <div className="self-start">
              <AgentChip agent="Coding Agent" activity={d.agentStatus} state="waiting" />
            </div>
          </div>

          <ol className="flex flex-col gap-3 px-3.5 py-3">
            {d.steps.map((s) => (
              <li key={s.n} className="grid grid-cols-[26px_minmax(0,1fr)_auto] gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                <span className={cn('grid size-6 place-items-center rounded-full font-mono text-xs font-semibold text-white', s.status === 'Approved' ? 'bg-emerald-700' : 'bg-slate-600')}>{s.n}</span>
                <span className="text-[13px] leading-snug">
                  {s.status === 'Rejected' ? <s>{s.text}</s> : s.text}
                  {s.reason && <span className="mt-0.5 block text-xs text-ink-muted">{s.reason}</span>}
                </span>
                <span className={cn('text-xs font-medium', s.status === 'Approved' ? 'text-emerald-700' : 'text-ink-muted')}>{s.status}</span>
              </li>
            ))}

            <li className="ai-border relative flex flex-col gap-2.5 rounded-lg p-3">
              <AiTag />
              <div className="grid grid-cols-[26px_minmax(0,1fr)] gap-2.5">
                <span className="grid size-6 place-items-center rounded-full bg-primary font-mono text-xs font-semibold text-white animate-pulse-ring">{d.proposed.n}</span>
                <span className="text-sm font-semibold leading-snug">
                  {d.proposed.text}
                  <span className="block text-xs font-normal text-ink-muted">{d.proposed.where}</span>
                </span>
              </div>
              <div className="overflow-x-auto whitespace-pre rounded-md border border-slate-200 font-mono text-xs leading-5">
                <div className="bg-rose-50 px-2.5 text-rose-700">{d.proposed.minus}</div>
                <div className="bg-emerald-50 px-2.5 text-emerald-700">{d.proposed.plus}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="h-[34px] rounded-md text-[13px]">Approve</Button>
                <Button variant="secondary" className="h-[34px] rounded-md text-[13px] font-medium">Reject</Button>
                <button type="button" className="h-[34px] px-2.5 text-[13px] font-medium text-cyan-700 underline">View diff</button>
              </div>
            </li>

            <li className="ai-border relative grid grid-cols-[26px_minmax(0,1fr)_auto] gap-2.5 rounded-lg px-3 py-2.5 text-slate-700">
              <AiTag />
              <span className="grid size-6 place-items-center rounded-full border border-slate-400 font-mono text-xs">{d.queued.n}</span>
              <span className="text-[13px] leading-snug">{d.queued.text}</span>
              <span className="text-xs text-ink-muted">{d.queued.status}</span>
            </li>
          </ol>

          <form aria-label="Add a step" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-1.5 px-3.5 pb-3">
            <label htmlFor="iv2-step" className="text-xs font-medium text-slate-700">Add a step for the agent</label>
            <div className="flex gap-2">
              <input
                id="iv2-step"
                type="text"
                value={step}
                onChange={(e) => setStep(e.target.value)}
                placeholder={d.addStepPlaceholder}
                className="h-[34px] min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 text-[13px]"
              />
              <Button type="submit" variant="secondary" className="h-[34px] rounded-md px-3 text-[13px] font-medium">Add</Button>
            </div>
          </form>

          <section aria-labelledby="iv2-log" className="mt-auto flex flex-col gap-1.5 border-t border-slate-200 bg-white px-[18px] pb-3.5 pt-3">
            <Label><span id="iv2-log">Action log</span></Label>
            <ol className="font-mono text-xs leading-5 text-slate-700">
              {d.log.map((l) => <li key={l}>{l}</li>)}
            </ol>
          </section>
        </aside>

        {/* Tests */}
        <section aria-label="Test runs" className="flex min-h-0 min-w-0 flex-col bg-gradient-to-br from-sidebar to-sidebar-2 text-slate-200 lg:col-span-2 lg:col-start-1 lg:row-start-2">
          <div className="flex flex-wrap items-center gap-3 border-b border-indigo-800 px-4 py-2 lg:h-11 lg:py-0">
            <h3 className="text-[13px] font-semibold text-white">Tests <span className="font-mono font-medium">{d.tests.summary}</span></h3>
            <span className="text-xs text-slate-300">{d.tests.run}</span>
            <div className="flex-1" />
            <button type="button" className="h-[30px] rounded-md bg-cyan-400 px-3.5 text-[13px] font-semibold text-ink">▶ Run tests</button>
          </div>
          <pre className="m-0 overflow-x-auto px-4 py-2.5 font-mono text-[12.5px] leading-[21px] text-slate-300">
            {d.testLines.map((l, i) => (
              <span key={i} className="block">
                {l.tag ? (
                  <><span className={l.tag === 'Passed' ? 'text-green-400' : 'text-rose-300'}>  {l.tag}</span>  {l.text}</>
                ) : (
                  <>          {l.text}</>
                )}
              </span>
            ))}
          </pre>
        </section>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- Stage 3 (V3A A7)

function Stage3() {
  const [mode, setMode] = useState<'speak' | 'type'>('type');
  const d = stage3;
  const lineStyle = { del: 'bg-rose-50 text-rose-700', add: 'bg-emerald-50 text-emerald-700 shadow-[inset_3px_0_0_var(--color-primary)]', flag: 'bg-amber-50 shadow-[inset_3px_0_0_#B45309]' } as const;
  return (
    <Frame>
      <TopBar>
        <Logo />
        <StageProgress states={d.progress} />
        <StageTitle stage={d.stage} title={d.title} />
        <Spacer />
        <IntegrityChip />
        <CaptionsToggle id="iv3cc" />
        <Timer value={d.timeLeft} label={d.timeLeftLabel} />
      </TopBar>

      <div className="grid lg:grid-cols-[520px_minmax(0,1fr)]">
        <aside aria-labelledby="iv3-work" className="flex min-w-0 flex-col gap-3.5 border-b border-slate-200 bg-page p-5 lg:border-b-0 lg:border-r">
          <h3 id="iv3-work" className="text-[15px] font-semibold">Your Stage 2 work</h3>
          <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex justify-between gap-2 border-b border-slate-200 px-3 py-2 font-mono text-xs text-slate-700">
              <span>{d.file}</span><span>{d.artifact}</span>
            </div>
            <div className="overflow-x-auto whitespace-pre bg-page py-2 font-mono text-[12.5px] leading-[21px] text-ink">
              {d.diff.map((l, i) => (
                <div key={i} className={cn('min-w-max px-3', l.kind && lineStyle[l.kind])}>
                  <span className="text-slate-500">{l.n} </span>{l.text}
                  {l.tag && (
                    <span className={cn('ml-1.5 rounded-[3px] px-1.5 py-px font-sans text-[10px] font-semibold text-white', l.kind === 'flag' ? 'bg-amber-800' : 'bg-primary')}>{l.tag}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {d.facts.map((f) => (
              <li key={f.label} className="flex justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2">
                <span>{f.label}</span>
                <span className={cn(f.good && 'font-semibold text-emerald-700', f.mono && 'font-mono')}>{f.value}</span>
              </li>
            ))}
          </ul>
          <section aria-labelledby="iv3-fu" className="mt-auto flex flex-col gap-1.5">
            <h4 id="iv3-fu" className="font-sans text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Follow-ups</h4>
            <ol className="flex flex-col gap-1 text-[13px]">
              {d.followUps.map((f) => (
                <li key={f.text} aria-current={f.state === 'current' ? 'step' : undefined}
                  className={cn('flex gap-2', f.state === 'done' && 'text-slate-700', f.state === 'current' && 'font-semibold', f.state === 'upcoming' && 'text-ink-muted')}>
                  <span aria-hidden className={cn(f.state === 'done' && 'text-emerald-700', f.state === 'current' && 'text-primary')}>
                    {f.state === 'done' ? '✓' : f.state === 'current' ? '●' : '○'}
                  </span>
                  {f.text}
                </li>
              ))}
            </ol>
          </section>
        </aside>

        <div className="flex min-w-0 flex-col gap-5 px-4 py-6 sm:px-8 lg:px-12 lg:py-7">
          <div className="flex flex-wrap items-center gap-4">
            <AgentChip agent="Interview Agent" activity={d.agentActivity} state="working" />
            <div className="hidden flex-1 sm:block" />
            <Difficulty level={d.difficulty} />
          </div>
          <p className="-mt-2.5 text-xs text-ink-muted sm:text-right">{d.difficultyNote}</p>

          <section aria-labelledby="iv3-q" className="ai-border relative flex flex-col gap-3.5 rounded-xl p-5 sm:p-6">
            <AiTag />
            <div className="flex flex-wrap items-center gap-2">
              <Label>{d.eyebrow}</Label>
              {d.citations.map((c) => (
                <button key={c} type="button" className="rounded-[3px] border border-slate-300 px-1.5 py-px font-mono text-[11px] font-semibold text-cyan-700">{c}</button>
              ))}
            </div>
            <h3 id="iv3-q" className="text-xl font-semibold leading-snug sm:text-2xl">{d.question}</h3>
            <CaptionStrip text={d.question} />
          </section>

          <section aria-labelledby="iv3-a" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-page px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <h3 id="iv3-a" className="flex-1 text-[15px] font-semibold">
                {mode === 'type' ? <label htmlFor="iv3-ans">Your answer</label> : 'Your answer'}
              </h3>
              <div className="rounded-md bg-white"><AnswerSwitch value={mode} onChange={setMode} typeLabel="Type" /></div>
            </div>
            {mode === 'type' ? (
              <div className="relative flex">
                <textarea
                  id="iv3-ans"
                  rows={5}
                  defaultValue={d.answer}
                  className="w-full resize-y rounded-md border border-primary bg-white px-3.5 py-3 text-[15px] leading-relaxed text-ink outline-2 outline-offset-2 outline-primary"
                />
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <button type="button" aria-label="Start recording" className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-violet">
                  <span aria-hidden className="size-4 rounded-full bg-white" />
                </button>
                <p className="text-sm text-ink-muted">Press to start speaking.</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex-1 text-xs text-ink-muted">{d.answerNote}</span>
              <Button className="h-[38px] rounded-md">Send answer</Button>
            </div>
          </section>
        </div>
      </div>
    </Frame>
  );
}

function Difficulty({ level }: { level: number }) {
  return (
    <div role="meter" aria-label="Question difficulty" aria-valuenow={level} aria-valuemin={1} aria-valuemax={5} aria-valuetext={`Level ${level} of 5, rising`} className="flex items-center gap-2.5">
      <span className="text-[13px] text-slate-700">Difficulty</span>
      <div aria-hidden className="flex items-end gap-[3px]">
        {[8, 12, 16, 20, 24].map((h, i) => (
          <span key={h} className={cn('w-2 rounded-sm', i < level ? 'bg-primary' : 'bg-slate-200')} style={{ height: h }} />
        ))}
      </div>
      <span className="font-mono text-[13px] font-semibold">{level}/5 <span className="text-cyan-700">↑</span></span>
    </div>
  );
}

// ---------------------------------------------------------------- Auto-pause (V2 Step 5b)

function Pause() {
  const d = autoPause;
  return (
    <Frame>
      <TopBar>
        <Logo />
        <StageTitle stage={stage2.stage} title={stage2.title} />
        <Spacer />
        <IntegrityChip paused text={d.integrity} />
        <div className="flex h-[34px] shrink-0 items-center gap-2 rounded-md bg-slate-200 px-3 text-ink">
          <span className="text-xs">Paused at</span>
          <span className="font-mono text-[15px] font-semibold">{d.pausedAt}</span>
        </div>
      </TopBar>

      <div className="relative min-h-[560px] lg:min-h-[640px]">
        {/* Dimmed, blanked workspace behind the dialog. */}
        <div aria-hidden className="absolute inset-0 grid bg-slate-100 lg:grid-cols-[200px_minmax(0,1fr)_440px] lg:grid-rows-[minmax(0,1fr)_220px]">
          <div className="hidden flex-col gap-2.5 border-r border-slate-200 p-4 lg:flex">
            {[70, 85, 60].map((w) => <span key={w} className="h-2.5 rounded-[3px] bg-slate-200" style={{ width: `${w}%` }} />)}
          </div>
          <div className="flex flex-col gap-3 bg-page p-6">
            {[60, 78, 52, 70].map((w) => <span key={w} className="h-2.5 rounded-[3px] bg-slate-200" style={{ width: `${w}%` }} />)}
          </div>
          <div className="hidden border-l border-slate-200 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block" />
          <div className="hidden bg-slate-700 lg:col-span-2 lg:block" />
        </div>
        <div className="absolute inset-0 grid place-items-center bg-sidebar/55 p-4">
          <section
            role="alertdialog"
            aria-modal="false"
            aria-labelledby="iv-pause-h"
            aria-describedby="iv-pause-d"
            className="flex w-full max-w-[520px] flex-col gap-4 rounded-xl bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,.35)]"
          >
            <span className="self-start"><Pill tone="warn">{d.tag}</Pill></span>
            <h3 id="iv-pause-h" className="text-xl font-semibold leading-tight sm:text-2xl">{d.title}</h3>
            <p id="iv-pause-d" className="text-[15px] leading-relaxed text-slate-700">{d.body}</p>
            <div className="flex flex-wrap gap-2.5">
              <Button className="h-[42px] rounded-md text-[15px]">I'm back – check again</Button>
              <Button variant="secondary" className="h-[42px] rounded-md text-[15px] font-medium">Continue without camera</Button>
            </div>
            <p className="text-[13px] text-ink-muted">{d.note}</p>
          </section>
        </div>
      </div>
    </Frame>
  );
}
