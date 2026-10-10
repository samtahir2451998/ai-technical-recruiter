import { NavLink, Outlet, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import { useCandidate } from '../../auth/candidateSession';
import { cn } from '../../lib/cn';
import { candidateNav } from '../../app/portals';
import { Logo } from './Logo';

/** Minimal candidate shell: no staff tools, no other tenants, plain language. */
export function CandidateLayout() {
  const { me, signOut } = useCandidate();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center gap-8 border-b border-line bg-surface px-8">
        <Logo to="/candidate/invitations" />
        <nav aria-label="Candidate" className="flex gap-1">
          {candidateNav.map(({ label, path }) => (
            <NavLink
              key={path}
              to={`/candidate/${path}`}
              className={({ isActive }) =>
                cn('rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-primary/10 text-primary' : 'text-ink-muted hover:text-ink')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-ink-muted sm:block">{me.companyName}</span>
          <button
            type="button"
            onClick={() => void signOut().then(() => navigate('/'))}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium text-ink-muted hover:bg-page hover:text-ink"
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
