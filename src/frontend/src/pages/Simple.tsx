import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Construction, SearchX } from 'lucide-react';
import { useSessionState } from '../auth/session';
import { btn, cardCls, Eyebrow } from '../components/auth/bits';
import { Card } from '../components/ui/Card';
import { cn } from '../lib/cn';

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-xl px-6 py-24">{children}</div>;
}

/* ------------------------------------------------------------------ */
/* A12 · error, access denied, link expired                            */
/* ------------------------------------------------------------------ */

type Art = 'error' | 'lock' | 'clock' | 'search';

/** The 88×64 picture tile at the top of each state card (design A12). */
function StateArt({ art }: { art: Art }) {
  const warm = art === 'error';
  return (
    <div aria-hidden className={cn('grid h-16 w-[88px] place-items-center rounded-xl border', warm ? 'border-[#F5D9A8] bg-[#FFF7EB]' : 'border-slate-200 bg-slate-100')}>
      {art === 'error' && (
        <svg width="34" height="30" viewBox="0 0 34 30">
          <path d="M17 2 L32 28 H2 Z" fill="#B45309" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />
          <rect x="15.5" y="10" width="3" height="10" rx="1.5" fill="#fff" />
          <circle cx="17" cy="23.5" r="1.8" fill="#fff" />
        </svg>
      )}
      {art === 'lock' && (
        <div className="flex flex-col items-center">
          <span className="h-3.5 w-[18px] rounded-t-xl border-4 border-b-0 border-slate-700" />
          <span className="grid h-6 w-[34px] place-items-center rounded-[5px] bg-slate-700">
            <span className="h-[9px] w-[5px] rounded-[3px] bg-white" />
          </span>
        </div>
      )}
      {art === 'clock' && (
        <div className="relative size-10 rounded-full border-4 border-slate-700 bg-white">
          <span className="absolute left-1/2 top-1/2 -ml-[1.5px] -mt-[9px] h-[9px] w-[3px] rounded-sm bg-slate-700" />
          <span className="absolute left-1/2 top-1/2 -m-0.5 size-1 rounded-full bg-amber-700" />
        </div>
      )}
      {art === 'search' && <SearchX size={30} className="text-slate-700" strokeWidth={2.25} />}
    </div>
  );
}

/** One state card from A12: picture, small label, title, explanation, actions. */
export function StateCard({ art, label, title, children, actions }: { art: Art; label: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <section aria-labelledby="state-h" className={cn(cardCls, 'items-start gap-3.5')}>
      <StateArt art={art} />
      <Eyebrow>{label}</Eyebrow>
      <h1 id="state-h" className="m-0 font-display text-xl font-semibold">{title}</h1>
      {children}
      {actions && <div className="mt-2 flex flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}

const bodyCls = 'm-0 text-sm leading-relaxed text-slate-700';
const actionPrimary = cn(btn.primary, 'h-[38px] px-4 text-sm');
const actionSecondary = cn(btn.secondary, 'h-[38px] px-3.5 text-sm');

function StatePage({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[460px] px-4 py-12 sm:py-16">{children}</div>;
}

/** Error: something failed on our side. Not routed by itself; screens show it when a call fails. */
export function ServerError({ text, reference, onRetry }: { text?: ReactNode; reference?: string; onRetry?: () => void }) {
  return (
    <StateCard
      art="error"
      label="Error"
      title="Something went wrong on our side"
      actions={
        <>
          <button type="button" className={actionPrimary} onClick={onRetry ?? (() => window.location.reload())}>Try again</button>
          <button type="button" className={actionSecondary} disabled title="Available in Phase 8">Contact support</button>
        </>
      }
    >
      <p className={bodyCls}>{text ?? "This wasn't caused by anything you did. Anything you already saved is kept."}</p>
      {reference && <p className="m-0 font-mono text-xs text-slate-600">Ref {reference}</p>}
    </StateCard>
  );
}

export function Denied() {
  const { me, signOut } = useSessionState();
  const navigate = useNavigate();
  return (
    <StatePage>
      <StateCard
        art="lock"
        label="Access denied"
        title="You don't have access to this page"
        actions={
          <>
            <button type="button" className={actionPrimary} disabled title="Available in Phase 9">Request access</button>
            {me ? (
              <button type="button" className={actionSecondary} onClick={() => void signOut().then(() => navigate('/sign-in'))}>Switch account</button>
            ) : (
              <Link to="/sign-in" className={actionSecondary}>Sign in</Link>
            )}
          </>
        }
      >
        <p className={bodyCls}>
          {me ? (
            <>You're signed in as <b className="font-semibold text-ink">{me.email}</b>, which doesn't have access here. </>
          ) : (
            <>This page belongs to another workspace or role. </>
          )}
          An Owner can add you.
        </p>
      </StateCard>
    </StatePage>
  );
}

export function LinkExpired() {
  return (
    <StatePage>
      <StateCard
        art="clock"
        label="Link expired"
        title="This link has expired"
        actions={
          <>
            <button type="button" className={actionPrimary} disabled title="Available in Phase 9">Ask for a new link</button>
            <Link to="/candidate/invitations" className="inline-flex h-[38px] items-center px-1 text-sm text-cyan-700 underline underline-offset-2">Go to my invitations</Link>
          </>
        }
      >
        <p className={bodyCls}>Invitation and guest links only work for a limited time. Ask the company that sent yours for a new one. Nothing you did before is lost.</p>
      </StateCard>
    </StatePage>
  );
}

export function NotFound() {
  return (
    <StatePage>
      <StateCard
        art="search"
        label="Not found"
        title="Page not found"
        actions={<Link to="/" className={actionPrimary}>Go to the home page</Link>}
      >
        <p className={bodyCls}>We couldn't find that page. The link may be mistyped or the page may have moved.</p>
      </StateCard>
    </StatePage>
  );
}

/** Public page whose content is designed but not built yet (honest placeholder). */
export function ComingSoon({ title }: { title: string }) {
  return (
    <Centered>
      <Card title={title} icon={Construction}>
        <p className="text-sm text-ink-muted">This page is designed and will be built in a later ticket.</p>
      </Card>
    </Centered>
  );
}

/** Inside a portal shell: the screen exists in the approved design, built in a later phase. */
export function PortalPlaceholder({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="stagger max-w-3xl">
      <h1 className="text-3xl font-bold">{title}</h1>
      <div className="mt-6">
        <Card title="Not built yet" icon={Construction}>
          <p className="text-sm text-ink-muted">This screen is approved in the design and is built in {phase}.</p>
        </Card>
      </div>
    </div>
  );
}
