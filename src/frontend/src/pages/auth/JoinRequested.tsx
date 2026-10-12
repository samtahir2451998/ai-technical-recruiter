import { Link, Navigate } from 'react-router';
import { useSessionState } from '../../auth/session';
import { SignedInFrame } from './parts';

/**
 * A4 Join request sent. A real pending request is shown (with a working Cancel) on /welcome, so this page sends people there.
 * Signed out → sign in. Signed in without a pending request → says so plainly and offers the next steps; no sample data.
 */
export function JoinRequested() {
  const { me, loading } = useSessionState();
  if (loading) return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  if (!me) return <Navigate to="/sign-in" replace />;
  if (me.joinRequests[0]) return <Navigate to="/welcome" replace />;

  return (
    <SignedInFrame>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Join request</p>
        <h1 className="text-2xl font-bold">You have no pending join request</h1>
        <p className="text-[15px] leading-relaxed text-slate-700">
          Either your request was answered or you have not asked to join a workspace yet. Your workspaces and invitations are on
          the welcome page. You can also start a workspace of your own.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/welcome" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:opacity-90">Go to my workspaces</Link>
          <Link to="/workspace/new" className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-page">Create a workspace</Link>
        </div>
      </main>
    </SignedInFrame>
  );
}
