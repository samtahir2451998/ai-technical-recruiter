import { useState } from 'react';
import { CreditCard, Package, Receipt, UsersRound, WalletCards } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { billingCredits, billingPackage, billingSeats, creditLedger, creditPacks, invoices } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, Meter, Panel, SeatBars, Tag, td, th, theadRow } from './kit';

const PHASE = 'Phase 9';
const SOON = `Available in ${PHASE}`;

/**
 * C3 Billing detail (+ billing parts of V2 Step 1). Sample data until Phase 9. Payments will go through Paddle
 * (D29), so this screen never shows or collects card details.
 */
export function Billing() {
  const [pack, setPack] = useState(25);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Owner"
        title="Billing"
        intro="Your package, seats and assessment credits. A credit is used only when a candidate starts."
        sample={PHASE}
        actions={<span className="text-[13px] text-slate-700 dark:text-slate-300">Payments through Paddle · connects in {PHASE}</span>}
      />

      <div className="grid gap-3.5 md:grid-cols-3">
        <Panel id="pk-h" title={<span className="text-sm text-slate-700 dark:text-slate-300">Package</span>} icon={Package} tone="violet"
          meta={<Tag>{billingPackage.term.toUpperCase()}</Tag>}>
          <p className="font-display text-[22px] font-semibold">{billingPackage.name}</p>
          <p className="text-[13px] text-slate-700 dark:text-slate-300">
            Renews <b className="font-semibold text-ink">{billingPackage.renews}</b> · {billingPackage.perYear} assessments a year
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            <Btn variant="primary" size="sm" disabled title={SOON}>Upgrade</Btn>
            <Btn variant="ghost" size="sm" disabled title={SOON}>Compare plans</Btn>
          </div>
        </Panel>

        <Panel id="st-h" title={<span className="text-sm text-slate-700 dark:text-slate-300">Team seats</span>} icon={UsersRound} tone="indigo"
          meta={<span className="whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Evaluators free</span>}>
          <p className="font-display text-[22px] font-bold">
            {billingSeats.used} <span className="text-[13px] font-normal text-slate-700 dark:text-slate-300">of {billingSeats.included} included used</span>
          </p>
          <SeatBars used={billingSeats.used} total={billingSeats.included} />
          <p className="text-[13px] text-slate-700 dark:text-slate-300">
            {billingSeats.included} included · extra seat <b className="font-mono font-normal text-ink">{billingSeats.extraPrice}</b> · {billingSeats.evaluators} Evaluators, no seat
          </p>
        </Panel>

        <Panel id="cr-h" title={<span className="text-sm text-slate-700 dark:text-slate-300">Assessment credits</span>} icon={CreditCard} tone="cyan">
          <p className="font-display text-[22px] font-bold">
            {billingCredits.left} <span className="text-[13px] font-normal text-slate-700 dark:text-slate-300">left of {billingCredits.total} · {billingCredits.onOpenInvitations} on open invitations</span>
          </p>
          <Meter value={billingCredits.used} max={billingCredits.total} label="Credits used" />
          <p className="text-[13px] text-slate-700 dark:text-slate-300">Unused credits roll over 12 months.</p>
        </Panel>
      </div>

      <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel id="lg-h" title="Credits ledger" icon={WalletCards} tone="violet" flush
          meta={<Btn variant="ghost" size="xs" disabled title={SOON}>Export</Btn>}>
          <div className="grid gap-2 border-b border-line px-4 py-2.5 text-xs leading-snug text-slate-700 sm:grid-cols-3 dark:text-slate-300">
            <div className="rounded-md bg-page px-2.5 py-2"><b className="block font-semibold text-ink">Charged when a candidate starts</b>Invitations alone cost nothing.</div>
            <div className="rounded-md bg-page px-2.5 py-2"><b className="block font-semibold text-ink">No refund if a candidate quits</b>The credit is used once they start.</div>
            <div className="rounded-md bg-emerald-50 px-2.5 py-2 dark:bg-emerald-500/10"><b className="block font-semibold text-emerald-700">Free retake if we fail</b>Same credit, no extra charge.</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-[13px]">
              <thead><tr className={theadRow}>
                <th scope="col" className={th}>Date</th>
                <th scope="col" className={th}>Event</th>
                <th scope="col" className={th}>Candidate</th>
                <th scope="col" className={cn(th, 'text-right')}>Credits</th>
                <th scope="col" className={cn(th, 'text-right')}>Balance</th>
              </tr></thead>
              <tbody>
                {creditLedger.map((r, i) => (
                  <tr key={i} className={cn('border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10', r.kind === 'retake' && 'bg-emerald-50 dark:bg-emerald-500/10')}>
                    <td className={cn(td, 'whitespace-nowrap font-mono text-xs')}>{r.date}</td>
                    <td className={cn(td, r.kind === 'retake' && 'font-semibold text-emerald-700')}>{r.event}</td>
                    <td className={cn(td, 'text-slate-700 dark:text-slate-300')}>{r.candidate}</td>
                    <td className={cn(td, 'text-right font-mono',
                      r.kind === 'charge' && 'font-semibold', r.kind === 'zero' && 'text-ink-muted',
                      r.kind === 'retake' && 'text-emerald-700', r.kind === 'add' && 'font-semibold text-emerald-700')}>{r.credits}</td>
                    <td className={cn(td, 'text-right font-mono')}>{r.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="flex min-w-0 flex-col gap-3.5">
          <form aria-labelledby="buy-h" onSubmit={(e) => e.preventDefault()}
            className="flex flex-col gap-2.5 rounded-[10px] border border-slate-300 bg-surface px-4 py-3.5 dark:border-slate-600">
            <h2 id="buy-h" className="font-display text-[15px] font-semibold">Buy more assessments</h2>
            <fieldset className="m-0 grid grid-cols-3 gap-2 border-0 p-0">
              <legend className="sr-only">Pack size</legend>
              {creditPacks.map((p) => (
                <label key={p.size} className={cn('relative flex cursor-pointer flex-col items-center gap-0.5 rounded-lg px-1.5 py-2.5 text-xs text-slate-700 dark:text-slate-300',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-aqua',
                  pack === p.size ? 'border-2 border-primary bg-violet-50 dark:bg-violet-500/15' : 'border border-slate-300 dark:border-slate-600')}>
                  <input type="radio" name="pack" className="absolute size-px opacity-0" checked={pack === p.size} onChange={() => setPack(p.size)} />
                  <span className="font-display text-lg font-bold text-ink">{p.size}</span>{p.price}
                </label>
              ))}
            </fieldset>
            <Btn type="submit" variant="primary" className="w-full text-sm" disabled title={SOON}>Buy {pack} assessments</Btn>
            <span className="text-[11px] text-ink-muted">Example pricing. Packs roll over 12 months. Checkout through Paddle arrives in {PHASE}.</span>
          </form>

          <Panel id="inv-h" title="Invoices" icon={Receipt} tone="indigo" flush
            meta={<Btn variant="ghost" size="xs" disabled title={SOON}>All</Btn>}>
            <ul className="text-[13px]">
              {invoices.map((inv, i) => (
                <li key={inv.id} className={cn('grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-2.5', i < invoices.length - 1 && 'border-b border-line')}>
                  <span className="min-w-0"><span className="font-mono">{inv.id}</span><span className="block text-xs text-ink-muted">{inv.detail}</span></span>
                  <span className="font-mono">{inv.amount}</span>
                  <Btn variant="ghost" size="xs" disabled title={SOON} aria-label={`Download ${inv.id} as PDF`}>PDF</Btn>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
