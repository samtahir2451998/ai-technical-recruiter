import type { FormEvent } from 'react';
import { Reveal } from '../../components/motion/Motion';
import { cn } from '../../lib/cn';
import { CardTitle, PublicCard, PublicHero, container } from './parts';

/**
 * Design frame 1f: request a pilot. There is no backend for pilot requests yet, so the form is shown
 * but cannot be sent. Nothing pretends a request was received.
 */

const nextSteps = [
  ['1', 'Send a request', 'Tell us the role and your hiring timeline.'],
  ['2', '30-minute call', 'We agree the scenario and success measures.'],
  ['3', 'Invite candidates', 'Usually within a week of the call.'],
] as const;

const inputCls =
  'h-11 w-full rounded-[10px] border border-white/25 bg-white/10 px-3 text-[15px] text-white placeholder:text-indigo-200/70 focus:border-aqua focus:outline-none';

export function RequestPilot() {
  const onSubmit = (e: FormEvent) => e.preventDefault();

  return (
    <div className={cn(container, 'grid items-stretch gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-14 lg:pb-[88px] lg:pt-[72px]')}>
      <div className="flex min-w-0 flex-col gap-8">
        <PublicHero
          eyebrow="Request a pilot"
          title="Try it on one real role"
          intro="A pilot runs for four weeks on one open role, with our team on hand."
          className="[&>p:last-child]:max-w-[620px]"
        />

        <Reveal>
          <PublicCard labelledBy="inc-h" className="gap-3">
            <CardTitle id="inc-h" className="text-xl">What a pilot includes</CardTitle>
            <ul className="list-disc pl-[18px] text-base leading-[1.8] text-slate-700">
              <li>A Role Blueprint drafted with you for one role</li>
              <li>Up to 15 candidate assessments</li>
              <li>Seats for your recruiters, evaluators always free</li>
              <li>A review call with Decision Briefs and Signal health</li>
            </ul>
          </PublicCard>
        </Reveal>

        <section aria-labelledby="next-h" className="flex flex-col gap-3.5">
          <h2 id="next-h" className="font-display text-xl font-semibold">Next steps</h2>
          <Reveal as="ol" className="grid gap-3 sm:grid-cols-3">
            {nextSteps.map(([n, title, body]) => (
              <li key={n} className="flex flex-col gap-1.5 rounded-[14px] border border-[#E5E7F2] bg-surface p-6">
                <span className="font-mono text-[13px] font-semibold text-primary">{n}</span>
                <b className="text-base font-semibold">{title}</b>
                <span className="text-sm leading-normal text-slate-700">{body}</span>
              </li>
            ))}
          </Reveal>
        </section>
      </div>

      <aside
        aria-labelledby="contact-h"
        className="flex animate-fade-up flex-col gap-4 rounded-[20px] bg-gradient-to-br from-sidebar to-primary p-6 text-indigo-100 sm:p-8"
      >
        <h2 id="contact-h" className="font-display text-2xl font-semibold text-white">Contact us</h2>
        <p className="text-base leading-relaxed">Tell us about one open role. A person replies within one working day once requests open.</p>
        <form onSubmit={onSubmit} className="flex flex-col gap-3" aria-describedby="pilot-note" noValidate>
          <PilotField id="pilot-name" label="Your name" autoComplete="name" />
          <PilotField id="pilot-email" label="Work email" type="email" autoComplete="email" />
          <PilotField id="pilot-company" label="Company" autoComplete="organization" />
          <PilotField id="pilot-role" label="Role you want to pilot" placeholder="e.g. Senior .NET engineer" />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pilot-timeline" className="text-sm font-medium text-white">Hiring timeline</label>
            <textarea id="pilot-timeline" rows={3} className={cn(inputCls, 'h-auto py-2')} />
          </div>
          <button
            type="submit"
            disabled
            title="Requests open soon"
            className="mt-1 flex h-[52px] cursor-not-allowed items-center justify-center rounded-xl bg-white text-base font-semibold text-indigo-800 opacity-75"
          >
            Send request
          </button>
          <p id="pilot-note" className="text-sm text-indigo-200">Requests open soon. Nothing is sent from this form yet.</p>
        </form>
      </aside>
    </div>
  );
}

function PilotField({ id, label, type = 'text', autoComplete, placeholder }: {
  id: string; label: string; type?: string; autoComplete?: string; placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-white">{label}</label>
      <input id={id} name={id} type={type} autoComplete={autoComplete} placeholder={placeholder} className={inputCls} />
    </div>
  );
}
