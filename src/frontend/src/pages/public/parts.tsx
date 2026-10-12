import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn';

/** Shared pieces for the public website pages (design "Landing page", frames 1a–1g). */

/** Page width and side gutters used by every public section (16px on phones, 64px on desktop). */
export const container = 'mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-16';

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.06em] text-primary', className)}>{children}</p>;
}

/** Big page title block for the supporting pages: eyebrow, 48px title, intro. */
export function PublicHero({ eyebrow, title, intro, className }: {
  eyebrow: string; title: ReactNode; intro?: ReactNode; className?: string;
}) {
  return (
    <div className={cn('stagger flex max-w-[780px] flex-col gap-3.5', className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[48px]">{title}</h1>
      {intro && <p className="text-[17px] leading-relaxed text-slate-700 sm:text-[18px]">{intro}</p>}
    </div>
  );
}

/** Section heading used on the landing page (40px, Plus Jakarta Sans). */
export function SectionTitle({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <h2 id={id} className={cn('font-display text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[40px]', className)}>
      {children}
    </h2>
  );
}

/** White card. `tone="soft"` is the shadowed variant; `tone="line"` the bordered one; `tone="dark"` the indigo panel. */
export function PublicCard({ tone = 'soft', className, children, as: Tag = 'section', id, labelledBy }: {
  tone?: 'soft' | 'line' | 'dark' | 'hatched';
  className?: string;
  children: ReactNode;
  as?: 'section' | 'article' | 'div' | 'aside';
  id?: string;
  labelledBy?: string;
}) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        'flex flex-col gap-2 rounded-[16px] p-6',
        tone === 'soft' && 'bg-surface shadow-[var(--shadow-card)]',
        tone === 'line' && 'border border-[#E5E7F2] bg-surface',
        tone === 'dark' && 'bg-gradient-to-br from-sidebar to-sidebar-2 text-indigo-100',
        tone === 'hatched' && 'border border-slate-300 bg-[repeating-linear-gradient(135deg,#fff_0_8px,#F1F5F9_8px_16px)]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardTitle({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return <h2 id={id} className={cn('font-display text-[18px] font-semibold', className)}>{children}</h2>;
}

/** Inline arrow link ("Read more →") in the design's link colour. */
export function ArrowLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cn('self-start text-[15px] font-semibold text-cyan-700 hover:text-cyan-800 hover:underline', className)}>
      {children} <span aria-hidden>→</span>
    </Link>
  );
}

/** Amber pill for anything that is not final: example pricing, drafts, placeholders. */
export function NoticePill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center self-start whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800', className)}>
      {children}
    </span>
  );
}
