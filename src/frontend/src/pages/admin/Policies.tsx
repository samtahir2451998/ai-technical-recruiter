import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Bot, Camera, FileText, History, MessageSquareHeart, Send, Sparkles } from 'lucide-react';
import { FormError, Select } from '../../components/ui/Field';
import { AiSuggest, PageHeader, SampleBadge } from '../../components/ui/Page';
import { legalNotices, policyChanges } from '../../demo/admin';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Btn, Panel, SwitchTrack, Tag, td, tbodyRow } from './kit';

type AssistanceMode = 'off' | 'assisted' | 'review_only';

interface Policies { cameraPresenceEnabled: boolean; assistanceMode: AssistanceMode }

const SOON = 'Available in Phase 10';

/** Labelled select row used inside the sample policy cards (disabled until Phase 10). */
function PolicySelect({ label, options }: { label: string; options: string[] }) {
  return (
    <label className="flex items-center justify-between gap-2.5 text-[13px] text-slate-700 dark:text-slate-300">
      {label}
      <Select size="sm" disabled title={SOON} className="w-52 max-w-[60%]">
        {options.map((o) => <option key={o}>{o}</option>)}
      </Select>
    </label>
  );
}

/**
 * C1 Company policies (D34). The camera presence check is real (API, owners only, server-enforced).
 * The other policies, legal notice versions and change history are sample data until Phase 10.
 */
export function Policies() {
  const { tenantId = '' } = useParams();
  const base = `/api/v1/tenants/${tenantId}/policies`;
  const [policies, setPolicies] = useState<Policies | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiMode, setAiMode] = useState('Assisted');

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
      await api.patch(base, { ...policies, cameraPresenceEnabled: on });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function setAssistance(mode: AssistanceMode) {
    setBusy(true);
    setError(null);
    try {
      await api.patch(base, { ...policies, assistanceMode: mode });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Owner"
        title="Company policies"
        intro="Defaults for every new blueprint. Each change needs a reason and is audited."
      />
      <FormError message={error} />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid items-stretch gap-3 md:grid-cols-2">
          {/* Real: camera presence check */}
          <Panel id="p-cam" title="Camera presence check" icon={Camera} tone="cyan"
            meta={policies && (
              <label className="inline-flex cursor-pointer items-center">
                <input type="checkbox" className="peer sr-only" checked={policies.cameraPresenceEnabled} disabled={busy}
                  aria-label="Ask candidates about the camera" onChange={(e) => void setCamera(e.target.checked)} />
                <SwitchTrack />
              </label>
            )}>
            <p className="text-[13px] text-slate-700 dark:text-slate-300" aria-live="polite">
              {policies ? (policies.cameraPresenceEnabled ? 'On. ' : 'Off. ') : ''}
              Optional and off by default. Candidates can always say No and continue, and are never failed for it.
            </p>
            <p className="text-xs text-ink-muted">Video is never recorded or shown to staff. No face recognition and no emotion analysis.</p>
            <p className="text-xs text-ink-muted">
              If you switch it on, candidates who already finished are asked the camera question the next time they open their invitation.
              Every change is recorded in the audit log.
            </p>
          </Panel>

          {/* Real: coding assistant (P06-01) */}
          <Panel id="p-agent" title="Coding assistant" icon={Bot} tone="violet">
            <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300" htmlFor="assistance-mode">
              In the Stage 2 coding task, the AI assistant may
            </label>
            <select
              id="assistance-mode"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-[13px] dark:border-slate-700 dark:bg-slate-900"
              value={policies?.assistanceMode ?? 'assisted'}
              disabled={busy || !policies}
              onChange={(e) => void setAssistance(e.target.value as AssistanceMode)}
            >
              <option value="assisted">Propose changes the candidate approves one at a time</option>
              <option value="review_only">Comment on the candidate's code, but never propose a change</option>
              <option value="off">Nothing — no assistant in the coding task</option>
            </select>
            <p className="text-xs text-ink-muted">
              The assistant never changes a file on its own. Every suggestion waits for the candidate to approve or reject it, and
              what they approved, rejected and changed afterwards is part of the evidence a reviewer sees.
            </p>
            <p className="text-xs text-ink-muted">A task may narrow this further, but never widen it. Every change is recorded in the audit log.</p>
          </Panel>

          {/* Sample: data retention */}
          <Panel id="p-ret" title="Data retention" icon={History} tone="indigo" meta={<SampleBadge phase="Phase 10" />}>
            <PolicySelect label="Keep candidate data for" options={['12 months', '6 months', '24 months']} />
            <span className="text-xs text-slate-700 dark:text-slate-300">Candidates can still request deletion at any time.</span>
          </Panel>

          {/* Sample: AI assistance default */}
          <Panel id="p-ai" title="AI assistance default" icon={Sparkles} tone="violet" meta={<SampleBadge phase="Phase 10" />}>
            <div role="radiogroup" aria-labelledby="p-ai" className="grid h-9 grid-cols-3 overflow-hidden rounded-md border border-slate-300 dark:border-slate-600">
              {['None', 'Assisted', 'Recovery'].map((m, i) => (
                <button key={m} type="button" role="radio" aria-checked={aiMode === m} disabled title={SOON} onClick={() => setAiMode(m)}
                  className={cn('text-[13px] disabled:cursor-not-allowed', i < 2 && 'border-r border-slate-300 dark:border-slate-600',
                    aiMode === m ? 'bg-indigo-50 font-semibold text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300' : 'bg-surface text-slate-700 dark:text-slate-300')}>
                  {m}
                </button>
              ))}
            </div>
            <span className="text-xs text-ink-muted">Blueprints can override this per role.</span>
          </Panel>

          {/* Sample: candidate feedback */}
          <Panel id="p-fb" title="Candidate feedback" icon={MessageSquareHeart} tone="indigo"
            meta={<>
              <SampleBadge phase="Phase 10" />
              <label className="inline-flex items-center" title={SOON}>
                <input type="checkbox" className="peer sr-only" defaultChecked disabled aria-label="Offer candidate feedback survey" />
                <SwitchTrack />
              </label>
            </>}>
            <span className="text-[13px] text-slate-700 dark:text-slate-300">Offer an optional survey after submission. Never linked to scores.</span>
          </Panel>

          {/* Sample: results release */}
          <Panel id="p-res" title="Results released to candidates" icon={Send} tone="cyan" meta={<SampleBadge phase="Phase 10" />}>
            <PolicySelect label="Share" options={['Outcome; scores on request', 'Outcome only', 'Outcome and scores']} />
            <PolicySelect label="Within" options={['10 business days']} />
          </Panel>

          {/* Enterprise only: data region */}
          <section aria-labelledby="p-reg"
            className="flex flex-col gap-2.5 rounded-[10px] border border-dashed border-slate-400 p-4 [background:repeating-linear-gradient(135deg,var(--color-surface)_0_7px,var(--color-page)_7px_14px)]">
            <div className="flex items-center justify-between gap-2">
              <h2 id="p-reg" className="font-display text-[15px] font-semibold">Data region</h2>
              <Tag tone="dark">ENTERPRISE ONLY</Tag>
            </div>
            <label className="flex items-center justify-between gap-2.5 text-[13px] text-slate-700 dark:text-slate-300">
              Region
              <Select size="sm" disabled className="w-44"><option>EU (Frankfurt)</option></Select>
            </label>
            <Link to="/request-pilot" className="text-[13px] font-medium text-primary hover:underline">Talk to us about Enterprise</Link>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Panel id="p-leg" title="Legal notice versions" icon={FileText} tone="violet" flush
            meta={<>
              <SampleBadge phase="Phase 10" />
              <Btn variant="ghost" size="xs" disabled title={SOON}>Upload new</Btn>
            </>}>
            <table className="w-full text-[13px]">
              <caption className="sr-only">Legal notice versions and how many candidates accepted each</caption>
              <tbody>
                {legalNotices.map((n, i) => (
                  <tr key={n.version} className={cn(i > 0 && tbodyRow)}>
                    <td className={cn(td, 'font-mono', n.current && 'font-semibold')}>{n.version}</td>
                    <td className="px-1 py-2.5">{n.current && <span className="rounded-[3px] border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">CURRENT</span>}</td>
                    <td className="whitespace-nowrap px-1.5 py-2.5 text-slate-700 dark:text-slate-300">{n.date}</td>
                    <td className={cn(td, 'whitespace-nowrap text-right text-slate-700 dark:text-slate-300')}>{n.accepted} accepted</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <AiSuggest label="AI suggestion · Policy Agent impact check">
            Changing retention to 24 months would apply to new candidates only. 38 existing records keep their 12-month date unless you choose otherwise.
            <span className="mt-1 block text-xs text-ink-muted">Sample until Phase 10. A person makes every policy change.</span>
          </AiSuggest>

          <Panel id="p-hist" title="Recent changes" icon={History} tone="indigo" meta={<SampleBadge phase="Phase 10" />}>
            <ol className="flex flex-col gap-2 text-xs leading-snug">
              {policyChanges.map((c) => (
                <li key={c.what}>
                  <b className="text-[13px] font-semibold">{c.what}</b>
                  <div className="text-slate-700 dark:text-slate-300">{c.who} · {c.when} · “{c.reason}”</div>
                </li>
              ))}
            </ol>
            <Link to={`/org/${tenantId}/admin/audit`} className="mt-1 text-[13px] font-medium text-primary hover:underline">Full audit log</Link>
          </Panel>
        </div>
      </div>

      <form aria-label="Save policy change" onSubmit={(e) => e.preventDefault()}
        className="flex flex-wrap items-center gap-3 rounded-[10px] bg-gradient-to-br from-sidebar to-sidebar-2 px-4 py-3 text-white">
        <span className="whitespace-nowrap text-[13px]"><b className="font-semibold">No unsaved changes</b> · the camera check saves as soon as you switch it</span>
        <label className="flex min-w-0 flex-[1_1_18rem] items-center gap-2 text-[13px] text-slate-200">
          Reason <span className="text-rose-300">(required)</span>
          <input type="text" disabled title={SOON} placeholder="Why this change is needed"
            className="h-[34px] min-w-0 flex-1 rounded-md border border-slate-500 bg-indigo-800/60 px-2.5 text-[13px] text-white placeholder:text-slate-300 disabled:opacity-70" />
        </label>
        <button type="button" disabled title={SOON} className="h-[34px] whitespace-nowrap rounded-md border border-slate-500 bg-transparent px-3 text-[13px] text-white disabled:cursor-not-allowed disabled:opacity-60">Discard</button>
        <button type="submit" disabled title={SOON} className="h-[34px] whitespace-nowrap rounded-md bg-[#2C9AB8] px-4 text-[13px] font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-60">Save and audit</button>
        <span className="w-full text-[11px] text-slate-300">Reason-and-audit saving for the other policies arrives in Phase 10.</span>
      </form>
    </div>
  );
}
