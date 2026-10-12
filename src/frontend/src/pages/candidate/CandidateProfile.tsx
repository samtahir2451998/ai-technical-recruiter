import { useCandidate } from '../../auth/candidateSession';
import { btn, cardCls, inputBase, labelCls } from '../../components/auth/bits';
import { Select } from '../../components/ui/Field';
import { AgentChip } from '../../components/ui/AgentChip';
import { SampleBadge } from '../../components/ui/Page';
import { phase, sampleResume, soon } from '../../demo/candidate';
import { cn } from '../../lib/cn';

/**
 * A10 Profile. Name and email come from the real candidate session. Editing the profile and the resume arrive in
 * Phase 8 (the resume card shows sample data until then); deleting the account arrives with the privacy tools in Phase 10.
 */
export function CandidateProfile() {
  const { me } = useCandidate();
  const later = soon(phase.profile);

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-2">
      <form aria-labelledby="pd-h" className={cn(cardCls, 'gap-3.5')} onSubmit={(e) => e.preventDefault()}>
        <div>
          <h1 id="pd-h" className="m-0 text-xl font-semibold tracking-[-0.015em]">Profile</h1>
          <p className="mt-1 text-[13px] text-slate-700">We only ask for what's needed to run your assessments.</p>
        </div>
        <label className={labelCls}>
          Name
          <input type="text" readOnly value={me.displayName ?? ''} placeholder="Not given" title={later} className={cn(inputBase, 'h-10 text-sm')} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-700">Email</span>
          <div className="flex h-10 min-w-0 items-center gap-2.5 rounded-md border border-slate-200 bg-page px-3 text-sm">
            <span className="min-w-0 flex-1 truncate">{me.email}</span>
            <span className="whitespace-nowrap text-xs font-medium text-emerald-700">✓ Verified with code</span>
            <button type="button" className={cn(btn.link, 'text-[13px]')} disabled title={later}>Change</button>
          </div>
        </div>
        <label className={labelCls}>
          Preferred interview language
          <Select size="sm" className="w-full" disabled title={later}><option>English</option></Select>
        </label>
        <button type="submit" className={cn(btn.primary, 'mt-auto h-[38px] self-start px-4 text-sm')} disabled title={later}>Save</button>
        <p className="m-0 text-xs text-slate-600">Editing your profile arrives in {phase.profile}. Your name and email are the ones on your invitation.</p>
      </form>

      <section aria-labelledby="cv-h" className={cn(cardCls, 'gap-3.5')}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="cv-h" className="m-0 flex-1 text-base font-semibold">Resume</h2>
          <SampleBadge phase={phase.profile} />
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-3">
          <span aria-hidden className="grid h-[42px] w-[34px] place-items-center rounded border border-slate-300 bg-page font-mono text-[10px] font-semibold text-slate-700">PDF</span>
          <div className="min-w-0 flex-1 text-sm">
            <div className="truncate font-medium">{sampleResume.file}</div>
            <div className="text-xs text-slate-600">{sampleResume.meta}</div>
          </div>
          <button type="button" className={cn(btn.secondary, 'h-8 px-3 text-[13px]')} disabled title={later}>Replace</button>
          <button type="button" className="h-8 whitespace-nowrap px-2.5 text-[13px] font-medium text-rose-700 disabled:cursor-not-allowed disabled:opacity-55" disabled title={later}>Remove</button>
        </div>
        <label className="relative flex flex-1 cursor-not-allowed flex-col items-center justify-center gap-1.5 rounded-[10px] border-2 border-dashed border-slate-300 bg-page p-7 text-center text-sm text-slate-700" title={later}>
          <input type="file" accept=".pdf,.docx" disabled className="sr-only" />
          <span className="font-semibold text-ink">Drop a new resume here or choose a file</span>
          <span className="text-xs text-slate-600">PDF or DOCX, up to 5 MB. Optional.</span>
        </label>
        <span className="self-start"><AgentChip agent="Interview Agent" activity={`read your resume, ${sampleResume.topics} experience topics to ask about`} state="done" /></span>
        <p className="m-0 text-xs leading-normal text-slate-600">Only companies that invited you see your resume. It shapes Stage 1 questions and is never scored on its own.</p>
      </section>

      <section aria-labelledby="da-h" className="flex flex-col gap-2.5 rounded-xl border border-rose-200 bg-surface p-6 lg:col-span-2">
        <h2 id="da-h" className="m-0 text-base font-semibold">Delete account</h2>
        <p className="m-0 text-[13px] leading-normal text-slate-700">
          Your profile, resume and all assessment data are deleted within 30 days. Open invitations are withdrawn and the companies are told you've left. This can't be undone.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={cn(btn.danger, 'h-[38px] px-4 text-sm')} disabled title={soon(phase.privacy)}>Delete my account</button>
          <span className="text-xs text-slate-600">{soon(phase.privacy)}.</span>
        </div>
      </section>
    </div>
  );
}
