import { useState } from 'react';
import { Link } from 'react-router';
import { Check, Scale } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { adjudication as d } from '../../demo/recruiter';
import { LaterButton, Panel, PanelHead, useRecruiterBase } from './kit';

const SCALE = 4;
const pct = (n: number) => `${(n / SCALE) * 100}%`;

function Cite({ id, only }: { id: string; only?: boolean }) {
  return (
    <span className={cn('rounded-[3px] font-mono text-[11px] font-semibold',
      only ? 'border-2 border-amber-700 px-[5px] text-amber-800' : 'border border-slate-300 px-1.5 py-px text-cyan-700')}>
      {id}{only && ' · only in B'}
    </span>
  );
}

const choices = [
  { id: 'a', label: <>Accept A <span className="font-mono font-normal text-ink-muted">({d.a.score})</span></> },
  { id: 'b', label: <>Accept B <span className="font-mono font-normal text-slate-700">({d.b.score})</span></> },
  { id: 'other', label: <>Set another score (0–4)</> },
  { id: 'third', label: <>Request a third blind review</> },
];

/**
 * B10 Owner · Disagreement adjudication (sample data until Phase 7). Two locked, blind reviews disagree beyond the threshold;
 * an Owner records the final score with a reason. The AI suggestion is shown for context only and never decides.
 */
export function Adjudication() {
  const base = useRecruiterBase();
  const [choice, setChoice] = useState('b');
  const [reason, setReason] = useState(d.reasonDraft);
  const [noConflict, setNoConflict] = useState(true);
  const lo = Math.min(d.a.score, d.b.score);
  const hi = Math.max(d.a.score, d.b.score);

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-1 text-[13px] text-ink-muted">
        <Link to={`${base}/reviews`} className="text-cyan-700 hover:underline">Reviews</Link> / Disagreements / {d.candidateId}
      </nav>
      <PageHeader
        eyebrow="Owner · Disagreement"
        title={<>{d.competency} · <span className="font-mono font-medium">{d.candidateId}</span></>}
        intro="Neither reviewer could see the other's score. Reviews are shown side by side only after both are locked."
        sample="Phase 7"
        actions={
          <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Check size={12} aria-hidden /> Both reviews submitted · revealed {d.revealed}
          </span>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel aria-labelledby="cmp-h" className="flex flex-col gap-3.5 p-6">
            <PanelHead id="cmp-h" icon={Scale} tone="aqua" title="Comparison" meta={
              <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[13px] font-semibold text-amber-800">{d.difference}</span>
            } />
            <div role="img" aria-label={`Review A score ${d.a.score}, Review B score ${d.b.score}, AI suggestion ${d.ai.score} plus or minus ${d.ai.band}`}
              className="grid grid-cols-[96px_minmax(0,1fr)_56px] items-center gap-x-3.5 gap-y-2.5 text-[13px] sm:grid-cols-[120px_minmax(0,1fr)_60px]">
              <span className="font-semibold">A · {d.a.reviewer}</span>
              <span className="h-3.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full origin-left animate-[draw-x_.8s_ease-out_both] rounded-full bg-slate-700" style={{ width: pct(d.a.score) }} />
              </span>
              <span className="font-mono text-sm font-semibold">{d.a.score}</span>

              <span className="font-semibold">B · {d.b.reviewer}</span>
              <span className="relative h-3.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full origin-left animate-[draw-x_.8s_ease-out_both] rounded-full bg-primary" style={{ width: pct(d.b.score) }} />
                <span className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,rgb(255_255_255/.55)_0_4px,transparent_4px_8px)]"
                  style={{ left: pct(lo), width: pct(hi - lo) }} />
              </span>
              <span className="font-mono text-sm font-semibold">{d.b.score}</span>

              <span className="text-slate-700">AI suggestion</span>
              <span className="ai-border relative box-border h-3.5 rounded-full">
                <span className="absolute inset-y-0.5 rounded-[5px] bg-indigo-100" style={{ left: pct(d.ai.score - d.ai.band), width: pct(d.ai.band * 2) }} />
                <span className="absolute top-1/2 -m-[5px] size-2.5 rounded-full bg-primary" style={{ left: pct(d.ai.score) }} />
              </span>
              <span className="font-mono text-[13px] text-slate-700">{d.ai.score} ±{d.ai.band}</span>

              <span />
              <span className="flex justify-between font-mono text-[11px] text-ink-muted">{[0, 1, 2, 3, 4].map((n) => <span key={n}>{n}</span>)}</span>
              <span />
            </div>
            <p className="text-xs text-ink-muted">The striped segment is the gap between the two scores. The AI suggestion is context only; people set the score.</p>
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            {([['A', d.a], ['B', d.b]] as const).map(([key, r]) => (
              <article key={key} aria-labelledby={`r${key}-h`} className="flex flex-col gap-2.5 rounded-xl border border-slate-300 bg-surface p-6">
                <div className="flex items-baseline justify-between">
                  <h2 id={`r${key}-h`} className="text-[15px] font-semibold">Review {key} · {r.reviewer}</h2>
                  <span className="font-display text-[22px] font-bold" aria-label={`Score ${r.score}`}>{r.score}</span>
                </div>
                <p className="text-sm leading-[1.55] [text-wrap:pretty]">“{r.quote}”</p>
                <div className="flex flex-wrap gap-1.5">
                  {r.cites.map((c) => <Cite key={c} id={c} />)}
                  {'onlyHere' in r && r.onlyHere && <Cite id={r.onlyHere} only />}
                </div>
                <span className="text-xs text-ink-muted">{r.locked}</span>
              </article>
            ))}
          </div>
        </div>

        <form aria-labelledby="adj-h" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3.5 rounded-xl border border-slate-300 bg-surface p-6">
          <h2 id="adj-h" className="text-base font-semibold">Adjudication</h2>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-2 text-[13px] font-medium text-slate-700">Final score</legend>
            {choices.map((c) => (
              <label key={c.id} className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm',
                choice === c.id ? 'border-2 border-primary bg-violet-50 font-semibold' : 'border border-slate-300')}>
                <input type="radio" name="adj" value={c.id} checked={choice === c.id} onChange={() => setChoice(c.id)} className="size-4 accent-primary" />
                {c.label}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-slate-700">
            <span>Reason <span className="font-normal text-rose-700">(required)</span></span>
            <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
              className="resize-y rounded-md border border-slate-300 px-3 py-2.5 text-sm font-normal leading-normal text-ink focus:border-primary focus:outline-none" />
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-[1.45]">
            <input type="checkbox" checked={noConflict} onChange={(e) => setNoConflict(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
            I have no conflict of interest with this candidate.
          </label>
          <LaterButton phase="Phase 7" variant="primary" className="h-[42px]! w-full">Submit and lock</LaterButton>
          <p className="text-xs text-ink-muted">Both reviewers are told the outcome and your reason. Submitting arrives in Phase 7.</p>
        </form>
      </div>
    </div>
  );
}
