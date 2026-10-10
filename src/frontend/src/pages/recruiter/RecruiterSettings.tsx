import { Bell, Check, Mail, Sparkles, Webhook } from 'lucide-react';
import { Select } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/Page';
import { emailTemplates, notificationPrefs } from '../../demo/recruiter';
import { AgentPill, LaterButton, Panel, PanelHead, IconTile } from './kit';

const LATER = 'Available in Phase 9';

/** B7 Recruiter · Settings (sample data until Phase 9). Notification choices, email templates, webhooks placeholder. */
export function RecruiterSettings() {
  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        title="Settings"
        intro="Choose what you hear about, and approve the emails agents send for you."
        sample="Phase 9"
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel aria-labelledby="nt-h" className="overflow-hidden">
            <PanelHead id="nt-h" icon={Bell} tone="aqua" title="Notifications" meta="Saving arrives in Phase 9" divided />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-page text-xs text-slate-700">
                  <tr>
                    <th scope="col" className="px-5 py-2 text-left font-semibold">When</th>
                    <th scope="col" className="px-3 py-2 text-center font-semibold">Email</th>
                    <th scope="col" className="px-5 py-2 text-center font-semibold">In app</th>
                  </tr>
                </thead>
                <tbody>
                  {notificationPrefs.map((n) => (
                    <tr key={n.key} className="border-t border-[#E2E8F0]">
                      <th scope="row" className="px-5 py-3 text-left font-normal">{n.when}</th>
                      <td className="text-center">
                        <input type="checkbox" aria-label={`Email: ${n.key}`} defaultChecked={n.email} disabled title={LATER} className="size-4 accent-primary disabled:cursor-not-allowed" />
                      </td>
                      <td className="text-center">
                        <input type="checkbox" aria-label={`In app: ${n.key}`} defaultChecked={n.app} disabled title={LATER} className="size-4 accent-primary disabled:cursor-not-allowed" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel aria-labelledby="wh-h" className="flex flex-1 flex-col gap-3 p-6">
            <PanelHead id="wh-h" icon={Webhook} tone="violet" title="Webhooks" meta={
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">PLACEHOLDER</span>
            } />
            <p className="text-[13px] text-slate-700">Send events to your ATS or HR system. Not active yet.</p>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-slate-700">
              Endpoint URL
              <input type="url" disabled placeholder="https://ats.example.com/hooks/tr"
                className="h-[38px] rounded-md border border-[#E2E8F0] bg-page px-2.5 text-sm text-ink-muted disabled:cursor-not-allowed" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['candidate.started', 'review.locked', 'decision.confirmed'].map((e) => (
                <span key={e} className="rounded border border-[#E2E8F0] px-2 py-0.5 font-mono text-xs text-ink-muted">{e}</span>
              ))}
            </div>
            <LaterButton phase="Phase 9" className="mt-auto self-start">Add webhook</LaterButton>
          </Panel>
        </div>

        <Panel aria-labelledby="tp-h" className="flex min-w-0 flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <IconTile icon={Mail} />
            <h2 id="tp-h" className="flex-1 text-base font-semibold">Email templates</h2>
            <AgentPill agent="Outreach Agent">redrafting "Results released"</AgentPill>
          </div>
          <p className="text-[13px] text-slate-700">The agent drafts each template from your blueprints and tone. A template is only used after a person approves it.</p>
          <ul className="flex flex-col gap-2">
            {emailTemplates.map((t) => (
              <li key={t.name}
                className={t.draft
                  ? 'ai-border relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-3.5 py-3'
                  : 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-slate-300 px-3.5 py-3'}>
                {t.draft && (
                  <span aria-hidden className="absolute -top-2 right-3 inline-flex h-4 items-center gap-0.5 rounded-full bg-gradient-to-br from-violet-700 to-cyan-700 px-[7px] text-[10px] font-semibold text-white"><Sparkles size={9} />AI</span>
                )}
                <span className="text-sm font-semibold">{t.name}</span>
                {t.approved && <LaterButton phase="Phase 9" variant="link" size="sm" className="h-6!">Edit<span className="sr-only"> {t.name}</span></LaterButton>}
                {t.draft === 'waiting' && (
                  <div className="flex gap-1.5">
                    <LaterButton phase="Phase 9" variant="primary" size="sm" className="h-7! text-xs!">Approve</LaterButton>
                    <LaterButton phase="Phase 9" size="sm" className="h-7! text-xs!">Edit</LaterButton>
                  </div>
                )}
                {t.draft === 'drafting' && <span className="text-xs text-cyan-700">Drafting…</span>}
                {t.approved ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-700"><Check size={12} aria-hidden />{t.approved}</span>
                ) : (
                  <span className="text-xs text-slate-700">{t.note}</span>
                )}
                <span />
              </li>
            ))}
          </ul>
          <label className="flex flex-col gap-1.5 pt-1.5 text-[13px] font-medium text-slate-700">
            Tone for drafts
            <Select disabled title={LATER} className="w-full">
              <option>Warm and direct</option><option>Formal</option>
            </Select>
          </label>
        </Panel>
      </div>
    </div>
  );
}
