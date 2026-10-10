import { Reveal } from '../../components/motion/Motion';
import { cn } from '../../lib/cn';
import { CardTitle, NoticePill, container } from './parts';

/**
 * Design frame 1g: legal placeholder pages. Every entry is a DRAFT summary that needs legal review;
 * no full legal text is published yet.
 */

const legal = [
  { id: 'privacy', t: 'Privacy notice', d: 'How we handle data for workspace owners, recruiters and evaluators.' },
  { id: 'candidate-privacy', t: 'Candidate privacy notice', d: 'What we collect during an assessment, how long we keep it, and your rights to see, correct and delete it.' },
  { id: 'terms', t: 'Terms', d: 'The agreement between Technical Recruiter and customer workspaces.' },
  { id: 'cookies', t: 'Cookie notice', d: 'We use only essential cookies for sign-in and security. No analytics or advertising cookies.' },
  { id: 'accessibility', t: 'Accessibility statement', d: 'Our target is WCAG 2.2 AA. How to report a barrier and what we do next.' },
  { id: 'ai-use', t: 'AI use', d: 'Which agents we use, what they do and do not do, and how to ask for a human review.' },
];

export function Legal() {
  return (
    <div className={cn(container, 'flex flex-col gap-6 py-10 lg:pb-[72px] lg:pt-14')}>
      <div className="stagger flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3.5">
          <h1 className="text-[30px] font-semibold tracking-[-0.02em] sm:text-[36px]">Legal</h1>
          <NoticePill className="self-center px-2.5 py-1 text-[13px]">Draft — needs legal review</NoticePill>
        </div>
        <p className="max-w-3xl text-[15px] leading-relaxed text-slate-700">
          These are draft summaries. They are not final legal terms and have not yet been reviewed by a lawyer. The full notices will be
          published here after legal review.
        </p>
      </div>

      <Reveal className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {legal.map((l) => (
          <article
            key={l.id}
            id={l.id}
            aria-labelledby={`${l.id}-h`}
            className="flex scroll-mt-24 flex-col gap-2.5 rounded-[16px] border border-[#E5E7F2] bg-surface p-6 target:ring-2 target:ring-aqua"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle id={`${l.id}-h`}>{l.t}</CardTitle>
              <NoticePill className="px-2 text-[11px]">Draft — needs legal review</NoticePill>
            </div>
            <p className="text-[15px] leading-relaxed text-slate-700">{l.d}</p>
          </article>
        ))}
      </Reveal>
    </div>
  );
}
