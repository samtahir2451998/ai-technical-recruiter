import { useMemo, useState } from 'react';
import { Download, ScrollText, User } from 'lucide-react';
import { AiSuggest, PageHeader } from '../../components/ui/Page';
import { auditCategories, auditEntries, type ActorType, type AuditCategory, type AuditEntry } from '../../demo/admin';
import { cn } from '../../lib/cn';
import { Btn, FilterSelect, inputCls, Panel, td, th, theadRow } from './kit';

const PHASE = 'Phase 8';

const categoryStyle: Record<AuditCategory, string> = {
  Policy: 'bg-indigo-50 text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300',
  'Agent action': 'bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200',
  'Human decision': 'bg-ink text-surface',
  Credits: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  Roles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  Seats: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

/** Person = solid circle, Agent = dashed circle, System = square (C2 legend). */
function ActorMark({ type, name }: { type: ActorType; name: string }) {
  const text = type === 'agent' ? 'AI' : type === 'system' ? 'SY' : name.split(' ').map((w) => w[0]).join('');
  return (
    <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center font-mono text-[9px] font-semibold',
      type === 'agent' && 'rounded-full border-[1.5px] border-dashed border-slate-700 text-slate-700 dark:border-slate-300 dark:text-slate-300',
      type === 'system' && 'rounded bg-slate-600 text-white',
      type === 'person' && 'rounded-full bg-primary text-white')}>{text}</span>
  );
}

const actorFilter: Record<string, (t: ActorType) => boolean> = {
  'People and agents': () => true,
  'People only': (t) => t === 'person',
  'Agents only': (t) => t === 'agent',
  System: (t) => t === 'system',
};

/** C2 Company audit log. Sample entries until Phase 8; filters work on the sample rows in the browser only. */
export function AuditLog() {
  const [actor, setActor] = useState('People and agents');
  const [date, setDate] = useState('Today');
  const [cats, setCats] = useState<Set<AuditCategory>>(() => new Set(auditCategories));
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(auditEntries[0]!.id);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditEntries.filter((e) =>
      actorFilter[actor]!(e.actorType) && cats.has(e.category) &&
      (!q || [e.actor, e.target, e.hash, e.action, e.id].some((v) => v.toLowerCase().includes(q))));
  }, [actor, cats, query]);

  const selected: AuditEntry | undefined = rows.find((r) => r.id === selectedId) ?? rows[0];
  const related = selected ? auditEntries.filter((e) => e.id !== selected.id && e.actor === selected.actor).length : 0;

  function toggle(c: AuditCategory) {
    setCats((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c); else next.add(c);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Owner"
        title="Audit log"
        intro="Every change by people, agents and the system in this workspace. Append-only: entries cannot be edited or deleted."
        sample={PHASE}
        actions={<>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">
            <span aria-hidden className="size-[7px] rounded-full bg-aqua" /> Append-only
          </span>
          <Btn disabled title={`Available in ${PHASE}`}><Download size={14} aria-hidden /> Export CSV</Btn>
        </>}
      />

      <div role="search" aria-label="Filter audit log" className="flex flex-wrap items-end gap-3">
        <FilterSelect label="Actor" options={Object.keys(actorFilter)} value={actor} onChange={(e) => setActor(e.target.value)} className="min-w-36" />
        <FilterSelect label="Date" options={['Today', 'Last 7 days', 'Last 30 days']} value={date} onChange={(e) => setDate(e.target.value)} />
        <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
          <legend className="mb-1 p-0 text-xs font-medium text-slate-700 dark:text-slate-300">Category</legend>
          <div className="flex flex-wrap gap-1.5">
            {auditCategories.map((c) => {
              const on = cats.has(c);
              return (
                <label key={c} className={cn('flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs transition',
                  on ? 'border-primary bg-indigo-50 font-semibold text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300' : 'border-slate-300 bg-surface text-slate-700 dark:border-slate-600 dark:text-slate-300')}>
                  <input type="checkbox" checked={on} onChange={() => toggle(c)} className="m-0 size-3.5 accent-primary" />
                  {c === 'Human decision' && <User size={11} aria-hidden />}
                  {c}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="hidden flex-1 lg:block" />
        <label className="flex w-full flex-col gap-1 text-xs font-medium text-slate-700 sm:w-52 dark:text-slate-300">
          Search
          <input type="search" placeholder="Person, candidate, hash" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(inputCls, 'h-[34px] text-[13px]')} />
        </label>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <caption className="sr-only">Audit entries, newest first. Select an entry to see its detail.</caption>
              <thead><tr className={theadRow}>
                {['When', 'Who', 'Category', 'Action', 'Target'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
              </tr></thead>
              <tbody aria-live="polite">
                {rows.map((e) => {
                  const sel = selected?.id === e.id;
                  return (
                    <tr key={e.id} aria-selected={sel}
                      className={cn('border-t border-line transition-colors', sel ? 'bg-indigo-50 shadow-[inset_3px_0_0_var(--color-primary)] dark:bg-indigo-500/15' : 'hover:bg-violet-50/60 dark:hover:bg-violet-500/10')}>
                      <td className={cn(td, 'whitespace-nowrap font-mono text-xs text-slate-700 dark:text-slate-300')}>{e.time}</td>
                      <td className={td}>
                        <div className="flex items-center gap-2">
                          <ActorMark type={e.actorType} name={e.actor} />
                          <span><b className="block whitespace-nowrap font-semibold">{e.actor}</b><span className="text-[11px] text-ink-muted">{e.role}</span></span>
                        </div>
                      </td>
                      <td className={td}><span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold', categoryStyle[e.category])}>{e.category}</span></td>
                      <td className={td}>
                        <button type="button" onClick={() => setSelectedId(e.id)} aria-pressed={sel}
                          className="text-left hover:text-primary hover:underline focus-visible:underline">{e.action}</button>
                      </td>
                      <td className={cn(td, 'text-xs text-slate-700 dark:text-slate-300')}>{e.target}</td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">No entries match these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
            <span>Showing latest {rows.length} of 1,284 today · kept 7 years · cannot be edited</span>
            <div className="flex flex-wrap gap-4">
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full bg-primary" />Person</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border-[1.5px] border-dashed border-slate-700 dark:border-slate-300" />Agent</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-slate-600" />System</span>
            </div>
          </div>
        </div>

        <Panel as="aside" id="ad-h" title="Entry detail" icon={ScrollText} tone="cyan" bodyClassName="gap-3">
          {selected ? (
            <>
              <p className="-mt-1 font-mono text-xs text-ink-muted">{selected.id} · {selected.hash}</p>
              <dl className="m-0 grid grid-cols-[80px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-[13px]">
                <dt className="text-ink-muted">Who</dt><dd className="m-0 font-semibold">{selected.actor} · {selected.role}</dd>
                <dt className="text-ink-muted">Signed in</dt><dd className="m-0">{selected.signedIn ?? (selected.actorType === 'agent' ? 'Agent · acts for the workspace' : 'System process')}</dd>
                <dt className="text-ink-muted">Category</dt><dd className="m-0">{selected.category}</dd>
                <dt className="text-ink-muted">Target</dt><dd className="m-0">{selected.target}</dd>
              </dl>
              {selected.change && (
                <div className="overflow-hidden rounded-lg border border-line font-mono text-xs leading-5">
                  <div className="bg-page px-2.5 py-1.5 font-sans text-[11px] font-semibold tracking-[0.04em] text-ink-muted">CHANGE</div>
                  <div className="bg-rose-50 px-2.5 py-0.5 text-rose-700 dark:bg-rose-500/10">− {selected.change.field}: {selected.change.from}</div>
                  <div className="bg-emerald-50 px-2.5 py-0.5 text-emerald-700 dark:bg-emerald-500/10">+ {selected.change.field}: {selected.change.to}</div>
                </div>
              )}
              {selected.note && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{selected.actorType === 'person' ? 'Reason' : 'Note'}</span>
                  <blockquote className="m-0 text-[13px] leading-normal">“{selected.note}”</blockquote>
                </div>
              )}
              {selected.agentNote && <AiSuggest label="AI suggestion · Policy Agent">{selected.agentNote}</AiSuggest>}
              <button type="button" disabled={related === 0} onClick={() => { setQuery(selected.actor); }}
                className="mt-auto self-start text-[13px] font-medium text-primary hover:underline disabled:cursor-default disabled:text-ink-muted disabled:no-underline">
                View related entries ({related})
              </button>
            </>
          ) : (
            <p className="text-sm text-ink-muted">Select an entry to see its detail.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
