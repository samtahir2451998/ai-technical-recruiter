import { createContext, useContext, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { PortalId } from '../app/portals';

export interface Session {
  userId: string;
  tenantId: string | null;
  portals: PortalId[];
}

/**
 * Sign-in and memberships arrive in Phase 2 (P02-01..05). Until then there is never a session,
 * so every portal route is denied. The API remains the real security boundary; this guard only
 * keeps the UI from showing portal screens to signed-out visitors.
 */
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ session = null, children }: { session?: Session | null; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session | null {
  return useContext(SessionContext);
}

export function RequirePortal({ portal, tenantId, children }: { portal: PortalId; tenantId?: string; children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (!session) {
    return <Navigate to={`/sign-in?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  const tenantMismatch = tenantId !== undefined && session.tenantId !== tenantId;
  if (!session.portals.includes(portal) || tenantMismatch) {
    return <Navigate to="/denied" replace />;
  }
  return <>{children}</>;
}
