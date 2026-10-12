import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Bot, Eye, Gavel, Sparkles } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import {
  agentSteps, changedFiles, codeFacts, lockedTests, phaseNote, reviewQueue, rubricCompetency, SAMPLE_PHASE,
} from '../../demo/review';
import { Breadcrumb, Cite, FactsStrip, hatch, IconTile, Panel } from './reviewKit';

type Choice = 'approve' | 'amend' | 'na';

/** Read-only diff of one changed file (design B9). */
function DiffView({ fileIndex }: { fileIndex: number }) {
  const file = changedFiles[fileIndex] ?? changedFiles[0]!;
  return (
    <section
      aria-label={`Diff of ${file.name}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]"
    >
      <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-700">
        <span className="min-w-0 break-all">{file.path}</span>
        <span className="whitespace-nowrap">{file.runs}</span>
      </div>
      <div tabIndex={0} aria-label="Diff lines, scroll horizontally if needed" className="flex-1 overflow-x-auto py-2 font-mono text-xs leading-[22px]">
        {file.lines.map((l, i) => (
          <div
            key={i}
            className={cn(
              'grid min-w-full grid-cols-[40px_16px_max-content]',
              l.s === '+' ? 'bg-emerald-50 text-emerald-700' : l.s === '-' ? 'bg-rose-50 text-rose-700' : 'text-ink',
            )}
          >
            <span className="pr-2.5 text-right text-slate-500">{l.n}</span>
            <span>{l.s === ' ' ? '' : l.s === '-' ? '−' : '+'}<span className="sr-only">{l.s === '+' ? ' added' : l.s === '-' ? ' removed' : ''}</span></span>
            <span className="whitespace-pre">{l.code}</span>
          </div>
        ))}
      </div>
      {fileIndex === 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
          <span><b className="font-semibold">L15</b> from agent step 3, approved by candidate</span>
          <span><b className="font-semibold">L17</b> typed by candidate</span>
        </div>
      )}
    </section>
  );
}

/** Rubric decision for one competency (V2 step 7): AI suggestion (dashed) next to the human decision (solid). */
function RubricDecision({ candidateId, queueHref, onOpenCode }: { candidateId: string; queueHref: string; onOpenCode: () => void }) {
  const c = rubricCompetency;
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [choice, setChoice] = useState<Choice>('amend');
  const [amended, setAmended] = useState(3);
  const [reason, setReason] = useState(c.exampleReason);
  const [noConflict, setNoConflict] = useState(true);

  const open = (id: string) => {
    setOpened((prev) => new Set(prev).add(id));
    if (id === 'E3') onOpenCode();
  };
  const allOpened = opened.size === c.evidence.length;

  return (
    <section id="rubric" aria-labelledby="rubric-h" className="mt-8 scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Breadcrumb items={[{ label: 'Review queue', to: queueHref }, { label: candidateId }, { label: c.position }]} />
          <h2 id="rubric-h" className="text-[24px] font-bold leading-tight">{c.name}</h2>
        </div>
        <AgentChip agent="Hiring Assistant" activity="waiting for your decision, brief on hold" state="waiting" />
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_440px]">
        {/* AI suggestion: dashed, never a decision */}
        <section
          aria-labelledby="sug-h"
          className="relative flex flex-col gap-4 rounded-[10px] border-[1.5px] border-dashed border-violet/50 bg-violet/[0.03] p-5"
        >
          <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-700 to-cyan-700 px-2 py-0.5 text-[10px] font-semibold text-white">
            <Sparkles size={10} aria-hidden /> AI
          </span>
          <div className="flex items-center gap-4">
            <IconTile icon={Sparkles} tone="ai" />
            <h3 id="sug-h" className="flex-1 text-base font-semibold">AI suggestion</h3>
            <span className="font-display text-[28px] font-bold">
              {c.aiScore} <span className="text-[15px] font-medium text-slate-700">{c.aiRange}</span>
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-700">{c.aiSummary}</p>
          <ol aria-label="Cited evidence" className="flex flex-col gap-2">
            {c.evidence.map((e) => {
              const isOpen = opened.has(e.id);
              return (
                <li
                  key={e.id}
                  className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border border-slate-200 bg-surface px-3 py-2.5 sm:grid-cols-[34px_110px_minmax(0,1fr)_auto]"
                >
                  <Cite id={e.id} className="text-center" />
                  <span className="hidden font-mono text-[11px] font-semibold text-cyan-700 sm:block">{e.kind}</span>
                  <span className={cn('min-w-0 text-[13px]', e.mono && 'break-all font-mono')}>
                    <span className="block font-mono text-[11px] font-semibold text-cyan-700 sm:hidden">{e.kind}</span>
                    {e.text}
                  </span>
                  {isOpen ? (
                    <span className="whitespace-nowrap text-xs font-medium text-emerald-700">✓ Opened</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => open(e.id)}
                      className="whitespace-nowrap rounded-[5px] border border-slate-300 bg-surface px-2 py-1 text-xs font-medium hover:bg-page"
                      aria-label={`Open evidence ${e.id}`}
                    >
                      Open
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          <div role="status" className={cn('font-mono text-xs font-semibold', allOpened ? 'text-emerald-700' : 'text-amber-700')}>
            Evidence opened {opened.size}/{c.evidence.length}
          </div>
          <dl className="grid grid-cols-[40px_minmax(0,1fr)] border-t border-slate-200 text-[13px] leading-normal">
            {c.anchors.map((a, i) => (
              <div key={a.level} className="contents">
                <dt className={cn('py-2.5 font-mono font-semibold', i < c.anchors.length - 1 && 'border-b border-slate-200')}>{a.level}</dt>
                <dd className={cn('py-2.5 text-slate-700', i < c.anchors.length - 1 && 'border-b border-slate-200')}>{a.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Human decision: solid, the only decision */}
        <div className="flex flex-col gap-5">
          <form
            aria-labelledby="dec-h"
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-slate-300 bg-surface px-5 py-[18px] shadow-[var(--shadow-card)]"
          >
            <div className="flex items-center gap-2.5">
              <IconTile icon={Gavel} tone="slate" />
              <h3 id="dec-h" className="flex-1 text-base font-semibold">Your decision</h3>
              <span className="text-xs font-semibold text-amber-700">Pending</span>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[13px] font-medium text-slate-700">Score</legend>
              <label className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm', choice === 'approve' ? 'border-2 border-primary bg-violet-50' : 'border-slate-300')}>
                <input type="radio" name="decision" checked={choice === 'approve'} onChange={() => setChoice('approve')} className="size-4 accent-primary" />
                Approve AI score <span className="font-mono text-ink-muted">({c.aiScore})</span>
              </label>
              <div className={cn('flex flex-col gap-2.5 rounded-lg p-3', choice === 'amend' ? 'border-2 border-primary bg-violet-50' : 'border border-slate-300')}>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <input type="radio" name="decision" checked={choice === 'amend'} onChange={() => setChoice('amend')} className="size-4 accent-primary" />
                  Amend (0–4)
                </label>
                <div role="radiogroup" aria-label="Amended score" className="grid grid-cols-5 gap-1.5 pl-[26px]">
                  {[0, 1, 2, 3, 4].map((n) => {
                    const on = choice === 'amend' && amended === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => { setChoice('amend'); setAmended(n); }}
                        className={cn(
                          'h-9 rounded-md border font-mono text-sm',
                          on ? 'border-primary bg-gradient-to-br from-primary to-violet font-semibold text-white' : 'border-slate-300 bg-surface font-medium text-ink hover:bg-page',
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg p-3 text-sm', hatch, choice === 'na' ? 'border-2 border-primary' : 'border border-slate-300')}>
                <input type="radio" name="decision" checked={choice === 'na'} onChange={() => setChoice('na')} className="size-4 accent-primary" />
                NOT ASSESSED
              </label>
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="dec-reason" className="text-[13px] font-medium text-slate-700">
                Reason <span className="text-rose-700">(required)</span>
              </label>
              <textarea
                id="dec-reason"
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="What did you weigh? Cite evidence IDs."
                className="resize-y rounded-md border border-slate-300 bg-surface px-3 py-2.5 text-sm leading-normal"
              />
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug">
              <input type="checkbox" checked={noConflict} onChange={(e) => setNoConflict(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
              I have no conflict of interest with this candidate.
            </label>
            <button
              type="submit"
              disabled
              title={phaseNote}
              className="h-[42px] rounded-md border border-primary bg-gradient-to-br from-primary to-violet text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Submit and lock
            </button>
            <button
              type="button"
              disabled
              title={phaseNote}
              className="h-[38px] rounded-md border border-slate-300 bg-surface text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
            >
              Get blind second opinion
            </button>
            <p className="text-xs text-ink-muted">
              Locking decisions is {phaseNote.toLowerCase()}. Nothing on this page is saved yet.
              {!allOpened && ' Open every cited piece of evidence before you decide.'}
            </p>
          </form>

          <details className="rounded-[10px] border border-slate-200 bg-surface px-5 py-3">
            <summary className="cursor-pointer text-sm font-semibold">
              Share guest reviewer link <span className="text-xs font-normal text-ink-muted">· 1 candidate, expires in 7 days</span>
            </summary>
            <div className="mt-2.5 flex flex-col gap-2.5">
              <p className="text-[13px] leading-snug text-slate-700">1 candidate, expires in 7 days. Guests see evidence only, not other scores.</p>
              <div className="flex gap-2">
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Guest email</span>
                  <input type="email" placeholder="reviewer@company.com" className="h-[34px] w-full rounded-md border border-slate-300 bg-surface px-2.5 text-[13px]" />
                </label>
                <button type="button" disabled title={phaseNote} className="h-[34px] whitespace-nowrap rounded-md border border-slate-300 bg-surface px-3 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-60">
                  Share link
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}

/** Evaluator code review (design B9) plus rubric decision (V2 step 7). Read-only code, sample data until Phase 7. */
export function CodeReview() {
  const { tenantId = '', reviewId = '' } = useParams();
  const queueHref = `/org/${tenantId}/evaluator/queue`;
  const item = reviewQueue.find((q) => q.id === reviewId.toLowerCase());
  const [fileIndex, setFileIndex] = useState(0);

  if (!item || item.conflict || item.evidenceAssembling) {
    const message = !item
      ? "This review isn't in your queue. You only see candidates assigned to you."
      : item.conflict
        ? 'Declare the possible conflict, or confirm there is none, before you start this review.'
        : 'The Evidence Agent is still assembling the evidence trail. The review opens when it is ready.';
    return (
      <div className="mx-auto max-w-xl py-16">
        <Card title={!item ? 'Review not found' : 'This review is not ready to start'} icon={Eye}>
          <p className="text-sm text-ink-muted">{message}</p>
          <Link to={queueHref} className="mt-4 text-sm font-semibold text-primary hover:underline">Back to my review queue</Link>
        </Card>
      </div>
    );
  }

  const openCode = () => {
    setFileIndex(1);
    document.getElementById('code-review')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <div id="code-review" className="scroll-mt-6">
        <div className="mb-2">
          <Breadcrumb items={[{ label: 'Review queue', to: queueHref }, { label: item.candidateId }, { label: 'Code' }]} />
        </div>
        <PageHeader
          eyebrow="Evaluator"
          sample={SAMPLE_PHASE}
          title={
            <span className="flex flex-wrap items-center gap-3">
              Code review
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-slate-300 bg-surface px-2 py-0.5 font-sans text-[11px] font-semibold tracking-[0.06em] text-slate-700">
                <Eye size={12} aria-hidden /> READ-ONLY
              </span>
            </span>
          }
          intro={<span className="text-[13px]">{item.candidateId} · {item.job}. The code and test results are locked; you can read them but not change them.</span>}
          actions={
            <a
              href="#rubric"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-primary bg-gradient-to-br from-primary to-violet px-4 text-sm font-semibold text-white hover:brightness-110"
            >
              Go to rubric
            </a>
          }
        />
      </div>

      <div className="flex flex-col gap-4">
        <FactsStrip items={codeFacts} />

        <div className="grid items-stretch gap-4 lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[180px_minmax(0,1fr)_320px]">
          <nav aria-label="Changed files" className="self-start overflow-hidden rounded-[10px] border border-slate-200 bg-surface font-mono text-[13px]">
            <div className="border-b border-slate-200 px-3.5 py-2.5 font-sans text-[11px] font-semibold tracking-[0.06em] text-ink-muted">
              CHANGED FILES · {changedFiles.length}
            </div>
            {changedFiles.map((f, i) => (
              <button
                key={f.name}
                type="button"
                aria-current={i === fileIndex ? 'true' : undefined}
                onClick={() => setFileIndex(i)}
                className={cn(
                  'flex w-full justify-between gap-1.5 px-3.5 py-2 text-left',
                  i > 0 && 'border-t border-slate-200',
                  i === fileIndex ? 'bg-indigo-50 font-medium text-cyan-700 shadow-[inset_3px_0_0_var(--color-primary)]' : 'text-ink hover:bg-page',
                )}
              >
                <span className="min-w-0 break-all">{f.name}</span>
                <span className="whitespace-nowrap">
                  <span className="text-emerald-700">+{f.added}</span>
                  {f.removed > 0 && <span className="text-rose-700"> −{f.removed}</span>}
                </span>
              </button>
            ))}
          </nav>

          <DiffView fileIndex={fileIndex} />

          <div className="flex flex-col gap-4 lg:col-span-2 xl:col-span-1">
            <section aria-labelledby="tr-h" className="flex flex-col gap-2 rounded-[10px] bg-gradient-to-br from-sidebar to-sidebar-2 px-4 py-3.5 text-slate-200">
              <h2 id="tr-h" className="font-sans text-[11px] font-semibold tracking-[0.06em] text-white">TEST RESULTS · LOCKED</h2>
              <ol className="font-mono text-xs leading-[22px]">
                {lockedTests.map((t) => (
                  <li key={t.name} className="flex justify-between gap-3">
                    <span className="min-w-0 break-all">{t.name}</span>
                    <span className={cn('whitespace-nowrap', t.tone === 'good' && 'text-emerald-300', t.tone === 'bad' && 'text-rose-300')}>{t.result}</span>
                  </li>
                ))}
              </ol>
            </section>
            <Panel id="al-h" title="Agent action log" icon={Bot} tone="indigo" titleClass="text-sm" className="gap-2.5">
              <ol className="flex flex-col gap-2">
                {agentSteps.map((s) => (
                  <li key={s.n} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 text-[13px] leading-snug">
                    <span className={cn('grid size-[22px] place-items-center rounded-full font-mono text-[11px] font-semibold text-white', s.approved ? 'bg-emerald-700' : 'bg-slate-600')}>
                      {s.n}
                    </span>
                    <span>
                      {s.text}
                      <span className={cn('block text-xs', s.approved ? 'font-medium text-emerald-700' : 'text-slate-700')}>{s.outcome}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-ink-muted">3 of 4 agent steps approved. 1 line typed by the candidate.</p>
            </Panel>
          </div>
        </div>
      </div>

      <RubricDecision candidateId={item.candidateId} queueHref={queueHref} onOpenCode={openCode} />
    </div>
  );
}
