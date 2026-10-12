import { Link } from 'react-router';
import { Activity, Clock, Sparkles, UserRound } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { flowActivity, flowColumns, type AgentState, type FlowCard } from '../../demo/recruiter';
import { FilterSelect, LaterButton, Panel, PanelHead, btn, useRecruiterBase } from './kit';

const column = {
  Invited: { bar: 'bg-slate-500', tint: 'bg-slate-500/[0.06]' },
  Assessing: { bar: 'bg-cyan-600', tint: 'bg-aqua/[0.06]' },
  'With reviewer': { bar: 'bg-violet', tint: 'bg-violet/[0.06]' },
  Decision: { bar: 'bg-primary', tint: 'bg-primary/[0.06]' },
} as const;

const avatar = [
  'from-primary to-violet', 'from-cyan-600 to-primary', 'from-violet to-pink-600', 'from-cyan-700 to-emerald-600',
];

const agentTone: Record<AgentState, { box: string; dot: string; tile: string }> = {
  working: { box: 'border-indigo-300 bg-violet-50 shadow-[0_0_0_3px_rgb(165_180_252/.33),0_0_16px_rgb(165_180_252/.33)]', dot: 'bg-primary animate-pulse-ring', tile: 'bg-indigo-300 text-primary' },
  waiting: { box: 'border-amber-300 bg-amber-50 shadow-[0_0_0_3px_rgb(252_211_77/.33),0_0_16px_rgb(252_211_77/.33)]', dot: 'bg-amber-700 animate-breathe', tile: 'bg-amber-300 text-amber-700' },
  done: { box: 'border-slate-300 bg-page shadow-[0_0_0_3px_rgb(203_213_225/.33),0_0_16px_rgb(203_213_225/.33)]', dot: 'bg-slate-600', tile: 'bg-slate-300 text-slate-600' },
};

const initials = (n: string) => n.split(' ').map((w) => w[0]).join('').slice(0, 2);

function BoardCard({ k, index, base }: { k: FlowCard; index: number; base: string }) {
  return (
    <article className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-3 shadow-[0_1px_2px_rgb(15_23_42/.05),0_6px_18px_rgb(79_70_229/.07)] transition hover:-translate-y-0.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br font-display text-xs font-bold text-white', avatar[index % avatar.length])}>{initials(k.name)}</span>
        <div className="flex min-w-0 flex-col">
          {k.brief ? (
            <Link to={`${base}/briefs/${k.brief}`} className="truncate font-display text-[15px] font-semibold leading-tight hover:underline">{k.name}</Link>
          ) : (
            <span className="truncate font-display text-[15px] font-semibold leading-tight">{k.name}</span>
          )}
          <span className="whitespace-nowrap font-mono text-[11px] font-medium text-ink-muted">{k.id}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1 text-xs text-slate-700">
        <span className="flex min-w-0 items-center gap-1.5"><UserRound size={12} aria-hidden className="shrink-0" /><span className="truncate">{k.holder}</span></span>
        <span className="flex items-center gap-1.5"><Clock size={12} aria-hidden /><span className="whitespace-nowrap font-mono">{k.time}</span><span className="text-slate-500">in step</span></span>
      </div>
      {k.reminder && <div className="text-xs text-slate-700">↻ {k.reminder}</div>}
      {k.agent && (
        <span className={cn('flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs leading-snug', agentTone[k.agent.state].box)}>
          <span aria-hidden className={cn('mt-1 size-[7px] shrink-0 rounded-full', agentTone[k.agent.state].dot)} />
          <span><b className="font-semibold">{k.agent.name}:</b> {k.agent.text}</span>
        </span>
      )}
      {k.rating && (
        <>
          <div className="ai-border flex w-full min-w-0 flex-col gap-1.5 rounded-xl p-2">
            <div className="flex items-center gap-2">
              <Sparkles size={14} aria-hidden className="shrink-0 text-violet" />
              <div className="flex min-w-0 flex-col">
                <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">AI rating</span>
                <span className="whitespace-nowrap font-display text-sm font-bold">{k.rating}</span>
              </div>
            </div>
            <span className="max-w-full self-start truncate rounded-full bg-gradient-to-br from-indigo-50 to-cyan-50 px-2 py-0.5 text-xs font-semibold text-indigo-800">AI suggests: {k.suggest}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Human decision</span>
            <span className={cn('inline-flex items-center gap-1 self-start whitespace-nowrap rounded-full border border-slate-400 bg-surface px-2.5 py-0.5 text-xs font-semibold',
              k.human ? 'text-emerald-700' : 'text-amber-800')}>
              <UserRound size={11} aria-hidden />{k.human ?? 'Pending'}
            </span>
          </div>
        </>
      )}
    </article>
  );
}

/** V2 Step 3 · Hiring flow board (sample data until Phase 8). Agents move candidates; humans own every decision. */
export function FlowBoard() {
  const base = useRecruiterBase();
  let n = 0;

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Hiring flow"
        intro="Where every candidate is, who holds the next move, and what the agents are doing."
        sample="Phase 8"
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect label="Blueprint" className="min-w-[260px]">
              <option>Senior .NET Engineer — Payments v3</option>
            </FilterSelect>
            <LaterButton phase="Phase 8">Import CSV</LaterButton>
            <Link to={`${base}/candidates/invite`} className={cn(btn('primary'), 'px-4!')}>Invite candidates</Link>
          </div>
        }
      />

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {flowColumns.map((col) => (
            <section key={col.title} aria-label={col.title} className={cn('flex min-h-0 flex-col gap-2.5 overflow-hidden rounded-[var(--radius-card)] px-2.5 pb-2.5', column[col.title].tint)}>
              <div aria-hidden className={cn('-mx-2.5 h-1', column[col.title].bar)} />
              <h2 className="flex items-center justify-between gap-2 px-1 pt-1.5 font-display text-sm font-bold">
                {col.title}
                <span className={cn('grid h-6 min-w-6 place-items-center rounded-full px-[7px] font-sans text-xs font-semibold text-white', column[col.title].bar)}>{col.cards.length}</span>
              </h2>
              {col.cards.map((k) => <BoardCard key={k.id} k={k} index={n++} base={base} />)}
            </section>
          ))}
        </div>

        <Panel aria-labelledby="act-h" className="flex flex-col gap-3 p-4">
          <PanelHead id="act-h" icon={Activity} tone="aqua" title="Agent activity" meta="Today" />
          <ol className="flex flex-col gap-1">
            {flowActivity.map((a, i) => (
              <li key={i} className={cn('grid grid-cols-[28px_minmax(0,1fr)] gap-2.5 rounded-xl border p-[9px]', i === 0 ? 'border-violet-200 bg-violet-50' : 'border-transparent')}>
                <span aria-hidden className={cn('grid size-7 place-items-center rounded-[9px] font-display text-[10px] font-bold', agentTone[a.state].tile)}>
                  {a.agent.split(' ').map((w) => w[0]).join('')}
                </span>
                <div className="flex min-w-0 flex-col gap-0.5 text-[12.5px] leading-[1.4]">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <b className="truncate text-[13px] font-semibold">{a.agent}</b>
                    <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-500">{a.rel}</span>
                  </div>
                  <span className="text-slate-700">{a.text}</span>
                  {a.needs && (
                    <Link to={`${base}/briefs/${a.needs}`} className="self-start text-xs font-semibold text-cyan-700 hover:underline">Needs your decision →</Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
