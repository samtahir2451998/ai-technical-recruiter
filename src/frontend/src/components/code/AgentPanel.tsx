import { useEffect, useState } from 'react';
import { Bot, Check, ChevronDown, ChevronRight, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { DiffView } from './DiffView';
import { api, ApiError, type AgentStep, type AgentView } from '../../lib/api';
import { cn } from '../../lib/cn';

/**
 * P06-04 — the Agent Arena panel (ADR-0016).
 *
 * The candidate asks the agent for help and decides on each proposed change one at a time. Two rules shape this UI:
 * approving is never the easy default (the diff is open before you can approve, and rejecting takes one click), and
 * the candidate is never told which proposal is the planted defective one — spotting it is the point.
 */
export function AgentPanel({ itemId, language, locked, files, onApplied, onError }: {
  itemId: string;
  language: string;
  /** Time is up, the task is submitted or the session is paused. */
  locked: boolean;
  /** The candidate's current editor contents, sent with every call so the agent plans against what they can see. */
  files: () => { path: string; content: string }[];
  /** An approved change rewrote a file: the editor reloads it. */
  onApplied: (view: AgentView) => void;
  onError: (message: string | null) => void;
}) {
  const url = `/api/v1/candidate/assessment/items/${itemId}/agent`;
  const [view, setView] = useState<AgentView | null>(null);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let live = true;
    api.get<AgentView>(url).then((v) => { if (live) setView(v); }).catch(() => undefined);
    return () => { live = false; };
  }, [url]);

  async function ask() {
    if (!prompt.trim() || busy) return;
    setBusy('ask');
    onError(null);
    try {
      const next = await api.post<AgentView>(url + '/ask', { prompt, files: files() });
      setView(next);
      setPrompt('');
      // Open the newest turn's proposals: a change you cannot see is a change you cannot judge.
      const latest = next.turns[next.turns.length - 1];
      if (latest) setOpen((o) => ({ ...o, ...Object.fromEntries(latest.steps.map((s) => [s.stepId, true])) }));
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'The assistant could not be reached.');
    } finally {
      setBusy(null);
    }
  }

  async function decide(step: AgentStep, approve: boolean) {
    setBusy(step.stepId);
    onError(null);
    try {
      const next = await api.post<AgentView>(`${url}/steps/${step.stepId}/${approve ? 'approve' : 'reject'}`, {
        reason: approve ? undefined : reason.trim() || undefined,
        files: files(),
      });
      setView(next);
      setRejecting(null);
      setReason('');
      if (approve) onApplied(next);
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'That decision could not be saved.');
    } finally {
      setBusy(null);
    }
  }

  if (!view || view.mode === 'off' || !Array.isArray(view.turns)) return null;

  const turnsLeft = view.maxTurns - view.turnsUsed;
  const current = files();

  return (
    <section aria-labelledby="agent-h" className="rounded-lg border border-violet-300 bg-surface">
      <header className="flex items-center gap-2 border-b border-violet-200 bg-gradient-to-r from-violet-50 to-cyan-50 px-3 py-2">
        <Bot size={15} className="text-violet-700" aria-hidden />
        <h3 id="agent-h" className="text-[13px] font-semibold">Coding assistant</h3>
        <span className="ml-auto text-xs text-ink-muted">{turnsLeft} of {view.maxTurns} requests left</span>
      </header>

      <div className="space-y-3 p-3">
        <p className="text-xs text-ink-muted">
          It suggests changes; nothing is applied until you approve it. Read each change before you decide — what you
          approve, reject and edit afterwards is part of your work.
        </p>

        {view.turns.map((turn) => (
          <div key={turn.turnId} className="space-y-2">
            <p className="rounded-md bg-page px-2.5 py-1.5 text-[13px] text-ink"><span className="font-medium">You asked:</span> {turn.prompt}</p>

            {turn.status === 'Refused' && (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[13px] text-amber-900">{turn.refusalReason}</p>
            )}

            {turn.steps.map((step) => {
              const before = current.find((f) => f.path === step.path)?.content ?? '';
              const isOpen = open[step.stepId] ?? false;
              return (
                <article key={step.stepId} className={cn(
                  'rounded-md border p-2.5',
                  step.decision === 'Approved' ? 'border-emerald-300 bg-emerald-50/50'
                    : step.decision === 'Rejected' ? 'border-slate-300 bg-slate-50'
                    : 'border-line bg-surface',
                )}>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold">{step.title}</p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-700">{step.rationale}</p>
                      <p className="mt-1 font-mono text-[11.5px] text-ink-muted">{step.path}</p>
                    </div>
                    {step.decision !== 'Pending' && (
                      <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold',
                        step.decision === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700')}>
                        {step.decision}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [step.stepId]: !isOpen }))}
                    aria-expanded={isOpen}
                    className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-violet-800 hover:underline"
                  >
                    {isOpen ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
                    {isOpen ? 'Hide the change' : 'See the change'}
                  </button>
                  {isOpen && (
                    <div className="mt-2">
                      <DiffView path={step.path} original={before} proposed={step.proposedContent} language={language} />
                    </div>
                  )}

                  {step.decision === 'Pending' && !locked && (
                    rejecting === step.stepId ? (
                      <div className="mt-2 space-y-2">
                        <label className="block text-[12.5px] font-medium" htmlFor={`why-${step.stepId}`}>Why are you rejecting it? (optional)</label>
                        <input
                          id={`why-${step.stepId}`}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          maxLength={500}
                          className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-[13px]"
                          placeholder="e.g. the discount is applied twice"
                        />
                        <div className="flex gap-2">
                          <Button variant="secondary" disabled={busy !== null} onClick={() => void decide(step, false)}>
                            {busy === step.stepId ? 'Saving…' : 'Reject it'}
                          </Button>
                          <Button variant="ghost" disabled={busy !== null} onClick={() => { setRejecting(null); setReason(''); }}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button disabled={busy !== null} onClick={() => void decide(step, true)}>
                          <Check size={14} aria-hidden /> {busy === step.stepId ? 'Applying…' : 'Approve'}
                        </Button>
                        <Button variant="secondary" disabled={busy !== null} onClick={() => { setRejecting(step.stepId); setReason(''); }}>
                          <X size={14} aria-hidden /> Reject
                        </Button>
                      </div>
                    )
                  )}
                  {step.decision === 'Rejected' && step.decisionReason && (
                    <p className="mt-1.5 text-[12.5px] text-slate-700">Your reason: {step.decisionReason}</p>
                  )}
                </article>
              );
            })}
          </div>
        ))}

        {!locked && turnsLeft > 0 && (
          <div className="space-y-2">
            <label className="block text-[12.5px] font-medium" htmlFor="agent-prompt">Ask the assistant</label>
            <textarea
              id="agent-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              maxLength={2000}
              disabled={busy !== null}
              placeholder="e.g. the order list shows other customers' orders — can you fix that?"
              className="w-full resize-y rounded-md border border-line bg-surface px-2.5 py-2 text-[13px]"
            />
            <Button disabled={busy !== null || !prompt.trim()} onClick={() => void ask()}>
              {busy === 'ask' ? 'Thinking…' : 'Ask'}
            </Button>
          </div>
        )}
        {turnsLeft <= 0 && <p className="text-[12.5px] text-ink-muted">You have used all your assistant requests. You can still edit and submit.</p>}
      </div>
    </section>
  );
}
