import { Check, Circle, X, Minus } from 'lucide-react';
import { cn } from '../../lib/cn';

export type Status = 'accepted' | 'pending' | 'rejected' | 'not-assessed';

const styles: Record<Status, { label: string; className: string; Icon: typeof Check }> = {
  accepted: { label: 'Accepted', className: 'bg-success/10 text-emerald-700', Icon: Check },
  pending: { label: 'Pending', className: 'bg-waiting/12 text-amber-700', Icon: Circle },
  rejected: { label: 'Rejected', className: 'bg-done/12 text-slate-600', Icon: X },
  'not-assessed': { label: 'NOT ASSESSED', className: 'bg-done/12 text-slate-700', Icon: Minus },
};

/** One-line status chip: icon and label always side by side, never stacked or wrapped. */
export function StatusChip({ status, label }: { status: Status; label?: string }) {
  const { label: fallback, className, Icon } = styles[status];
  return (
    <span
      data-testid="status-chip"
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        className,
      )}
    >
      <Icon size={12} strokeWidth={2.5} aria-hidden />
      {label ?? fallback}
    </span>
  );
}
