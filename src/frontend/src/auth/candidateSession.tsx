import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { MailCheck } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { api, ApiError, type CandidateMe } from '../lib/api';

interface CandidateSessionState {
  me: CandidateMe;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const CandidateContext = createContext<CandidateSessionState | null>(null);

export function useCandidate(): CandidateSessionState {
  const ctx = useContext(CandidateContext);
  if (!ctx) throw new Error('useCandidate outside CandidateGate');
  return ctx;
}

/** Shown when there is no candidate session: candidates never have passwords, they come back through their email link. */
export function CandidateSignedOut() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24">
      <Card title="Open the link from your invitation email" icon={MailCheck}>
        <p className="text-sm text-ink-muted">
          Candidates don't need a password. Open the private link in the email from the company, and we'll send you a
          one-time code. If the link has expired, ask the company to send a new one.
        </p>
      </Card>
    </div>
  );
}

/**
 * Loads the candidate session from GET /api/v1/candidate/me (separate cookie from staff sign-in).
 * Tests can pass a fixed `me` (or null for signed out) instead of fetching.
 */
export function CandidateGate({ me: fixed, children }: { me?: CandidateMe | null; children: ReactNode }) {
  const isFixed = fixed !== undefined;
  const [me, setMe] = useState<CandidateMe | null>(fixed ?? null);
  const [loading, setLoading] = useState(!isFixed);

  const refresh = useCallback(async () => {
    try {
      setMe(await api.get<CandidateMe>('/api/v1/candidate/me'));
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) console.warn('Could not load candidate session');
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isFixed) void refresh();
  }, [isFixed, refresh]);

  const signOut = useCallback(async () => {
    await api.post('/api/v1/candidate/sign-out').catch(() => undefined);
    setMe(null);
  }, []);

  if (loading) return <p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>;
  if (!me) return <CandidateSignedOut />;
  return <CandidateContext.Provider value={{ me, refresh, signOut }}>{children}</CandidateContext.Provider>;
}
