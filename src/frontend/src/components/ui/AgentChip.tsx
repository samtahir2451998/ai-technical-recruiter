import { cn } from '../../lib/cn';

export type AgentState = 'working' | 'waiting' | 'done';

const dot: Record<AgentState, string> = {
  working: 'bg-working animate-pulse-ring',
  waiting: 'bg-waiting animate-breathe',
  done: 'bg-done',
};

const pill: Record<AgentState, string> = {
  working: 'border-working/40 bg-working/8',
  waiting: 'border-waiting/50 bg-waiting/10',
  done: 'border-line bg-surface',
};

/** Agent status chip, e.g. "Interview Agent: asking follow-up". */
export function AgentChip({ agent, activity, state }: { agent: string; activity: string; state: AgentState }) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex max-w-full items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 text-xs',
        pill[state],
      )}
    >
      <span className={cn('size-2 shrink-0 rounded-full', dot[state])} aria-hidden />
      <span className="font-semibold">{agent}:</span>
      <span className="truncate text-ink-muted">{activity}</span>
    </span>
  );
}
