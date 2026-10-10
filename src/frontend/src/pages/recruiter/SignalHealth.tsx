import { BarChart3, Filter } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { agentWeek, dropOff, signalKpis } from '../../demo/recruiter';
import { FilterSelect, Panel, PanelHead } from './kit';

/** V2 Step 9 · Signal health (sample data until Phase 8). Aggregate process quality; candidates are never ranked here. */
export function SignalHealth() {
  const maxActions = Math.max(...agentWeek.map((w) => w.actions));
  const maxMinutes = Math.max(...agentWeek.map((w) => w.minutes));
  const totalActions = agentWeek.reduce((s, w) => s + w.actions, 0);
  const totalMinutes = agentWeek.reduce((s, w) => s + w.minutes, 0);
  const biggest = dropOff.slice(1).reduce(
    (best, d, i) => {
      const drop = dropOff[i]!.n - d.n;
      return drop > best.drop ? { drop, from: dropOff[i]!.label, to: d.label } : best;
    },
    { drop: 0, from: '', to: '' },
  );
  // Computed from the data (the design caption quoted a different pair).
  const short = (l: string) => l.split(' · ')[0];

  return (
    <div>
      <PageHeader
        eyebrow="Owner"
        title="Signal health"
        intro="Aggregate process quality. Candidates are never ranked here."
        sample="Phase 8"
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect label="Period" disabledPhase="Phase 8"><option>Last 30 days</option></FilterSelect>
            <FilterSelect label="Blueprint" disabledPhase="Phase 8"><option>All blueprints</option></FilterSelect>
          </div>
        }
      />

      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {signalKpis.map((k) => (
          <Panel as="div" key={k.label} className="p-6">
            <div className="text-[13px] text-slate-700">{k.label}</div>
            <div className="mt-1 font-display text-[28px] font-bold leading-tight">{k.value}</div>
            <div className="text-xs text-ink-muted">{k.hint}</div>
          </Panel>
        ))}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <Panel aria-labelledby="drop-h" className="flex flex-col gap-3.5 p-6">
          <PanelHead id="drop-h" icon={Filter} tone="aqua" title="Drop-off by stage" />
          <ol className="flex flex-1 flex-col justify-around gap-2.5">
            {dropOff.map((d) => (
              <li key={d.label} className="grid grid-cols-[110px_minmax(0,1fr)_84px] items-center gap-3 text-[13px] sm:grid-cols-[160px_minmax(0,1fr)_96px]">
                <span className="text-slate-700">{d.label}</span>
                <span className="h-[18px] overflow-hidden rounded-[3px] bg-slate-100" aria-hidden>
                  <span className="block h-full origin-left animate-[draw-x_.9s_ease-out_both] rounded-[3px] bg-primary" style={{ width: `${d.pct}%` }} />
                </span>
                <span className="whitespace-nowrap text-right font-mono">{d.n} · {d.pct}%</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-ink-muted">Largest drop: {short(biggest.from)} → {short(biggest.to)} (−{biggest.drop}).</p>
        </Panel>

        <Panel aria-labelledby="auto-h" className="flex flex-col gap-3.5 p-6">
          <PanelHead id="auto-h" icon={BarChart3} tone="violet" title="Agent actions vs human minutes saved · this week" />
          <div className="flex gap-6">
            <div><div className="font-display text-[22px] font-bold">{totalActions}</div><div className="text-xs text-slate-700">agent actions automated</div></div>
            <div><div className="font-display text-[22px] font-bold">{totalMinutes.toLocaleString('en-US')}</div><div className="text-xs text-slate-700">human minutes saved (est.)</div></div>
          </div>
          <div role="img" aria-label={`Daily agent actions and minutes saved, Monday to Sunday: ${agentWeek.map((w) => `${w.day} ${w.actions} actions, ${w.minutes} minutes`).join('; ')}`}
            className="grid h-[180px] grid-cols-7 items-end gap-2.5 border-b border-slate-300">
            {agentWeek.map((w) => (
              <div key={w.day} className="flex h-[150px] items-end justify-center gap-[3px]">
                <span className="w-3.5 rounded-t-sm bg-primary" style={{ height: `${Math.round((w.actions / maxActions) * 150)}px` }} />
                <span className="w-3.5 rounded-t-sm bg-slate-400" style={{ height: `${Math.round((w.minutes / maxMinutes) * 150)}px` }} />
              </div>
            ))}
          </div>
          <div aria-hidden className="-mt-1.5 grid grid-cols-7 gap-2.5 text-center font-mono text-xs text-ink-muted">
            {agentWeek.map((w) => <span key={w.day}>{w.day}</span>)}
          </div>
          <div className="flex gap-4 text-xs text-slate-700">
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-primary" />Agent actions</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-slate-400" />Minutes saved</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
