import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { FileSignature, FileText, Link2, ShieldCheck } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/Page';
import { cn } from '../../lib/cn';
import { evidenceTrail, findBrief, phaseNote, SAMPLE_PHASE, type ChainItem } from '../../demo/review';
import { Breadcrumb, ChainLabel, Cite, FactsStrip, hatch, IconTile, Panel, ScaleBar } from '../evaluator/reviewKit';

function ChainBody({ item }: { item: ChainItem }) {
  switch (item.kind) {
    case 'claim':
    case 'anchor':
      return (
        <div className="flex flex-col gap-1">
          <ChainLabel>{item.label}</ChainLabel>
          <span className="text-sm leading-relaxed">{item.text}</span>
        </div>
      );
    case 'code':
      return (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-2">
            <ChainLabel>{item.label}</ChainLabel>
            <button type="button" disabled title={phaseNote} className="text-[13px] text-primary disabled:cursor-not-allowed disabled:opacity-60">Open diff</button>
          </div>
          <pre className="m-0 overflow-x-auto rounded-md border border-slate-200 font-mono text-xs leading-5">
            {item.removed && <div className="bg-rose-50 px-2.5 text-rose-700"><span aria-hidden>− </span><span className="sr-only">removed: </span>{item.removed}</div>}
            <div className="bg-emerald-50 px-2.5 text-emerald-700"><span aria-hidden>+ </span><span className="sr-only">added: </span>{item.added}</div>
          </pre>
          <span className="text-xs text-ink-muted">{item.note}</span>
        </div>
      );
    case 'test':
      return (
        <div className="flex flex-col gap-1">
          <ChainLabel>{item.label}</ChainLabel>
          <span className="break-all font-mono text-[13px]">{item.name}</span>
          <span className="text-xs text-slate-700">{item.result}</span>
        </div>
      );
    case 'transcript':
      return (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between gap-2">
            <ChainLabel>{item.label}</ChainLabel>
            <button type="button" disabled title={phaseNote} className="whitespace-nowrap text-[13px] text-primary disabled:cursor-not-allowed disabled:opacity-60">Play 20s</button>
          </div>
          <blockquote className="text-sm leading-relaxed">{item.quote}</blockquote>
        </div>
      );
  }
}

/** Evidence trail report behind a Decision Brief (V2 step 6). Facts are locked; AI scores are suggestions. */
export function EvidenceTrail() {
  const { tenantId = '', briefId } = useParams();
  const listHref = `/org/${tenantId}/recruiter/briefs`;
  const brief = findBrief(briefId);
  const [active, setActive] = useState(0);

  if (!brief || brief.id !== evidenceTrail.briefId) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <Card title="Evidence trail not available" icon={FileText}>
          <p className="text-sm text-ink-muted">
            {brief ? `The sample data only includes the evidence trail for ${evidenceTrail.candidateId}.` : "This brief doesn't exist in this workspace."}
          </p>
          <Link to={brief ? `${listHref}/${brief.id}` : listHref} className="mt-4 text-sm font-semibold text-primary hover:underline">
            {brief ? 'Back to the Decision Brief' : 'Back to Decision briefs'}
          </Link>
        </Card>
      </div>
    );
  }

  const t = evidenceTrail;
  const comp = t.competencies[active] ?? t.competencies[0]!;
  const decided = t.competencies.filter((c) => c.decision).length;
  const assessable = t.competencies.filter((c) => c.score).length;
  const lastIndex = comp.chain.length - (comp.decision ? 0 : 1);

  return (
    <div>
      <div className="mb-2">
        <Breadcrumb items={[{ label: 'Decision briefs', to: listHref }, { label: `${brief.candidateId} ${brief.candidate}`, to: `${listHref}/${brief.id}` }, { label: 'Evidence trail' }]} />
      </div>
      <PageHeader
        eyebrow="Evaluator report"
        sample={SAMPLE_PHASE}
        title={<>Evidence trail · <span className="font-mono font-medium">{t.candidateId}</span></>}
        intro={<span className="text-sm text-slate-700">{t.job} · {t.meta}</span>}
        actions={
          <>
            <AgentChip agent="Hiring Assistant" activity={`trail assembled, ${assessable - decided} of ${t.competencies.length} decisions left`} state="done" />
            <button type="button" disabled title={phaseNote} className="whitespace-nowrap text-[13px] text-primary disabled:cursor-not-allowed disabled:opacity-60">
              {t.replay} ↗
            </button>
          </>
        }
      />

      <div className="flex flex-col gap-3.5">
        <FactsStrip items={t.facts} note="System-recorded. Locked." />

        <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_340px]">
          <nav aria-label="Competencies" className="overflow-hidden rounded-[10px] border border-slate-200 bg-surface">
            <h2 className="border-b border-slate-200 px-4 py-3.5 text-sm font-semibold">Competencies</h2>
            {t.competencies.map((c, i) =>
              c.score ? (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    'flex w-full justify-between gap-2 border-b border-slate-200 px-4 py-3 text-left text-[13px]',
                    i === active ? 'bg-indigo-50 font-semibold shadow-[inset_3px_0_0_var(--color-primary)]' : 'bg-surface hover:bg-page',
                  )}
                >
                  <span>{c.short}</span>
                  <span className="shrink-0 whitespace-nowrap font-mono">{c.score} {c.range}</span>
                </button>
              ) : (
                <div key={c.name} className={cn('flex justify-between gap-2 px-4 py-3 text-[13px] text-slate-700', hatch)}>
                  <span>{c.short}</span>
                  <span className="font-mono text-[11px] font-semibold">NOT ASSESSED</span>
                </div>
              ),
            )}
          </nav>

          <section aria-labelledby="chain-h" className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <div className="flex flex-wrap items-center gap-4">
              <IconTile icon={Link2} tone="cyan" />
              <h2 id="chain-h" className="min-w-0 flex-1 text-lg font-semibold leading-snug">{comp.name}</h2>
              {comp.pct !== undefined && comp.band && <ScaleBar pct={comp.pct} band={comp.band} className="w-40 shrink-0" />}
              <span className="shrink-0 whitespace-nowrap font-display text-xl font-bold">
                <span className="sr-only">AI suggested rating </span>{comp.score} <span className="text-sm font-medium text-slate-700">{comp.range}</span>
              </span>
            </div>
            <ol aria-label="Evidence chain" aria-live="polite" className="flex flex-col">
              {comp.chain.map((item, i) => (
                <li key={i} className={cn('relative grid grid-cols-[28px_minmax(0,1fr)] gap-3.5', i < lastIndex && 'pb-2.5')}>
                  {i < lastIndex && <span aria-hidden className="absolute bottom-0 left-[13px] top-[26px] w-0.5 bg-primary" />}
                  <span className="box-border grid size-7 place-items-center rounded-full border-2 border-primary bg-surface font-mono text-[11px] font-semibold text-cyan-700">
                    {i + 1}
                  </span>
                  <ChainBody item={item} />
                </li>
              ))}
              {comp.decision ? (
                <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3.5">
                  <span aria-hidden className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-sidebar to-sidebar-2 text-xs text-white">✓</span>
                  <div className="flex flex-col gap-1 rounded-lg border border-ink px-3 py-2.5">
                    <span className="text-[11px] font-semibold tracking-[0.06em]">EVALUATOR DECISION · LOCKED</span>
                    <span className="text-sm"><b className="font-semibold">{comp.decision.by}</b> {comp.decision.action} · {comp.decision.when}</span>
                    <span className="text-[13px] text-slate-700">"{comp.decision.reason}"</span>
                  </div>
                </li>
              ) : (
                <li className="ml-[42px] mt-2.5 rounded-lg border border-slate-300 px-3 py-2.5 text-[13px]">
                  <span className="block text-[11px] font-semibold tracking-[0.06em] text-ink-muted">EVALUATOR DECISION</span>
                  <span className="font-semibold text-amber-700">Pending</span> · the AI rating above is only a suggestion until an evaluator locks a decision.
                </li>
              )}
            </ol>
          </section>

          <div className="flex flex-col gap-5 lg:col-span-2 xl:col-span-1">
            <Panel id="isum-h" title="Integrity Summary" icon={ShieldCheck} tone="violet" sub="By Integrity Agent · not used in scores">
              <span className="inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-xl border-[1.5px] border-dashed border-violet/50 bg-page px-2.5 py-0.5 text-xs">
                <span aria-hidden className="size-[7px] rounded-full bg-emerald-700" />
                Confidence: <b className="font-semibold">{t.integrity.confidence}</b>
              </span>
              <ul className="flex flex-col gap-2 text-[13px] leading-snug">
                {t.integrity.items.map((it) => (
                  <li key={it.cite}>{it.text} <Cite id={it.cite} /></li>
                ))}
              </ul>
            </Panel>
            <Panel id="cons-h" title="Consent record" icon={FileSignature} tone="indigo" className="gap-2">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
                {t.consent.map(([k, v], i) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-muted">{k}</dt>
                    <dd className={i === 0 ? 'font-semibold' : 'font-mono'}>{v}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
