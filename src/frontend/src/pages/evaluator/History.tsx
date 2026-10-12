import { useState } from 'react';
import { History as HistoryIcon } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { decisionHistory, evaluatorName, phaseNote, SAMPLE_PHASE, type AuditEntry } from '../../demo/review';
import { Panel } from './reviewKit';

const dotStyle: Record<AuditEntry['dot'], string> = {
  plain: 'bg-slate-600',
  evidence: 'bg-primary',
  ai: 'border-[1.5px] border-dashed border-slate-700',
  locked: 'bg-gradient-to-br from-sidebar to-sidebar-2',
};

/** Evaluator's own locked decisions and the read-only audit trail of one of them (design B11). */
export function EvaluatorHistory() {
  const [selected, setSelected] = useState(decisionHistory[1]?.id ?? decisionHistory[0]?.id);
  const row = decisionHistory.find((r) => r.id === selected) ?? decisionHistory[0]!;

  return (
    <div>
      <PageHeader
        eyebrow="Evaluator"
        sample={SAMPLE_PHASE}
        title="My decisions"
        intro={<span className="text-[13px]">{evaluatorName} · every decision is locked with its reason and time.</span>}
        actions={
          <>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
              Period
              <select className="h-9 rounded-md border border-slate-300 bg-surface px-2.5 text-sm text-ink">
                <option>Last 30 days</option>
              </select>
            </label>
            <button
              type="button"
              disabled
              title={phaseNote}
              className="h-9 self-end whitespace-nowrap rounded-md border border-slate-300 bg-surface px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
            >
              Export CSV
            </button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[760px] table-fixed border-collapse text-sm">
            <caption className="sr-only">My locked decisions. Select a row to see its audit trail.</caption>
            <thead>
              <tr className="bg-page text-left text-xs text-slate-700">
                <th scope="col" className="w-[14%] px-4 py-2.5 font-semibold">When</th>
                <th scope="col" className="w-[17%] px-3 py-2.5 font-semibold">Candidate · competency</th>
                <th scope="col" className="w-[12%] px-3 py-2.5 font-semibold">AI</th>
                <th scope="col" className="w-[14%] border-l-2 border-slate-200 px-3 py-2.5 font-semibold">My decision</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Reason</th>
                <th scope="col" className="w-[16%] px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {decisionHistory.map((r) => {
                const sel = r.id === row.id;
                return (
                  <tr
                    key={r.id}
                    className={cn('border-t border-slate-200 align-top', sel ? 'bg-indigo-50 shadow-[inset_3px_0_0_var(--color-primary)]' : 'bg-surface')}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">{r.when}</td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => setSelected(r.id)}
                        aria-pressed={sel}
                        aria-label={`Show audit trail for ${r.candidateId}, ${r.competency}`}
                        className="text-left hover:underline"
                      >
                        <span className="block font-mono text-[13px] font-semibold">{r.candidateId}</span>
                        <span className="block text-[13px] text-slate-700">{r.competency}</span>
                      </button>
                    </td>
                    <td className="p-3">
                      <span className="inline-block rounded border-[1.5px] border-dashed border-violet/50 bg-violet/[0.03] px-1.5 py-0.5 font-mono text-xs leading-snug">
                        <span className="sr-only">AI suggested </span>{r.ai}
                      </span>
                    </td>
                    <td className="border-l-2 border-slate-200 p-3 font-semibold leading-snug">{r.mine}</td>
                    <td className="p-3 text-[13px] leading-normal text-slate-700">
                      <details>
                        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                          <span className="line-clamp-2">{r.reason}</span>
                          <span className="text-xs font-semibold text-cyan-700 underline">more</span>
                        </summary>
                        <span className="mt-1 block text-xs text-ink-muted">Full reason as locked: {r.reason}</span>
                      </details>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex items-start gap-1 rounded-[10px] border border-slate-300 bg-page px-2 py-0.5 text-xs font-semibold leading-snug',
                          r.disputed ? 'text-amber-800' : 'text-emerald-700',
                        )}
                      >
                        <span aria-hidden>✓</span>{r.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Panel
          id="aud-h"
          title="Audit trail"
          icon={HistoryIcon}
          tone="violet"
          sub={`${row.candidateId} · ${row.competency} · read-only`}
        >
          <ol aria-live="polite" className="flex flex-col">
            {row.audit.map((a, i) => {
              const last = i === row.audit.length - 1;
              return (
                <li key={i} className={cn('relative grid grid-cols-[14px_minmax(0,1fr)] gap-2.5', !last && 'pb-3')}>
                  {!last && <span aria-hidden className="absolute bottom-0 left-1.5 top-3.5 w-0.5 bg-slate-200" />}
                  <span aria-hidden className={cn('mt-1 box-border size-2.5 rounded-full', dotStyle[a.dot])} />
                  <div className="text-[13px] leading-snug">
                    <b className="font-semibold">{a.what}</b>{a.detail && ` ${a.detail}`}
                    {a.quote && <div className="text-slate-700">"{a.quote}"</div>}
                    <div className="font-mono text-xs text-ink-muted">{a.when}</div>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-ink-muted">Entries can't be edited or deleted. Owners see the same trail.</p>
        </Panel>
      </div>
    </div>
  );
}
