import { Link } from 'react-router';
import { BellRing, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { reminderLog, reviewKpis, reviewRows, type ReviewRow } from '../../demo/recruiter';
import { AiPill, LaterButton, Panel, PanelHead, btn, th, td, useRecruiterBase } from './kit';

const typeChip: Record<ReviewRow['type'], string> = {
  Review: 'border-slate-300 bg-surface',
  'Blind 2nd opinion': 'border-slate-300 bg-slate-100',
  Disagreement: 'border-amber-300 bg-amber-50 text-amber-800',
};

function KpiTile({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={cn('rounded-[var(--radius-card)] border bg-surface p-6 shadow-[var(--shadow-card)]', alert ? 'border-rose-300' : 'border-line')}>
      <div className="text-[13px] text-slate-700">{label}</div>
      <div className={cn('mt-1 font-display text-[26px] font-bold leading-tight', alert && 'text-rose-700')}>{value}</div>
    </div>
  );
}

/** B6 Recruiter · Reviews (sample data until Phase 7). Agents remind; people review and break ties. */
export function Reviews() {
  const base = useRecruiterBase();
  const k = reviewKpis;

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Reviews"
        intro="Every AI score is checked by a person. Track open reviews, blind second opinions and disagreements."
        sample="Phase 7"
        actions={<LaterButton phase="Phase 7" variant="primary" className="px-4!">Request a review</LaterButton>}
      />

      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiTile label="Open requests" value={k.open} />
        <KpiTile label="Blind second opinions" value={k.blind} />
        <KpiTile label="Disagreements waiting" value={k.disagreements} />
        <KpiTile label="Overdue" value={k.overdue} alert />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-page">
              <tr>
                <th scope="col" className={th}>Type</th>
                <th scope="col" className={th}>Candidate</th>
                <th scope="col" className={th}>Evaluator</th>
                <th scope="col" className={th}>Progress</th>
                <th scope="col" className={th}>Due</th>
                <th scope="col" className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="stagger">
              {reviewRows.map((r) => (
                <tr key={r.id} className={cn('border-t border-[#E2E8F0]', r.overdue && 'bg-rose-50')}>
                  <td className={cn(td, 'py-3.5')}>
                    <span className={cn('whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold', typeChip[r.type])}>{r.type}</span>
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    <div className="font-semibold">{r.candidate}</div>
                    <div className="font-mono text-xs text-ink-muted">{r.candidateId}{r.topic ? ` · ${r.topic}` : ''}</div>
                  </td>
                  <td className={cn(td, 'py-3.5 text-[13px]')}>
                    {r.aiScore && <><AiPill className="rounded-[3px]! px-1.5!">{r.aiScore}</AiPill> vs </>}
                    {r.evaluator}
                    {r.evaluatorNote && (
                      <span className={cn('text-[11px]', r.evaluatorNote.includes('free') ? 'font-semibold text-emerald-700' : 'text-slate-700')}> {r.evaluatorNote}</span>
                    )}
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    {r.progress ? (
                      <>
                        <div className={cn('text-[13px]', /^\d/.test(r.progress.label) && 'font-mono')}>{r.progress.label}</div>
                        <div aria-hidden className="mt-1 h-[5px] w-[110px] overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full origin-left animate-[draw-x_.8s_ease-out_both] bg-primary" style={{ width: `${r.progress.pct}%` }} />
                        </div>
                      </>
                    ) : (
                      <span className="text-[13px] text-slate-700">{r.progressText}</span>
                    )}
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    <div className={cn('whitespace-nowrap font-mono text-[13px]', r.overdue && 'font-semibold text-rose-700')}>{r.due}</div>
                    {r.dueNote && <div className="text-xs text-slate-700">{r.dueNote}</div>}
                  </td>
                  <td className={cn(td, 'py-2.5 text-right')}>
                    <div className="flex justify-end gap-1">
                      {r.action === 'Reassign' && (
                        <>
                          <LaterButton phase="Phase 7" size="sm">Reassign</LaterButton>
                          <LaterButton phase="Phase 7" size="sm" variant="link">Remind now</LaterButton>
                        </>
                      )}
                      {r.action === 'Resolve' && (
                        <Link to={`${base}/reviews/${r.id}`} className={btn('primary', 'sm')}>
                          Resolve<span className="sr-only"> disagreement for {r.candidate}</span>
                        </Link>
                      )}
                      {r.action === 'Open' && <LaterButton phase="Phase 7" size="sm">Open</LaterButton>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel aria-labelledby="rem-h" className="flex flex-col gap-3 p-6">
          <PanelHead
            id="rem-h"
            icon={BellRing}
            title="Auto-reminders"
            meta={<span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700"><span aria-hidden className="size-[7px] rounded-full bg-working animate-pulse-ring" />Reminder Agent</span>}
          />
          <ol className="flex flex-col gap-2.5 text-[13px] leading-[1.45]">
            {reminderLog.map((l, i) => (
              <li key={i} className="grid grid-cols-[44px_minmax(0,1fr)] gap-2">
                <span className="font-mono text-xs text-ink-muted">{l.time}</span>
                <span>{l.text[0]}<b className="font-semibold">{l.who}</b>{l.text[1]}</span>
              </li>
            ))}
          </ol>
          <div className="ai-border relative mt-auto flex flex-col gap-2 rounded-lg px-3 py-2.5 text-[13px] leading-[1.45]">
            <span aria-hidden className="absolute -top-2 right-3 inline-flex h-4 items-center gap-0.5 rounded-full bg-gradient-to-br from-violet-700 to-cyan-700 px-[7px] text-[10px] font-semibold text-white"><Sparkles size={9} />AI</span>
            <span><b className="font-semibold">AI suggestion:</b> reassign Samuel Park to Jon Ellis, who has finished 4 reviews this week.</span>
            <div className="flex gap-1.5">
              <LaterButton phase="Phase 7" variant="primary" size="sm" className="h-7! text-xs!">Accept</LaterButton>
              <LaterButton phase="Phase 7" size="sm" className="h-7! text-xs!">Dismiss</LaterButton>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
