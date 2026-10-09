import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Code2, FileSearch, ShieldCheck } from 'lucide-react';
import { AgentChip, type AgentState } from '../components/ui/AgentChip';
import { Card } from '../components/ui/Card';

const heroCards: { agent: string; activity: string; state: AgentState; text: string }[] = [
  { agent: 'Interview Agent', activity: 'asking a follow-up', state: 'working', text: '"You added a connection pool limit. What happens at 400 requests a second?"' },
  { agent: 'Coding Agent', activity: 'waiting for approval', state: 'waiting', text: 'Step 3: dispose the connection in GetByIdAsync. The candidate approves or rejects.' },
  { agent: 'Hiring Assistant', activity: 'Decision Brief drafted', state: 'done', text: 'Every line cites a test, a diff or a transcript moment. A person decides.' },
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
    const id = window.setInterval(() => setActive((i) => (i + 1) % heroCards.length), 3500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <section className="bg-[radial-gradient(60%_80%_at_80%_20%,rgb(6_182_212/0.12),transparent),radial-gradient(50%_60%_at_10%_80%,rgb(124_58_237/0.10),transparent)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
          <div className="stagger">
            <h1 className="text-5xl font-extrabold leading-[1.05] md:text-6xl">
              Agents run the assessment. Your team makes the call.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">
              Candidates do real coding work alongside an AI agent they supervise. Every score links to the code, tests and
              answers behind it, and a person on your team confirms every decision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/request-pilot" className="inline-flex h-11 items-center rounded-lg bg-gradient-to-r from-primary to-violet px-5 font-semibold text-white shadow-sm hover:brightness-110">
                Request a pilot
              </Link>
              <Link to="/how-our-ai-works" className="inline-flex h-11 items-center rounded-lg border border-line bg-surface px-5 font-semibold hover:bg-page">
                How our AI works
              </Link>
            </div>
          </div>
          <div className="space-y-3" aria-live="polite">
            <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">Agent activity · example</p>
            {heroCards.map((c, i) => (
              <div
                key={c.agent}
                className={`ai-border rounded-[var(--radius-card)] p-5 shadow-[var(--shadow-card)] transition duration-500 ${i === active ? 'opacity-100' : 'opacity-40'}`}
              >
                <AgentChip agent={c.agent} activity={c.activity} state={c.state} />
                <p className="mt-3 text-sm">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <p className="font-mono text-xs uppercase tracking-wider text-primary">How it works</p>
        <h2 className="mt-2 max-w-2xl text-4xl font-bold">From job description to a confirmed decision in four steps</h2>
        <ol className="stagger mt-10 grid gap-6 md:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title}>
              <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet font-display font-bold text-white">{i + 1}</span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-surface">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-20 md:grid-cols-3">
          <Card ai title="Candidate-supervised AI coding" icon={Code2}>
            <p className="text-sm text-ink-muted">The candidate directs the agent, approves or rejects each step, and is assessed on that judgement.</p>
          </Card>
          <Card ai title="Evidence-first Decision Brief" icon={FileSearch}>
            <p className="text-sm text-ink-muted">Every line cites its evidence. Where there is none, the brief says NOT ASSESSED instead of guessing.</p>
          </Card>
          <Card ai title="Integrity without punishment" icon={ShieldCheck}>
            <p className="text-sm text-ink-muted">If a candidate steps away, the Integrity Agent pauses and waits. It never fails anyone.</p>
          </Card>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-7xl px-6 py-20">
        <h2 className="text-3xl font-bold">Pricing</h2>
        <p className="mt-3 max-w-2xl text-ink-muted">
          Plans include 5, 20 or 50 team seats. Extra seats cost $8.99 a month and evaluators are always free. Assessment credits
          are used only when a candidate starts, and you get a free retake if our platform fails. Plan prices are being finalised.
        </p>
      </section>
    </>
  );
}
