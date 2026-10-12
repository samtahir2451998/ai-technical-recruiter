import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { BrandMark, btn, cardCls, TopBar } from '../../components/auth/bits';
import { AgentChip } from '../../components/ui/AgentChip';
import { SampleBadge } from '../../components/ui/Page';
import { guest, phase, soon } from '../../demo/candidate';
import { cn } from '../../lib/cn';

const pad = (n: number) => String(n).padStart(2, '0');

function useCountdown(start: number) {
  const [left, setLeft] = useState(start);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return { text: `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`, label: `${d} days ${h} hours ${m} minutes` };
}

/**
 * A11 Guest reviewer: one candidate, one competency, shared by link with an outside reviewer.
 * Blind second opinion: the AI suggestion and other reviewers' scores stay hidden until the guest submits.
 * Sample data until Phase 7 connects guest links; submitting stays off until then.
 */
export function GuestReview() {
  const countdown = useCountdown(guest.expiresInSeconds);
  const [score, setScore] = useState<number | null>(3);
  const [notAssessed, setNotAssessed] = useState(false);
  const [reason, setReason] = useState(guest.reason);
  const [noConflict, setNoConflict] = useState(true);
  const later = soon(phase.guest);

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <TopBar brand={<BrandMark to={null} label={`Guest review · ${guest.workspace}`} />}>
        <span className="truncate">{guest.email}</span>
      </TopBar>
      <div role="region" aria-label="Guest access" className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-gradient-to-br from-sidebar to-sidebar-2 px-4 py-2.5 text-[13px] text-white sm:px-6">
        <span className="flex items-center gap-2"><Lock size={13} className="text-slate-300" aria-hidden /><b className="font-semibold">1 candidate only</b></span>
        <span role="timer" aria-label={`Link expires in ${countdown.label}`} className="flex items-center gap-2">
          Expires in <span className="rounded bg-indigo-700 px-2 py-0.5 font-mono text-sm font-semibold">{countdown.text}</span>
        </span>
        <span className="whitespace-nowrap text-emerald-300">✓ Email code verified</span>
        <span className="text-slate-200">Every view is logged</span>
        <button type="button" className="ml-auto text-[13px] text-cyan-300 underline underline-offset-2 disabled:cursor-not-allowed" disabled title={later}>Guest terms</button>
      </div>

      <main className="grid flex-1 items-start gap-4 px-4 py-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-2"><SampleBadge phase={phase.guest} /></div>
              <h1 className="m-0 text-[22px] font-semibold tracking-[-0.02em]">
                Candidate <span className="font-mono font-medium">{guest.candidate}</span> · {guest.competency}
              </h1>
              <p className="mt-1 text-[13px] text-slate-700">Blind second opinion. The AI suggestion and other reviewers' scores stay hidden until you submit.</p>
            </div>
            <AgentChip agent="Hiring Assistant" activity="waiting for your opinion" state="waiting" />
          </div>

          <section aria-label="Facts, system recorded" className="grid grid-cols-3 rounded-[10px] bg-gradient-to-br from-sidebar to-sidebar-2 text-white">
            {guest.facts.map((f, i) => (
              <div key={f.label} className={cn('min-w-0 px-[18px] py-3', i < 2 && 'border-r border-indigo-700')}>
                <div className="text-xs text-slate-300">{f.label}</div>
                <div className={cn(f.mono ? 'mt-[3px] truncate font-mono text-sm font-medium' : 'font-display text-lg font-bold', f.good && 'text-emerald-300')}>{f.value}</div>
              </div>
            ))}
          </section>

          <section aria-labelledby="gev-h" className={cn(cardCls, 'gap-2.5')}>
            <h2 id="gev-h" className="m-0 text-base font-semibold">Evidence</h2>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {guest.evidence.map((e) => (
                <li key={e.id} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 sm:grid-cols-[34px_120px_minmax(0,1fr)_auto]">
                  <span className="rounded-[3px] border border-slate-300 px-1 py-px text-center font-mono text-[11px] font-semibold text-cyan-700">{e.id}</span>
                  <span className="font-mono text-[11px] font-semibold text-cyan-700">{e.kind}</span>
                  <span className={cn('col-span-3 text-[13px] sm:col-span-1', e.mono && 'break-all font-mono')}>{e.text}</span>
                  <span className="hidden whitespace-nowrap text-xs font-medium text-emerald-700 sm:inline">✓ Opened</span>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-slate-400 px-3 py-2.5 text-[13px] text-slate-700 [background:repeating-linear-gradient(135deg,#fff_0_7px,#F6F7FB_7px_14px)]">
              <Lock size={13} className="shrink-0 text-slate-500" aria-hidden /> AI suggestion hidden until you submit
            </div>
          </section>

          <section aria-labelledby="glog-h" className={cn(cardCls, 'gap-2')}>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 id="glog-h" className="m-0 flex-1 text-[15px] font-semibold">Your access log</h2>
              <span className="text-xs text-slate-600">Visible to {guest.workspace}'s Owners</span>
            </div>
            <ol className="m-0 list-none p-0 font-mono text-[13px] leading-6 text-slate-700">
              {guest.log.map((g) => (
                <li key={g.t} className="grid grid-cols-[90px_minmax(0,1fr)]"><span className="text-slate-600">{g.t}</span><span>{g.e}</span></li>
              ))}
            </ol>
          </section>
        </div>

        <form aria-labelledby="gdec-h" className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-300 bg-surface p-6" onSubmit={(e) => e.preventDefault()}>
          <h2 id="gdec-h" className="m-0 text-base font-semibold">Your opinion</h2>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 text-[13px] font-medium text-slate-700">Score (0–4)</legend>
            <div role="radiogroup" aria-label="Score" className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4].map((n) => {
                const on = !notAssessed && score === n;
                return (
                  <button key={n} type="button" role="radio" aria-checked={on} disabled={notAssessed} onClick={() => setScore(n)}
                    className={cn(on ? btn.primary : btn.secondary, 'h-10 font-mono text-[15px]')}>
                    {n}
                  </button>
                );
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-300 px-3 py-2.5 text-sm [background:repeating-linear-gradient(135deg,#fff_0_7px,#F6F7FB_7px_14px)]">
              <input type="checkbox" checked={notAssessed} onChange={(e) => setNotAssessed(e.target.checked)} className="size-4 accent-primary" />
              NOT ASSESSED · evidence insufficient
            </label>
          </fieldset>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-slate-700">
            <span>Reason <span className="font-normal text-rose-700">(required)</span></span>
            <textarea required rows={4} value={reason} onChange={(e) => setReason(e.target.value)}
              className="resize-y rounded-md border border-slate-300 px-3 py-2.5 text-sm font-normal leading-normal text-ink focus:border-primary focus:outline-2 focus:outline-offset-2 focus:outline-primary" />
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug">
            <input type="checkbox" checked={noConflict} onChange={(e) => setNoConflict(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
            I have no conflict of interest with this candidate.
          </label>
          <button type="submit" className={cn(btn.primary, 'h-[42px] w-full text-sm')} disabled title={later}>Submit and lock</button>
          <p className="m-0 text-xs leading-snug text-slate-600">After you submit, the link closes. You can't open other candidates or anything else in this workspace.</p>
          <p className="m-0 text-xs text-slate-600">Submitting is {later.charAt(0).toLowerCase() + later.slice(1)}.</p>
        </form>
      </main>
    </div>
  );
}
