import { Link, NavLink, Outlet } from 'react-router';
import { Logo } from './Logo';

const links = [
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'For candidates', to: '/for-candidates' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'Security', to: '/security' },
];

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-6">
          <Logo />
          <nav aria-label="Site" className="hidden gap-6 text-sm font-medium text-ink-muted md:flex">
            {links.map((l) => (
              <NavLink key={l.label} to={l.to} className="hover:text-ink">
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/sign-in" className="px-3 text-sm font-semibold">Sign in</Link>
            <Link
              to="/request-pilot"
              className="inline-flex h-10 items-center rounded-lg bg-gradient-to-r from-primary to-violet px-4 text-sm font-semibold text-white shadow-sm hover:brightness-110"
            >
              Request a pilot
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-sidebar text-indigo-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 md:grid-cols-4">
          <div className="text-white"><Logo tagline="Agents run the assessment. People make the decision." /></div>
          <FooterCol title="Product" items={[['How our AI works', '/how-our-ai-works'], ['For candidates', '/for-candidates'], ['Security and privacy', '/security']]} />
          <FooterCol title="Company" items={[['Request a pilot', '/request-pilot']]} />
          <FooterCol title="Legal (draft)" items={[['Legal pages', '/legal']]} />
        </div>
        <div className="mx-auto flex max-w-7xl justify-between border-t border-white/10 px-6 py-5 text-xs text-indigo-200/80">
          <span>© 2026 Technical Recruiter (placeholder name)</span>
          <span>Only essential cookies. No tracking.</span>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-white">{title}</p>
      <ul className="space-y-2 text-sm">
        {items.map(([label, to]) => (
          <li key={to}><Link to={to} className="hover:text-white">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
