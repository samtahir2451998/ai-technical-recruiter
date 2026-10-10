import { Cpu, List, Rocket } from 'lucide-react';
import { AgentChip } from '../../components/ui/AgentChip';
import { AiSuggest, PageHeader } from '../../components/ui/Page';
import { evalSuite, modelCatalog } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, Panel, th, theadRow } from '../admin/kit';

const PHASE = 'Phase 10';
const SOON = `Available in ${PHASE}`;

const slotStyle = {
  neutral: 'border border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-200',
  prod: 'bg-emerald-700 text-white',
  ai: 'ai-border',
} as const;

const benchStyle = {
  muted: 'font-normal text-ink-muted',
  good: 'text-emerald-700',
  bad: 'text-rose-700',
} as const;

/**
 * C5 Platform admin · AI models. Sample until Phase 10. The development and speech rows name the models we really
 * run locally (qwen3.5:4b via Ollama, faster-whisper large-v3-turbo); their benchmark is not measured yet.
 * tr-adapter rows and the evaluation suite numbers are design samples, not test results.
 */
export function PlatformModels() {
  const failing = evalSuite.filter((e) => !e.pass);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform admin"
        title="AI models"
        intro="Which local models run where, their licences, and the checks every new version must pass before rollout."
        sample={PHASE}
        actions={<>
          <AgentChip agent="Eval Agent" activity="running suite on tr-adapter 0.4.0 (sample)" state="working" />
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300 bg-surface px-3 py-1 text-xs dark:border-slate-600">
            <span aria-hidden className="size-[7px] rounded-full bg-emerald-700" /><b className="font-semibold">Production:</b> 0.3.2 healthy
          </span>
        </>}
      />

      <Panel id="cat-h" title="Model catalog" icon={List} tone="violet" flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13px]">
            <thead><tr className={theadRow}>
              {['Slot', 'Model', 'Version', 'License', 'Benchmark', 'Used by'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {modelCatalog.map((m) => (
                <tr key={m.slot} className={cn('border-t border-line transition-colors hover:bg-violet-50/60 dark:hover:bg-violet-500/10', m.slotTone === 'prod' && 'bg-emerald-50 dark:bg-emerald-500/10')}>
                  <td className="py-2.5 pl-4 pr-3"><span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold', slotStyle[m.slotTone])}>{m.slot}</span></td>
                  <td className="px-3 py-2.5">
                    <span className="font-mono font-semibold">{m.model}</span>
                    {m.runtime && <span className="block text-[11px] text-ink-muted">{m.runtime}</span>}
                  </td>
                  <td className="px-3 py-2.5 font-mono">{m.version}</td>
                  <td className="px-3 py-2.5">{m.license}</td>
                  <td className={cn('px-3 py-2.5 font-semibold', benchStyle[m.benchTone])}>{m.benchmark}</td>
                  <td className="py-2.5 pl-3 pr-4 text-slate-700 dark:text-slate-300">{m.usedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          Every model runs on our own servers; candidate data never goes to an outside AI service. Each checkpoint needs its own licence check before production.
        </p>
      </Panel>

      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel id="ev-h" title="Evaluation suite · tr-adapter 0.4.0" icon={Cpu} tone="indigo" bodyClassName="gap-2.5"
          meta={<span className="font-mono text-xs text-slate-700 dark:text-slate-300">600 graded sessions · suite v12</span>}>
          <ol className="flex flex-col gap-2.5">
            {evalSuite.map((e) => (
              <li key={e.name} className="grid grid-cols-[minmax(0,1fr)_64px_60px_40px] items-center gap-x-3 gap-y-1.5 text-[13px] sm:grid-cols-[minmax(0,1fr)_80px_70px_50px]">
                <span>{e.name}</span>
                <span className="text-right font-mono font-semibold">{e.val}</span>
                <span className="font-mono text-xs text-ink-muted">{e.thr}</span>
                <span className={cn('text-xs font-semibold', e.pass ? 'text-emerald-700' : 'text-rose-700')}>{e.pass ? 'Pass' : 'Fail'}</span>
                <span aria-hidden className="relative col-span-4 h-2 rounded bg-slate-100 dark:bg-slate-700/50">
                  <span className={cn('absolute inset-y-0 left-0 rounded', e.pass ? 'bg-primary' : 'bg-danger')} style={{ width: `${e.w}%` }} />
                  <span className="absolute -inset-y-[3px] w-0.5 bg-sidebar dark:bg-slate-200" style={{ left: `${e.t}%` }} />
                </span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-ink-muted">Bar = score normalised to the threshold marker. Every metric must pass before rollout unlocks.</p>
        </Panel>

        <Panel id="ro-h" title="Rollout" icon={Rocket} tone="cyan" bodyClassName="gap-3">
          <ol aria-label="Rollout stages" className="grid grid-cols-4 gap-1 text-center text-[11px] text-slate-700 dark:text-slate-300">
            {['Suite', 'Canary 5%', '25%', '100%'].map((s, i) => (
              <li key={s} className="flex flex-col gap-1">
                <span className={cn('h-1.5 rounded-full', i === 0 ? 'bg-emerald-700' : 'bg-slate-200 dark:bg-slate-700')} />{s}
              </li>
            ))}
          </ol>
          {failing.length > 0 && (
            <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2.5 text-[13px] leading-snug text-ink dark:bg-rose-500/10">
              <b className="font-semibold text-rose-700">Rollout blocked.</b> Transcript word error rate is 9.2%, above the 8% limit.
            </div>
          )}
          <Btn className="w-full text-sm" disabled aria-describedby="ro-h">Start canary at 5%</Btn>
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <span className="text-[13px] font-semibold">Rollback</span>
            <span className="text-xs leading-snug text-slate-700 dark:text-slate-300">Target 0.3.1 · suite re-run Oct 9 passed 6/6. Rollback also needs a passing suite.</span>
            <Btn className="w-full" disabled title={SOON}>Roll back production to 0.3.1</Btn>
          </div>
          <AiSuggest label="AI suggestion · Eval Agent">
            Retrain with 140 more accented-speech samples. A person must approve the data set.
          </AiSuggest>
        </Panel>
      </div>
    </div>
  );
}
