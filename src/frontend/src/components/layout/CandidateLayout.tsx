import { Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useCandidate } from '../../auth/candidateSession';
import { cn } from '../../lib/cn';
import { candidateNav } from '../../app/portals';
import { BrandMark } from '../auth/bits';

/**
 * Candidate shell (design A5, A8–A10): 56px white bar with the brand, the four candidate pages and the candidate's email.
 * No staff tools, no other tenants, plain language. On phones the menu moves to its own row and scrolls sideways.
 */
export function CandidateLayout() {
  const { me, signOut } = useCandidate();
  const navigate = useNavigate();
  // During the interview the page stays focused (design A6/A7): no menu to wander off to.
  const interviewing = useLocation().pathname.startsWith('/candidate/assessment');
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 bg-surface px-4 py-2 sm:px-6 md:h-14 md:flex-nowrap md:py-0">
        <BrandMark to="/candidate/invitations" />
        {!interviewing && <nav aria-label="Candidate" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 md:order-none md:ml-4 md:w-auto">
          {candidateNav.map(({ label, path }) => (
            <NavLink
              key={path}
              to={`/candidate/${path}`}
              className={({ isActive }) =>
                cn('whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm', isActive ? 'bg-indigo-50 font-semibold text-cyan-700' : 'text-slate-700 hover:bg-page hover:text-ink')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>}
        <div className="ml-auto flex min-w-0 items-center gap-3 text-[13px] text-slate-700">
          <span className="hidden truncate sm:block">{me.email}</span>
          <button
            type="button"
            onClick={() => void signOut().then(() => navigate('/'))}
            className="whitespace-nowrap text-cyan-700 underline underline-offset-2 hover:text-cyan-800"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
        <Suspense fallback={<p className="text-sm text-ink-muted" role="status">Loading…</p>}><Outlet /></Suspense>
      </main>
    </div>
  );
}
