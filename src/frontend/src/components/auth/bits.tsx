import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn';

/**
 * Small pieces shared by the sign-in, onboarding, candidate and guest screens (design V3A), sized to the design:
 * 28px brand tile, 56px top bar, 6px-radius buttons and inputs, 16px-radius cards.
 */

export function BrandMark({ to = '/', label = 'Technical Recruiter', size = 28 }: { to?: string | null; label?: ReactNode; size?: 28 | 30 }) {
  const inner = (
    <>
      <span
        aria-hidden
        className={cn('grid shrink-0 place-items-center rounded-[7px] bg-primary font-mono text-xs font-semibold text-white', size === 30 ? 'size-[30px]' : 'size-7')}
      >
        TR
      </span>
      {/* Placeholder product name until D19 is decided. */}
      <span className={cn('truncate font-semibold', size === 30 ? 'text-[15px]' : 'text-sm')}>{label}</span>
    </>
  );
  return to === null ? (
    <span className="flex min-w-0 items-center gap-3">{inner}</span>
  ) : (
    <Link to={to} className="flex min-w-0 items-center gap-3 rounded-md">{inner}</Link>
  );
}

/** White 56px bar: brand on the left, account on the right. */
export function TopBar({ brand, children, className }: { brand?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cn('flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-surface px-4 py-2 sm:px-6', className)}>
      {brand ?? <BrandMark />}
      <div className="ml-auto flex min-w-0 items-center gap-3 text-[13px] text-slate-700">{children}</div>
    </header>
  );
}

const btnBase =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border transition duration-150 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100';

export const btn = {
  primary: cn(btnBase, 'border-primary bg-gradient-to-br from-primary to-violet font-semibold text-white hover:brightness-110 hover:shadow-[0_4px_14px_rgb(79_70_229/0.35)] disabled:hover:shadow-none disabled:hover:brightness-100'),
  secondary: cn(btnBase, 'border-slate-300 bg-surface font-medium text-ink hover:bg-page'),
  outline: cn(btnBase, 'border-primary bg-surface font-semibold text-cyan-700 hover:bg-primary/5'),
  danger: cn(btnBase, 'border-danger bg-surface font-semibold text-rose-700 hover:bg-rose-50'),
  link: 'inline-flex items-center whitespace-nowrap text-cyan-700 underline underline-offset-2 hover:text-cyan-800 disabled:cursor-not-allowed disabled:opacity-55',
};

/** Field label (13px, medium, slate-700) wrapping its control. */
export const labelCls = 'flex flex-col gap-1.5 text-[13px] font-medium text-slate-700';
/** Input look without size, for custom heights. */
export const inputBase =
  'w-full min-w-0 rounded-md border border-slate-300 bg-surface px-3 font-normal text-ink transition focus:border-primary focus:outline-2 focus:outline-offset-2 focus:outline-primary disabled:cursor-not-allowed disabled:bg-page read-only:bg-page';
export const inputCls = `${inputBase} h-11 text-[15px]`;
/** Select look without size, for custom heights. */
export const selectBase =
  'min-w-0 rounded-md border border-slate-300 bg-surface px-2.5 font-normal text-ink disabled:cursor-not-allowed disabled:opacity-70';
export const selectCls = `${selectBase} h-[38px] w-full text-sm`;
export const linkCls = 'text-cyan-700 underline underline-offset-2 hover:text-cyan-800';

/** Card surface without padding (for cards with their own bands, tables or lists). */
export const shellCls =
  'flex min-w-0 flex-col rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] motion-safe:animate-fade-up';
export const cardCls = `${shellCls} p-6`;
/** Highlighted panel (the active step): 2px indigo border, 12px radius, no lift. */
export const activeCls = 'flex min-w-0 flex-col rounded-xl border-2 border-primary bg-surface p-6';

/** White design card: 16px radius, soft shadow, gentle lift on hover. */
export function DCard({ as: Tag = 'section', className, children, ...rest }: {
  as?: 'section' | 'form' | 'article' | 'div';
} & HTMLAttributes<HTMLElement>) {
  const Comp = Tag as 'section';
  return (
    <Comp
      className={cn(
        cardCls,
        className,
      )}
      {...rest}
    >
      {children}
    </Comp>
  );
}

/** Small uppercase label (11px, 0.06em). */
export function Eyebrow({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'link'; className?: string }) {
  return (
    <span className={cn('text-[11px] font-semibold uppercase tracking-[0.06em]', tone === 'link' ? 'text-cyan-700' : 'text-slate-600', className)}>
      {children}
    </span>
  );
}

/** Green tick in a circle used for completed steps. */
export function DoneDot({ size = 22 }: { size?: 22 | 28 | 48 }) {
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full bg-emerald-700 text-white',
        size === 22 && 'size-[22px] text-xs', size === 28 && 'size-7 text-[13px]', size === 48 && 'size-12 text-[22px]')}
    >
      ✓
    </span>
  );
}

/** "Available in Phase N" note for actions that exist in the design but are not connected yet. */
export function SoonNote({ phase, children }: { phase: string; children?: ReactNode }) {
  return <p className="text-xs text-slate-500">{children ?? `Available in ${phase}.`}</p>;
}
