import { Link } from 'react-router';
import { BellRing, List, Lock, TriangleAlert } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { PageHeader } from '../../components/ui/Page';
import { breakGlass, incidents, recentBreakGlass } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, inputCls, Panel, th, theadRow } from '../admin/kit';
import { ExportForm, SevTag, incidentStatusClass } from './parts';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;

/**
 * C6 Platform admin · Security + break-glass. Sample until Phase 10; every action is disabled.
 * Break-glass follows decision D31: one platform person may open access alone with a written reason, it ends by
 * itself after 2 hours, an alert email goes out, and everything is audited. Candidate identifiers stay hidden.
 */
export function PlatformSecurity() {
  const bg = breakGlass;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="Security"
        intro="Break-glass access, incidents and audit exports for the whole platform."
        sample={PHASE}
        actions={<AgentChip agent="Security Agent" activity="watching 1 break-glass session · 0 anomalies (sample)" state="working" />}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-labelledby="bg-h" className="flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-ink bg-surface">
          <div className="flex flex-wrap items-center gap-2.5 bg-gradient-to-br from-sidebar to-sidebar-2 px-4 py-3 text-white sm:px-[18px]">
            <Lock size={14} aria-hidden className="text-slate-300" />
            <h2 id="bg-h" className="min-w-0 flex-1 font-display text-[15px] font-semibold">Break-glass session · {bg.id}</h2>
            <span className="whitespace-nowrap rounded bg-amber-300 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900">SOLO ACCESS · ALERT SENT</span>
          </div>
          <div className="flex flex-1 flex-col gap-3 px-4 py-4 sm:px-[18px]">
            <dl className="m-0 grid gap-x-3.5 gap-y-2 text-[13px] leading-snug sm:grid-cols-[150px_minmax(0,1fr)]">
              <dt className="text-ink-muted">Requester</dt><dd className="m-0 font-semibold">{bg.requester}</dd>
              <dt className="text-ink-muted">Tenant</dt><dd className="m-0">{bg.tenant}</dd>
              <dt className="text-ink-muted">Written reason</dt><dd className="m-0">{bg.reason}</dd>
              <dt className="text-ink-muted">Started</dt><dd className="m-0 font-mono text-xs">{bg.started}</dd>
            </dl>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Scope</span>
              <div className="flex flex-wrap gap-1.5">
                {bg.scopeOn.map((s) => <span key={s} className="whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300">{s}</span>)}
                {bg.scopeOff.map((s) => <span key={s} className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700 line-through dark:bg-slate-700/40 dark:text-slate-300"><span className="sr-only">Not included: </span>{s}</span>)}
              </div>
            </div>
            <div className="flex flex-col gap-1.5 rounded-lg border border-line px-3.5 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold">Expires and auto-revokes in</span>
                <span role="timer" aria-label={`Expires in ${bg.left}`} className="font-display text-xl font-bold">{bg.left}</span>
              </div>
              <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="h-full bg-gradient-to-br from-sidebar to-sidebar-2 dark:from-indigo-400 dark:to-violet" style={{ width: `${bg.leftPct}%` }} />
              </div>
              <span className="text-xs text-ink-muted">2-hour limit from the start. Access ends on its own; nobody has to remember.</span>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-[13px] dark:bg-emerald-500/10">
              <BellRing size={16} aria-hidden className="mt-0.5 shrink-0 text-emerald-700" />
              <div><b className="font-semibold text-emerald-700">Alert sent</b><div>{bg.alert}</div><div className="text-xs text-ink-muted">Every action in this session is written to the audit log.</div></div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Btn variant="danger" disabled title={SOON}>End access now</Btn>
            </div>

            <form aria-label="Start break-glass access" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-2.5 border-t border-line pt-3">
              <span className="text-[13px] font-semibold">Start new break-glass access</span>
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span>Written reason <span className="font-normal text-rose-700">(required)</span></span>
                  <input type="text" required disabled title={SOON} className={inputCls} placeholder="What you need to check and why" />
                </label>
                <Btn type="submit" variant="dark" disabled title={SOON}>Start 2-hour access</Btn>
              </div>
              <p className="text-[11px] text-ink-muted">Solo access while there is one platform person (decision D31). A second approver is added when a second platform person joins. {SOON}.</p>
            </form>
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-3.5">
          <Panel id="inc-h" title="Incidents" icon={TriangleAlert} tone="violet" flush
            meta={<Link to="/platform/incidents" className="text-[13px] font-medium text-primary hover:underline">All incidents</Link>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-[13px]">
                <thead><tr className={theadRow}>
                  {['ID', 'Summary', 'Sev', 'Status'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {incidents.slice(0, 3).map((i) => (
                    <tr key={i.id} className="border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10">
                      <td className="whitespace-nowrap py-2 pl-4 pr-3 font-mono text-xs">{i.id}</td>
                      <td className="px-3 py-2">{i.summary}</td>
                      <td className="px-3 py-2"><SevTag sev={i.sev} /></td>
                      <td className={cn('py-2 pl-3 pr-4 font-semibold', incidentStatusClass[i.status])}>{i.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel id="bgl-h" title="Recent break-glass" icon={Lock} tone="indigo">
            <ul className="flex flex-col gap-1.5 text-xs leading-snug">
              {recentBreakGlass.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-2.5">
                  <span><span className="font-mono">{r.id}</span> · {r.what}</span>
                  <span className="text-slate-700 dark:text-slate-300">{r.result}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel id="exp-h" title="Audit export" icon={List} tone="cyan"
            meta={<Link to="/platform/audit-exports" className="text-[13px] font-medium text-primary hover:underline">All exports</Link>}>
            <ExportForm compact />
          </Panel>
        </div>
      </div>
    </div>
  );
}
