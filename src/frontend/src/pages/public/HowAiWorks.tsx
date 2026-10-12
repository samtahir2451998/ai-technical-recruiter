import { Reveal } from '../../components/motion/Motion';
import { cn } from '../../lib/cn';
import { ArrowLink, CardTitle, PublicCard, PublicHero, container } from './parts';

/** Design frame 1c: what each agent does, and what it never does. */

const agents = [
  { icon: 'A1', name: 'Blueprint Agent', does: 'Drafts skills, a scenario and a rubric from your job description.', never: 'Publishes anything without your approval.' },
  { icon: 'A2', name: 'Interview Agent', does: 'Asks questions and follow-ups, with captions and typed answers.', never: 'Scores tone, accent or appearance.' },
  { icon: 'A3', name: 'Coding Agent', does: 'Proposes code steps the candidate can approve or reject.', never: 'Changes code without the candidate approving it.' },
  { icon: 'A4', name: 'Integrity Agent', does: 'Pauses the test if no one is present and summarises events.', never: 'Fails, flags or rejects a candidate.' },
  { icon: 'A5', name: 'Hiring Assistant', does: 'Drafts a Decision Brief where every line cites evidence.', never: 'Makes the hiring decision.' },
];

export function HowAiWorks() {
  return (
    <div className={cn(container, 'flex flex-col gap-10 py-12 lg:gap-12 lg:pb-[88px] lg:pt-[72px]')}>
      <PublicHero
        eyebrow="How our AI works"
        title="What each agent does, and what it never does"
        intro="Agents prepare, run and summarise the assessment. A person on the hiring team confirms every decision."
        className="max-w-[760px]"
      />

      <Reveal className="grid gap-5 md:grid-cols-2">
        {agents.map((g) => (
          <article key={g.name} className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-[16px] bg-surface p-6 shadow-[var(--shadow-card)]">
            <span aria-hidden className="row-span-3 grid size-11 place-items-center rounded-xl bg-indigo-50 font-mono text-base font-semibold text-primary">
              {g.icon}
            </span>
            <h2 className="font-display text-[19px] font-semibold">{g.name}</h2>
            <p className="mt-1.5 text-[15px] leading-[1.55]">
              <b className="font-semibold text-emerald-700">Does:</b> {g.does}
            </p>
            <p className="mt-1.5 text-[15px] leading-[1.55]">
              <b className="font-semibold text-rose-700">Never:</b> {g.never}
            </p>
          </article>
        ))}
        <PublicCard as="article" tone="dark" className="gap-2.5 px-[26px]">
          <CardTitle className="text-[19px] text-white">A person confirms every decision</CardTitle>
          <p className="text-[15px] leading-relaxed">
            The AI can suggest a rating and a next step. Only a named person can advance or reject a candidate, and they must give a reason.
          </p>
        </PublicCard>
      </Reveal>

      <Reveal className="grid gap-5 md:grid-cols-3">
        <PublicCard tone="line">
          <CardTitle>Our models, our servers</CardTitle>
          <p className="text-[15px] leading-relaxed text-slate-700">
            Models run on infrastructure we operate. Candidate data is not used to train models by default.
          </p>
        </PublicCard>
        <PublicCard tone="hatched">
          <CardTitle>What "NOT ASSESSED" means</CardTitle>
          <p className="text-[15px] leading-relaxed">
            If the session produced no evidence for a skill, we don't guess a score. The skill is marked NOT ASSESSED and never counts
            against the candidate.
          </p>
        </PublicCard>
        <PublicCard tone="line">
          <CardTitle>Ask for a human review</CardTitle>
          <p className="text-[15px] leading-relaxed text-slate-700">
            Candidates can ask for any score to be reviewed by a person from their status page or by email. We reply within 5 working days.
          </p>
          <ArrowLink to="/candidate/status">How to ask</ArrowLink>
        </PublicCard>
      </Reveal>
    </div>
  );
}
