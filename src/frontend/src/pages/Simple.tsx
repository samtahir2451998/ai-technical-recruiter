import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Clock, Construction, Lock, SearchX } from 'lucide-react';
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

export function Denied() {
  return (
    <Centered>
      <Card title="You don't have access to this page" icon={Lock}>
        <p className="text-sm text-ink-muted">This page belongs to another role or workspace. An Owner can add you.</p>
      </Card>
    </Centered>
  );
}

export function LinkExpired() {
  return (
    <Centered>
      <Card title="This link has expired" icon={Clock}>
        <p className="text-sm text-ink-muted">Ask the company that invited you for a new link. Nothing you did before is lost.</p>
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
