import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { Download, ScrollText } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Btn, FilterSelect, inputCls, Panel, td, th, theadRow } from './kit';

/** One entry from GET /api/v1/tenants/{id}/audit (append-only, newest first, Owners only). */
interface AuditEntry {
  id: string;
  occurredAt: string;
  actorUserId: string | null;
  action: string;
  outcome: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
}

interface Member { userId: string; email: string; displayName: string | null }

type Category = 'Team' | 'Policy' | 'Candidates' | 'Assessments' | 'Credits' | 'Security';
type ActorType = 'person' | 'candidate' | 'system';

const categories: Category[] = ['Team', 'Candidates', 'Assessments', 'Policy', 'Credits', 'Security'];
const PAGE = 100;

const categoryOf = (action: string): Category => {
  const prefix = action.split('.')[0];
  if (prefix === 'policy') return 'Policy';
  if (prefix === 'credit') return 'Credits';
  if (prefix === 'candidate') return 'Candidates';
  if (prefix === 'assessment') return 'Assessments';
  if (prefix === 'access') return 'Security';
  return 'Team'; // member.*, join_request.*, workspace.*
};

/** Plain words for each action the API records. Unknown actions show their code. */
const actionText: Record<string, string> = {
  'workspace.created': 'Created the workspace',
  'policy.updated': 'Changed a workspace policy',
  'member.invited': 'Invited a team member',
  'member.joined': 'Joined the workspace',
  'member.updated': 'Changed a team member',
  'member.removed': 'Removed a team member',
  'member.invitation_declined': 'Declined a team invitation',
  'join_request.created': 'Asked to join',
  'join_request.approved': 'Approved a join request',
  'join_request.declined': 'Declined a join request',
  'join_request.cancelled': 'Cancelled a join request',
  'candidate.invited': 'Invited a candidate',
  'candidate.invitation_resent': 'Resent a candidate invitation',
  'candidate.invitation_revoked': 'Cancelled a candidate invitation',
  'candidate.code_requested': 'Candidate asked for a sign-in code',
  'candidate.signin': 'Candidate signed in',
  'candidate.signout': 'Candidate signed out',
  'candidate.consent_recorded': 'Candidate answered the notices',
  'assessment.started': 'Assessment started',
  'assessment.completed': 'Assessment completed',
  'assessment.system_paused': 'Assessment paused (technical problem)',
  'assessment.resumed': 'Assessment resumed',
  'credit.consumed': 'Used one credit',
  'access.denied': 'Access was refused',
};

const categoryStyle: Record<Category, string> = {
  Team: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  Policy: 'bg-indigo-50 text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300',
  Candidates: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  Assessments: 'bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200',
  Credits: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  Security: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

/** Person = solid circle, Candidate = outlined circle, System = square. */
function ActorMark({ type, name }: { type: ActorType; name: string }) {
  const text = type === 'system' ? 'SY' : type === 'candidate' ? 'C' : name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center font-mono text-[9px] font-semibold',
      type === 'candidate' && 'rounded-full border-[1.5px] border-slate-700 text-slate-700 dark:border-slate-300 dark:text-slate-300',
      type === 'system' && 'rounded bg-slate-600 text-white',
      type === 'person' && 'rounded-full bg-primary text-white')}>{text}</span>
  );
}

const actorFilter: Record<string, (t: ActorType) => boolean> = {
  Everyone: () => true,
  'Team members': (t) => t === 'person',
  Candidates: (t) => t === 'candidate',
  System: (t) => t === 'system',
};

const dateFilter: Record<string, number | null> = { 'All loaded': null, Today: 1, 'Last 7 days': 7, 'Last 30 days': 30 };

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

/** C2 Company audit log (live since Phase 5 follow-up): real append-only entries for this workspace, newest first. */
export function AuditLog() {
  const { tenantId = '' } = useParams();
  const base = `/api/v1/tenants/${tenantId}`;
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actor, setActor] = useState('Everyone');
  const [date, setDate] = useState('All loaded');
  const [cats, setCats] = useState<Set<Category>>(() => new Set(categories));
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    setLoading(true);
    setError(null);
    try {
      const page = await api.get<AuditEntry[]>(`${base}/audit?limit=${PAGE}${before ? `&before=${encodeURIComponent(before)}` : ''}`);
      setEntries((old) => (before ? [...old, ...page] : page));
      setMore(page.length === PAGE);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load the audit log.');
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    void load();
    api.get<Member[]>(`${base}/members`)
      .then((ms) => setNames(Object.fromEntries(ms.map((m) => [m.userId, m.displayName || m.email]))))
      .catch(() => undefined); // names are a convenience; ids are shown without them
  }, [base, load]);

  const view = useMemo(() => entries.map((e) => {
    const type: ActorType = e.actorUserId ? 'person' : e.action.startsWith('candidate.') ? 'candidate' : 'system';
    const actorName = e.actorUserId ? names[e.actorUserId] ?? 'Former team member' : type === 'candidate' ? 'Candidate' : 'System';
    const target = e.targetType ? `${e.targetType}${e.targetId ? ' · ' + e.targetId.slice(0, 8) : ''}` : '—';
    return { ...e, type, actorName, category: categoryOf(e.action), text: actionText[e.action] ?? e.action, target };
  }), [entries, names]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const days = dateFilter[date];
    const since = days ? Date.now() - days * 86_400_000 : null;
    return view.filter((e) => actorFilter[actor]!(e.type) && cats.has(e.category) && (!since || new Date(e.occurredAt).getTime() >= since) &&
      (!q || [e.actorName, e.text, e.action, e.target, e.detail ?? '', e.id].some((v) => v.toLowerCase().includes(q))));
  }, [view, actor, cats, date, query]);

  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];

  function toggle(c: Category) {
    setCats((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c); else next.add(c);
      return next;
    });
  }

  function exportCsv() {
    const quote = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [['When (UTC)', 'Who', 'Category', 'Action', 'Outcome', 'Target', 'Detail', 'Entry id'].join(',')]
      .concat(rows.map((e) => [e.occurredAt, e.actorName, e.category, e.text, e.outcome, e.target, e.detail ?? '', e.id].map(quote).join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `audit-log-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Owner"
        title="Audit log"
        intro="Every recorded change in this workspace by team members, candidates and the system. Append-only: entries cannot be edited or deleted."
        actions={<>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">
            <span aria-hidden className="size-[7px] rounded-full bg-aqua" /> Append-only
          </span>
          <Btn disabled={rows.length === 0} onClick={exportCsv} title="Download the entries shown below as a CSV file"><Download size={14} aria-hidden /> Export CSV</Btn>
        </>}
      />

      <div role="search" aria-label="Filter audit log" className="flex flex-wrap items-end gap-3">
        <FilterSelect label="Who" options={Object.keys(actorFilter)} value={actor} onChange={(e) => setActor(e.target.value)} className="min-w-36" />
        <FilterSelect label="Date" options={Object.keys(dateFilter)} value={date} onChange={(e) => setDate(e.target.value)} />
        <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
          <legend className="mb-1 p-0 text-xs font-medium text-slate-700 dark:text-slate-300">Category</legend>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const on = cats.has(c);
              return (
                <label key={c} className={cn('flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs transition',
                  on ? 'border-primary bg-indigo-50 font-semibold text-cyan-700 dark:bg-indigo-500/15 dark:text-cyan-300' : 'border-slate-300 bg-surface text-slate-700 dark:border-slate-600 dark:text-slate-300')}>
                  <input type="checkbox" checked={on} onChange={() => toggle(c)} className="m-0 size-3.5 accent-primary" />
                  {c}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="hidden flex-1 lg:block" />
        <label className="flex w-full flex-col gap-1 text-xs font-medium text-slate-700 sm:w-52 dark:text-slate-300">
          Search
          <input type="search" placeholder="Person, action, detail" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(inputCls, 'h-[34px] text-[13px]')} />
        </label>
      </div>

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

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
                      <td className={cn(td, 'whitespace-nowrap font-mono text-xs text-slate-700 dark:text-slate-300')}>{when(e.occurredAt)}</td>
                      <td className={td}>
                        <div className="flex items-center gap-2">
                          <ActorMark type={e.type} name={e.actorName} />
                          <b className="whitespace-nowrap font-semibold">{e.actorName}</b>
                        </div>
                      </td>
                      <td className={td}><span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold', categoryStyle[e.category])}>{e.category}</span></td>
                      <td className={td}>
                        <button type="button" onClick={() => setSelectedId(e.id)} aria-pressed={sel}
                          className="text-left hover:text-primary hover:underline focus-visible:underline">
                          {e.text}{e.outcome !== 'Success' && <span className="ml-1.5 text-xs font-semibold text-rose-700">({e.outcome})</span>}
                        </button>
                      </td>
                      <td className={cn(td, 'font-mono text-xs text-slate-700 dark:text-slate-300')}>{e.target}</td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted" role="status">
                    {loading ? 'Loading…' : entries.length === 0 ? 'Nothing has been recorded yet.' : 'No entries match these filters.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
            <span>Showing {rows.length} of {entries.length} loaded entries · newest first · cannot be edited</span>
            {more && <button type="button" disabled={loading} onClick={() => void load(entries[entries.length - 1]?.occurredAt)}
              className="font-medium text-primary hover:underline disabled:text-ink-muted">{loading ? 'Loading…' : 'Load older entries'}</button>}
            <div className="flex flex-wrap gap-4">
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full bg-primary" />Team member</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border-[1.5px] border-slate-700 dark:border-slate-300" />Candidate</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-slate-600" />System</span>
            </div>
          </div>
        </div>

        <Panel as="aside" id="ad-h" title="Entry detail" icon={ScrollText} tone="cyan" bodyClassName="gap-3">
          {selected ? (
            <>
              <p className="-mt-1 font-mono text-xs text-ink-muted">{selected.id}</p>
              <dl className="m-0 grid grid-cols-[80px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-[13px]">
                <dt className="text-ink-muted">When</dt><dd className="m-0">{when(selected.occurredAt)}</dd>
                <dt className="text-ink-muted">Who</dt><dd className="m-0 font-semibold">{selected.actorName}</dd>
                <dt className="text-ink-muted">Action</dt><dd className="m-0">{selected.text} <span className="font-mono text-xs text-ink-muted">({selected.action})</span></dd>
                <dt className="text-ink-muted">Outcome</dt><dd className="m-0">{selected.outcome}</dd>
                <dt className="text-ink-muted">Category</dt><dd className="m-0">{selected.category}</dd>
                <dt className="text-ink-muted">Target</dt><dd className="m-0 break-all font-mono text-xs">{selected.targetType ? `${selected.targetType} · ${selected.targetId ?? ''}` : '—'}</dd>
              </dl>
              {selected.detail && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Detail</span>
                  <p className="m-0 text-[13px] leading-normal">{selected.detail}</p>
                </div>
              )}
              {selected.actorUserId && (
                <button type="button" onClick={() => setQuery(selected.actorName)}
                  className="mt-auto self-start text-[13px] font-medium text-primary hover:underline">Show entries by {selected.actorName}</button>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-muted">{loading ? 'Loading…' : 'Select an entry to see its detail.'}</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
