import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssessmentItem, CodingTask } from '../../lib/api';
import { CodingArena } from './CodingArena';

// Monaco needs a real browser; plain elements stand in for it here.
vi.mock('../../components/code/DiffView', () => ({
  DiffView: ({ path }: { path: string }) => <pre data-testid="diff-view">{path}</pre>,
}));

// Monaco needs a real browser; a plain textarea stands in for it here.
vi.mock('../../components/code/CodeEditor', () => ({
  CodeEditor: ({ files, activePath, onChange }: { files: { path: string; content: string }[]; activePath: string; onChange: (p: string, c: string) => void }) => (
    <textarea aria-label="Code editor" value={files.find((f) => f.path === activePath)?.content ?? ''} onChange={(e) => onChange(activePath, e.target.value)} />
  ),
}));

const item = { id: 'item-1', stage: 2, kind: 'Fixed', status: 'Open', question: 'Fix it', scenario: 'orders-api-bugfix@1' } as AssessmentItem;

const task = (runs: CodingTask['runs'] = []): CodingTask => ({
  itemId: 'item-1', scenario: 'orders-api-bugfix@1', title: 'Fix the Orders API', summary: 'Three bugs.', instructions: ['Fix OrderService.cs.'],
  language: 'csharp', savedAt: null, canEdit: true, runsUsed: runs.length, maxRuns: 15, runs, addedRequirement: null,
  files: [
    { path: 'src/OrdersApi/OrderService.cs', content: 'class A {}', editable: true },
    { path: 'src/OrdersApi/Program.cs', content: 'app.Run();', editable: false },
  ],
});

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('coding task screen (P05-02)', () => {
  it('runs the edited files in the sandbox, shows the checks, and asks before submitting', async () => {
    const finished = task([{ runId: 'r1', requestedAt: '2026-10-12T10:00:00Z', final: false, status: 'Completed', exitReason: 'TestsFailed',
      summary: '3 of 4 tests passed.', output: 'Assert.Equal() Failure', tests: [
        { name: 'a', description: 'Discount is applied', outcome: 'Failed' },
        { name: 'b', description: 'Missing order returns 404', outcome: 'Passed' },
      ] }]);
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => Promise.resolve(json(init?.method === 'POST' ? finished : task())));
    vi.stubGlobal('fetch', fetchMock);
    render(<CodingArena item={item} onAssessment={vi.fn()} onError={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Fix the Orders API' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Program\.cs/ })).toHaveAttribute('title', expect.stringContaining('read only'));

    fireEvent.change(screen.getByLabelText('Code editor'), { target: { value: 'class Fixed {}' } });
    fireEvent.click(screen.getByRole('button', { name: /Run tests/ }));

    expect(await screen.findAllByText('3 of 4 tests passed.')).not.toHaveLength(0);
    expect(screen.getAllByText('Discount is applied')).not.toHaveLength(0);
    const [url, init] = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(url).toBe('/api/v1/candidate/assessment/items/item-1/coding/run');
    expect(JSON.parse(init!.body as string)).toEqual({ files: [{ path: 'src/OrdersApi/OrderService.cs', content: 'class Fixed {}' }] }); // editable files only

    fireEvent.click(screen.getByRole('button', { name: 'Submit this task' }));
    expect(screen.getByText(/cannot change this task afterwards/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/coding/submit'))).toBe(false); // nothing sent until confirmed
  });
});
