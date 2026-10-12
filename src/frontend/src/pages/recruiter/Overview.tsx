import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Activity, FileText, Layers } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { agentFeed, jobs, needsDecision, overviewKpis } from '../../demo/recruiter';
import { AiPill, HumanPendingPill, LaterButton, Panel, PanelHead, btn, th, td, useRecruiterBase } from './kit';

const feedDot = { working: 'bg-primary', waiting: 'bg-amber-700', done: 'bg-slate-600' } as const;

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Panel as="div" className="flex flex-col gap-1 px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]">
      <div className="text-[13px] text-slate-700">{label}</div>
      {children}
    </Panel>
  );
}

/** B1 Recruiter · Overview (sample data until Phase 8). */
export function RecruiterOverview() {
  const base = useRecruiterBase();
  const k = overviewKpis;
  const creditPct = Math.round((k.credits / k.creditsTotal) * 100);
  const openRoles = jobs.filter((j) => j.status === 'Live');

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Overview"
        intro="What your agents did today, and what only a person can finish."
        sample="Phase 8"
      />

      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Need your decision"><div className="font-display text-[28px] font-bold leading-tight">{k.needDecision}</div></Tile>
        <Tile label="Agent actions today"><div className="font-display text-[28px] font-bold leading-tight">{k.agentActions}</div></Tile>
        <Tile label="Open roles"><div className="font-display text-[28px] font-bold leading-tight">{k.openRoles}</div></Tile>
        <Tile label="Credits remaining">
          <div className="font-display text-[28px] font-bold leading-tight">
            {k.credits} <span className="font-sans text-sm font-normal text-slate-700">of {k.creditsTotal}</span>
          </div>
          <div role="progressbar" aria-label="Credits remaining" aria-valuenow={k.credits} aria-valuemin={0} aria-valuemax={k.creditsTotal} className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full origin-left animate-[draw-x_1s_ease-out_.2s_both] bg-primary" style={{ width: `${creditPct}%` }} />
          </div>
          <span className="mt-1 text-xs text-ink-muted" title="Available in Phase 9">Top up · Phase 9</span>
        </Tile>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel aria-labelledby="hd-h">
            <PanelHead id="hd-h" icon={FileText} tone="aqua" title="Needs a human decision" meta="Agents prepared these. Only you can finish them." divided />
            <ol>
              {needsDecision.map((d) => (
                <li key={d.title} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-[#E2E8F0] px-5 py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-sm font-semibold">{d.title}</span>
                    {d.aiSuggests ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <AiPill>AI suggests: {d.aiSuggests}</AiPill>
                        <HumanPendingPill />
                      </div>
                    ) : (
                      <span className="text-[13px] text-slate-700">{d.detail}</span>
                    )}
                  </div>
                  {d.to ? (
                    <Link to={`${base}/${d.to}`} className={cn(btn(d.primary ? 'primary' : 'secondary'), 'h-[34px]! justify-self-start text-[13px]! sm:justify-self-end')}>
                      {d.action}
                    </Link>
                  ) : (
                    <LaterButton phase="Phase 8" className="h-[34px]! justify-self-start text-[13px]! sm:justify-self-end">{d.action}</LaterButton>
                  )}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel aria-labelledby="or-h" className="overflow-hidden">
            <PanelHead id="or-h" icon={Layers} tone="violet" title="Open roles" meta={<Link to={`${base}/jobs`} className="text-[13px] text-cyan-700 hover:underline">All jobs</Link>} divided />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-page">
                  <tr>
                    <th scope="col" className={th}>Role</th>
                    <th scope="col" className={th}>In flow</th>
                    <th scope="col" className={th}>With reviewer</th>
                    <th scope="col" className={th}>Deadline</th>
                  </tr>
                </thead>
                <tbody>
                  {openRoles.map((j) => (
                    <tr key={j.id} className="border-t border-[#E2E8F0] transition hover:bg-violet-50">
                      <td className={cn(td, 'py-3 font-medium')}><Link to={`${base}/jobs/${j.id}`} className="hover:underline">{j.title}</Link></td>
                      <td className={cn(td, 'py-3 font-mono')}>{j.inFlow}</td>
                      <td className={cn(td, 'py-3 font-mono')}>{j.withReviewer}</td>
                      <td className={cn(td, 'py-3 font-mono text-[13px]')}>{j.deadline}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <Panel aria-labelledby="feed-h" className="flex min-h-0 flex-col overflow-hidden">
          <PanelHead
            id="feed-h"
            icon={Activity}
            tone="indigo"
            title="Agent activity · today"
            meta={<span className="inline-flex items-center gap-1.5 text-slate-700"><span aria-hidden className="size-[7px] rounded-full bg-working animate-pulse-ring" />Live</span>}
            divided
          />
          <ol aria-label="Agent activity" className="flex-1">
            {agentFeed.map((a, i) => (
              <li key={i} className="grid grid-cols-[48px_14px_minmax(0,1fr)] gap-x-2.5 border-b border-[#E2E8F0] px-5 py-3">
                <span className="pt-0.5 font-mono text-xs text-ink-muted">{a.time}</span>
                <span aria-hidden className={cn('mt-1.5 size-2 rounded-full', feedDot[a.state], i === 0 && a.state === 'working' && 'animate-pulse-ring')} />
                <div className="flex flex-col gap-0.5 text-[13px] leading-[1.45]">
                  <b className="font-semibold">{a.agent}</b>
                  <span className="text-slate-700">{a.text}</span>
                </div>
              </li>
            ))}
          </ol>
          <span className="px-5 py-3 text-[13px] text-ink-muted" title="Available in Phase 8">Full activity log · Phase 8</span>
        </Panel>
      </div>
    </div>
  );
}
