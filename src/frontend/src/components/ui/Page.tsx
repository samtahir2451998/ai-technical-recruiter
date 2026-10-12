import type { ReactNode } from 'react';
import { FlaskConical, Sparkles, UserCheck } from 'lucide-react';
import { cn } from '../../lib/cn';

/**
 * Shared building blocks for every portal screen (designs V2/V3). Pages compose these so all screens look alike.
 * Never show design step tags ("STEP A2 – …") in the app: use eyebrow + title + intro instead.
 */

/** Marks a screen (or block) whose numbers are sample data until its feature is connected in a later phase. */
export function SampleBadge({ phase }: { phase?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-amber-500/60 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
      title={phase ? `Sample data until ${phase} connects this screen` : 'Sample data'}
    >
      <FlaskConical size={12} aria-hidden /> Sample data{phase ? ` · ${phase}` : ''}
    </span>
  );
}

export function PageHeader({ eyebrow, title, intro, actions, sample }: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  actions?: ReactNode;
  /** Phase that connects real data, e.g. "Phase 8". Shows the Sample data badge. */
  sample?: string | true;
}) {
  return (
    <header className="stagger mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {(eyebrow || sample) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">{eyebrow}</p>}
            {sample && <SampleBadge phase={sample === true ? undefined : sample} />}
          </div>
        )}
        <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
        {intro && <p className="mt-1 max-w-3xl text-ink-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Small number tile used on overview screens. */
export function Kpi({ label, value, hint, tone = 'default' }: {
  label: string; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'attention' | 'good';
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className={cn('mt-1 font-display text-[28px] font-bold leading-none',
        tone === 'attention' && 'text-amber-700', tone === 'good' && 'text-emerald-700')}>{value}</p>
      {hint && <p className="mt-2 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/** Small uppercase label used above groups of fields and lists. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted', className)}>{children}</p>;
}

/** "AI suggests" content: dashed box with the AI tag. A suggestion, never a decision (D35). */
export function AiSuggest({ children, label = 'AI suggests', className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div className={cn('relative rounded-xl border-[1.5px] border-dashed border-violet/50 bg-violet/[0.03] p-3', className)}>
      <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-700 to-cyan-700 px-2 py-0.5 text-[10px] font-semibold text-white">
        <Sparkles size={10} aria-hidden /> AI
      </span>
      <Label className="mb-1 text-violet-700">{label}</Label>
      <div className="text-sm">{children}</div>
    </div>
  );
}

/** A human decision: solid box. Pending until a person confirms. */
export function HumanDecision({ status = 'pending', children }: { status?: 'pending' | 'confirmed'; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <UserCheck size={14} className="text-ink-muted" aria-hidden />
        <Label>Human decision</Label>
        <span className={cn('ml-auto text-xs font-semibold', status === 'pending' ? 'text-amber-700' : 'text-emerald-700')}>
          {status === 'pending' ? 'Pending' : 'Confirmed'}
        </span>
      </div>
      {children && <div className="mt-2 text-sm">{children}</div>}
    </div>
  );
}

/** Rounded pill for small states ("Not started", "In progress · Stage 2 of 3"). */
export function Pill({ tone = 'neutral', children }: { tone?: 'neutral' | 'info' | 'good' | 'warn' | 'bad' | 'ai'; children: ReactNode }) {
  const tones = {
    neutral: 'border-line bg-page text-slate-700',
    info: 'border-cyan-200 bg-cyan-50 text-cyan-800',
    good: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warn: 'border-amber-200 bg-amber-50 text-amber-800',
    bad: 'border-rose-200 bg-rose-50 text-rose-700',
    ai: 'border-violet-200 bg-violet-50 text-violet-800',
  } as const;
  return <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}

/** Monospace ID or timestamp, e.g. C-20474 or 14:26. */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono text-xs', className)}>{children}</span>;
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const text = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-aqua font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {text}
    </span>
  );
}

/** Plain table with the design's header style. Pass rows as <tr> elements. */
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]', className)}>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-page/60 text-xs text-ink-muted">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-2.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}

/** Dark "facts band" (design token facts band), used for key facts above a report. */
export function FactsBand({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 rounded-xl bg-gradient-to-r from-sidebar to-sidebar-2 p-4 text-white sm:grid-cols-3 lg:grid-cols-4">
      {items.map((it) => (
        <div key={it.label}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-indigo-200">{it.label}</p>
          <p className="mt-1 font-display text-xl font-bold">{it.value}</p>
        </div>
      ))}
    </div>
  );
}
