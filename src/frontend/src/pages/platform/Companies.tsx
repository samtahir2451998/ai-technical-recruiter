import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { EyeOff } from 'lucide-react';
import { ActionsMenu } from '../../components/ui/ActionsMenu';
import { PageHeader } from '../../components/ui/Page';
import { companies, companiesTotal, type Company, type CompanyStatus } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, FilterSelect, Panel, th, theadRow } from '../admin/kit';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;
const noop = () => undefined;

const statusStyle: Record<CompanyStatus, string> = {
  Active: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  Suspended: 'border-rose-300 bg-rose-50 text-rose-700',
  Provisioning: 'border-indigo-300 bg-indigo-50 text-cyan-700',
  Trial: 'border-slate-300 bg-slate-100 text-slate-700',
  'Past due': 'border-amber-300 bg-amber-50 text-amber-800',
};

/** Redacted value: a dark bar instead of the text (candidate and owner data hidden by default). */
function Redacted({ width }: { width: string }) {
  return <span role="img" aria-label="redacted" className="inline-block h-2.5 rounded-sm bg-slate-700 dark:bg-slate-400" style={{ width }} />;
}

function menuFor(c: Company) {
  if (c.status === 'Suspended') return [{ label: 'Reinstate…' }, { label: 'Export audit log' }];
  if (c.status === 'Provisioning') return [{ label: 'Finish setup' }, { label: 'Cancel provisioning…', danger: true }];
  return [{ label: 'Change package' }, { label: 'Export audit log' }, { label: 'Suspend…', danger: true }];
}

/** C4 Platform admin · Companies. Sample data until Phase 10; filters and row selection work on the sample rows only. */
export function PlatformCompanies() {
  const [pkg, setPkg] = useState('All');
  const [status, setStatus] = useState('All');
  const [region, setRegion] = useState('All');
  const [selectedName, setSelectedName] = useState("Margie's Travel");

  const rows = useMemo(() => companies.filter((c) =>
    (pkg === 'All' || c.pkg === pkg) &&
    (status === 'All' || (status === 'Active' ? c.status === 'Active' : c.status === status)) &&
    (region === 'All' || c.region.startsWith(region))), [pkg, status, region]);

  const sel = companies.find((c) => c.name === selectedName) ?? companies[0]!;
  const verb = sel.status === 'Suspended' ? 'Reinstate' : sel.status === 'Provisioning' ? 'Finish setup for' : 'Suspend';

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="Companies"
        intro="Every customer workspace. Platform staff see counts and settings, never candidate data."
        sample={PHASE}
        actions={<>
          <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-slate-300 bg-surface px-3 py-1.5 text-xs dark:border-slate-600">
            <span aria-hidden className="inline-block h-2.5 w-[26px] rounded-sm bg-gradient-to-br from-sidebar to-sidebar-2" />Candidate data redacted by default
          </span>
          <Btn variant="primary" className="text-sm" disabled title={SOON}>Provision workspace</Btn>
        </>}
      />

      <div role="search" aria-label="Filter companies" className="flex flex-wrap items-end gap-3">
        <FilterSelect label="Package" options={['All', 'Starter', 'Growth', 'Enterprise']} value={pkg} onChange={(e) => setPkg(e.target.value)} />
        <FilterSelect label="Status" options={['All', 'Active', 'Suspended', 'Past due', 'Trial', 'Provisioning']} value={status} onChange={(e) => setStatus(e.target.value)} />
        <FilterSelect label="Region" options={['All', 'EU', 'US']} value={region} onChange={(e) => setRegion(e.target.value)} />
        <div className="flex-1" />
        <span className="text-[13px] text-slate-700 dark:text-slate-300" aria-live="polite">{companiesTotal} workspaces · {rows.length} shown</span>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead><tr className={theadRow}>
                <th scope="col" className={th}>Workspace</th>
                <th scope="col" className={th}>Package</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}>Region</th>
                <th scope="col" className={th}>Seats</th>
                <th scope="col" className={th}>Credits used</th>
                <th scope="col" className={th}><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {rows.map((c) => {
                  const on = c.name === sel.name;
                  const pct = c.total ? Math.round((c.used / c.total) * 100) : 0;
                  return (
                    <tr key={c.name} aria-selected={on}
                      className={cn('border-t border-line transition-colors', on ? 'bg-indigo-50 shadow-[inset_3px_0_0_var(--color-primary)] dark:bg-indigo-500/15' : 'hover:bg-violet-50/60 dark:hover:bg-violet-500/10')}>
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span aria-hidden className="grid size-[26px] shrink-0 place-items-center rounded-md bg-gradient-to-br from-sidebar to-sidebar-2 font-mono text-[10px] font-semibold text-white">{c.mark}</span>
                          <span>
                            <span className="block whitespace-nowrap text-sm font-semibold">{c.name}</span>
                            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-ink-muted">Owner <Redacted width="72px" /></span>
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">{c.pkg}</td>
                      <td className="px-3 py-2.5"><span className={cn('whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-semibold', statusStyle[c.status])}>{c.status}</span></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700 dark:text-slate-300">{c.region}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono">{c.seats}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span aria-hidden className="h-1.5 w-[52px] shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full bg-primary" style={{ width: `${pct}%` }} /></span>
                          <span className="whitespace-nowrap font-mono text-xs">{c.used}/{c.total}</span>
                        </div>
                      </td>
                      <td className="py-2 pl-3 pr-4 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          <Btn size="xs" aria-label={`Open ${c.name}`} aria-pressed={on} onClick={() => setSelectedName(c.name)}>Open</Btn>
                          <ActionsMenu label={`More actions for ${c.name}`}
                            actions={menuFor(c).map((m) => ({ ...m, disabled: true, onSelect: noop }))} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-ink-muted">No workspaces match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">Row actions are shown for reference and unlock in {PHASE}.</p>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <form aria-labelledby="sus-h" onSubmit={(e) => e.preventDefault()}
            className={cn('flex flex-col gap-2.5 rounded-[10px] border-2 bg-surface p-4', verb === 'Suspend' ? 'border-danger' : 'border-primary')}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="sus-h" className="min-w-0 flex-1 font-display text-[15px] font-semibold">{verb} {sel.name}</h2>
              {sel.status === 'Past due' && <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Past due 21 days</span>}
            </div>
            <p className="text-xs leading-normal text-slate-700 dark:text-slate-300">
              {verb === 'Suspend'
                ? 'Staff lose access and new invitations stop. Sessions already started finish normally, and candidates keep access to their own data.'
                : verb === 'Reinstate'
                  ? 'Staff get access back and invitations can be sent again. The reason is recorded in the audit log.'
                  : 'Finish the workspace setup: first Owner invitation, package and region. Every step is audited.'}
            </p>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Reason <span className="font-normal text-rose-700">(required)</span></span>
              <select disabled title={SOON} className="h-[34px] rounded-md border border-slate-300 bg-surface px-2 text-[13px] text-ink disabled:opacity-70 dark:border-slate-600">
                <option>Non-payment after 3 notices</option><option>Terms violation</option><option>Customer request</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              Note for the audit log
              <textarea rows={2} disabled title={SOON} className="resize-none rounded-md border border-slate-300 bg-surface px-2.5 py-2 text-[13px] text-ink disabled:opacity-70 dark:border-slate-600"
                defaultValue={sel.status === 'Past due' ? 'Invoices INV-2026-0088, 0094 unpaid. Owner notified Sep 18, 25, Oct 2.' : ''} />
            </label>
            <div className="flex gap-2">
              <Btn type="submit" variant={verb === 'Suspend' ? 'danger-solid' : 'primary'} size="sm" className="flex-1" disabled title={SOON}>{verb === 'Suspend' ? 'Suspend with reason' : verb === 'Reinstate' ? 'Reinstate with reason' : 'Finish setup'}</Btn>
              <Btn size="sm" disabled title={SOON}>Cancel</Btn>
            </div>
            <p className="text-[11px] text-ink-muted">{SOON}.</p>
          </form>

          <Panel id="red-h" title="Candidate data" icon={EyeOff} tone="cyan">
            <div className="grid grid-cols-[90px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 text-xs">
              <span className="text-ink-muted">Name</span><Redacted width="60%" />
              <span className="text-ink-muted">Email</span><Redacted width="80%" />
              <span className="text-ink-muted">Transcript</span><Redacted width="70%" />
              <span className="text-ink-muted">Candidates</span><span className="font-mono">{sel.candidates} · counts only</span>
            </div>
            <p className="text-xs leading-normal text-slate-700 dark:text-slate-300">
              Platform staff never see candidate data by default. Viewing it needs break-glass access with a written reason; it ends after 2 hours and sends an alert.
            </p>
            <Link to="/platform/security" className="mt-1 text-[13px] font-medium text-primary hover:underline">Request break-glass access</Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
