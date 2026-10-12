import { useMemo, useState } from 'react';
import { Activity, TriangleAlert } from 'lucide-react';
import { AiSuggest, Kpi, PageHeader } from '../../components/ui/Page';
import { incidents } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, FilterSelect, Panel, th, theadRow } from '../admin/kit';
import { incidentStatusClass, SevTag } from './parts';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;

/** Platform admin · Incidents. No exact frame: built in the C4–C6 style. Sample until Phase 10; actions disabled. */
export function PlatformIncidents() {
  const [status, setStatus] = useState('All');
  const [sev, setSev] = useState('All');
  const [selectedId, setSelectedId] = useState(incidents[0]!.id);

  const rows = useMemo(() => incidents.filter((i) =>
    (status === 'All' || (status === 'Open' ? i.status !== 'Resolved' : i.status === 'Resolved')) &&
    (sev === 'All' || i.sev === sev)), [status, sev]);
  const sel = rows.find((r) => r.id === selectedId) ?? rows[0];
  const open = incidents.filter((i) => i.status !== 'Resolved');

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="Incidents"
        intro="Outages and security events across all tenants. Failures on our side give candidates a free retake."
        sample={PHASE}
        actions={<Btn variant="primary" className="text-sm" disabled title={SOON}>Open incident</Btn>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open incidents" value={open.length} tone={open.length ? 'attention' : 'good'} />
        <Kpi label="Tenants affected now" value={open.reduce((n, i) => n + i.tenants, 0)} />
        <Kpi label="Free retakes issued (30 days)" value={incidents.reduce((n, i) => n + i.retakes, 0)} />
        <Kpi label="Median time to resolve" value="53 min" hint="Last 30 days" />
      </div>

      <div role="search" aria-label="Filter incidents" className="flex flex-wrap items-end gap-3">
        <FilterSelect label="Status" options={['All', 'Open', 'Resolved']} value={status} onChange={(e) => setStatus(e.target.value)} />
        <FilterSelect label="Severity" options={['All', 'S1', 'S2', 'S3']} value={sev} onChange={(e) => setSev(e.target.value)} />
        <div className="flex-1" />
        <span className="text-[13px] text-slate-700 dark:text-slate-300" aria-live="polite">{rows.length} shown</span>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead><tr className={theadRow}>
                {['ID', 'Summary', 'Sev', 'Tenants', 'Opened', 'Owner', 'Status'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map((i) => {
                  const on = sel?.id === i.id;
                  return (
                    <tr key={i.id} aria-selected={on}
                      className={cn('border-t border-line transition-colors', on ? 'bg-indigo-50 shadow-[inset_3px_0_0_var(--color-primary)] dark:bg-indigo-500/15' : 'hover:bg-violet-50/60 dark:hover:bg-violet-500/10')}>
                      <td className="whitespace-nowrap py-2.5 pl-4 pr-3 font-mono text-xs">{i.id}</td>
                      <td className="px-3 py-2.5">
                        <button type="button" onClick={() => setSelectedId(i.id)} aria-pressed={on} className="text-left hover:text-primary hover:underline">{i.summary}</button>
                      </td>
                      <td className="px-3 py-2.5"><SevTag sev={i.sev} /></td>
                      <td className="px-3 py-2.5 font-mono">{i.tenants}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700 dark:text-slate-300">{i.opened}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{i.owner}</td>
                      <td className={cn('py-2.5 pl-3 pr-4 font-semibold', incidentStatusClass[i.status])}>{i.status}</td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-ink-muted">No incidents match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {sel && (
          <Panel as="aside" id="incd-h" title={`${sel.id} · ${sel.status}`} icon={TriangleAlert} tone="violet" bodyClassName="gap-3"
            meta={<SevTag sev={sel.sev} />}>
            <p className="text-[13px] font-medium">{sel.summary}</p>
            <dl className="m-0 grid grid-cols-[90px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-[13px]">
              <dt className="text-ink-muted">Owner</dt><dd className="m-0">{sel.owner}</dd>
              <dt className="text-ink-muted">Opened</dt><dd className="m-0 font-mono text-xs">{sel.opened}</dd>
              <dt className="text-ink-muted">Tenants</dt><dd className="m-0">{sel.tenants} affected · names redacted</dd>
              <dt className="text-ink-muted">Retakes</dt><dd className="m-0">{sel.retakes} free retakes issued</dd>
            </dl>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"><Activity size={12} aria-hidden /> Timeline</p>
              <ol className="relative flex flex-col gap-2 border-l border-line pl-3 text-xs">
                {sel.timeline.map((t) => (
                  <li key={t.time + t.text} className="relative">
                    <span aria-hidden className="absolute -left-[17px] top-1 size-2 rounded-full bg-primary" />
                    <span className="font-mono text-ink-muted">{t.time}</span> · {t.text}
                  </li>
                ))}
              </ol>
            </div>
            {sel.status !== 'Resolved' && (
              <AiSuggest label="AI suggestion · Ops Agent">
                The three failed runs share one runner image. Suggest pinning the previous image while you investigate. A person decides.
              </AiSuggest>
            )}
            <div className="mt-auto flex flex-wrap gap-2 pt-1">
              <Btn size="sm" disabled title={SOON}>Post status update</Btn>
              <Btn size="sm" variant="primary" disabled title={SOON}>{sel.status === 'Resolved' ? 'Write post-mortem' : 'Mark resolved'}</Btn>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
