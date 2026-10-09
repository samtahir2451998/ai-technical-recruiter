import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { PortalId } from '../app/portals';
import { api, ApiError, type Me, type MyMembership } from '../lib/api';

export interface WorkspaceAccess {
  tenantId: string;
  tenantName: string;
  role: MyMembership['role'];
  portals: PortalId[];
}

export interface Session {
  userId: string;
  email?: string;
  displayName?: string | null;
  /** Active memberships only. Portals per workspace mirror the server's role permissions. */
  workspaces: WorkspaceAccess[];
  /** Platform portal access arrives with platform staff accounts (later phase). */
  platform?: boolean;
  candidate?: boolean;
}

/** Which portals a role may open. UX only — the API checks permissions on every call. */
export function portalsFor(m: Pick<MyMembership, 'role' | 'canReviewScores'>): PortalId[] {
  if (m.role === 'Owner') return ['admin', 'recruiter', 'evaluator'];
  if (m.role === 'Member') return m.canReviewScores ? ['recruiter', 'evaluator'] : ['recruiter'];
  return ['evaluator'];
}

export function sessionFromMe(me: Me): Session {
  return {
    userId: me.id,
    email: me.email,
    displayName: me.displayName,
    workspaces: me.memberships
      .filter((m) => m.status === 'Active')
      .map((m) => ({ tenantId: m.tenantId, tenantName: m.tenantName, role: m.role, portals: portalsFor(m) })),
  };
}

interface SessionState {
  session: Session | null;
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<Me | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionState>({
  session: null,
  me: null,
  loading: false,
  refresh: async () => null,
  signOut: async () => {},
});

/**
 * Loads the signed-in user from GET /api/v1/me. Tests (and previews) can pass a fixed `session`
 * instead, in which case nothing is fetched.
 */
export function SessionProvider({ session: fixed, children }: { session?: Session | null; children: ReactNode }) {
  const isFixed = fixed !== undefined;
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(!isFixed);

  const refresh = useCallback(async () => {
    try {
      const result = await api.get<Me>('/api/v1/me');
      setMe(result);
      return result;
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) console.warn('Could not load session');
      setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isFixed) void refresh();
  }, [isFixed, refresh]);

  const signOut = useCallback(async () => {
    await api.post('/api/v1/auth/sign-out').catch(() => undefined);
    setMe(null);
  }, []);

  const value = useMemo<SessionState>(
    () => ({
      session: isFixed ? fixed : me ? sessionFromMe(me) : null,
      me,
      loading,
      refresh,
      signOut,
    }),
    [isFixed, fixed, me, loading, refresh, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionState(): SessionState {
  return useContext(SessionContext);
}

export function useSession(): Session | null {
  return useContext(SessionContext).session;
}

export function RequirePortal({ portal, tenantId, children }: { portal: PortalId; tenantId?: string; children: ReactNode }) {
  const { session, loading } = useSessionState();
  const location = useLocation();
  if (loading) {
    return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  }
  if (!session) {
    return <Navigate to={`/sign-in?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  const allowed =
    portal === 'platform'
      ? session.platform === true
      : portal === 'candidate'
        ? session.candidate === true
        : session.workspaces.some((w) => w.tenantId === tenantId && w.portals.includes(portal));
  if (!allowed) {
    return <Navigate to="/denied" replace />;
  }
  return <>{children}</>;
}
