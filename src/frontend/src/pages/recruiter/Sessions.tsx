import type { ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { sessions, type Integrity, type Session } from '../../demo/recruiter';
import { Panel, th, td } from './kit';

const integrity: Record<Integrity, { label: string; pill: string; dot: string }> = {
  ok: { label: 'Presence OK', pill: 'border-emerald-300 bg-emerald-50', dot: 'bg-green-700' },
  paused: { label: 'Paused – out of frame, waiting', pill: 'border-amber-300 bg-amber-50', dot: 'bg-amber-700 animate-breathe' },
  declined: { label: 'Camera declined · allowed', pill: 'border-slate-300 bg-page', dot: 'bg-slate-600' },
  off: { label: 'Not running · session saved', pill: 'border-slate-300 bg-page', dot: 'bg-slate-600' },
};

const liveDot: Record<Session['status'], string> = {
  Live: 'bg-primary animate-pulse-ring',
  Paused: 'bg-amber-700',
  Stopped: 'bg-slate-400',
};

function stageBars(stage: Session['stage']) {
  // Three stages: done = indigo, current = light indigo, not reached = grey (design B5).
  return [0, 1, 2].map((i) => (i < stage ? 'bg-primary' : i === stage ? 'bg-indigo-300' : 'bg-slate-200'));
}

function CountChip({ tone, children }: { tone: 'live' | 'paused' | 'incident'; children: ReactNode }) {
  const t = {
    live: ['border-indigo-300 bg-violet-50', 'bg-working animate-pulse-ring'],
    paused: ['border-amber-300 bg-amber-50', 'bg-waiting'],
    incident: ['border-slate-300 bg-surface', 'bg-slate-400'],
  }[tone];
  return (
    <span className={cn('inline-flex items-center gap-[7px] whitespace-nowrap rounded-full border px-3 py-1 text-[13px]', t[0])}>
      <span aria-hidden className={cn('size-[7px] rounded-full', t[1])} />{children}
    </span>
  );
}

/** B5 Recruiter · Sessions monitor (sample data until Phase 8). Status only: no video or screens reach staff. */
export function Sessions() {
  const live = sessions.filter((s) => s.status === 'Live').length;
  const paused = sessions.filter((s) => s.status === 'Paused').length;
  const incidents = sessions.filter((s) => s.integrity === 'off').length;

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Sessions"
        intro="Status only. Video and screens are never streamed to staff."
        sample="Phase 8"
        actions={
          <div className="flex flex-wrap gap-2" aria-live="polite">
            <CountChip tone="live">{live} live</CountChip>
            <CountChip tone="paused">{paused} paused</CountChip>
            <CountChip tone="incident">{incidents} platform incident</CountChip>
          </div>
        }
      />

      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[980px] table-fixed text-sm">
          <thead className="bg-page">
            <tr>
              <th scope="col" className={cn(th, 'w-[18%]')}>Candidate</th>
              <th scope="col" className={cn(th, 'w-[14%]')}>Stage</th>
              <th scope="col" className={cn(th, 'w-[8%]')}>Elapsed</th>
              <th scope="col" className={cn(th, 'w-[22%]')}>Integrity Agent</th>
              <th scope="col" className={th}>Now</th>
              <th scope="col" className={cn(th, 'w-[17%]')}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="stagger">
            {sessions.map((s) => {
              const ig = integrity[s.integrity];
              return (
                <tr key={s.id} className="border-t border-[#E2E8F0]">
                  <td className={cn(td, 'py-3.5')}>
                    <div className="flex items-center gap-2">
                      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', liveDot[s.status])} />
                      <span className="truncate font-semibold">{s.name}</span>
                    </div>
                    <div className="ml-4 truncate text-xs text-ink-muted" title={`${s.id} · ${s.job}`}>{s.id} · {s.job}</div>
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    <div aria-hidden className="mb-1.5 flex gap-[3px]">
                      {stageBars(s.stage).map((c, i) => <span key={i} className={cn('h-[5px] w-7 rounded-full', c)} />)}
                    </div>
                    <span className="text-[13px]">{s.stageLabel}</span>
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    <div className="font-mono text-sm font-semibold">{s.elapsed}</div>
                    <div className="text-xs text-ink-muted">{s.status}</div>
                  </td>
                  <td className={cn(td, 'py-3.5')}>
                    <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs', ig.pill)}>
                      <span aria-hidden className={cn('size-[7px] shrink-0 rounded-full', ig.dot)} />
                      <span className="truncate">{ig.label}</span>
                    </span>
                  </td>
                  <td className={cn(td, 'py-3.5 text-[13px] text-slate-700')}>
                    <div>{s.now}</div>
                    {s.retake && (
                      <span className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <RotateCw size={12} aria-hidden />{s.retake}
                      </span>
                    )}
                    {s.accommodation && (
                      <span className="mt-1.5 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">Accommodation {s.accommodation}</span>
                    )}
                  </td>
                  <td className={cn(td, 'py-2.5 text-right')}>
                    <div className="flex flex-wrap justify-end gap-1">
                      <button type="button" disabled title="Available in Phase 8" aria-label={`Open session log for ${s.name}`} className="inline-flex h-[30px] items-center whitespace-nowrap rounded-[5px] border border-slate-300 bg-surface px-2.5 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50">Session log</button>
                      <button type="button" disabled title="Available in Phase 8" aria-label={`Extend time for ${s.name}`} className="inline-flex h-[30px] items-center whitespace-nowrap px-2 text-[13px] text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50">Extend time</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>

      <Panel as="div" className="mt-4 flex flex-col items-start gap-3 p-6 text-[13px] leading-normal text-slate-700 sm:flex-row">
        <span role="note" className="contents">
          <span className="shrink-0 rounded border border-emerald-300 bg-emerald-50 px-[7px] py-0.5 font-mono text-[11px] font-semibold text-emerald-700">FREE RETAKE</span>
          <span>When a session stops because of our platform, the candidate gets a free retake automatically. The original credit stays on the invitation and doesn't expire, so there's no extra charge. Their partial work is kept but never scored.</span>
        </span>
      </Panel>
    </div>
  );
}
