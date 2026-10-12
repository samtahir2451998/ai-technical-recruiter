import { useEffect, useRef, useState, Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { LogOut, Menu, X } from 'lucide-react';
import { useSessionState } from '../../auth/session';
import { cn } from '../../lib/cn';
import { portalLabel, type NavGroup, type PortalId } from '../../app/portals';
import { Logo } from './Logo';

export interface StaffLayoutProps {
  /** Base path of the portal, e.g. /org/acme/recruiter */
  base: string;
  groups: NavGroup[];
  roleLabel: string;
}

const initials = (text: string) =>
  text.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

/** Agents status box at the foot of the sidebar (design V3). Sample counts until the agents report live (Phase 7–8). */
function AgentsBox() {
  return (
    <section aria-label="Agents status" className="mt-4 space-y-2 rounded-[10px] border border-sidebar-2 bg-white/5 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-indigo-300/75">Agents</p>
      <p className="flex items-center gap-2 text-xs text-indigo-50"><span className="size-[7px] rounded-full bg-working animate-pulse-ring" aria-hidden />3 working</p>
      <p className="flex items-center gap-2 text-xs text-indigo-50"><span className="size-[7px] rounded-full bg-amber-700" aria-hidden />1 waiting</p>
      <p className="flex items-center gap-2 text-xs text-indigo-50"><span className="size-[7px] rounded-full bg-slate-400" aria-hidden />4 need your decision</p>
    </section>
  );
}

/** Workspace and role switchers (design: StaffTopbarRefresh). Only shows what the session allows; the API still checks every call. */
function Switchers({ roleLabel }: { roleLabel: string }) {
  const { tenantId } = useParams();
  const { session } = useSessionState();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ws = session?.workspaces.find((w) => w.tenantId === tenantId);
  const name = ws?.tenantName ?? (tenantId ? 'Workspace' : 'Platform console');
  const portals = (ws?.portals ?? []).filter((p): p is Exclude<PortalId, 'candidate'> => p !== 'candidate');
  const current = portals.find((p) => pathname.includes(`/${p}`));
  return (
    <>
      <label className="flex h-[34px] items-center gap-2 rounded-md border border-slate-300 bg-surface pl-1.5 pr-2 text-sm font-medium">
        <span className="grid size-[22px] place-items-center rounded-[5px] bg-gradient-to-br from-primary to-violet font-mono text-[11px] font-semibold text-white" aria-hidden>
          {initials(name)}
        </span>
        <span className="sr-only">Workspace</span>
        {session && session.workspaces.length > 1 ? (
          <select
            className="bg-transparent pr-1 outline-none"
            value={tenantId}
            onChange={(e) => {
              const next = session.workspaces.find((w) => w.tenantId === e.target.value);
              if (next) navigate(`/org/${encodeURIComponent(next.tenantId)}/${next.portals[0]}`);
            }}
          >
            {session.workspaces.map((w) => <option key={w.tenantId} value={w.tenantId}>{w.tenantName}</option>)}
          </select>
        ) : (
          <span>{name}</span>
        )}
      </label>
      <label className="flex h-[34px] items-center gap-1.5 rounded-md border border-slate-300 bg-page px-2.5 text-sm text-slate-700">
        Role
        {portals.length > 1 && tenantId ? (
          <select
            className="bg-transparent font-semibold text-ink outline-none"
            value={current}
            onChange={(e) => navigate(`/org/${encodeURIComponent(tenantId)}/${e.target.value}`)}
            aria-label="Switch role"
          >
            {portals.map((p) => <option key={p} value={p}>{portalLabel[p]}</option>)}
          </select>
        ) : (
          <span className="font-semibold text-ink">{roleLabel}</span>
        )}
      </label>
    </>
  );
}

function UserMenu() {
  const { session, signOut } = useSessionState();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!session) return null;
  const label = session.displayName ?? session.email ?? '';
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={`Account: ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid size-[34px] place-items-center rounded-full border border-slate-300 bg-slate-100 text-[13px] font-semibold"
      >
        {initials(label)}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-20 w-60 rounded-xl border border-line bg-surface p-2 shadow-[var(--shadow-card-hover)]">
          <p className="truncate px-3 py-2 text-sm font-semibold">{session.displayName ?? 'Your account'}</p>
          {session.email && <p className="truncate px-3 pb-2 text-xs text-ink-muted">{session.email}</p>}
          <button
            type="button"
            onClick={() => void signOut().then(() => navigate('/sign-in'))}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-page hover:text-ink"
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** "/" focuses search, as the design's keyboard hint promises. */
function SearchBox() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <label className="ml-auto hidden h-[34px] w-[280px] items-center gap-2 rounded-md border border-slate-300 px-2.5 text-sm text-ink-muted focus-within:border-primary md:flex">
      <span className="sr-only">Search candidates and jobs</span>
      <input ref={input} type="search" className="min-w-0 flex-1 bg-transparent text-ink outline-none" placeholder="Search candidates, jobs" />
      <kbd className="rounded border border-slate-200 px-1.5 font-mono text-xs">/</kbd>
    </label>
  );
}

export function StaffLayout({ base, groups, roleLabel }: StaffLayoutProps) {
  // Below lg the sidebar becomes a drawer opened from the top bar, so phones get the full width.
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);
  return (
    <div className="flex min-h-screen">
      {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex h-screen w-[232px] shrink-0 flex-col border-r border-sidebar-2 bg-sidebar px-3 pb-4 pt-4 text-indigo-100 transition-transform lg:sticky lg:top-0 lg:translate-x-0',
          menuOpen ? 'translate-x-0' : '-translate-x-full max-lg:invisible',
        )}
      >
        <div className="flex items-start justify-between pb-[18px] pl-3 text-indigo-50">
          <Logo tagline="Agents act. People decide." to={base} compact />
          <button type="button" className="rounded-md p-1 text-indigo-200 hover:text-white lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={18} aria-hidden />
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto">
          {groups.map((group, i) => (
            <div key={group.heading} className={cn(i > 0 && 'mt-6 border-t border-indigo-300/15 pt-4')}>
              <p className="mx-3 mb-2 mt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-indigo-300/75">{group.heading}</p>
              <ul className="space-y-0.5">
                {group.items.map(({ label, path, icon: Icon }) => (
                  <li key={path}>
                    <NavLink
                      to={`${base}/${path}`}
                      className={({ isActive }) =>
                        cn(
                          'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition',
                          isActive
                            ? 'bg-aqua/16 font-semibold text-white shadow-[inset_3px_0_0_var(--color-aqua)]'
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
        <AgentsBox />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-[#e5e7f2] bg-surface/80 px-3 backdrop-blur-md sm:gap-3 sm:px-6">
          <button type="button" className="grid size-[34px] place-items-center rounded-md border border-slate-300 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Menu size={18} aria-hidden />
          </button>
          <Switchers roleLabel={roleLabel} />
          <SearchBox />
          <UserMenu />
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-7">
          <Suspense fallback={<p className="text-sm text-ink-muted" role="status">Loading…</p>}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  );
}
