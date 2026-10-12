import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { Check, FileText, GitBranch, Layers, ScrollText, ShieldCheck, Sparkles, Target, X } from 'lucide-react';
import { Select } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { acceptedProposals, jobDescription, jobs, pendingProposals, rejectedProposals, type Proposal } from '../../demo/recruiter';
import { LaterButton, Panel, PanelHead } from './kit';

const kindIcon: Record<Proposal['kind'], { icon: typeof Target; tone: string }> = {
  Competency: { icon: Target, tone: 'bg-indigo-50 text-primary' },
  'Scenario pack': { icon: Layers, tone: 'bg-cyan-50 text-cyan-700' },
  Rubric: { icon: ScrollText, tone: 'bg-violet-50 text-violet-600' },
};

const aiModes = ['None', 'Assisted', 'Recovery'] as const;

function Chip({ children }: { children: ReactNode }) {
  return <span className="justify-self-start whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">{children}</span>;
}

function PendingChip() {
  return (
    <span className="inline-flex items-center gap-1.5 justify-self-start whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      <span aria-hidden className="size-1.5 rounded-full bg-waiting animate-breathe" />Pending
    </span>
  );
}

function DecidedGroup({ kind, items }: { kind: 'Accepted' | 'Rejected'; items: { name: string; from: string; target: string }[] }) {
  const accepted = kind === 'Accepted';
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-full border border-line bg-surface px-3.5 py-2.5 text-[13px] [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet to-aqua font-display text-[9px] font-bold text-white">BA</span>
        <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
          accepted ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-slate-100 text-slate-700')}>
          {accepted ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}{kind}
        </span>
        <span className="min-w-0 flex-1 truncate text-slate-700">
          <b className="font-semibold text-ink">{kind} ({items.length})</b> · {items.map((c) => c.name).join(', ')}{!accepted && ', weak match'}
        </span>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 group-open:hidden">Show</span>
        <span className="hidden shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 group-open:inline">Hide</span>
      </summary>
      <ul className="mt-2 flex flex-col gap-1.5">
        {items.map((c) => (
          <li key={c.name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-xl border border-line bg-surface px-3.5 py-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className={cn('font-display text-sm font-semibold', !accepted && 'text-ink-muted line-through')}>{c.name}</span>
              <span className="text-xs text-ink-muted">From {c.from}</span>
            </div>
            <Chip>{c.target}</Chip>
            <LaterButton phase="Phase 8" variant="link" size="sm" className="underline">Undo</LaterButton>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** V2 Step 2 · Role blueprint (sample data until Phase 8). Agent proposals need a person to accept them. */
export function JobBlueprint() {
  const { jobId } = useParams();
  const job = jobs.find((j) => j.id === jobId) ?? jobs[0]!;
  const liveVer = Number(job.blueprint?.match(/^v(\d+)/)?.[1] ?? 0);
  const draft = `v${job.id === 'senior-net-payments' ? 4 : liveVer + 1}`;
  const liveCount = job.steps?.reduce((a, b) => a + b, 0) ?? 0;
  const [ai, setAi] = useState<(typeof aiModes)[number]>('Assisted');
  // Product rule: the camera presence check is optional and off by default.
  const [camera, setCamera] = useState(false);

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter · Jobs"
        title={
          <span className="flex flex-wrap items-center gap-3">
            Role blueprint · {job.title}
            <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">{draft} draft</span>
          </span>
        }
        intro="The Blueprint Agent reads the job description and proposes what to assess. Nothing changes until you accept it and publish."
        sample="Phase 8"
        actions={
          <>
            <LaterButton phase="Phase 8" variant="link">Preview as candidate</LaterButton>
            <LaterButton phase="Phase 8">Save draft</LaterButton>
            <LaterButton phase="Phase 8" variant="primary" className="px-4!">Publish {draft}</LaterButton>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel aria-labelledby="bp-jd-h" className="flex flex-col gap-3 bg-[#FCFBF8] p-5">
            <PanelHead id="bp-jd-h" icon={FileText} title="Job description" meta={
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-0.5 text-slate-700">
                <span aria-hidden className="size-1.5 rounded-full bg-done" />Blueprint Agent · 8 proposals
              </span>
            } />
            <details className="text-[13px] leading-relaxed">
              <summary className="flex cursor-pointer list-none flex-col gap-2.5 [&::-webkit-details-marker]:hidden">
                <span className="relative line-clamp-3 pl-[26px]">
                  <span aria-hidden className="absolute -top-1.5 left-0 font-display text-3xl font-bold leading-none text-indigo-300">“</span>
                  {jobDescription}
                </span>
                <span className="self-start rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">Show all · Edit</span>
              </summary>
              <label htmlFor="bp-jd" className="mt-2.5 block text-xs font-medium text-slate-700">Paste the job description</label>
              <textarea id="bp-jd" rows={5} defaultValue={jobDescription}
                className="mt-1 w-full resize-y rounded-[10px] border border-[#E2E8F0] bg-surface px-3 py-2.5 text-[13px] leading-normal focus:border-primary focus:outline-none" />
            </details>
          </Panel>

          <Panel aria-labelledby="bp-pol-h" className="flex flex-1 flex-col gap-3.5 p-5">
            <PanelHead id="bp-pol-h" icon={ShieldCheck} tone="aqua" title="Policy" meta={`Applies to ${draft}`} />
            <div className="flex flex-col gap-2">
              <span id="bp-ai-l" className="text-[13px] font-medium text-slate-700">AI assistance</span>
              <div role="radiogroup" aria-labelledby="bp-ai-l" className="relative grid grid-cols-3 rounded-xl bg-slate-100 p-1">
                <span aria-hidden className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-[9px] bg-gradient-to-br from-primary to-violet shadow-[0_2px_8px_rgb(79_70_229/0.3)] transition-transform duration-300"
                  style={{ transform: `translateX(${aiModes.indexOf(ai) * 100}%)` }} />
                {aiModes.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={ai === m} onClick={() => setAi(m)}
                    className={cn('relative z-[1] h-[34px] text-sm font-semibold transition-colors', ai === m ? 'text-white' : 'text-slate-700')}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-start justify-between gap-3 border-t border-[#EEF0F6] pt-3">
              <div>
                <div id="bp-cam-l" className="text-sm font-semibold">Camera presence check</div>
                <div className="text-xs leading-snug text-ink-muted">Optional and off by default. Candidates can say No and continue.</div>
              </div>
              <button type="button" role="switch" aria-checked={camera} aria-labelledby="bp-cam-l" onClick={() => setCamera((c) => !c)}
                className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', camera ? 'bg-gradient-to-br from-primary to-aqua' : 'bg-slate-300')}>
                <span className={cn('absolute left-[3px] top-[3px] size-[18px] rounded-full bg-white shadow transition-transform', camera && 'translate-x-5')} />
              </button>
            </div>
            <label className="flex items-center justify-between gap-3 border-t border-[#EEF0F6] pt-3 text-sm font-semibold">
              Completion window
              <Select size="sm" className="font-normal">
                <option>7 days</option><option>14 days</option>
              </Select>
            </label>
            <p className="text-xs text-ink-muted">Changes here are not saved yet. Saving arrives in Phase 8.</p>
          </Panel>

          <Panel aria-labelledby="bp-ver-h" className="flex min-w-0 items-center gap-2.5 px-5 py-3.5">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-violet-50 text-violet-600"><GitBranch size={16} /></span>
            <h2 id="bp-ver-h" className="text-sm font-semibold">Versions</h2>
            <span className="min-w-0 flex-1 truncate text-[13px]"><b className="font-semibold">{draft} draft</b> <span className="text-slate-400">/</span> {liveVer ? `v${liveVer} live (${job.id === 'senior-net-payments' ? 12 : liveCount} candidates)` : 'no live version yet'}</span>
            <LaterButton phase="Phase 8" size="sm" className="h-7! rounded-full! text-xs! font-semibold! text-indigo-800!">History</LaterButton>
          </Panel>
        </div>

        <Panel aria-labelledby="bp-prop-h" className="flex min-w-0 flex-col overflow-hidden">
          <div className="flex items-center gap-2.5 px-[18px] py-4">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-violet-50 to-cyan-50 text-violet-600"><Sparkles size={16} /></span>
            <h2 id="bp-prop-h" className="text-base font-semibold">Agent proposals</h2>
            <span className="min-w-0 flex-1 truncate text-[13px] text-ink-muted">AI proposes, you accept or reject.</span>
          </div>
          <div className="flex items-center gap-2.5 border-y border-[#EEF0F6] bg-gradient-to-r from-violet/10 to-aqua/10 px-[18px] py-2.5">
            <span className="font-display text-sm font-bold">To review</span>
            <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-gradient-to-br from-violet to-cyan-600 px-1.5 text-xs font-semibold text-white">{pendingProposals.length}</span>
            <span className="flex-1" />
            <span className="hidden grid-cols-[104px_92px_160px] gap-3.5 text-xs font-semibold text-slate-700 lg:grid">
              <span>Target</span><span>Status</span><span className="text-right">Action</span>
            </span>
          </div>
          <ul className="flex flex-col gap-2 p-3">
            {pendingProposals.map((p) => {
              const k = kindIcon[p.kind];
              const Icon = k.icon;
              return (
                <li key={p.name} className="ai-border grid grid-cols-[32px_minmax(0,1fr)] items-center gap-3.5 rounded-[14px] px-4 py-3.5 lg:grid-cols-[32px_minmax(0,1fr)_104px_92px_160px]">
                  <span aria-hidden className={cn('grid size-8 place-items-center rounded-[10px]', k.tone)}><Icon size={16} /></span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">{p.kind}</span>
                      {p.details && (
                        <button type="button" title={p.details} aria-label={`Details: ${p.details}`} className="cursor-help whitespace-nowrap rounded-full border border-[#E2E8F0] bg-surface px-2 py-px text-[11px] font-medium text-slate-700">Details</button>
                      )}
                    </div>
                    <span className="font-display text-[15px] font-semibold leading-snug">{p.name}</span>
                    {p.from && <span className="text-xs text-ink-muted">From {p.from}</span>}
                    {p.note && <span className="text-xs text-ink-muted">{p.note}</span>}
                    {p.kind === 'Scenario pack' && (
                      <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-700">
                        <label className="flex items-center gap-1.5 font-medium">Seniority
                          <Select size="sm"><option>Senior</option><option>Mid</option><option>Staff</option></Select>
                        </label>
                        <label className="flex items-center gap-1.5 font-medium">Duration
                          <Select size="sm"><option>45 min</option><option>30 min</option><option>60 min</option></Select>
                        </label>
                      </div>
                    )}
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-2 lg:contents">
                    <Chip>{p.target}</Chip>
                    <PendingChip />
                    <div className="ml-auto flex justify-end gap-1">
                      <LaterButton phase="Phase 8" variant="primary" size="sm" className="h-8! rounded-[9px]! border-0!">Accept</LaterButton>
                      <LaterButton phase="Phase 8" variant="link" size="sm" className="h-8! text-slate-700!">Reject</LaterButton>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto flex flex-col gap-2 px-3 pb-3.5 pt-1">
            <DecidedGroup kind="Accepted" items={acceptedProposals} />
            <DecidedGroup kind="Rejected" items={rejectedProposals} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
