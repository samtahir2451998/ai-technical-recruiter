import { Navigate } from 'react-router';
import { useSessionState } from '../../auth/session';
import { SampleBadge } from '../../components/ui/Page';
import { phase, sampleJoin, soon } from '../../demo/candidate';
import { JoinRequestPanel, joinBtn, SignedInFrame } from './parts';

/**
 * A4 Join request sent. A signed-in person with a real pending request is sent to /welcome, which shows this same
 * panel with their real request and a working Cancel. Without one, this page shows the approved design with sample
 * data, and its actions stay off until join-request management arrives (Phase 9).
 */
export function JoinRequested() {
  const { me, loading } = useSessionState();
  if (loading) return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  if (me?.joinRequests[0]) return <Navigate to="/welcome" replace />;

  return (
    <SignedInFrame email={me ? undefined : sampleJoin.email}>
      <JoinRequestPanel
        workspace={sampleJoin.workspace}
        domain={sampleJoin.domain}
        steps={sampleJoin.steps}
        reminder={sampleJoin.reminder}
        badge={<SampleBadge phase={phase.joinRequest} />}
        actions={
          <>
            <button type="button" className={joinBtn.cancel} disabled title={soon(phase.joinRequest)}>Cancel request</button>
            <button type="button" className={joinBtn.alt} disabled title={soon(phase.joinRequest)}>Create a separate workspace instead</button>
          </>
        }
      />
    </SignedInFrame>
  );
}
