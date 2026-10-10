import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Ban, CircleHelp, CircleMinus, FileText, Scale, ShieldCheck, Sparkles, ThumbsUp, UserCheck, type LucideIcon } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { findBrief, phaseNote, SAMPLE_PHASE } from '../../demo/review';
import { hatch, IconTile, ScaleBar, secondaryLinkClass } from '../evaluator/reviewKit';

const sectionIcon: Record<string, LucideIcon> = {
  Strengths: ThumbsUp,
  Gaps: CircleMinus,
  'Open questions for the next interview': CircleHelp,
  'NOT ASSESSED': Ban,
  'Reviewer disagreements': Scale,
  'Integrity Summary': ShieldCheck,
};

const aiTag = (
  <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-700 to-cyan-700 px-2 py-0.5 text-[10px] font-semibold text-white">
    <Sparkles size={10} aria-hidden /> AI
  </span>
);

/** Decision Brief for the hiring manager (V2 step 8). The AI draft is a suggestion; only the human decision counts. */
export function DecisionBrief() {
  const { tenantId = '', briefId } = useParams();
  const listHref = `/org/${tenantId}/recruiter/briefs`;
  const brief = findBrief(briefId);
  const [reason, setReason] = useState('');

  if (!brief) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <Card title="Decision Brief not found" icon={FileText}>
          <p className="text-sm text-ink-muted">This brief doesn't exist in this workspace, or it hasn't been drafted yet.</p>
          <Link to={listHref} className="mt-4 text-sm font-semibold text-primary hover:underline">Back to Decision briefs</Link>
        </Card>
      </div>
    );
  }

  const evidenceHref = brief.hasEvidenceTrail ? `${listHref}/${brief.id}/evidence` : undefined;
  const citeClass = 'rounded-[3px] border border-slate-300 bg-surface px-[5px] py-px font-mono text-[11px] font-semibold text-cyan-700 no-underline';

  return (
    <div>
      <PageHeader
        eyebrow="Hiring manager"
        sample={SAMPLE_PHASE}
        title={
          <>
            Decision Brief · <span className="font-mono font-medium">{brief.candidateId}</span> {brief.candidate}
          </>
        }
        intro={<span className="text-[13px]">{brief.job}</span>}
        actions={
          <>
            <AgentChip agent="Hiring Assistant" activity={`Decision Brief drafted ${brief.drafted}`} state="done" />
            {evidenceHref && <Link to={evidenceHref} className={secondaryLinkClass}>Evidence trail</Link>}
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* AI draft: dashed, every line cites evidence */}
        <article aria-label="Decision Brief draft" className="relative rounded-[10px] border-[1.5px] border-dashed border-violet/50 bg-surface px-5 pb-5 pt-2 sm:px-7">
          {aiTag}
          {brief.sections.map((s) => {
            const Icon = sectionIcon[s.title] ?? FileText;
            return (
              <section key={s.title} aria-label={s.title} className={cn('-mx-3 rounded-md border-b border-slate-200 px-3 py-[13px]', s.notAssessed && hatch)}>
                <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-[0.02em]">
                  <IconTile icon={Icon} tone="indigo" size={24} />
                  {s.title}
                </h2>
                <ul className="flex flex-col gap-1.5">
                  {s.lines.map((l) => (
                    <li key={l.text} className="flex items-baseline gap-2.5 text-sm leading-relaxed">
                      <span className="flex-1">{l.text}</span>
                      <span className="flex shrink-0 gap-1" aria-label="Evidence">
                        {l.cites.map((c) =>
                          evidenceHref ? (
                            <Link key={c} to={evidenceHref} className={cn(citeClass, 'hover:bg-indigo-50')} aria-label={`Evidence ${c}`}>{c}</Link>
                          ) : (
                            <span key={c} className={citeClass}>{c}</span>
                          ),
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="mt-3.5 text-xs text-ink-muted">
            Every line links to its evidence. Draft by Hiring Assistant from locked reviewer decisions and facts.
          </p>
        </article>

        {/* Decision panel */}
        <section aria-labelledby="ai-sug-h" className="flex flex-col gap-4 rounded-[10px] border border-slate-300 bg-surface p-5">
          <span className="self-start rounded border border-ink px-2 py-1 text-[11px] font-semibold tracking-[0.06em]">
            AI SUGGESTS, A HUMAN DECIDES
          </span>

          <div className="relative flex flex-col gap-2.5 rounded-lg border-[1.5px] border-dashed border-violet/50 bg-violet/[0.03] p-3.5">
            {aiTag}
            <div className="flex items-center gap-2.5">
              <IconTile icon={Sparkles} tone="ai" />
              <h2 id="ai-sug-h" className="font-sans text-[11px] font-semibold tracking-[0.06em] text-ink-muted">AI SUGGESTION</h2>
            </div>
            <div className="text-xl font-semibold">{brief.aiSuggestion}</div>
            <div className="flex items-center gap-3">
              <ScaleBar pct={brief.ratingPct} band={brief.bandPct} labels={false} className="flex-1" />
              <span className="font-mono text-sm font-semibold"><span className="sr-only">Suggested rating </span>{brief.rating}</span>
            </div>
            <span className="text-xs text-slate-700">{brief.basis}</span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-300 px-3.5 py-3">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-ink-muted">
              <UserCheck size={14} aria-hidden /> HUMAN DECISION
            </span>
            <span role="status" className={cn('text-sm font-semibold', brief.human.status === 'pending' ? 'text-amber-800' : 'text-emerald-700')}>
              {brief.human.status === 'pending' ? 'Pending' : brief.human.outcome}
            </span>
          </div>

          {brief.human.status === 'pending' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="brief-reason" className="text-[13px] font-medium text-slate-700">
                  Reason <span className="text-rose-700">(required for confirm or override)</span>
                </label>
                <textarea
                  id="brief-reason"
                  required
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="What did you weigh? Cite evidence IDs."
                  className="resize-y rounded-md border border-slate-300 bg-surface px-3 py-2.5 text-sm leading-normal"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled
                  title={phaseNote}
                  className="h-[42px] flex-1 whitespace-nowrap rounded-md border border-primary bg-gradient-to-br from-primary to-violet px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Confirm AI suggestion
                </button>
                <button
                  type="button"
                  disabled
                  title={phaseNote}
                  className="h-[42px] flex-1 whitespace-nowrap rounded-md border border-slate-300 bg-surface px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Override
                </button>
              </div>
              <p className="text-xs leading-snug text-ink-muted">
                Both actions are logged with your name, reason and the brief hash #{brief.hash}. Recording the decision is{' '}
                {phaseNote.toLowerCase()}; nothing is saved yet.
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-1 rounded-lg border border-ink px-3 py-2.5">
              <span className="text-[11px] font-semibold tracking-[0.06em]">DECISION · LOCKED</span>
              <span className="text-sm"><b className="font-semibold">{brief.human.by}</b> · {brief.human.when}</span>
              <span className="text-[13px] text-slate-700">"{brief.human.reason}"</span>
              <span className="font-mono text-xs text-ink-muted">brief #{brief.hash}</span>
            </div>
          )}

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-slate-200 pt-3 text-[13px]">
            <dt className="text-ink-muted">Reviewers</dt>
            <dd>{brief.reviewers}</dd>
            <dt className="text-ink-muted">Facts</dt>
            <dd className="font-mono">{brief.facts}</dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
