import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import type { LucideIcon } from 'lucide-react';
import { UserRound } from 'lucide-react';
import { Select } from '../../components/ui/Field';
import { cn } from '../../lib/cn';

/**
 * Recruiter-portal building blocks that match designs V3B and V2 (Steps 2, 3, 9).
 * Kept local to the recruiter pages; shared pieces live in components/ui.
 */

/** Absolute base path of the recruiter portal for the current workspace. */
export function useRecruiterBase() {
  const { tenantId = '' } = useParams();
  return `/org/${encodeURIComponent(tenantId)}/recruiter`;
}

const tileTone = {
  aqua: 'bg-cyan-50 text-cyan-700',
  violet: 'bg-violet-50 text-violet-600',
  indigo: 'bg-indigo-50 text-primary',
  mix: 'bg-gradient-to-br from-violet-50 to-cyan-50 text-violet-600',
} as const;

export type TileTone = keyof typeof tileTone;

/** 32px rounded icon tile used in card headers. */
export function IconTile({ icon: Icon, tone = 'indigo' }: { icon: LucideIcon; tone?: TileTone }) {
  return (
    <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-[10px]', tileTone[tone])}>
      <Icon size={16} strokeWidth={2} />
    </span>
  );
}

/** White card shell (16px radius, soft shadow) as used across the designs. */
export function Panel({ children, className, as: As = 'section', ...rest }: {
  children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' | 'form'; 'aria-labelledby'?: string; 'aria-label'?: string;
}) {
  return (
    <As className={cn('rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]', className)} {...rest}>
      {children}
    </As>
  );
}

/** Card header row: icon tile + title + optional meta on the right. */
export function PanelHead({ id, icon, tone, title, meta, divided = false, className }: {
  id: string; icon?: LucideIcon; tone?: TileTone; title: ReactNode; meta?: ReactNode; divided?: boolean; className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', divided && 'border-b border-[#E2E8F0] px-5 py-4', className)}>
      {icon && <IconTile icon={icon} tone={tone} />}
      <h2 id={id} className="min-w-0 flex-1 text-base font-semibold">{title}</h2>
      {meta && <div className="text-xs text-ink-muted">{meta}</div>}
    </div>
  );
}

/** Button look for links and buttons, matching the designs' small 6px-radius buttons. Override with `!` classes (e.g. `h-8!`). */
export function btn(variant: 'primary' | 'secondary' | 'link' = 'secondary', size: 'sm' | 'md' = 'md') {
  return cn(
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition active:scale-[0.97]',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    size === 'sm' ? 'h-[30px] text-[13px]' : 'h-9 text-sm',
    variant === 'link' ? 'px-2' : size === 'sm' ? 'px-3' : 'px-3.5',
    variant === 'primary' && 'border border-primary bg-gradient-to-br from-primary to-violet font-semibold text-white hover:brightness-110 hover:shadow-[0_4px_14px_rgb(79_70_229/0.35)]',
    variant === 'secondary' && 'border border-slate-300 bg-surface text-ink hover:bg-page',
    variant === 'link' && 'text-cyan-700 hover:text-cyan-800',
  );
}

/** A visible action that is not built yet: disabled, and the tooltip names the phase that adds it. */
export function LaterButton({ phase, children, variant = 'secondary', size = 'md', className }: {
  phase: string; children: ReactNode; variant?: 'primary' | 'secondary' | 'link'; size?: 'sm' | 'md'; className?: string;
}) {
  return (
    <button type="button" disabled title={`Available in ${phase}`} className={cn(btn(variant, size), className)}>
      {children}
    </button>
  );
}

/** Pill with the animated violet→aqua AI border: AI content, a suggestion only. */
export function AiPill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('ai-border inline-flex items-center whitespace-nowrap rounded-[10px] px-2 py-0.5 text-xs', className)}>{children}</span>;
}

/** Solid outline pill for a human decision that nobody has made yet. */
export function HumanPendingPill({ children = 'Human decision: pending' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-[10px] border border-slate-300 px-2 py-0.5 text-xs font-semibold text-amber-800">
      <UserRound size={11} aria-hidden /> {children}
    </span>
  );
}

const agentTone = {
  working: { pill: 'border-indigo-300 bg-violet-50', dot: 'bg-working animate-pulse-ring' },
  waiting: { pill: 'border-amber-300 bg-amber-50', dot: 'bg-waiting animate-breathe' },
  done: { pill: 'border-slate-300 bg-page', dot: 'bg-slate-500' },
} as const;

/** Agent status pill: "Blueprint Agent: drafting v1". */
export function AgentPill({ agent, children, state = 'working', className }: {
  agent?: string; children: ReactNode; state?: keyof typeof agentTone; className?: string;
}) {
  const t = agentTone[state];
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs', t.pill, className)}>
      <span aria-hidden className={cn('size-[7px] shrink-0 rounded-full', t.dot)} />
      <span className="min-w-0">{agent && <b className="font-semibold">{agent}: </b>}{children}</span>
    </span>
  );
}

/** Label-above select used in page filter bars. */
export function FilterSelect({ label, children, className, disabledPhase, value, onChange }: {
  label: ReactNode; children: ReactNode; className?: string; disabledPhase?: string; value?: string; onChange?: (v: string) => void;
}) {
  return (
    <label className={cn('flex flex-col gap-1 text-xs font-medium text-slate-700', className)}>
      <span className="inline-flex items-center gap-1">{label}</span>
      <Select
        size="sm"
        className="w-full min-w-0"
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        disabled={!!disabledPhase}
        title={disabledPhase ? `Available in ${disabledPhase}` : undefined}
      >
        {children}
      </Select>
    </label>
  );
}

/** Table header cell / body cell classes used by the design tables. */
export const th = 'px-3 py-2.5 text-left text-xs font-semibold text-slate-700 first:pl-5 last:pr-5';
export const td = 'px-3 align-middle first:pl-5 last:pr-5';
