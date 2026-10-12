import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Select } from '../../components/ui/Field';
import { cn } from '../../lib/cn';

/**
 * Page-local building blocks for the Owner and Platform admin screens (design V3C, C1–C6).
 * Kept here (not in components/ui) so the shared kit stays untouched.
 */

export type Tone = 'violet' | 'indigo' | 'cyan' | 'rose';

const tile: Record<Tone, string> = {
  violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15',
  indigo: 'bg-indigo-50 text-primary dark:bg-indigo-500/15',
  cyan: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15',
};

/** 32px rounded icon tile used in every V3C card header. */
export function IconTile({ icon: Icon, tone = 'indigo' }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-[10px]', tile[tone])}>
      <Icon size={16} strokeWidth={2} />
    </span>
  );
}

/**
 * V3C card. `flush` puts the header on a bordered strip and the body edge-to-edge (for tables and lists);
 * otherwise the card has 24px padding (16px on phones).
 */
export function Panel({ id, title, icon, tone, meta, flush = false, className, bodyClassName, children, as: Tag = 'section' }: {
  id: string; title: ReactNode; icon?: LucideIcon; tone?: Tone; meta?: ReactNode; flush?: boolean;
  className?: string; bodyClassName?: string; children?: ReactNode; as?: 'section' | 'aside' | 'div';
}) {
  return (
    <Tag
      aria-labelledby={id}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]',
        'transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]',
        className,
      )}
    >
      <div className={cn('flex flex-wrap items-center gap-2.5', flush ? 'border-b border-line px-4 py-3' : 'px-4 pt-4 sm:px-6 sm:pt-6')}>
        {icon && <IconTile icon={icon} tone={tone} />}
        <h2 id={id} className="min-w-0 flex-1 font-display text-[15px] font-semibold">{title}</h2>
        {meta}
      </div>
      <div className={cn('flex flex-1 flex-col', !flush && 'gap-2 px-4 pb-4 pt-2 sm:px-6 sm:pb-6', bodyClassName)}>{children}</div>
    </Tag>
  );
}

/** Small monospace tag, e.g. CHANGED, ANNUAL, ENTERPRISE ONLY. */
export function Tag({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'primary' | 'dark' | 'good' | 'warn' }) {
  const tones = {
    muted: 'bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200',
    primary: 'bg-primary text-white',
    dark: 'bg-gradient-to-br from-sidebar to-sidebar-2 text-white',
    good: 'border border-emerald-300 bg-emerald-50 text-emerald-700',
    warn: 'border border-amber-300 bg-amber-50 text-amber-800',
  } as const;
  return <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-[3px] px-1.5 py-0.5 font-mono text-[10px] font-semibold', tones[tone])}>{children}</span>;
}

/** Labelled filter select with the label above (V3C filter rows). */
export function FilterSelect({ label, options, className, ...props }: {
  label: string; options: string[]; className?: string;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>) {
  return (
    <label className={cn('flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300', className)}>
      {label}
      <Select size="sm" className="min-w-32" {...props}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </Select>
    </label>
  );
}

/** Visual on/off switch drawn next to a real (screen-reader) checkbox. Use inside a <label>. */
export function SwitchTrack() {
  return (
    <span
      aria-hidden
      className="relative h-[22px] w-10 shrink-0 rounded-full bg-slate-400 transition peer-checked:bg-gradient-to-br peer-checked:from-primary peer-checked:to-violet peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-aqua peer-disabled:opacity-60 after:absolute after:left-[3px] after:top-[3px] after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-[18px]"
    />
  );
}

/** Inline "not yet" note shown under disabled actions. */
export function PhaseNote({ phase, children }: { phase: string; children?: ReactNode }) {
  return <p className="text-[11px] text-ink-muted">{children ?? `Available in ${phase}.`}</p>;
}

/** Plain table header cell / row helpers with the V3C look. */
export const th = 'px-3 py-2 text-left text-xs font-semibold text-slate-700 first:pl-4 last:pr-4 dark:text-slate-300';
export const td = 'px-3 py-2.5 align-middle first:pl-4 last:pr-4';
export const theadRow = 'bg-page';
export const tbodyRow = 'border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10';

/** Thin horizontal meter (credits, seats). */
export function Meter({ value, max, label, tone = 'primary' }: { value: number; max: number; label: string; tone?: 'primary' | 'dark' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
      className="h-2 overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
      <div className={cn('h-full rounded', tone === 'dark' ? 'bg-gradient-to-br from-sidebar to-sidebar-2' : 'bg-primary')} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Seat segments (one bar per included seat). */
export function SeatBars({ used, total, label = 'Team seats used' }: { used: number; total: number; label?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={total}
      className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(total, 1)}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn('h-2 rounded-[3px] transition-colors duration-700', i < used ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700')} />
      ))}
    </div>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid' | 'dark';
const btnVariants: Record<BtnVariant, string> = {
  primary: 'border border-primary bg-gradient-to-br from-primary to-violet text-white font-semibold hover:brightness-110 hover:shadow-[0_4px_14px_rgb(79_70_229/0.35)]',
  secondary: 'border border-slate-300 bg-surface text-ink font-medium hover:bg-page dark:border-slate-600',
  ghost: 'border border-transparent bg-transparent text-cyan-700 font-medium hover:bg-primary/5 dark:text-cyan-300',
  danger: 'border border-slate-300 bg-surface text-rose-700 font-semibold hover:bg-rose-50 dark:border-slate-600',
  'danger-solid': 'border border-danger bg-danger text-white font-semibold hover:brightness-110',
  dark: 'border border-ink bg-gradient-to-br from-sidebar to-sidebar-2 text-white font-semibold hover:brightness-110',
};

/** Compact V3C button (28–36px). Exact sizes without fighting the shared Button's fixed height. */
export function Btn({ variant = 'secondary', size = 'md', className, type = 'button', ...props }: {
  variant?: BtnVariant; size?: 'xs' | 'sm' | 'md';
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md transition active:scale-[0.97]',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        size === 'xs' ? 'h-7 px-2.5 text-xs' : size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-3.5 text-[13px]',
        btnVariants[variant],
        className,
      )}
      {...props}
    />
  );
}

/** Compact text input class (36px) matching the V3C forms. */
export const inputCls =
  'h-9 w-full min-w-0 rounded-md border border-slate-300 bg-surface px-2.5 text-sm text-ink shadow-sm transition placeholder:text-slate-400 ' +
  'focus:border-primary focus:shadow-[0_0_0_4px_rgb(79_70_229/0.15)] focus:outline-none disabled:cursor-not-allowed disabled:bg-page disabled:text-ink-muted dark:border-slate-600';
