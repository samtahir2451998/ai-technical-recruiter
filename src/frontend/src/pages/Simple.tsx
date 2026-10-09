import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Construction, Lock, SearchX } from 'lucide-react';
import { Card } from '../components/ui/Card';

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-xl px-6 py-24">{children}</div>;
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

export function SignIn() {
  const [params] = useSearchParams();
  const next = params.get('next');
  return (
    <Centered>
      <Card title="Sign in" icon={Lock}>
        <p className="text-sm text-ink-muted">
          Sign-in with a one-time email code arrives in Phase 2. Until then every portal stays locked.
        </p>
        {next && <p className="mt-3 text-xs text-ink-muted">You tried to open a page that needs sign-in.</p>}
      </Card>
    </Centered>
  );
}

export function Denied() {
  return (
    <Centered>
      <Card title="You don't have access to this page" icon={Lock}>
        <p className="text-sm text-ink-muted">This page belongs to another role or workspace. An Owner can add you.</p>
      </Card>
    </Centered>
  );
}

export function NotFound() {
  return (
    <Centered>
      <Card title="Page not found" icon={SearchX}>
        <p className="text-sm text-ink-muted">We couldn't find that page.</p>
        <Link to="/" className="mt-4 text-sm font-semibold text-primary">Go to the home page</Link>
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
