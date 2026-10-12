import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Lock, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

/**
 * Page-level pieces shared by the evaluator screens and the Decision Brief / evidence trail screens
 * (designs B8–B11 and V2 steps 6–8). Kept here, not in the shared kit, because only these screens use them.
 */

const tileTones = {
  cyan: 'bg-cyan-50 text-cyan-700',
  violet: 'bg-violet-50 text-violet-700',
  indigo: 'bg-indigo-50 text-primary',
  slate: 'bg-slate-100 text-slate-700',
  ai: 'bg-gradient-to-br from-violet-50 to-cyan-50 text-violet-700',
} as const;
export type TileTone = keyof typeof tileTones;

export function IconTile({ icon: Icon, tone = 'indigo', size = 32 }: { icon: LucideIcon; tone?: TileTone; size?: number }) {
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-[10px]', tileTones[tone])}
      style={{ width: size, height: size }}
    >
      <Icon size={size / 2} strokeWidth={2} />
    </span>
  );
}

/** White card with an icon tile and a heading, as used throughout the V3B / V2 designs. */
export function Panel({ id, title, icon, tone, sub, className, children, titleClass }: {
  id: string;
  title: ReactNode;
  icon: LucideIcon;
  tone?: TileTone;
  sub?: ReactNode;
  className?: string;
  titleClass?: string;
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn('flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6', className)}
    >
      <div>
        <div className="flex items-center gap-2.5">
          <IconTile icon={icon} tone={tone} />
          <h2 id={id} className={cn('min-w-0 flex-1 text-[15px] font-semibold text-ink', titleClass)}>{title}</h2>
        </div>
        {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** Evidence citation tag, e.g. E3. Facts and evidence IDs are always visible next to the claim they support. */
export function Cite({ id, className }: { id: string; className?: string }) {
  return (
    <span className={cn('inline-block rounded-[3px] border border-slate-300 bg-surface px-1 font-mono text-[11px] font-semibold text-cyan-700', className)}>
      {id}
    </span>
  );
}

/** Dark "FACTS · system recorded" strip. Deterministic results: AI text never changes these. */
export function FactsStrip({ items, note }: {
  items: { label: string; value: ReactNode; good?: boolean; mono?: boolean; suffix?: string }[];
  note?: string;
}) {
  return (
    <section
      aria-label="Facts, system recorded"
      className="grid overflow-hidden rounded-[10px] bg-gradient-to-br from-sidebar to-sidebar-2 text-white sm:grid-cols-[minmax(150px,200px)_repeat(4,minmax(0,1fr))] grid-cols-2"
    >
      <div className="col-span-2 flex flex-col justify-center gap-1.5 px-5 py-3.5 sm:col-span-1">
        <span className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.06em]">
          <Lock size={14} aria-hidden /> FACTS
        </span>
        {note && <span className="text-xs leading-snug text-slate-300">{note}</span>}
      </div>
      {items.map((it, i) => (
        <div
          key={it.label}
          className={cn('min-w-0 border-indigo-700 px-5 py-3.5 max-sm:border-t sm:border-l', i % 2 === 1 && 'max-sm:border-l')}
        >
          <div className="text-xs text-slate-300">{it.label}</div>
          {it.mono ? (
            <div className="mt-1 truncate font-mono text-sm font-medium">{it.value}</div>
          ) : (
            <div className={cn('font-display text-lg font-bold', it.good && 'text-emerald-300')}>
              {it.value}
              {it.suffix && <span className="ml-1 font-sans text-xs font-normal text-slate-300">{it.suffix}</span>}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

/** 0–4 rating bar: lighter band = uncertainty, dot = suggested rating. Values are % of the bar width. */
export function ScaleBar({ pct, band, labels = true, className }: { pct: number; band: [number, number]; labels?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div aria-hidden className="relative h-2 rounded bg-slate-200">
        <span className="absolute inset-y-0 rounded bg-indigo-300" style={{ left: `${band[0]}%`, width: `${band[1]}%` }} />
        <span
          className="absolute top-1/2 -ml-1.5 -mt-1.5 size-3 rounded-full border-2 border-white bg-primary"
          style={{ left: `${pct}%` }}
        />
      </div>
      {labels && (
        <div aria-hidden className="flex justify-between font-mono text-[11px] text-ink-muted">
          <span>0</span><span>1</span><span>2</span><span>3</span><span>4</span>
        </div>
      )}
    </div>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-ink-muted">
      {items.map((it, i) => (
        <span key={it.label}>
          {i > 0 && ' / '}
          {it.to ? <Link to={it.to} className="text-primary hover:underline">{it.label}</Link> : <span aria-current="page">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Small uppercase mono-ish label used inside evidence chains, e.g. "CLAIM · STAGE 1 · 00:09:31". */
export function ChainLabel({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-semibold tracking-[0.06em] text-cyan-700">{children}</span>;
}

/** Diagonal hatch used for NOT ASSESSED rows (design: repeating 135° stripes). */
export const hatch = 'bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_7px,#f1f5f9_7px_14px)]';

/** Primary-looking link (a Link styled like the primary button). */
export const primaryLinkClass =
  'inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-primary bg-gradient-to-br from-primary to-violet px-4 text-sm font-semibold text-white transition hover:brightness-110';
export const secondaryLinkClass =
  'inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-slate-300 bg-surface px-4 text-sm font-medium text-ink transition hover:bg-page';
