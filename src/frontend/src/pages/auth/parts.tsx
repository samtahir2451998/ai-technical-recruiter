import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useSessionState } from '../../auth/session';
import { btn, cardCls, DoneDot, TopBar } from '../../components/auth/bits';
import { AgentChip } from '../../components/ui/AgentChip';
import { FormError } from '../../components/ui/Field';
import { cn } from '../../lib/cn';

/** Signed-in page outside a workspace (A3, A4, welcome): 56px bar with the account on the right. */
export function SignedInFrame({ children, email }: { children: ReactNode; email?: string }) {
  const { me, signOut } = useSessionState();
  const navigate = useNavigate();
  const shown = me?.email ?? email;
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <TopBar>
        {shown && <span className="truncate">{shown}</span>}
        {me && (
          <button type="button" className="text-[13px] text-cyan-700 underline underline-offset-2 hover:text-cyan-800" onClick={() => void signOut().then(() => navigate('/sign-in'))}>
            Sign out
          </button>
        )}
      </TopBar>
      <main className="flex-1 px-4 py-8 sm:px-8 lg:px-16 lg:py-12">{children}</main>
    </div>
  );
}

export interface JoinStep { text: string; at: string; done: boolean }

/** A4: the request is waiting for an Owner. Used with real data on /welcome and with sample data on /join-requested. */
export function JoinRequestPanel({ workspace, domain, steps, reminder, error, actions, badge }: {
  workspace: string;
  domain: string;
  steps: JoinStep[];
  reminder: string;
  error?: string | null;
  actions: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <section aria-labelledby="jr-h" className={cn(cardCls, 'mx-auto w-full max-w-[560px] gap-[18px]')}>
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold tracking-[0.06em] text-amber-800">
          WAITING FOR OWNER APPROVAL
        </span>
        {badge}
      </div>
      <h1 id="jr-h" className="m-0 text-2xl font-semibold leading-snug tracking-[-0.015em]">Request sent to {workspace}</h1>
      <p className="m-0 text-[15px] leading-relaxed text-slate-700">
        Your email domain, <b className="font-semibold text-ink">{domain}</b>, already has a workspace. People can't join automatically, so an Owner needs to approve you.
      </p>
      <ol aria-label="Request progress" className="m-0 flex list-none flex-col p-0">
        {steps.map((s, i) => (
          <li
            key={s.text}
            aria-current={s.done ? undefined : 'step'}
            className={cn('grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm', i < steps.length - 1 && 'border-b border-slate-200')}
          >
            {s.done ? <DoneDot /> : <span aria-hidden className="size-[22px] rounded-full border-2 border-amber-700" />}
            <span className={cn(!s.done && 'font-semibold')}>{s.text}</span>
            <span className={cn('text-xs text-slate-600', s.done && 'font-mono')}>{s.at}</span>
          </li>
        ))}
      </ol>
      <span className="self-start">
        <AgentChip agent="Reminder Agent" activity={reminder} state="done" />
      </span>
      <p className="m-0 text-[13px] text-slate-600">We'll email you when you're approved. You can close this page.</p>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-3">{actions}</div>
    </section>
  );
}

export const joinBtn = { cancel: cn(btn.secondary, 'h-[38px] px-3.5 text-sm'), alt: 'h-[38px] px-1 text-sm font-medium text-cyan-700 underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-55' };
