import { NavLink, Outlet, useNavigate, useParams } from 'react-router';
import { LogOut, Search } from 'lucide-react';
import { useSessionState } from '../../auth/session';
import { cn } from '../../lib/cn';
import type { NavGroup } from '../../app/portals';
import { Logo } from './Logo';

export interface StaffLayoutProps {
  /** Base path of the portal, e.g. /org/acme/recruiter */
  base: string;
  groups: NavGroup[];
  roleLabel: string;
}

/** Current workspace and your role in it (replaces the plain "Role Owner" box). */
function WorkspaceBadge({ roleLabel }: { roleLabel: string }) {
  const { tenantId } = useParams();
  const { session } = useSessionState();
  const ws = session?.workspaces.find((w) => w.tenantId === tenantId);
  const name = ws?.tenantName ?? (tenantId ? 'Workspace' : 'Platform console');
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-sidebar to-primary font-display text-sm font-bold text-white" aria-hidden>
        {name.slice(0, 2).toUpperCase()}
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-semibold">{name}</span>
        <span className="block text-xs text-ink-muted">You are {ws?.role ?? roleLabel}</span>
      </span>
    </div>
  );
}

function UserMenu() {
  const { session, signOut } = useSessionState();
  const navigate = useNavigate();
  if (!session) return null;
  const label = session.displayName ?? session.email ?? '';
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-primary to-aqua text-xs font-bold text-white" title={label}>
        {label.slice(0, 2).toUpperCase()}
      </span>
      <button
        type="button"
        onClick={() => void signOut().then(() => navigate('/sign-in'))}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-ink-muted hover:bg-page hover:text-ink"
      >
        <LogOut size={16} aria-hidden /> Sign out
      </button>
    </div>
  );
}

export function StaffLayout({ base, groups, roleLabel }: StaffLayoutProps) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-sidebar px-4 pb-6 text-indigo-100">
        {/* Same height as the top bar (h-20) so both share one divider line. */}
        <div className="-mx-4 flex h-20 shrink-0 items-center border-b border-white/10 px-6 text-white">
          <Logo tagline="Agents act. People decide." to={base} />
        </div>
        <nav aria-label="Main" className="mt-6 flex-1 overflow-y-auto">
          {groups.map((group, i) => (
            <div key={group.heading} className={cn(i > 0 && 'mt-6 border-t border-white/10 pt-6')}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-indigo-200/75">
                {group.heading}
              </p>
              <ul className="space-y-1">
                {group.items.map(({ label, path, icon: Icon }) => (
                  <li key={path}>
                    <NavLink
                      to={`${base}/${path}`}
                      className={({ isActive }) =>
                        cn(
                          'relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition',
                          isActive
                            ? 'bg-aqua/15 text-white before:absolute before:left-0 before:h-5 before:w-[3px] before:rounded-full before:bg-aqua'
                            : 'text-indigo-200 hover:bg-white/6 hover:text-white',
                        )
                      }
                    >
                      <Icon size={18} strokeWidth={1.75} aria-hidden />
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-20 shrink-0 items-center gap-4 border-b border-line bg-surface/80 px-8 backdrop-blur">
          <WorkspaceBadge roleLabel={roleLabel} />
          <label className="ml-auto flex h-10 w-80 items-center gap-2 rounded-xl border border-line bg-page px-3 text-sm text-ink-muted transition focus-within:border-primary focus-within:bg-surface">
            <Search size={16} aria-hidden />
            <input className="w-full bg-transparent outline-none" placeholder="Search candidates, jobs" aria-label="Search" />
          </label>
          <UserMenu />
        </header>
        <main className="flex-1 px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
