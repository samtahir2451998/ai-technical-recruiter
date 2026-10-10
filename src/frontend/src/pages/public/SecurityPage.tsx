import { Reveal } from '../../components/motion/Motion';
import { cn } from '../../lib/cn';
import { CardTitle, PublicCard, PublicHero, container } from './parts';

/** Design frame 1e: security and privacy. No certification badges or compliance claims are shown. */

const items = [
  { t: 'Tenant isolation', d: "Each workspace is logically separated. Staff from one company can never see another company's data." },
  { t: 'Encryption', d: 'Data is encrypted in transit and at rest.' },
  { t: 'Local AI', d: 'Models run on servers we operate. Candidate data is not used for training by default.' },
  { t: 'Audit log', d: 'Every view, score, decision and admin action is logged with the person and time.' },
  { t: 'Export and deletion', d: 'Export a workspace in standard formats. Candidates can request deletion directly.' },
  { t: 'Staff access', d: 'Our staff can only reach customer data with your written authorisation and a second approver. Access expires automatically.' },
];

export function SecurityPage() {
  return (
    <div className={cn(container, 'flex flex-col gap-10 py-12 lg:pb-[88px] lg:pt-[72px]')}>
      <PublicHero
        eyebrow="Security and privacy"
        title="How we protect your data"
        intro="A plain account of what we do today. We don't display certification badges. Security details on request."
      />

      <Reveal className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((x) => (
          <PublicCard key={x.t}>
            <CardTitle>{x.t}</CardTitle>
            <p className="text-[15px] leading-relaxed text-slate-700">{x.d}</p>
          </PublicCard>
        ))}
      </Reveal>

      <Reveal className="grid gap-5 md:grid-cols-3">
        <PublicCard tone="line">
          <CardTitle>Subprocessors</CardTitle>
          <p className="text-[15px] leading-relaxed text-slate-700">We will publish the list of subprocessors and notify customers of changes.</p>
          <span className="self-start whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">List placeholder</span>
        </PublicCard>
        <PublicCard tone="line">
          <CardTitle>Data processing agreement</CardTitle>
          <p className="text-[15px] leading-relaxed text-slate-700">A DPA is available on request.</p>
          <a href="mailto:privacy@example.com" className="self-start text-[15px] font-semibold text-cyan-700 hover:text-cyan-800 hover:underline">
            privacy@example.com
          </a>
          <span className="text-xs text-ink-muted">Placeholder address.</span>
        </PublicCard>
        <PublicCard tone="dark" id="report" labelledBy="report-h" className="scroll-mt-24">
          <CardTitle id="report-h" className="text-white">Report a security issue</CardTitle>
          <p className="text-[15px] leading-relaxed">Email us with details. We acknowledge reports within 2 working days.</p>
          <a href="mailto:security@example.com" className="self-start text-[15px] font-semibold text-cyan-300 hover:underline">
            security@example.com
          </a>
          <span className="text-xs text-indigo-300">Placeholder address.</span>
        </PublicCard>
      </Reveal>
    </div>
  );
}
