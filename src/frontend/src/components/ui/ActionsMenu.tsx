import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface MenuAction {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** Row actions behind a "⋯" button (keeps tables compact; design rule: one visible action, the rest in a menu). */
export function ActionsMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid size-8 place-items-center rounded-lg text-ink-muted transition hover:bg-page hover:text-ink"
      >
        <MoreHorizontal size={18} aria-hidden />
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 z-20 mt-1 min-w-36 animate-[fade-up_150ms_ease-out] rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-card-hover)]">
          {actions.map((a) => (
            <li key={a.label}>
              <button
                type="button"
                role="menuitem"
                disabled={a.disabled}
                onClick={() => {
                  setOpen(false);
                  a.onSelect();
                }}
                className={cn(
                  'w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-page disabled:opacity-50',
                  a.danger ? 'text-danger' : 'text-ink',
                )}
              >
                {a.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
