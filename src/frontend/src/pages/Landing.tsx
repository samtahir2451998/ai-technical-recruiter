import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Code2, FileSearch, ShieldCheck } from 'lucide-react';
import { CountUp, Marquee, Reveal } from '../components/motion/Motion';
import { AgentChip, type AgentState } from '../components/ui/AgentChip';
import { Card } from '../components/ui/Card';
import { cn } from '../lib/cn';

const heroCards: { agent: string; activity: string; state: AgentState; text: string }[] = [
  { agent: 'Interview Agent', activity: 'asking a follow-up', state: 'working', text: '"You added a connection pool limit. What happens at 400 requests a second?"' },
  { agent: 'Coding Agent', activity: 'waiting for approval', state: 'waiting', text: 'Step 3: dispose the connection in GetByIdAsync. The candidate approves or rejects.' },
  { agent: 'Hiring Assistant', activity: 'Decision Brief drafted', state: 'done', text: 'Every line cites a test, a diff or a transcript moment. A person decides.' },
];

// Example agent events for the ticker (illustrative, not customer data).
const ticker: { agent: string; activity: string; state: AgentState }[] = [
  { agent: 'Blueprint Agent', activity: 'drafted 6 skills from a job description', state: 'done' },
  { agent: 'Interview Agent', activity: 'asked about connection pooling', state: 'working' },
  { agent: 'Coding Agent', activity: 'proposed step 3, waiting for approval', state: 'waiting' },
  { agent: 'Evidence Agent', activity: 'linked 14 evidence items to the rubric', state: 'done' },
  { agent: 'Integrity Agent', activity: 'paused, waiting for the candidate to return', state: 'waiting' },
  { agent: 'Hiring Assistant', activity: 'drafted a Decision Brief with citations', state: 'done' },
  { agent: 'Reminder Agent', activity: 'reminded a reviewer, day 2', state: 'working' },
];

const steps = [
  ['Role Blueprint', 'Paste a job description. An agent drafts the skills, scenario and rubric. You accept or reject each suggestion.'],
  ['Supervised coding', 'The candidate fixes a real incident with a coding agent. Nothing changes until the candidate approves.'],
  ['Evidence trail', 'Code, test runs and interview answers link to rubric anchors, so each score shows where it came from.'],
  ['You decide', 'Confirm or override the AI suggestion. Either way, you write a short reason that stays on record.'],
] as const;

export function Landing() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setActive((i) => (i + 1) % heroCards.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="blob left-[-80px] top-[40%] size-80 bg-violet/30" aria-hidden />
        <div className="blob right-[5%] top-[-60px] size-96 bg-aqua/30 [animation-delay:-5s]" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
          <div className="stagger">
            <h1 className="text-5xl font-extrabold leading-[1.05] md:text-6xl">
              Agents run the assessment. <span className="text-shimmer">Your team makes the call.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">
              Candidates do real coding work alongside an AI agent they supervise. Every score links to the code, tests and
              answers behind it, and a person on your team confirms every decision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/request-pilot" className="inline-flex h-11 items-center rounded-lg bg-gradient-to-r from-primary to-violet px-5 font-semibold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:brightness-110">
                Request a pilot
              </Link>
              <Link to="/how-our-ai-works" className="inline-flex h-11 items-center rounded-lg border border-line bg-surface px-5 font-semibold transition hover:-translate-y-0.5 hover:bg-page">
                How our AI works
              </Link>
            </div>
          </div>
          <div className="space-y-3" aria-live="polite">
            <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">Agent activity · example</p>
            {heroCards.map((c, i) => (
              <div
                key={c.agent}
                className={cn(
                  'ai-border rounded-[var(--radius-card)] p-5 transition-all duration-700 ease-out',
                  i === active
                    ? 'translate-x-0 scale-100 opacity-100 shadow-[var(--shadow-card-hover)]'
                    : 'translate-x-4 scale-[0.97] opacity-45 shadow-[var(--shadow-card)]',
                )}
              >
                <AgentChip agent={c.agent} activity={c.activity} state={i === active ? c.state : 'done'} />
                <p className="mt-3 text-sm">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="border-y border-line bg-surface py-4">
        <Marquee>
          {ticker.map((t) => (
            <AgentChip key={t.agent} agent={t.agent} activity={t.activity} state={t.state} />
          ))}
        </Marquee>
      </div>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <Reveal className="grid gap-6 md:grid-cols-3">
          <Proof value={<CountUp to={100} suffix="%" />} title="Every score cites its evidence" note="Target" />
          <Proof value={<CountUp to={0} />} title="Auto-rejections" note="Target · a person decides every outcome" />
          <Proof value="Optional" title="Camera, never recorded" note="Presence check only · saying no is allowed" />
        </Reveal>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <p className="font-mono text-xs uppercase tracking-wider text-primary">How it works</p>
        <h2 className="mt-2 max-w-2xl text-4xl font-bold">From job description to a confirmed decision in four steps</h2>
        <Reveal as="ol" className="relative mt-12 grid gap-8 md:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative">
              {i < steps.length - 1 && (
                <span className="draw-x absolute left-14 right-[-2rem] top-6 hidden h-0.5 bg-gradient-to-r from-primary to-aqua md:block" aria-hidden />
              )}
              <span className="pop relative grid size-12 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet font-display font-bold text-white shadow-lg shadow-primary/25">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{body}</p>
            </li>
          ))}
        </Reveal>
      </section>

      <section className="bg-surface">
        <Reveal className="mx-auto grid max-w-7xl gap-6 px-6 py-20 md:grid-cols-3">
          <Card ai title="Candidate-supervised AI coding" icon={Code2}>
            <p className="text-sm text-ink-muted">The candidate directs the agent, approves or rejects each step, and is assessed on that judgement.</p>
          </Card>
          <Card ai title="Evidence-first Decision Brief" icon={FileSearch}>
            <p className="text-sm text-ink-muted">Every line cites its evidence. Where there is none, the brief says NOT ASSESSED instead of guessing.</p>
          </Card>
          <Card ai title="Integrity without punishment" icon={ShieldCheck}>
            <p className="text-sm text-ink-muted">If a candidate steps away, the Integrity Agent pauses and waits. It never fails anyone.</p>
          </Card>
        </Reveal>
      </section>

      <section id="pricing" className="mx-auto max-w-7xl px-6 py-20">
        <Reveal>
          <h2 className="text-3xl font-bold">Pricing</h2>
          <p className="mt-3 max-w-2xl text-ink-muted">
            Plans include 5, 20 or 50 team seats. Extra seats cost $8.99 a month and evaluators are always free. Assessment credits
            are used only when a candidate starts, and you get a free retake if our platform fails. Plan prices are being finalised.
          </p>
        </Reveal>
      </section>
    </>
  );
}

function Proof({ value, title, note }: { value: ReactNode; title: string; note: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]">
      <p className="font-display text-4xl font-extrabold text-primary">{value}</p>
      <p className="mt-2 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-ink-muted">{note}</p>
    </div>
  );
}
