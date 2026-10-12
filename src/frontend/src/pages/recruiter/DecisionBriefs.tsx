import { Link, useParams } from 'react-router';
import { UserCheck } from 'lucide-react';
import { Kpi, PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { briefNotDrafted, briefs, SAMPLE_PHASE } from '../../demo/review';

const th = 'px-3 py-2.5 font-semibold';

/**
 * Decision briefs list. No dedicated design frame: built in the style of the B6 Reviews and B11 tables,
 * with the columns the designs use for briefs (AI suggestion dashed, human decision solid).
 */
export function DecisionBriefs() {
  const { tenantId = '' } = useParams();
  const base = `/org/${tenantId}/recruiter/briefs`;
  const waiting = briefs.filter((b) => b.human.status === 'pending').length;
  const decided = briefs.length - waiting;

  return (
    <div>
      <PageHeader
        eyebrow="Recruiter"
        sample={SAMPLE_PHASE}
        title="Decision briefs"
        intro="The Hiring Assistant drafts each brief from locked reviewer decisions and facts. AI suggests, a human decides."
      />

      <div className="stagger mb-5 grid gap-4 sm:grid-cols-3">
        <Kpi label="Waiting for a human decision" value={waiting} tone={waiting ? 'attention' : 'default'} />
        <Kpi label="Decided · last 30 days" value={decided} />
        <Kpi label="Brief on hold" value={1} hint="Reviews still open" />
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <caption className="sr-only">Decision briefs and their human decisions</caption>
          <thead>
            <tr className="bg-page text-left text-xs text-slate-700">
              <th scope="col" className="px-4 py-2.5 font-semibold">Candidate</th>
              <th scope="col" className={th}>Job</th>
              <th scope="col" className={th}>AI suggests</th>
              <th scope="col" className={cn(th, 'border-l-2 border-slate-200')}>Human decision</th>
              <th scope="col" className={th}>Decision owner</th>
              <th scope="col" className={th}>Drafted</th>
              <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {briefs.map((b) => {
              const pending = b.human.status === 'pending';
              return (
                <tr key={b.id} className="border-t border-slate-200">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold">{b.candidate}</div>
                    <div className="font-mono text-xs text-ink-muted">{b.candidateId}</div>
                  </td>
                  <td className="px-3 py-3.5 text-[13px]">{b.job}</td>
                  <td className="px-3 py-3.5">
                    <span className="inline-block whitespace-nowrap rounded-[10px] border-[1.5px] border-dashed border-violet/50 bg-violet/[0.03] px-2 py-0.5 text-xs">
                      {b.aiSuggestion.startsWith('Advance') ? 'Advance' : b.aiSuggestion} · <span className="font-mono">{b.rating}</span>
                    </span>
                  </td>
                  <td className="border-l-2 border-slate-200 px-3 py-3.5">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 whitespace-nowrap rounded-[10px] border border-slate-300 px-2 py-0.5 text-xs font-semibold',
                        pending ? 'text-amber-800' : 'text-emerald-700',
                      )}
                    >
                      <UserCheck size={12} aria-hidden />
                      {b.human.status === 'pending' ? 'Pending' : b.human.outcome}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-[13px]">{b.owner}</td>
                  <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[13px]">{b.drafted}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      to={`${base}/${b.id}`}
                      aria-label={`Open brief for ${b.candidate}`}
                      className={cn(
                        'inline-flex h-[30px] items-center whitespace-nowrap rounded-[5px] px-2.5 text-[13px]',
                        pending
                          ? 'border border-primary bg-gradient-to-br from-primary to-violet font-semibold text-white hover:brightness-110'
                          : 'border border-slate-300 bg-surface font-medium text-ink hover:bg-page',
                      )}
                    >
                      Open brief
                    </Link>
                  </td>
                </tr>
              );
            })}
            <tr className="border-t border-slate-200 bg-page/50">
              <td className="px-4 py-3.5">
                <div className="font-semibold">{briefNotDrafted.candidate}</div>
                <div className="font-mono text-xs text-ink-muted">{briefNotDrafted.candidateId}</div>
              </td>
              <td className="px-3 py-3.5 text-[13px]">{briefNotDrafted.job}</td>
              <td className="px-3 py-3.5 text-xs text-ink-muted" colSpan={2}>Not drafted yet · {briefNotDrafted.reason}</td>
              <td className="px-3 py-3.5 text-[13px]">—</td>
              <td className="px-3 py-3.5 font-mono text-[13px]">—</td>
              <td className="px-4 py-2.5 text-right">
                <span className="text-xs text-ink-muted">On hold</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Every brief line links to its evidence.
      </p>
    </div>
  );
}
