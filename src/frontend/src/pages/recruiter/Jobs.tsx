import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { jobs, type Job } from '../../demo/recruiter';
import { AgentPill, AiPill, FilterSelect, LaterButton, Panel, btn, th, td, useRecruiterBase } from './kit';

const stepNames = ['Invited', 'Assessing', 'With reviewer', 'Decision'] as const;
const stepColor = ['bg-slate-300 text-ink', 'bg-indigo-300 text-ink', 'bg-amber-300 text-ink', 'bg-gradient-to-br from-sidebar to-sidebar-2 text-white'];

const statusChip: Record<Job['status'], string> = {
  Live: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  Draft: 'border-slate-300 bg-slate-100 text-slate-700',
  Closed: 'border-slate-300 bg-surface text-ink-muted',
};

function StepBar({ steps, width }: { steps: NonNullable<Job['steps']>; width?: string }) {
  const parts = steps.map((n, i) => ({ n, i })).filter((p) => p.n > 0);
  const label = steps.slice(1).every((n) => n === 0)
    ? `Invited ${steps[0]}, no one further yet`
    : stepNames.map((s, i) => `${s} ${steps[i]}`).join(', ');
  return (
    <div role="img" aria-label={label} className="flex h-[22px] origin-left animate-[draw-x_.8s_ease-out_both] gap-0.5 overflow-hidden rounded" style={{ width }}>
      {parts.map(({ n, i }) => (
        <span key={i} className={cn('grid place-items-center font-mono text-[11px] font-semibold', stepColor[i])} style={{ flex: n }}>{n}</span>
      ))}
    </div>
  );
}

/** B2 Recruiter · Jobs (sample data until Phase 8). Each job opens its role blueprint. */
export function Jobs() {
  const base = useRecruiterBase();
  const [status, setStatus] = useState('All');
  const rows = jobs.filter((j) => status === 'All' || j.status === status);

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Jobs"
        intro="Every job runs on a versioned role blueprint. Agents propose changes; a person publishes them."
        sample="Phase 8"
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect label="Status" value={status} onChange={setStatus} className="min-w-[150px]">
              {['All', 'Live', 'Draft', 'Closed'].map((s) => <option key={s}>{s}</option>)}
            </FilterSelect>
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs text-ink-muted">Opens Role Blueprint</span>
              <LaterButton phase="Phase 8" variant="primary" className="px-4!">+ New job</LaterButton>
            </div>
          </div>
        }
      />

      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-page">
            <tr>
              <th scope="col" className={th}>Job</th>
              <th scope="col" className={th}>Blueprint</th>
              <th scope="col" className={cn(th, 'w-[360px]')}>
                Candidates per step <span className="font-normal text-ink-muted">· Invited / Assessing / Reviewer / Decision</span>
              </th>
              <th scope="col" className={th}>Status</th>
              <th scope="col" className={th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="stagger">
            {rows.map((j) => (
              <tr key={j.id} className={cn('border-t border-[#E2E8F0]', j.status === 'Closed' && 'text-slate-700')}>
                <td className={cn(td, 'py-3.5')}>
                  <Link to={`${base}/jobs/${j.id}`} className="font-semibold hover:underline">{j.title}</Link>
                  <div className="text-xs text-ink-muted">{j.owner ? `Owner ${j.owner} · ` : ''}{j.opened}</div>
                </td>
                <td className={cn(td, 'py-3.5')}>
                  {j.blueprint && <div className="font-mono text-[13px] font-medium">{j.blueprint}</div>}
                  {j.proposal && <AiPill className="mt-1 rounded-[10px]">{j.proposal}</AiPill>}
                  {j.drafting && <AgentPill agent="Blueprint Agent">{j.drafting}</AgentPill>}
                </td>
                <td className={cn(td, 'py-3.5')}>
                  {j.steps ? <StepBar steps={j.steps} width={j.barWidth} /> : <span className="text-[13px] text-ink-muted">{j.summary}</span>}
                </td>
                <td className={cn(td, 'py-3.5')}>
                  <span className={cn('rounded border px-2 py-0.5 text-xs font-semibold', statusChip[j.status])}>{j.status}</span>
                </td>
                <td className={cn(td, 'py-2.5 text-right')}>
                  <div className="flex justify-end gap-1.5">
                    <Link to={`${base}/jobs/${j.id}`} className={btn('secondary', 'sm')}>
                      {j.status === 'Draft' ? 'Continue blueprint' : 'Open'}
                      <span className="sr-only"> {j.title}</span>
                    </Link>
                    {j.status === 'Live' && (
                      <Link to={`${base}/candidates/invite`} className={btn('link', 'sm')}>
                        Invite<span className="sr-only"> candidates to {j.title}</span>
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={5} className={cn(td, 'py-3.5 text-ink-muted')}>No jobs with this status.</td></tr>
            )}
          </tbody>
        </table>
      </Panel>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-700">
        {stepNames.map((s, i) => (
          <span key={s} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2.5 rounded-sm', stepColor[i])} />{s}
          </span>
        ))}
      </div>
    </div>
  );
}
