import { Reveal } from '../../components/motion/Motion';
import { cn } from '../../lib/cn';
import { ArrowLink, CardTitle, PublicCard, PublicHero, container } from './parts';

/** Design frame 1d: for candidates, before your assessment. */

const stages = [
  ['8 MIN', 'Getting set up', 'Notice, camera choice, device check, practice.'],
  ['STAGE 1 · 10 MIN', 'Introduction', 'An AI interviewer asks about your experience.'],
  ['STAGE 2 · 45 MIN', 'Coding task', 'Fix a real bug. A coding agent can help; you approve its steps.'],
  ['STAGE 3 · 15 MIN', 'Explain your code', 'Questions about the changes you made.'],
] as const;

export function ForCandidates() {
  return (
    <div className={cn(container, 'grid items-stretch gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12 lg:pb-[88px] lg:pt-[72px]')}>
      <div className="flex min-w-0 flex-col gap-10">
        <PublicHero
          eyebrow="For candidates"
          title="Before your assessment"
          intro="Here is what will happen, what you need, and how to get help. You can take breaks between stages."
          className="max-w-none [&>p:last-child]:max-w-[680px]"
        />

        <section aria-labelledby="exp-h" className="flex flex-col gap-4">
          <h2 id="exp-h" className="font-display text-2xl font-semibold">What to expect · about 78 minutes</h2>
          <Reveal as="ol" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stages.map(([time, title, body]) => (
              <li key={title} className="flex flex-col gap-1.5 rounded-[14px] border border-[#E5E7F2] bg-surface p-6">
                <span className="font-mono text-xs font-semibold text-primary">{time}</span>
                <b className="text-base font-semibold">{title}</b>
                <span className="text-sm leading-normal text-slate-700">{body}</span>
              </li>
            ))}
          </Reveal>
        </section>

        <Reveal className="grid gap-5 md:grid-cols-2">
          <PublicCard className="gap-2.5">
            <CardTitle className="text-[19px]">What you need</CardTitle>
            <ul className="list-disc pl-[18px] text-[15px] leading-[1.7] text-slate-700">
              <li>A desktop or laptop for the coding stages</li>
              <li>A phone is fine for invitations, status and privacy</li>
              <li>A microphone, or type your answers instead</li>
              <li>A stable connection</li>
            </ul>
          </PublicCard>
          <PublicCard className="gap-2.5">
            <CardTitle className="text-[19px]">Camera is optional</CardTitle>
            <p className="text-[15px] leading-relaxed text-slate-700">
              We ask once. If you say yes, the camera only checks that someone is at the screen. Video is never recorded or shown to
              reviewers. Saying no doesn't change your scores.
            </p>
          </PublicCard>
          <PublicCard className="gap-2.5">
            <CardTitle className="text-[19px]">Accommodations</CardTitle>
            <p className="text-[15px] leading-relaxed text-slate-700">
              Ask for extra time, typed answers or captions from your invitation page before you start. You don't need to explain why.
            </p>
            <ArrowLink to="/candidate/invitations">Request an accommodation</ArrowLink>
          </PublicCard>
          <PublicCard className="gap-2.5">
            <CardTitle className="text-[19px]">Your data rights</CardTitle>
            <p className="text-[15px] leading-relaxed text-slate-700">
              See everything we hold, correct your transcript, and ask us to delete your data at any time.
            </p>
            <ArrowLink to="/legal#candidate-privacy">Candidate privacy notice</ArrowLink>
          </PublicCard>
        </Reveal>
      </div>

      <Reveal as="div" className="flex flex-col gap-4">
        <PublicCard tone="dark" className="gap-3">
          <CardTitle className="text-[19px] text-white">Try the practice task</CardTitle>
          <p className="text-[15px] leading-relaxed">Five minutes with the editor and the coding agent. It doesn't count.</p>
          <button
            type="button"
            disabled
            title="The practice task opens soon"
            aria-describedby="practice-note"
            className="flex h-[46px] cursor-not-allowed items-center justify-center rounded-[10px] bg-white text-[15px] font-semibold text-indigo-800 opacity-75"
          >
            Open practice task
          </button>
          <p id="practice-note" className="text-sm text-indigo-200">The practice task opens soon.</p>
        </PublicCard>
        <PublicCard tone="line">
          <CardTitle className="text-[19px]">Need help?</CardTitle>
          <p className="text-[15px] leading-relaxed text-slate-700">
            Use "Help" at the top of any assessment screen, or email{' '}
            <a href="mailto:help@example.com" className="text-cyan-700 underline hover:text-cyan-800">help@example.com</a>{' '}
            (placeholder address). If something breaks on our side, you get a free retake.
          </p>
        </PublicCard>
      </Reveal>
    </div>
  );
}
