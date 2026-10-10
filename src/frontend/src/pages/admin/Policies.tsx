import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Camera } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { FormError } from '../../components/ui/Field';
import { api, ApiError } from '../../lib/api';

interface Policies { cameraPresenceEnabled: boolean }

/** C1 subset (D34): workspace policies. Only the camera presence check for now; more policies arrive in Phase 10. Owners only (server-enforced). */
export function Policies() {
  const { tenantId = '' } = useParams();
  const base = `/api/v1/tenants/${tenantId}/policies`;
  const [policies, setPolicies] = useState<Policies | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPolicies(await api.get<Policies>(base));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load policies.');
    }
  }, [base]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setCamera(on: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.patch(base, { cameraPresenceEnabled: on });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="stagger">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Admin</p>
        <h1 className="mt-2 text-3xl font-bold">Policies</h1>
        <p className="mt-1 text-ink-muted">Choose how assessments treat candidates in this workspace.</p>
      </div>
      <FormError message={error} />

      <div className="max-w-2xl">
        <Card title="Camera presence check" icon={Camera} meta={policies ? (policies.cameraPresenceEnabled ? 'On' : 'Off') : undefined}>
          <p className="text-sm text-ink-muted">
            When on, candidates are asked whether the camera may check that someone is present. They can say no, and are never failed
            for it. No face recognition, no recording and no emotion analysis. Off by default.
          </p>
          {policies && (
            <label className="mt-5 inline-flex cursor-pointer items-center gap-3">
              <input type="checkbox" className="peer sr-only" checked={policies.cameraPresenceEnabled} disabled={busy}
                onChange={(e) => void setCamera(e.target.checked)} />
              <span className="relative h-6 w-11 rounded-full bg-line transition peer-checked:bg-primary after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
              <span className="text-sm font-medium">Ask candidates about the camera</span>
            </label>
          )}
          <p className="mt-4 text-xs text-ink-muted">If you switch it on, candidates who already finished are asked the camera question the next time they open their invitation. Every change is recorded in the audit log.</p>
        </Card>
      </div>
    </div>
  );
}
