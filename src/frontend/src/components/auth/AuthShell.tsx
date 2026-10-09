import type { ReactNode } from 'react';
import { Logo } from '../layout/Logo';

/** Approved A1/A2 layout: form on the left, full-height indigo panel with gently moving light on the right. */
export function AuthShell({ step, title, intro, aside, children }: { step: string; title: string; intro?: ReactNode; aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-8 py-10 sm:px-16">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="rounded-md bg-sidebar px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-white">{step}</span>
        </div>
        <div className="stagger mt-16 w-full max-w-md">
          <h1 className="text-4xl font-bold">{title}</h1>
          {intro && <div className="mt-3 text-ink-muted">{intro}</div>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-sidebar via-sidebar-2 to-primary px-16 py-24 text-indigo-50 lg:block">
        <div className="blob right-[-60px] top-[10%] size-80 bg-aqua/35" aria-hidden />
        <div className="blob bottom-[-80px] left-[10%] size-96 bg-violet/40 [animation-delay:-6s]" aria-hidden />
        <div className="stagger relative max-w-md">{aside}</div>
      </aside>
    </div>
  );
}

export function AsideSteps({ title, items, note }: { title: string; items: { strong: string; text: string }[]; note?: string }) {
  return (
    <>
      <h2 className="text-2xl font-bold text-white">{title}</h2>
      <ol className="mt-6 space-y-4">
        {items.map((it, i) => (
          <li key={it.strong} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/40 text-xs font-semibold">{i + 1}</span>
            <p>
              <strong className="text-white">{it.strong}</strong> {it.text}
            </p>
          </li>
        ))}
      </ol>
      {note && <p className="mt-8 text-sm text-indigo-200">{note}</p>}
    </>
  );
}
