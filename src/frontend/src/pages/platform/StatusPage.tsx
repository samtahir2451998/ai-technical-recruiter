import { Activity, Megaphone } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { services, statusUpdates, type ServiceState } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, inputCls, Panel } from '../admin/kit';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;

const stateStyle: Record<ServiceState, string> = {
  Operational: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  Degraded: 'border-amber-300 bg-amber-50 text-amber-800',
  Outage: 'border-rose-300 bg-rose-50 text-rose-700',
};
const dayColor = { u: 'bg-emerald-500', d: 'bg-amber-400', o: 'bg-rose-500' } as const;
const dayLabel = { u: 'up', d: 'degraded', o: 'outage' } as const;

/** Platform admin · Status page. No exact frame: built in the C4–C6 style. Sample until Phase 10; publishing disabled. */
export function PlatformStatus() {
  const degraded = services.filter((s) => s.state !== 'Operational');

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="Status page"
        intro="What customers and candidates see about service health. Updates are written by a person, in plain words."
        sample={PHASE}
        actions={<Btn disabled title={SOON}>View public page</Btn>}
      />

      <div aria-live="polite"
        className={cn('flex flex-wrap items-center gap-3 rounded-[10px] px-4 py-3 text-[13px]',
          degraded.length ? 'border border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200' : 'border border-emerald-300 bg-emerald-50 text-emerald-800')}>
        <span aria-hidden className={cn('size-2.5 rounded-full', degraded.length ? 'bg-amber-500' : 'bg-emerald-500')} />
        <b className="font-semibold">{degraded.length ? `${degraded.length} service degraded` : 'All systems operational'}</b>
        {degraded.length > 0 && <span>{degraded.map((s) => s.name).join(', ')} · linked to INC-031</span>}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel id="svc-h" title="Services · last 30 days" icon={Activity} tone="cyan" flush>
          <ul>
            {services.map((s, idx) => (
              <li key={s.name} className={cn('flex flex-col gap-2 px-4 py-3', idx > 0 && 'border-t border-line')}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{s.name}</span>
                    <span className="block text-xs text-ink-muted">{s.detail}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-700 dark:text-slate-300">{s.uptime}</span>
                  <span className={cn('whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-semibold', stateStyle[s.state])}>{s.state}</span>
                </div>
                <div role="img" aria-label={`${s.name}: ${s.days.split('').filter((d) => d !== 'u').length} day(s) with problems in the last 30 days`}
                  className="grid grid-cols-[repeat(30,minmax(0,1fr))] gap-[2px]">
                  {s.days.split('').map((d, i) => (
                    <span key={i} title={`Day ${i + 1}: ${dayLabel[d as keyof typeof dayLabel]}`} className={cn('h-6 rounded-[2px]', dayColor[d as keyof typeof dayColor])} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">30 days ago → today. Green up, amber degraded, red outage.</p>
        </Panel>

        <div className="flex min-w-0 flex-col gap-3.5">
          <form aria-labelledby="pub-h" onSubmit={(e) => e.preventDefault()}
            className="flex flex-col gap-2.5 rounded-[10px] border border-slate-300 bg-surface px-4 py-3.5 dark:border-slate-600">
            <h2 id="pub-h" className="font-display text-[15px] font-semibold">Post an update</h2>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">Title
              <input className={inputCls} disabled title={SOON} placeholder="Code runner: some coding tasks stopped" /></label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">Message
              <textarea rows={3} disabled title={SOON} placeholder="What happened, who is affected, what we are doing."
                className="resize-none rounded-md border border-slate-300 bg-surface px-2.5 py-2 text-[13px] text-ink disabled:cursor-not-allowed disabled:bg-page dark:border-slate-600" /></label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">State
              <select disabled title={SOON} className="h-[34px] rounded-md border border-slate-300 bg-surface px-2 text-[13px] text-ink disabled:opacity-70 dark:border-slate-600">
                <option>Investigating</option><option>Monitoring</option><option>Resolved</option>
              </select></label>
            <Btn type="submit" variant="primary" disabled title={SOON}>Publish update</Btn>
            <span className="text-[11px] text-ink-muted">No tenant or candidate names on the public page. {SOON}.</span>
          </form>

          <Panel id="upd-h" title="Recent updates" icon={Megaphone} tone="violet">
            <ol className="flex flex-col gap-3">
              {statusUpdates.map((u) => (
                <li key={u.time} className="text-[13px]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <b className="font-semibold">{u.title}</b>
                    <span className={cn('text-xs font-semibold', u.state === 'Resolved' ? 'text-emerald-700' : 'text-cyan-700 dark:text-cyan-300')}>{u.state}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{u.body}</p>
                  <p className="font-mono text-xs text-ink-muted">{u.time}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
