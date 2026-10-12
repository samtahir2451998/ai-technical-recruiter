import { Link, useParams } from 'react-router';
import { Layers, SquareCheckBig } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { evaluatorName, phaseNote, reviewQueue, SAMPLE_PHASE, weekStats, type Priority, type QueueItem } from '../../demo/review';
import { Panel, primaryLinkClass, secondaryLinkClass } from './reviewKit';

const priorityStyle: Record<Priority, string> = {
  HIGH: 'bg-rose-700 text-white',
  NORMAL: 'border border-slate-300 bg-slate-100 text-slate-700',
  LOW: 'border border-line bg-surface text-ink-muted',
};

const smallBtn =
  'h-[30px] whitespace-nowrap rounded-[5px] border border-slate-300 bg-surface px-2.5 text-[13px] font-medium text-ink disabled:cursor-not-allowed disabled:opacity-60';

function QueueCard({ item, base }: { item: QueueItem; base: string }) {
  const blocked = !!item.conflict;
  const notReady = !!item.evidenceAssembling;
  const startLabel = notReady ? 'Not ready' : 'Start review';
  const start =
    blocked || notReady ? (
      <button
        type="button"
        disabled
        title={blocked ? 'Resolve the possible conflict first' : 'The evidence trail is still being assembled'}
        className="h-9 whitespace-nowrap rounded-md border border-line bg-page px-4 text-sm font-medium text-ink-muted"
      >
        {startLabel}
      </button>
    ) : (
      <Link
        to={`${base}/${item.id}`}
        aria-label={`Start review of ${item.candidateId}`}
        className={item.priority === 'HIGH' ? primaryLinkClass : secondaryLinkClass}
      >
        Start review
      </Link>
    );

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-xl bg-surface p-5 sm:p-6',
        item.priority === 'HIGH' ? 'border border-rose-300' : blocked ? 'border-2 border-amber-700' : 'border border-line',
        notReady && 'bg-[linear-gradient(100deg,transparent_30%,rgb(99_102_241/0.08)_50%,transparent_70%)]',
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('rounded px-2 py-0.5 text-[11px] font-semibold', priorityStyle[item.priority])}>
              <span className="sr-only">Priority </span>{item.priority}
            </span>
            <span className="font-mono text-[15px] font-semibold">{item.candidateId}</span>
            <span className="text-[13px] text-slate-700">{item.job}</span>
            {item.blind && (
              <span className="whitespace-nowrap rounded-[10px] border border-slate-300 bg-page px-2 py-0.5 text-xs">Blind · other scores hidden</span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-700">
            <span>{item.effort}</span>
            <span className={cn(item.overdue && 'font-semibold text-rose-700')}>{item.due}</span>
            {item.reminders && <span>{item.reminders}</span>}
            {notReady && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span aria-hidden className="size-[7px] animate-pulse rounded-full bg-aqua" />
                Evidence trail being assembled
              </span>
            )}
          </div>
        </div>
        <div className="justify-self-start sm:justify-self-end">{start}</div>
      </div>
      {item.conflict && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-snug">
          <span className="shrink-0 rounded bg-amber-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">POSSIBLE CONFLICT</span>
          <span className="min-w-[200px] flex-1">{item.conflict}</span>
          <span className="flex gap-2">
            <button type="button" disabled title={phaseNote} className={smallBtn}>Declare conflict</button>
            <button type="button" disabled title={phaseNote} className={smallBtn}>No conflict</button>
          </span>
        </div>
      )}
    </li>
  );
}

/** Evaluator review queue (design B8). Sample data until Phase 7 connects review assignments. */
export function ReviewQueue() {
  const { tenantId = '' } = useParams();
  const base = `/org/${tenantId}/evaluator/queue`;
  const ready = reviewQueue.filter((q) => !q.evidenceAssembling).length;

  return (
    <div>
      <PageHeader
        eyebrow="Evaluator"
        sample={SAMPLE_PHASE}
        title={
          <span className="flex flex-wrap items-center gap-3">
            My review queue
            <span className="whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-sans text-xs font-semibold text-emerald-700">
              Free reviewer · no paid seat
            </span>
          </span>
        }
        intro={<span className="text-[13px]">Signed in as {evaluatorName}. You only see candidates assigned to you.</span>}
        actions={<AgentChip agent="Evidence Agent" activity={`evidence trails ready for ${ready} of ${reviewQueue.length}`} state="working" />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ol aria-label="Assigned reviews" className="stagger flex flex-col gap-3">
          {reviewQueue.map((item) => <QueueCard key={item.id} item={item} base={base} />)}
        </ol>

        <div className="flex flex-col gap-4">
          <Panel id="wk-h" title="This week" icon={Layers} tone="cyan">
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
              {weekStats.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-slate-700">{k}</dt>
                  <dd className="font-mono font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel id="hw-h" title="How reviewing works" icon={SquareCheckBig} tone="violet" className="gap-2 text-[13px] leading-normal text-slate-700">
            <p>Open every cited piece of evidence, then approve, amend or mark a competency NOT ASSESSED. A reason is always required.</p>
            <p>Being an Evaluator is free. Your workspace never pays a seat for you.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
