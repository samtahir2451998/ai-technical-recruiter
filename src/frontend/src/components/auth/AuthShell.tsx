import type { ReactNode } from 'react';
import { authAgents } from '../../demo/candidate';
import { cn } from '../../lib/cn';
import { BrandMark, TopBar } from './bits';

/**
 * Approved A1/A2 layout: the form on the left, a full-height indigo-to-violet panel with slowly moving light on the right.
 * `split` (A1 sign-up): no top bar, brand above the form on a white page.
 * `bar` (A2 sign-in, invitation link): 56px top bar, cards on the light page background.
 * Real screens never show design-review labels ("Step A2 – …").
 * On phones the panel stacks under the form.
 */
export function AuthShell({ variant = 'bar', aside, children }: { variant?: 'split' | 'bar'; aside: ReactNode; children: ReactNode }) {
  if (variant === 'split') {
    return (
      <div className="grid min-h-screen bg-surface lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-12 px-6 py-10 sm:px-16 sm:py-12">
          <BrandMark size={30} />
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
        <AsideFrame>{aside}</AsideFrame>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <TopBar />
      <div className="grid flex-1 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6 px-4 py-8 sm:px-16 sm:py-12">{children}</div>
        <AsideFrame>{aside}</AsideFrame>
      </div>
    </div>
  );
}

function AsideFrame({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label="About this step"
      className="relative flex min-w-0 flex-col gap-5 overflow-hidden bg-[linear-gradient(150deg,#1E1B4B_0%,#4F46E5_55%,#7C3AED_100%)] px-6 py-10 text-white sm:px-16 sm:py-12"
    >
      <span aria-hidden className="pointer-events-none absolute -right-[120px] -top-20 size-[420px] rounded-full bg-[radial-gradient(circle,rgb(6_182_212/0.45),transparent_65%)] animate-[float_14s_ease-in-out_infinite]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-40 -left-[120px] size-[480px] rounded-full bg-[radial-gradient(circle,rgb(167_139_250/0.45),transparent_65%)] animate-[float_18s_ease-in-out_infinite_reverse]" />
      {children}
    </aside>
  );
}

/**
 * Panel content: an 18px heading, a numbered (A1) or plain (A2) list, an optional note,
 * and the three agent pills pinned to the bottom (an illustration of what the agents do, not live status).
 */
export function AsidePanel({ title, items, numbered = false, note, agents = true }: {
  title: string;
  items: { strong: string; text: string }[];
  numbered?: boolean;
  note?: ReactNode;
  agents?: boolean;
}) {
  return (
    <>
      <h2 className="relative m-0 text-lg font-semibold text-white">{title}</h2>
      <ul className="relative flex max-w-[460px] flex-col gap-3.5 text-sm leading-normal text-indigo-100">
        {items.map((it, i) =>
          numbered ? (
            <li key={it.strong} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
              <span aria-hidden className="grid size-7 place-items-center rounded-full border border-white/40 bg-white/20 font-mono text-xs font-semibold text-white">{i + 1}</span>
              <span><b className="font-semibold text-white">{it.strong}</b> {it.text}</span>
            </li>
          ) : (
            <li key={it.strong}><b className="font-semibold text-white">{it.strong}</b> {it.text}</li>
          ),
        )}
      </ul>
      {note && <p className="relative max-w-[460px] text-[13px] leading-normal text-indigo-100">{note}</p>}
      {agents && (
        <ul aria-label="What the agents do" className="relative mt-auto flex max-w-[420px] flex-col gap-2.5 pt-6">
          {authAgents.map((a, i) => (
            <li
              key={a.agent}
              className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-[13px] text-white backdrop-blur-md motion-safe:animate-fade-up"
              style={{ animationDelay: `${400 + i * 150}ms` }}
            >
              <span
                aria-hidden
                className={cn('size-2 shrink-0 rounded-full',
                  a.tone === 'working' && 'bg-aqua animate-pulse-ring', a.tone === 'waiting' && 'bg-waiting animate-breathe', a.tone === 'idle' && 'bg-slate-300')}
              />
              <span className="min-w-0"><b className="font-semibold">{a.agent}:</b> {a.text}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
