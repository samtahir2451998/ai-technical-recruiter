import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, FileCode2, Lock, XCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CodeEditor } from '../../components/code/CodeEditor';
import { AgentPanel } from '../../components/code/AgentPanel';
import { api, ApiError, type AgentView, type Assessment, type AssessmentItem, type CodingRun, type CodingTask } from '../../lib/api';
import { cn } from '../../lib/cn';

/**
 * Stage 2 coding task (Phase 5, P05-02), laid out like the approved Stage 2 arena design (V2 Step 5): files | editor | task panel,
 * with the dark test panel underneath. The right column holds the task brief, the Coding Agent plan (P06-04) and the checks.
 * Autosaves every few seconds; "Run tests" runs the code in the isolated sandbox; results come only from the sandbox's signed run.
 */

const base = '/api/v1/candidate/assessment';
const AUTOSAVE_MS = 3000;
const POLL_MS = 2000;

type SaveState = 'saved' | 'saving' | 'unsaved' | 'error';

function isRunning(run: CodingRun | undefined) {
  return run?.status === 'Queued' || run?.status === 'Running';
}

function TestIcon({ outcome }: { outcome: string }) {
  if (outcome === 'Passed') return <CheckCircle2 size={15} className="shrink-0 text-emerald-600" aria-label="Passed" />;
  if (outcome === 'Failed') return <XCircle size={15} className="shrink-0 text-rose-600" aria-label="Failed" />;
  return <Circle size={15} className="shrink-0 text-ink-muted" aria-label="Not run yet" />;
}

export function CodingArena({ item, onAssessment, onError }: {
  item: AssessmentItem;
  onAssessment: (a: Assessment) => void;
  onError: (message: string | null) => void;
}) {
  const url = `${base}/items/${item.id}`;
  const [task, setTask] = useState<CodingTask | null>(null);
  const [contents, setContents] = useState<Record<string, string>>({});
  const [active, setActive] = useState('');
  const [save, setSave] = useState<SaveState>('saved');
  const [busy, setBusy] = useState<'run' | 'submit' | 'skip' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const dirty = useRef(false);
  const latest = useRef<Record<string, string>>({});

  /** P06-04: an approved agent change rewrote a file on the server; bring the editor back in step with it. */
  const reloadAfterAgent = useCallback((_view: AgentView) => {
    api.get<CodingTask>(url + '/coding').then((t) => {
      setTask(t);
      const next = Object.fromEntries(t.files.map((f) => [f.path, f.content]));
      latest.current = next;
      setContents(next);
    }).catch(() => undefined);
  }, [url]);

  const editableFiles = useCallback(
    () => (task?.files ?? []).filter((f) => f.editable).map((f) => ({ path: f.path, content: latest.current[f.path] ?? f.content })),
    [task],
  );

  useEffect(() => {
    let live = true;
    api.get<CodingTask>(url + '/coding').then((t) => {
      if (!live) return;
      setTask(t);
      const initial = Object.fromEntries(t.files.map((f) => [f.path, f.content]));
      latest.current = initial;
      setContents(initial);
      setActive(t.files.find((f) => f.editable)?.path ?? t.files[0]?.path ?? '');
    }).catch((e) => onError(e instanceof ApiError ? e.message : 'Could not load the coding task.'));
    return () => { live = false; };
  }, [url, onError]);

  const saveNow = useCallback(async () => {
    if (!dirty.current || !task?.canEdit) return;
    dirty.current = false;
    setSave('saving');
    try {
      const t = await api.put<CodingTask>(url + '/coding', { files: editableFiles() });
      setTask((old) => (old ? { ...t, files: old.files } : t)); // keep what is on screen; the server copy is the same text
      setSave(dirty.current ? 'unsaved' : 'saved');
    } catch {
      dirty.current = true;
      setSave('error');
    }
  }, [url, task?.canEdit, editableFiles]);

  useEffect(() => {
    const id = window.setInterval(() => void saveNow(), AUTOSAVE_MS);
    return () => window.clearInterval(id);
  }, [saveNow]);

  // While a run is waiting or running, check for its result.
  const lastRun = task?.runs[0];
  useEffect(() => {
    if (!isRunning(lastRun)) return;
    const id = window.setTimeout(() => {
      api.get<CodingTask>(url + '/coding').then((t) => setTask((old) => (old ? { ...t, files: old.files } : t))).catch(() => undefined);
    }, POLL_MS);
    return () => window.clearTimeout(id);
  }, [lastRun, url]);

  function change(path: string, content: string) {
    latest.current = { ...latest.current, [path]: content };
    setContents(latest.current);
    dirty.current = true;
    setSave('unsaved');
  }

  async function runTests() {
    setBusy('run');
    onError(null);
    try {
      dirty.current = false;
      const t = await api.post<CodingTask>(url + '/coding/run', { files: editableFiles() });
      setTask((old) => (old ? { ...t, files: old.files } : t));
      setSave('saved');
    } catch (e) {
      dirty.current = true;
      onError(e instanceof ApiError ? e.message : 'Could not reach the server. Your code is kept here; try again.');
    } finally {
      setBusy(null);
    }
  }

  async function finish(kind: 'submit' | 'skip') {
    setBusy(kind);
    onError(null);
    try {
      onAssessment(kind === 'submit'
        ? await api.post<Assessment>(url + '/coding/submit', { files: editableFiles() })
        : await api.post<Assessment>(url + '/skip'));
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'Could not reach the server. Your code is kept here; try again.');
      setBusy(null);
      setConfirming(false);
    }
  }

  if (!task) return <p className="text-sm text-ink-muted" role="status">Loading the coding task…</p>;

  const passed = lastRun?.tests.filter((t) => t.outcome === 'Passed').length ?? 0;
  const checks = lastRun?.tests ?? [];
  const runsLeft = task.maxRuns - task.runsUsed;
  const locked = !task.canEdit;
  const saveText = { saved: task.savedAt ? `Saved ${new Date(task.savedAt).toLocaleTimeString()}` : 'Saves automatically', saving: 'Saving…', unsaved: 'Not saved yet', error: 'Not saved — retrying' }[save];

  return (
    <section aria-label={task.title} className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
        <h2 className="text-[15px] font-semibold">{task.title}</h2>
        <span className="text-xs text-ink-muted">{task.language === 'sql' ? 'PostgreSQL 18' : '.NET 10 · C#'}</span>
        <div className="flex-1" />
        <span role="status" className={cn('text-[13px]', save === 'error' ? 'text-rose-700' : 'text-ink-muted')}>{saveText}</span>
      </div>

      <div className="grid lg:h-[clamp(640px,calc(100vh-180px),860px)] lg:grid-cols-[210px_minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)_230px]">
        {/* Files */}
        <nav aria-label="Project files" className="border-b border-line bg-page px-2 py-3 font-mono text-[13px] lg:border-b-0 lg:border-r">
          <p className="px-2 pb-1.5 font-sans text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Files</p>
          <ul className="flex flex-col gap-0.5">
            {task.files.map((f) => (
              <li key={f.path}>
                <button
                  type="button"
                  onClick={() => setActive(f.path)}
                  aria-current={f.path === active ? 'true' : undefined}
                  title={f.editable ? `${f.path} — you can edit this file` : `${f.path} — read only`}
                  className={cn('flex w-full items-center gap-1.5 rounded px-2 py-1 text-left leading-5',
                    f.path === active ? 'bg-indigo-50 font-medium text-cyan-700' : 'text-slate-700 hover:bg-slate-100')}
                >
                  {f.editable ? <FileCode2 size={14} className="shrink-0" aria-hidden /> : <Lock size={13} className="shrink-0 text-ink-muted" aria-hidden />}
                  <span className="min-w-0 truncate">{f.path.split('/').pop()}</span>
                  {f.editable && contents[f.path] !== task.files.find((x) => x.path === f.path)?.content && <span aria-label="changed" className="ml-auto text-primary">●</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 px-2 font-sans text-xs leading-snug text-ink-muted"><Lock size={11} className="mr-1 inline" aria-hidden />Read-only files are for reference.</p>
        </nav>

        {/* Editor */}
        <div className="flex min-h-[360px] min-w-0 flex-col bg-white lg:min-h-0">
          <div className="flex h-[38px] items-center gap-2 self-start border-b border-line bg-page px-4 font-mono text-[13px] font-medium shadow-[inset_0_-2px_0_var(--color-primary)]">
            {active}
            {!task.files.find((f) => f.path === active)?.editable && <span className="font-sans text-xs font-normal text-ink-muted">· read only</span>}
          </div>
          <div className="min-h-0 flex-1">
            <CodeEditor
              files={task.files.map((f) => ({ ...f, content: contents[f.path] ?? f.content }))}
              activePath={active}
              language={task.language}
              disabled={locked}
              onChange={change}
              onPaste={(chars) => void api.post(`${base}/events`, { kind: 'paste', value: chars, itemId: item.id }).catch(() => undefined)}
            />
          </div>
        </div>

        {/* Task brief and checks */}
        <aside aria-labelledby="task-h" className="flex min-h-0 flex-col gap-4 overflow-y-auto border-t border-line bg-page p-4 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-t-0">
          <div>
            <h3 id="task-h" className="text-[15px] font-semibold">The task</h3>
            <p className="mt-1 text-sm text-slate-700">{task.summary}</p>
          </div>
          <div className="space-y-2 text-[13px] leading-relaxed text-ink">
            {task.instructions.map((line, i) => <p key={i}>{line}</p>)}
          </div>
          {task.addedRequirement && (
            <section aria-labelledby="changed-h" role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <h3 id="changed-h" className="text-[13px] font-semibold text-amber-900">The brief has changed</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-amber-900">{task.addedRequirement}</p>
            </section>
          )}
          <AgentPanel
            itemId={item.id}
            language={task.language}
            locked={locked}
            files={editableFiles}
            onApplied={reloadAfterAgent}
            onError={onError}
          />
          <section aria-labelledby="checks-h" className="rounded-lg border border-line bg-surface p-3">
            <h3 id="checks-h" className="text-[13px] font-semibold">Checks {lastRun && lastRun.status === 'Completed' && <span className="font-mono font-medium text-ink-muted">{passed}/{checks.length}</span>}</h3>
            <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
              {(checks.length ? checks : []).map((t) => (
                <li key={t.name} className="flex items-start gap-2"><TestIcon outcome={t.outcome} /><span>{t.description}</span></li>
              ))}
              {checks.length === 0 && <li className="text-ink-muted">Run the tests to see which checks pass.</li>}
            </ul>
          </section>
          <div className="mt-auto space-y-2 border-t border-line pt-3">
            <p className="text-xs text-ink-muted">Test runs used: {task.runsUsed} of {task.maxRuns}. Submitting runs the tests one final time.</p>
            {locked ? (
              <p className="text-sm text-ink-muted">This task can no longer be changed.</p>
            ) : confirming ? (
              <div role="group" aria-label="Confirm submit" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
                <p className="text-sm font-medium text-amber-900">Submit now? You cannot change this task afterwards.</p>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy !== null} onClick={() => void finish('submit')}>{busy === 'submit' ? 'Submitting…' : 'Yes, submit'}</Button>
                  <Button variant="secondary" disabled={busy !== null} onClick={() => setConfirming(false)}>Keep working</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy !== null} onClick={() => setConfirming(true)}>Submit this task</Button>
                <Button variant="ghost" disabled={busy !== null} onClick={() => void finish('skip')}>{busy === 'skip' ? 'Skipping…' : 'Skip task'}</Button>
              </div>
            )}
          </div>
        </aside>

        {/* Tests */}
        <section aria-label="Test runs" className="flex min-h-[200px] min-w-0 flex-col bg-gradient-to-br from-sidebar to-sidebar-2 text-slate-200 lg:col-span-2 lg:col-start-1 lg:row-start-2">
          <div className="flex flex-wrap items-center gap-3 border-b border-indigo-800 px-4 py-2 lg:h-11 lg:py-0">
            <h3 className="text-[13px] font-semibold text-white">Tests</h3>
            <span role="status" aria-live="polite" className="min-w-0 flex-1 truncate text-xs text-slate-300">
              {lastRun ? lastRun.summary : 'Not run yet.'}
            </span>
            <button
              type="button"
              disabled={locked || busy !== null || isRunning(lastRun) || runsLeft <= 0}
              onClick={() => void runTests()}
              className="h-[30px] rounded-md bg-cyan-400 px-3.5 text-[13px] font-semibold text-ink transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === 'run' || isRunning(lastRun) ? 'Running…' : `▶ Run tests${runsLeft <= 3 ? ` (${runsLeft} left)` : ''}`}
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-2.5 font-mono text-[12.5px] leading-[21px]">
            {lastRun?.status === 'NotAssessed' && <p className="font-sans text-amber-200">Our test system had a problem with this run. It does not count against you — run the tests again.</p>}
            {lastRun?.tests.some((t) => t.outcome !== 'NotRun') && (
              <ul className="mb-2">
                {lastRun.tests.map((t) => (
                  <li key={t.name}>
                    <span className={t.outcome === 'Passed' ? 'text-green-400' : t.outcome === 'Failed' ? 'text-rose-300' : 'text-slate-400'}>{t.outcome.padEnd(7)}</span> {t.description}
                  </li>
                ))}
              </ul>
            )}
            {lastRun?.output && <pre className="m-0 whitespace-pre-wrap break-words text-slate-300">{lastRun.output}</pre>}
            {!lastRun && <p className="font-sans text-slate-400">Press Run tests to build your code and run the checks in a locked-down sandbox (no internet).</p>}
          </div>
        </section>
      </div>
    </section>
  );
}
