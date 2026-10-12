import { FileArchive, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { auditExports } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, Panel, th, theadRow } from '../admin/kit';
import { ExportForm } from './parts';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;

/** Platform admin · Audit exports. No exact frame: export form from C6 plus a history table. Sample until Phase 10. */
export function PlatformAuditExports() {
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="Audit exports"
        intro="Signed audit bundles for a customer or for the whole platform. Every export is itself logged."
        sample={PHASE}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel id="new-h" title="New audit export" icon={FileArchive} tone="cyan">
          <ExportForm />
        </Panel>
        <Panel id="how-h" title="How exports are protected" icon={ShieldCheck} tone="indigo">
          <ul className="flex list-disc flex-col gap-1.5 pl-4 text-[13px] text-slate-700 dark:text-slate-300">
            <li>Each bundle carries a SHA-256 manifest so changes can be detected.</li>
            <li>Candidate names and emails stay redacted unless break-glass is active.</li>
            <li>Download links expire after 7 days.</li>
            <li>The export request, download and expiry are all audited.</li>
          </ul>
        </Panel>
      </div>

      <Panel id="hist-h" title="Recent exports" icon={FileArchive} tone="violet" flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13px]">
            <thead><tr className={theadRow}>
              {['ID', 'Tenant', 'Period', 'Format', 'Requested by', 'When', 'Manifest', 'Status', ''].map((h, i) => (
                <th key={i} scope="col" className={th}>{h || <span className="sr-only">Actions</span>}</th>
              ))}
            </tr></thead>
            <tbody>
              {auditExports.map((x) => (
                <tr key={x.id} className="border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10">
                  <td className="whitespace-nowrap py-2.5 pl-4 pr-3 font-mono text-xs">{x.id}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{x.tenant}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{x.period}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{x.format}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{x.by}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700 dark:text-slate-300">{x.when}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">{x.manifest}</td>
                  <td className="px-3 py-2.5">
                    <span className={cn('whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-semibold',
                      x.status === 'Ready' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-slate-100 text-slate-700')}>{x.status}</span>
                  </td>
                  <td className="py-2 pl-3 pr-4 text-right">
                    <Btn size="xs" disabled title={x.status === 'Ready' ? SOON : 'Link expired'} aria-label={`Download ${x.id}`}>Download</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
