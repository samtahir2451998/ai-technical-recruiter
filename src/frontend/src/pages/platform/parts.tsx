import type { Incident, Severity } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn } from '../admin/kit';

/** Shared pieces for the Platform admin screens (V3C style). */

const SOON = 'Available in Phase 10';

export const incidentStatusClass: Record<Incident['status'], string> = {
  Investigating: 'text-cyan-700 dark:text-cyan-300',
  Monitoring: 'text-amber-700',
  Resolved: 'text-emerald-700',
};

export function SevTag({ sev }: { sev: Severity }) {
  return (
    <span className={cn('rounded-[3px] border px-1.5 py-px font-mono text-[11px] font-semibold',
      sev === 'S1' ? 'border-rose-300 bg-rose-50 text-rose-700'
        : sev === 'S2' ? 'border-amber-300 bg-amber-50 text-amber-800'
          : 'border-slate-300 bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200')}>{sev}</span>
  );
}

/** Audit export form (C6), shared with the Audit exports page. Disabled until Phase 10. */
export function ExportForm({ compact = false }: { compact?: boolean }) {
  const sel = 'h-[34px] w-full rounded-md border border-slate-300 bg-surface px-2 text-[13px] text-ink disabled:opacity-70 dark:border-slate-600';
  return (
    <form aria-label="Export audit bundle" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-2.5">
      <div className={cn('grid gap-2.5', compact ? 'sm:grid-cols-3' : 'sm:grid-cols-3 lg:max-w-2xl')}>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">Tenant
          <select disabled title={SOON} className={sel}><option>Northwind Talent</option><option>All tenants</option></select></label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">Period
          <select disabled title={SOON} className={sel}><option>Last 30 days</option><option>Last 12 months</option></select></label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">Format
          <select disabled title={SOON} className={sel}><option>JSON lines</option><option>CSV</option></select></label>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" defaultChecked disabled title={SOON} className="m-0 size-4 accent-primary" />
        Include break-glass and platform staff actions
      </label>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="min-w-0 flex-[1_1_14rem] text-xs text-ink-muted">Signed bundle with a SHA-256 manifest. The export itself is logged.</span>
        <Btn type="submit" variant="primary" disabled title={SOON}>Export audit bundle</Btn>
      </div>
    </form>
  );
}
