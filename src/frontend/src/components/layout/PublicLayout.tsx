import { useEffect, useRef, useState, Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';
import { cn } from '../../lib/cn';

/** Public website shell, built from the SiteHeader and SiteFooter designs. */

const links = [
  // All four glide to their section of the home page; each section links on to its full page.
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'For candidates', to: '/#for-candidates' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'Security', to: '/#security' },
];

const footerCols: { title: string; draft?: boolean; items: [string, string][] }[] = [
  {
    title: 'Product',
    items: [
      ['How it works', '/#how-it-works'],
      ['How our AI works', '/how-our-ai-works'],
      ['Pricing', '/#pricing'],
      ['Security and privacy', '/security'],
      ['For candidates', '/for-candidates'],
    ],
  },
  {
    title: 'Company',
    items: [
      ['About', '/#how-it-works'],
      ['Request a pilot', '/request-pilot'],
      ['Contact', '/request-pilot'],
      ['Report a security issue', '/security#report'],
    ],
  },
  {
    title: 'Legal',
    draft: true,
    items: [
      ['Privacy notice', '/legal#privacy'],
      ['Candidate privacy notice', '/legal#candidate-privacy'],
      ['Terms', '/legal#terms'],
      ['Cookie notice', '/legal#cookies'],
      ['Accessibility statement', '/legal#accessibility'],
      ['AI use', '/legal#ai-use'],
    ],
  },
];

function isCurrent(to: string, pathname: string, hash: string) {
  const [path, anchor] = to.split('#');
  return anchor ? pathname === path && hash === `#${anchor}` : pathname === path;
}

/** Scrolls to the #anchor (e.g. /#pricing) or to the top when the public page changes. */
function useScrollOnNavigate() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current && !hash) {
      first.current = false;
      return;
    }
    first.current = false;
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView?.({ block: 'start' });
    } else {
      try {
        window.scrollTo({ top: 0, behavior: 'instant' }); // a new page starts at the top at once; only in-page links glide
      } catch {
        /* not available in some test environments */
      }
    }
  }, [pathname, hash]);
}

function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-aqua font-mono text-[11px] font-semibold text-white lg:size-8 lg:rounded-[9px] lg:text-xs"
      >
        TR
      </span>
      {/* Placeholder product name until D19 is decided. */}
      <span className={cn('whitespace-nowrap text-[15px] font-semibold tracking-[-0.01em] lg:text-base', onDark ? 'text-white' : 'text-ink')}>
        Technical Recruiter
      </span>
    </>
  );
}

export function PublicLayout() {
  const { pathname, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useScrollOnNavigate();
  useEffect(() => setMenuOpen(false), [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="sticky top-0 z-20 border-b border-[#E5E7F2] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] w-full max-w-[1440px] items-center gap-2.5 px-4 sm:px-8 lg:h-[72px] lg:gap-8 lg:px-16">
          <Link to="/" className="flex flex-1 items-center gap-2.5 lg:flex-none" aria-label="Technical Recruiter home">
            <Brand />
          </Link>
          <nav aria-label="Main" className="hidden flex-1 gap-1 lg:flex">
            {links.map((l) => {
              const on = isCurrent(l.to, pathname, hash);
              return (
                <Link
                  key={l.label}
                  to={l.to}
                  // Same link again (hash unchanged): the router does nothing, so glide back to the section ourselves.
                  onClick={() => {
                    if (on) document.getElementById(l.to.split('#')[1] ?? '')?.scrollIntoView({ block: 'start' });
                  }}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'whitespace-nowrap rounded-lg px-3 py-2 text-[15px] transition-colors hover:bg-indigo-50 hover:text-indigo-800',
                    on ? 'bg-indigo-50 font-semibold text-indigo-800' : 'font-medium text-slate-700',
                  )}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <Link to="/sign-in" className="hidden whitespace-nowrap px-3 py-2 text-[15px] font-medium text-ink lg:inline">
            Sign in
          </Link>
          <Link
            to="/sign-up"
            className="hidden h-[42px] items-center whitespace-nowrap rounded-[10px] bg-gradient-to-br from-primary to-violet px-5 text-[15px] font-semibold text-white shadow-[0_4px_14px_rgba(79,70,229,.3)] transition hover:brightness-110 lg:inline-flex"
          >
            Start free
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="public-menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="grid size-11 place-items-center rounded-[10px] border border-indigo-100 bg-surface text-ink transition active:scale-[.97] lg:hidden"
          >
            {menuOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
        </div>
        {menuOpen && (
          <nav id="public-menu" aria-label="Main" className="animate-fade-up border-t border-[#E5E7F2] bg-surface px-4 pb-4 pt-2 sm:px-8 lg:hidden">
            <ul className="flex flex-col">
              {links.map((l) => {
                const on = isCurrent(l.to, pathname, hash);
                return (
                  <li key={l.label}>
                    <Link
                      to={l.to}
                      aria-current={on ? 'page' : undefined}
                      className={cn('flex h-11 items-center rounded-lg px-3 text-[15px]', on ? 'bg-indigo-50 font-semibold text-indigo-800' : 'font-medium text-slate-700')}
                    >
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/sign-in" className="flex h-11 items-center justify-center rounded-[10px] border border-indigo-200 text-[15px] font-semibold text-indigo-800">
                Sign in
              </Link>
              <Link to="/sign-up" className="flex h-11 items-center justify-center rounded-[10px] bg-gradient-to-br from-primary to-violet text-[15px] font-semibold text-white">
                Start free
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Suspense fallback={<p className="text-sm text-ink-muted" role="status">Loading…</p>}><Outlet /></Suspense>
      </main>

      <footer className="bg-sidebar text-indigo-200">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-4 pb-8 pt-14 sm:px-8 lg:px-16">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2.5"><Brand onDark /></div>
              <p className="max-w-[300px] text-sm leading-relaxed">Agents run the assessment. People make the decision.</p>
            </div>
            {footerCols.map((c) => (
              <nav key={c.title} aria-label={c.title} className="flex flex-col gap-2.5 text-sm">
                <h2 className="mb-1 text-[13px] font-semibold tracking-[0.04em] text-white">
                  {c.title} {c.draft && <span className="font-normal text-indigo-300">(draft)</span>}
                </h2>
                {c.items.map(([label, to]) => (
                  <Link key={label} to={to} className="self-start text-indigo-200 hover:text-white hover:underline">
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
          <div className="flex flex-col justify-between gap-2 border-t border-sidebar-2 pt-6 text-[13px] text-indigo-300 sm:flex-row sm:gap-4">
            <span>© 2026 Technical Recruiter (placeholder name)</span>
            <span>Only essential cookies. No tracking.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
