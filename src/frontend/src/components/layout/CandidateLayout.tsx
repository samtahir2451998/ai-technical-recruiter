import { NavLink, Outlet } from 'react-router';
import { cn } from '../../lib/cn';
import { candidateNav } from '../../app/portals';
import { Logo } from './Logo';

/** Minimal candidate shell: no staff tools, no other tenants, plain language. */
export function CandidateLayout() {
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
      </header>
      <main className="mx-auto max-w-6xl px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
