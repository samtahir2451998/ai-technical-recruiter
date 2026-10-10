import { useNavigate } from 'react-router';
import { useCandidate } from '../../auth/candidateSession';
import { btn, cardCls, DoneDot } from '../../components/auth/bits';
import { Select } from '../../components/ui/Field';
import { AgentChip } from '../../components/ui/AgentChip';
import { SampleBadge } from '../../components/ui/Page';
import { phase, resultsPolicy, soon, statusTimeline, supportTopics } from '../../demo/candidate';
import { cn } from '../../lib/cn';
import { useAssessmentState } from './CandidatePages';

/**
 * A8 Status. The top card is real (the candidate's invitation and assessment state). The review timeline and the
 * results policy are sample until Phase 8 connects review progress; support and feedback forms arrive in Phase 8.
 */
export function CandidateStatus() {
  const { me } = useCandidate();
  const navigate = useNavigate();
  const state = useAssessmentState();
  const later = soon(phase.status);
  const inProgress = state === 'Stage1' || state === 'Stage2' || state === 'Stage3';

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-3">
      <section aria-labelledby="done-h" aria-live="polite" className={cn(cardCls, 'lg:col-span-3')}>
        <div className="flex items-start gap-5">
        {state === 'Completed' ? (
          <DoneDot size={48} />
        ) : (
          <span aria-hidden className={cn('size-12 shrink-0 rounded-full border-[3px]', inProgress ? 'border-primary animate-pulse-ring' : 'border-slate-300')} />
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="done-h" className="m-0 text-2xl font-semibold tracking-[-0.015em]">
            {state === undefined ? 'Checking your assessment…' : state === 'Completed' ? 'Assessment complete' : inProgress ? 'Assessment in progress' : 'Assessment not started yet'}
          </h1>
          <p className="m-0 text-[15px] leading-normal text-slate-700">
            {me.companyName} · {me.roleTitle}
            {inProgress && <> · Stage {state.slice(-1)} of 3</>}
          </p>
          {state !== undefined && state !== 'Completed' && (
            <div className="mt-2">
              <button
                type="button"
                className={cn(btn.primary, 'h-[38px] px-4 text-sm')}
                onClick={() => navigate(me.onboardingComplete ? '/candidate/assessment' : '/candidate/onboarding')}
              >
                {inProgress ? 'Resume my assessment' : me.onboardingComplete ? 'Open my assessment' : 'Read and agree first'}
              </button>
            </div>
          )}
        </div>
        </div>
      </section>

      <section aria-labelledby="next-h" className={cn(cardCls, 'gap-4')}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="next-h" className="m-0 flex-1 text-[17px] font-semibold">What happens next</h2>
          <SampleBadge phase={phase.status} />
        </div>
        <span className="self-start"><AgentChip agent="Hiring Assistant" activity="waiting for a human reviewer" state="waiting" /></span>
        <ol aria-label="Review progress" className="m-0 flex list-none flex-col p-0">
          {statusTimeline.map((s, i) => {
            const last = i === statusTimeline.length - 1;
            return (
              <li key={s.text} aria-current={s.state === 'current' ? 'step' : undefined}
                className={cn('relative grid grid-cols-[28px_minmax(0,1fr)_auto] gap-3.5', !last && 'pb-4')}>
                {!last && (
                  <span aria-hidden className={cn('absolute bottom-0 left-[13px] top-7 w-0.5', s.state === 'done' && i === 0 ? 'bg-primary' : s.state === 'done' ? 'bg-primary/60' : 'bg-slate-200')} />
                )}
                {s.state === 'done' ? (
                  <DoneDot size={28} />
                ) : (
                  <span aria-hidden className={cn('size-7 rounded-full bg-surface', s.state === 'current' ? 'border-2 border-primary animate-pulse-ring' : 'border border-slate-400')} />
                )}
                <span className={cn('pt-1 text-sm', s.state === 'current' && 'font-semibold', s.state === 'todo' && 'text-slate-700')}>
                  {s.text.replace('{company}', me.companyName)}
                  {s.note && <span className="mt-0.5 block text-[13px] font-normal text-slate-700">{s.note}</span>}
                </span>
                <span className={cn('pt-[5px] text-xs text-slate-600', s.state === 'done' && 'font-mono')}>{s.at}</span>
              </li>
            );
          })}
        </ol>
        <div role="note" className="mt-auto rounded-lg bg-slate-100 px-3.5 py-3 text-[13px] leading-normal text-ink">
          <b className="font-semibold">Results policy set by {me.companyName}:</b> {resultsPolicy}
        </div>
      </section>

      <form aria-labelledby="sup-h" className={cn(cardCls, 'gap-3')} onSubmit={(e) => e.preventDefault()}>
        <h2 id="sup-h" className="m-0 text-base font-semibold">Need help?</h2>
        <fieldset disabled title={later} className="m-0 flex flex-1 flex-col gap-3 border-0 p-0">
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-slate-700">
            Topic
            <Select size="sm" className="w-full">{supportTopics.map((t) => <option key={t}>{t}</option>)}</Select>
          </label>
          <label className="flex flex-1 flex-col gap-1.5 text-[13px] font-medium text-slate-700">
            Message
            <textarea rows={2} placeholder="What happened, and roughly when?" className="min-h-[60px] flex-1 resize-none rounded-md border border-slate-300 bg-surface px-3 py-2.5 text-sm font-normal text-ink disabled:cursor-not-allowed disabled:bg-page" />
          </label>
          <button type="submit" className={cn(btn.secondary, 'h-[38px] self-start px-4 text-sm')}>Send support request</button>
        </fieldset>
        <p className="m-0 text-xs text-slate-600">Support requests from this page arrive in {phase.status}. Until then, reply to the invitation email from {me.companyName}.</p>
      </form>

      <form aria-labelledby="fb-h" className={cn(cardCls, 'gap-3')} onSubmit={(e) => e.preventDefault()}>
        <div>
          <h2 id="fb-h" className="m-0 text-base font-semibold">Feedback <span className="text-[13px] font-normal text-slate-600">(optional)</span></h2>
          <p className="mt-1 text-xs text-slate-600">It isn't linked to your scores.</p>
        </div>
        <fieldset disabled title={later} className="m-0 flex flex-1 flex-col gap-3 border-0 p-0">
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2 block p-0 text-[13px] font-medium leading-snug text-slate-700">How fair did the assessment feel?</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="grid h-[38px] cursor-not-allowed place-items-center rounded-md border border-slate-300 font-mono text-sm font-medium text-slate-500">
                  <input type="radio" name="fair" className="sr-only" aria-label={n === 1 ? '1, not fair' : n === 5 ? '5, very fair' : String(n)} />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-1 flex-col gap-1.5 text-[13px] font-medium text-slate-700">
            Anything we should change?
            <textarea rows={2} className="min-h-[60px] flex-1 resize-none rounded-md border border-slate-300 bg-surface px-3 py-2.5 text-sm font-normal text-ink disabled:cursor-not-allowed disabled:bg-page" />
          </label>
          <button type="submit" className={cn(btn.primary, 'mt-auto h-[38px] self-start px-4 text-sm')}>Send feedback</button>
        </fieldset>
        <p className="m-0 text-xs text-slate-600">{later}.</p>
      </form>
    </div>
  );
}
