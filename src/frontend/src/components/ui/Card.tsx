import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface CardProps {
  title?: string;
  icon?: LucideIcon;
  meta?: ReactNode;
  /** AI-authored content gets the gradient border; human content stays solid. */
  ai?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Card({ title, icon: Icon, meta, ai = false, className, children }: CardProps) {
  return (
    <section
      className={cn(
        'flex h-full flex-col rounded-[var(--radius-card)] bg-surface p-6 shadow-[var(--shadow-card)]',
        'transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]',
        ai ? 'ai-border' : 'border border-line',
        className,
      )}
    >
      {title && (
        <header className="mb-4 flex items-center gap-3">
          {Icon && (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Icon size={18} strokeWidth={1.75} aria-hidden />
            </span>
          )}
          <h2 className="text-base font-semibold">{title}</h2>
          {meta && <div className="ml-auto text-sm text-ink-muted">{meta}</div>}
        </header>
      )}
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}
