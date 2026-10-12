import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Check, Plus } from 'lucide-react';
import { CountUp, Reveal } from '../components/motion/Motion';
import { cn } from '../lib/cn';
import { ArrowLink, Eyebrow, NoticePill, SectionTitle, container } from './public/parts';

/*
 * Public home page, built from design frame 1a (desktop) and 1b (mobile hero and pricing).
 * Honesty: the numbers band shows targets, not results; plan prices are marked "Example pricing";
 * the agent activity panel is an illustrated example, not customer data.
 */

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Hero animation: cards appear one by one (0..3), then all stay visible for a beat (4), then restart. */
function useHeroStep() {
  const [step, setStep] = useState(() => (reducedMotion() ? 3 : 0));
  useEffect(() => {
    if (reducedMotion()) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % 5), 2600);
    return () => window.clearInterval(id);
  }, []);
  return step;
}

const mobileSteps = [
  { agent: 'Interview Agent', state: 'asking a follow-up', text: '"What happens at 400 requests a second?"', live: true },
  { agent: 'Coding Agent', state: 'step 3 approved', text: 'await using var conn = _factory.Create();', live: true },
  { agent: 'Hiring Assistant', state: 'Decision Brief drafted', text: 'Strength: found the leaked connection · T41 · 00:16:02', live: false },
  { agent: 'Human decision', state: 'pending', text: 'Waiting for Jon Ellis to confirm or override.', live: false },
];

const steps = [
  ['Role Blueprint', 'Paste a job description. An agent drafts the skills, scenario and rubric. You accept or reject each suggestion.'],
  ['Supervised coding', 'The candidate fixes a real incident with a coding agent. The agent proposes; nothing changes until the candidate approves.'],
  ['Evidence trail', 'Code, test runs and interview answers are linked to rubric anchors, so each score shows where it came from.'],
  ['You decide', 'Confirm or override the AI suggestion. Either way, you write a short reason that stays on record.'],
] as const;

const differences: { icon: string; title: string; body: ReactNode }[] = [
  { icon: '{ }', title: 'Candidate-supervised AI coding', body: 'Engineers work with AI every day. Here, the candidate directs the agent, approves or rejects each step, and is assessed on that judgement.' },
  { icon: '§', title: 'Evidence-first Decision Brief', body: <>Every line cites a test, a diff or a transcript moment. Where there is no evidence, the brief says <b className="font-semibold text-ink">NOT ASSESSED</b> instead of guessing.</> },
  { icon: '◎', title: 'Integrity without punishment', body: 'If a candidate steps away, the Integrity Agent pauses the test and waits. It summarises events for a person to review. It never fails anyone.' },
];

const candidatePoints = [
  ['No passwords', 'Sign in with a one-time email code.'],
  ['Type instead of speak', 'Answer any question in writing. Captions are on by default.'],
  ['Camera optional', 'Say no and carry on. Video is never recorded.'],
  ['See and correct your transcript', 'Fix anything the AI misheard.'],
  ['Ask us to delete your data', "One request from your privacy page. We confirm when it's done."],
] as const;

const securityPoints = [
  ['Tenant isolation', "Each company's data is kept separate from every other workspace."],
  ['Local AI models', 'Models run on our own servers. Candidate data is not used for training by default.'],
  ['Audit log', 'Every view, score and decision is recorded with who and when.'],
  ['Export and deletion', 'Export your workspace data or delete it, on request or on a schedule.'],
] as const;

// Example plan figures from the approved design. Shown with an "Example pricing" label: prices are not final.
const plans = [
  { name: 'Starter', seats: 5, monthly: 199, credits: 10, extra: 'Email support', tag: '', highlight: false },
  { name: 'Team', seats: 20, monthly: 599, credits: 40, extra: 'Guest reviewer links', tag: 'Most teams', highlight: true },
  { name: 'Scale', seats: 50, monthly: 1290, credits: 100, extra: 'Pilot onboarding call', tag: '', highlight: false },
];

const faq = [
  { q: 'Does the AI decide who gets hired?', a: 'No. Agents run the assessment and suggest a rating. A named person on your team confirms or overrides every decision and records a reason.' },
  { q: 'What happens if a candidate turns the camera off?', a: 'Nothing bad. The camera is optional. If it is on and the candidate steps away, the test pauses and resumes when they return. Pauses never fail anyone.' },
  { q: 'When is an assessment credit used?', a: 'Only when a candidate starts. If our platform fails during a session, the candidate gets a free retake on the same credit.' },
  { q: 'Do evaluators need a paid seat?', a: 'No. People who only review and confirm scores are always free.' },
  { q: 'Is candidate data used to train your models?', a: 'Not by default. Models run on our own servers, and training on customer data is off unless you choose otherwise in writing.' },
];

const primaryBtn =
  'inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet font-semibold text-white shadow-[0_8px_24px_rgba(79,70,229,.3)] transition hover:brightness-110 active:scale-[.98]';
const secondaryBtn =
  'inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-surface font-semibold text-indigo-800';

export function Landing() {
  const step = useHeroStep();
  const [annual, setAnnual] = useState(false);
  const mob = mobileSteps[Math.min(step, 3)]!;
  const shown = (i: number) => step >= i;

  return (
    <>
      {/* Hero */}
      <section
        aria-labelledby="hero-h"
        className="bg-page [background-image:radial-gradient(400px_300px_at_90%_0%,rgba(6,182,212,.12),transparent_60%)] lg:[background-image:radial-gradient(900px_500px_at_85%_20%,rgba(6,182,212,.10),transparent_60%),radial-gradient(700px_500px_at_10%_90%,rgba(124,58,237,.08),transparent_60%)]"
      >
        <div className={cn(container, 'grid items-center gap-8 py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:pb-24 lg:pt-[88px]')}>
          <div className="stagger flex flex-col gap-[18px] lg:gap-6">
            <span className="hidden items-center gap-2 self-start rounded-full border border-indigo-100 bg-surface px-3 py-1.5 text-[13px] font-medium text-indigo-800 sm:inline-flex">
              <span className="size-[7px] rounded-full bg-aqua animate-pulse-ring" aria-hidden />
              AI agents run the technical assessment. People make the decision.
            </span>
            <h1 id="hero-h" className="text-balance text-[36px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[48px] lg:text-[60px] lg:leading-[1.05]">
              Agents run the assessment. Your team makes the call.
            </h1>
            <p className="max-w-[560px] text-pretty text-base leading-relaxed text-slate-700 lg:text-[19px]">
              <span className="sm:hidden">Real coding work, evidence for every score, and a person confirming every decision.</span>
              <span className="hidden sm:inline">
                Candidates do real coding work alongside an AI agent they supervise. Every score links to the code, tests and answers
                behind it, and a person on your team confirms every decision.
              </span>
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/sign-up" className={cn(primaryBtn, 'h-[50px] px-[26px] text-base lg:h-[52px]')}>Start free</Link>
              <button
                type="button"
                disabled
                title="The sample assessment opens soon"
                aria-describedby="sample-note"
                className={cn(secondaryBtn, 'h-[50px] cursor-not-allowed px-[22px] text-[15px] opacity-70 lg:h-[52px] lg:text-base')}
              >
                Try a 10-minute sample assessment
              </button>
            </div>
            <p className="text-sm text-ink-muted">
              No credit card. Your first workspace is free to set up.{' '}
              <span id="sample-note">The sample assessment opens soon.</span>
            </p>
          </div>

          {/* Desktop: four example cards build up in turn. */}
          <div role="img" aria-label="Agent activity, example: Interview Agent asks a follow-up, Coding Agent's step is approved by the candidate, Hiring Assistant drafts a Decision Brief, and the human decision is pending." className="hidden flex-col gap-3 lg:flex">
            <div className="flex items-center justify-between px-1 text-[13px] text-ink-muted">
              <span className="text-[11px] font-semibold tracking-[0.06em]">AGENT ACTIVITY · EXAMPLE</span>
              <span className="whitespace-nowrap">Candidate C‑20481 · Senior .NET</span>
            </div>
            <HeroCard visible={shown(0)}>
              <AgentLine dot="live" agent="Interview Agent" activity="asking a follow-up" />
              <p className="text-[15px] leading-normal">"You added a connection pool limit. What happens at 400 requests a second?"</p>
            </HeroCard>
            <HeroCard visible={shown(1)} className="gap-2.5">
              <AgentLine dot="live" agent="Coding Agent" activity="proposed step 3" />
              <code className="block rounded-lg bg-emerald-50 px-2.5 py-2 font-mono text-[13px] leading-5 text-emerald-800">+ await using var conn = _factory.Create();</code>
              <span className="inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <Check size={12} aria-hidden /> Approved by candidate
              </span>
            </HeroCard>
            <HeroCard visible={shown(2)}>
              <AgentLine dot="done" agent="Hiring Assistant" activity="Decision Brief drafted" />
              <p className="text-[15px] leading-normal">
                Strength: found the leaked connection under load <Cite>T41</Cite> <Cite>00:16:02</Cite>
              </p>
              <span className="text-[13px] text-slate-700">AI suggests: Advance · 3.2 ±0.4</span>
            </HeroCard>
            <article
              className={cn(
                'flex items-center gap-2.5 rounded-[14px] border border-slate-300 bg-surface p-6 transition duration-500',
                shown(3) ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
              )}
            >
              <svg width="14" height="14" viewBox="0 0 10 10" aria-hidden>
                <circle cx="5" cy="3" r="2.2" fill="#334155" />
                <path d="M1 10c0-2.4 1.8-4 4-4s4 1.6 4 4z" fill="#334155" />
              </svg>
              <b className="text-[15px] font-semibold">Human decision: pending</b>
              <span className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-amber-800">
                <span className="size-[7px] rounded-full bg-waiting animate-breathe" aria-hidden />
                Waiting for Jon Ellis
              </span>
            </article>
          </div>

          {/* Phone and tablet: one card that steps through the same story. */}
          <article
            role="img"
            aria-label="Agent activity, example"
            className="ai-border flex min-h-[84px] flex-col gap-1.5 rounded-[14px] p-6 lg:hidden"
          >
            <AgentLine dot={mob.live ? 'live' : 'done'} agent={mob.agent} activity={mob.state} />
            <p key={step} className="animate-fade-up text-sm leading-normal">{mob.text}</p>
          </article>
        </div>
      </section>

      {/* Targets band */}
      <section aria-label="What we aim for" className={cn(container, 'pb-14 lg:pb-[88px]')}>
        <Reveal className="grid rounded-[16px] bg-surface shadow-[var(--shadow-card)] md:grid-cols-3">
          <Target value={<CountUp to={100} suffix="%" duration={1600} />} title="Every score cites its evidence" note="Target" />
          <Target value="0" title="Auto-rejections" note="Target · a person decides every outcome" />
          <Target value="0 min" title="Camera optional, never recorded" note="Target · video is checked live, then discarded" last />
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-h" className="scroll-mt-20 bg-surface py-14 lg:py-[88px]">
        <div className={container}>
          <Reveal className="mb-10 flex max-w-[720px] flex-col gap-3 lg:mb-12">
            <Eyebrow>How it works</Eyebrow>
            <SectionTitle id="how-h">From job description to a confirmed decision in four steps</SectionTitle>
          </Reveal>
          <div className="relative">
            <span aria-hidden className="absolute inset-x-7 top-[27px] hidden h-0.5 bg-indigo-100 md:block" />
            <Reveal className="absolute inset-x-7 top-[27px] hidden h-0.5 md:block">
              <div className="h-full">
                <span aria-hidden className="draw-x block h-full bg-gradient-to-r from-primary to-aqua" />
              </div>
            </Reveal>
            <Reveal as="ol" className="relative grid gap-8 sm:grid-cols-2 md:grid-cols-4">
              {steps.map(([title, body], i) => {
                const last = i === steps.length - 1;
                return (
                  <li key={title} className="flex flex-col gap-3.5">
                    <span
                      className={cn(
                        'grid size-14 place-items-center rounded-[16px] font-display text-lg font-bold shadow-[0_0_0_6px_#fff]',
                        last ? 'border-2 border-primary bg-surface text-indigo-800' : 'bg-gradient-to-br from-primary to-violet text-white',
                      )}
                    >
                      {i + 1}
                    </span>
                    <h3 className="text-[19px] font-semibold">{title}</h3>
                    <p className="text-[15px] leading-relaxed text-slate-700">{body}</p>
                  </li>
                );
              })}
            </Reveal>
          </div>
          <div className="mt-10">
            <ArrowLink to="/how-our-ai-works">What each agent does, and what it never does</ArrowLink>
          </div>
        </div>
      </section>

      {/* What makes it different */}
      <section aria-labelledby="diff-h" className={cn(container, 'py-14 lg:py-[88px]')}>
        <Reveal className="mb-10 flex max-w-[720px] flex-col gap-3">
          <Eyebrow>What makes it different</Eyebrow>
          <SectionTitle id="diff-h">Built so the AI does the work and people keep the judgement</SectionTitle>
        </Reveal>
        <Reveal className="grid gap-6 md:grid-cols-3">
          {differences.map((d) => (
            <article key={d.title} className="ai-border flex flex-col gap-3.5 rounded-[16px] p-6 transition-shadow hover:shadow-[0_14px_32px_rgba(79,70,229,.14)]">
              <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-indigo-50 font-display text-lg font-bold text-primary">{d.icon}</span>
              <h3 className="text-[21px] font-semibold">{d.title}</h3>
              <p className="text-[15px] leading-relaxed text-slate-700">{d.body}</p>
            </article>
          ))}
        </Reveal>
      </section>

      {/* For candidates */}
      <section id="for-candidates" aria-labelledby="cand-h" className="scroll-mt-20 bg-surface py-14 lg:py-[88px]">
        <div className={cn(container, 'grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16')}>
          <Reveal className="flex flex-col gap-4">
            <Eyebrow>For candidates</Eyebrow>
            <SectionTitle id="cand-h">A fair test should feel like a good workday</SectionTitle>
            <p className="text-[17px] leading-relaxed text-slate-700">
              We tell candidates what will happen, let them work the way they work best, and give them control of their data.
            </p>
            <ArrowLink to="/for-candidates">What to expect before your assessment</ArrowLink>
          </Reveal>
          <Reveal as="ul" className="grid gap-3.5 sm:grid-cols-2">
            {candidatePoints.map(([title, body], i) => (
              <li key={title} className={cn('flex flex-col gap-1 rounded-[14px] bg-page px-5 py-[18px]', i === candidatePoints.length - 1 && 'sm:col-span-2')}>
                <b className="text-base font-semibold">{title}</b>
                <span className="text-sm leading-normal text-slate-700">{body}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="price-h" className={cn(container, 'scroll-mt-20 py-10 lg:py-[88px]')}>
        <Reveal className="mb-6 flex flex-col gap-4 lg:mb-9 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
          <div className="flex max-w-[640px] flex-col gap-3">
            <Eyebrow className="hidden sm:block">Pricing</Eyebrow>
            <SectionTitle id="price-h" className="text-[26px] sm:text-[40px]">
              <span className="sm:hidden">Pricing</span>
              <span className="hidden sm:inline">Pay for your team and for assessments that start</span>
            </SectionTitle>
          </div>
          <div role="radiogroup" aria-label="Billing period" className="grid grid-cols-2 rounded-xl border border-indigo-100 bg-surface p-1 sm:flex">
            <PeriodButton checked={!annual} onClick={() => setAnnual(false)}>Monthly</PeriodButton>
            <PeriodButton checked={annual} onClick={() => setAnnual(true)}>
              Annual<span className="hidden sm:inline"> · 2 months free</span>
            </PeriodButton>
          </div>
        </Reveal>
        <Reveal className="grid items-stretch gap-4 md:grid-cols-3 md:gap-6">
          {plans.map((p) => {
            const price = '$' + Math.round(annual ? (p.monthly * 10) / 12 : p.monthly).toLocaleString('en-US');
            return (
              <article
                key={p.name}
                className={cn(
                  'flex flex-col gap-2.5 rounded-[16px] bg-surface p-6 shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgba(15,23,42,.08),0_18px_40px_rgba(79,70,229,.16)] md:gap-4',
                  p.highlight ? 'border-2 border-primary' : 'border border-[#E5E7F2]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold md:text-xl">{p.name}</h3>
                  {p.tag && <span className="hidden text-xs font-semibold text-indigo-800 md:inline">{p.tag}</span>}
                  <NoticePill className="md:hidden">Example pricing</NoticePill>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-[30px] font-bold tracking-[-0.02em] md:text-[40px]">{price}</span>
                  <span className="text-sm text-ink-muted">/ month</span>
                </div>
                <NoticePill className="hidden md:inline-flex">Example pricing</NoticePill>
                <p className="text-sm text-slate-700 md:hidden">
                  {p.seats} seats · extra seat $8.99 · evaluators free · {p.credits} credits / month
                </p>
                <ul className="hidden flex-col gap-2.5 text-[15px] text-slate-700 md:flex">
                  <PlanLine><b className="font-semibold text-ink">{p.seats} team seats</b> included</PlanLine>
                  <PlanLine>Extra seat $8.99 / month</PlanLine>
                  <PlanLine>Evaluators always free</PlanLine>
                  <PlanLine>{p.credits} assessment credits / month</PlanLine>
                  <PlanLine>{p.extra}</PlanLine>
                </ul>
                <Link
                  to="/sign-up"
                  className={cn(
                    'mt-auto flex h-[46px] items-center justify-center rounded-[10px] border border-primary text-[15px] font-semibold transition',
                    p.highlight ? 'bg-gradient-to-br from-primary to-violet text-white hover:brightness-110' : 'bg-surface text-indigo-800 hover:bg-indigo-50',
                  )}
                >
                  {p.highlight ? 'Start free' : `Choose ${p.name}`}
                </Link>
              </article>
            );
          })}
        </Reveal>
        <p className="mt-4 text-[13px] leading-relaxed text-slate-700 md:mt-6 md:text-sm">
          A credit is used only when a candidate starts. If our platform fails during a session, the candidate gets a free retake on the
          same credit. Plan prices are examples and are being finalised.
        </p>
      </section>

      {/* Security and privacy */}
      <section id="security" aria-labelledby="sec-h" className="scroll-mt-20 bg-surface py-14 lg:py-[88px]">
        <div className={cn(container, 'grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16')}>
          <Reveal className="flex flex-col gap-4">
            <Eyebrow>Security and privacy</Eyebrow>
            <SectionTitle id="sec-h">Candidate data stays where it belongs</SectionTitle>
            <p className="text-base leading-relaxed text-slate-700">We don't display certification badges. Security details on request.</p>
            <ArrowLink to="/security">Read the security and privacy page</ArrowLink>
          </Reveal>
          <Reveal as="ul" className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {securityPoints.map(([title, body]) => (
              <li key={title} className="flex flex-col gap-1 border-t-2 border-indigo-100 pt-4">
                <b className="text-base font-semibold">{title}</b>
                <span className="text-sm leading-[1.55] text-slate-700">{body}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Questions */}
      <section aria-labelledby="faq-h" className={cn(container, 'grid gap-8 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16 lg:py-[88px]')}>
        <SectionTitle id="faq-h">Questions</SectionTitle>
        <Reveal className="flex flex-col gap-2.5">
          {faq.map((f) => (
            <details key={f.q} className="group rounded-xl border border-[#E5E7F2] bg-surface px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[18px] text-base font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus size={20} aria-hidden className="shrink-0 text-primary transition-transform group-open:rotate-45" />
              </summary>
              <p className="mb-[18px] text-[15px] leading-relaxed text-slate-700">{f.a}</p>
            </details>
          ))}
        </Reveal>
      </section>

      {/* Closing call to action */}
      <div className={cn(container, 'pb-14 lg:pb-[88px]')}>
        <section
          aria-labelledby="cta-h"
          className="flex flex-col gap-6 rounded-[24px] bg-[linear-gradient(120deg,#1E1B4B_0%,#4F46E5_55%,#0E7490_100%)] px-6 py-10 text-white sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-16 lg:py-14"
        >
          <div className="flex max-w-[640px] flex-col gap-2.5">
            <h2 id="cta-h" className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] lg:text-[36px]">
              Let the agents run the assessment. Keep the decision.
            </h2>
            <p className="text-[17px] leading-[1.55] text-indigo-100">Set up a workspace in minutes, or ask us for a guided pilot.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/sign-up" className="inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-xl bg-white px-6 text-base font-semibold text-indigo-800 transition hover:bg-indigo-50">
              Start free
            </Link>
            <Link to="/request-pilot" className="inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-xl border border-white/60 px-[22px] text-base font-semibold text-white transition hover:bg-white/10">
              Request a pilot
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

function HeroCard({ visible, className, children }: { visible: boolean; className?: string; children: ReactNode }) {
  return (
    <article
      className={cn(
        'ai-border flex flex-col gap-2 rounded-[14px] p-6 shadow-[0_8px_24px_rgba(79,70,229,.08)] transition duration-500 hover:-translate-y-0.5 hover:shadow-[0_0_0_3px_rgba(124,58,237,.14),0_14px_32px_rgba(79,70,229,.16)]',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
        className,
      )}
    >
      {children}
    </article>
  );
}

function AgentLine({ dot, agent, activity }: { dot: 'live' | 'done'; agent: string; activity: string }) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dot === 'live' ? 'bg-aqua animate-pulse-ring' : 'bg-done')} />
      <b className="font-semibold">{agent}</b>
      <span className="text-ink-muted">{activity}</span>
    </div>
  );
}

function Cite({ children }: { children: ReactNode }) {
  return <span className="rounded bg-indigo-50 px-1.5 py-px font-mono text-[11px] font-semibold text-indigo-800">{children}</span>;
}

function Target({ value, title, note, last }: { value: ReactNode; title: string; note: string; last?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1.5 px-8 py-7', !last && 'border-b border-[#EEF0F6] md:border-b-0 md:border-r')}>
      <span className="font-display text-[44px] font-bold leading-tight tracking-[-0.02em] text-indigo-800">{value}</span>
      <span className="text-base font-semibold">{title}</span>
      <span className="text-[13px] text-ink-muted">{note}</span>
    </div>
  );
}

function PeriodButton({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className={cn(
        'h-11 whitespace-nowrap rounded-[9px] px-[18px] text-sm font-semibold transition active:scale-[.97] sm:h-[38px]',
        checked ? 'bg-primary text-white' : 'bg-transparent text-slate-700 hover:bg-indigo-50',
      )}
    >
      {children}
    </button>
  );
}

function PlanLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Check size={16} aria-hidden className="mt-1 shrink-0 text-primary" />
      <span>{children}</span>
    </li>
  );
}
