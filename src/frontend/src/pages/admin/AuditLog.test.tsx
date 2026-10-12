import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from './AuditLog';

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('audit log (live)', () => {
  it("shows the workspace's real entries in plain words, with team members' names", async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve(json(url.includes('/members')
      ? [{ userId: 'u-1', email: 'sana@acme.test', displayName: 'Sana Malik' }]
      : [
        { id: 'e-2', occurredAt: '2026-10-12T10:05:00Z', actorUserId: 'u-1', action: 'candidate.invited', outcome: 'Success', targetType: 'invitation', targetId: 'abcd1234-0000', detail: null },
        { id: 'e-1', occurredAt: '2026-10-12T10:00:00Z', actorUserId: null, action: 'assessment.completed', outcome: 'Success', targetType: 'assessment', targetId: null, detail: null },
      ])));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter initialEntries={['/org/acme/admin/audit']}>
        <Routes><Route path="org/:tenantId/admin/audit" element={<AuditLog />} /></Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: 'Invited a candidate' })).toBeInTheDocument();
    expect(screen.getAllByText('Sana Malik')).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Assessment completed' })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/tenants/acme/audit?limit=100'); // this workspace only, newest first
    expect(screen.queryByText(/sample/i)).not.toBeInTheDocument();
  });
});
