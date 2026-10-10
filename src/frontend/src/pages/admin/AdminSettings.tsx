import type { ReactNode } from 'react';
import { Bell, Building2, KeyRound, TriangleAlert, Webhook } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { Select } from '../../components/ui/Field';
import { ownerNotifications } from '../../demo/admin';
import { Btn, inputCls, Panel, SwitchTrack, Tag } from './kit';

const PHASE = 'Phase 9';
const SOON = `Available in ${PHASE}`;

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-line py-2.5 first:border-t-0 first:pt-0">
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="text-[13px] font-medium">{label}</p>
        {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * Workspace settings for the Owner. No exact frame: built in the style of B7 (Recruiter settings) and C1.
 * Sample values, all controls disabled until Phase 9.
 */
export function AdminSettings() {
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Owner"
        title="Workspace settings"
        intro="Settings that apply to everyone in this workspace. Changes are recorded in the audit log."
        sample={PHASE}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel id="ws-h" title="Workspace profile" icon={Building2} tone="indigo">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Workspace name
                <input className={inputCls} defaultValue="Northwind Talent" disabled title={SOON} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Company email domain
                <input className={inputCls} defaultValue="northwindtalent.com" disabled title={SOON} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Time zone
                <Select size="sm" disabled title={SOON}><option>Asia/Karachi (UTC+5)</option></Select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Language for candidate emails
                <Select size="sm" disabled title={SOON}><option>English</option></Select>
              </label>
            </div>
            <p className="text-xs text-ink-muted">People with the company email domain can ask to join. Nobody joins without an Owner's approval.</p>
          </Panel>

          <Panel id="nt-h" title="Owner notifications" icon={Bell} tone="violet" flush>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-[13px]">
                <thead>
                  <tr className="bg-page text-left text-xs text-slate-700 dark:text-slate-300">
                    <th scope="col" className="px-4 py-2 font-semibold">When</th>
                    <th scope="col" className="w-20 px-3 py-2 text-center font-semibold">Email</th>
                    <th scope="col" className="w-20 px-4 py-2 text-center font-semibold">In app</th>
                  </tr>
                </thead>
                <tbody>
                  {ownerNotifications.map((n) => (
                    <tr key={n.when} className="border-t border-line">
                      <th scope="row" className="px-4 py-2.5 text-left font-normal">{n.when}</th>
                      <td className="px-3 py-2.5 text-center"><input type="checkbox" defaultChecked={n.email} disabled title={SOON} aria-label={`Email: ${n.when}`} className="size-4 accent-primary" /></td>
                      <td className="px-4 py-2.5 text-center"><input type="checkbox" defaultChecked={n.inApp} disabled title={SOON} aria-label={`In app: ${n.when}`} className="size-4 accent-primary" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel id="si-h" title="Sign-in and sessions" icon={KeyRound} tone="cyan">
            <Row label="Sign in with an email code" hint="No passwords to leak. Always on.">
              <Tag tone="good">ALWAYS ON</Tag>
            </Row>
            <Row label="Remember trusted devices" hint="Skip the code on a known device for 30 days.">
              <label className="inline-flex items-center" title={SOON}>
                <input type="checkbox" className="peer sr-only" defaultChecked disabled aria-label="Remember trusted devices" />
                <SwitchTrack />
              </label>
            </Row>
            <Row label="Sign staff out after inactivity">
              <Select size="sm" disabled title={SOON} className="w-36"><option>8 hours</option><option>1 hour</option><option>24 hours</option></Select>
            </Row>
            <Row label="Guest evaluator links expire after">
              <Select size="sm" disabled title={SOON} className="w-36"><option>7 days</option><option>3 days</option><option>14 days</option></Select>
            </Row>
          </Panel>

          <Panel id="wh-h" title="Webhooks" icon={Webhook} tone="indigo" meta={<Tag>PLACEHOLDER</Tag>}>
            <p className="text-[13px] text-slate-700 dark:text-slate-300">Send events to your ATS or HR system. Not active yet.</p>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              Endpoint URL
              <input type="url" className={inputCls} disabled placeholder="https://ats.example.com/hooks/tr" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['candidate.started', 'review.locked', 'decision.confirmed'].map((e) => (
                <span key={e} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-700/40 dark:text-slate-200">{e}</span>
              ))}
            </div>
            <Btn className="self-start" disabled title={SOON}>Add webhook</Btn>
          </Panel>

          <Panel id="dz-h" title="Workspace data" icon={TriangleAlert} tone="rose">
            <Row label="Export all workspace data" hint="A signed archive of jobs, reports and the audit log.">
              <Btn size="sm" disabled title={SOON}>Request export</Btn>
            </Row>
            <Row label="Close this workspace" hint="Staff lose access. Candidates keep access to their own data.">
              <Btn size="sm" variant="danger" disabled title={SOON}>Close workspace…</Btn>
            </Row>
          </Panel>
        </div>
      </div>
    </div>
  );
}
