import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InviteCandidates } from './InviteCandidates';

function renderInvite() {
  return render(
    <MemoryRouter initialEntries={['/org/acme/recruiter/candidates/invite']}>
      <Routes>
        <Route path="org/:tenantId/recruiter/candidates/invite" element={<InviteCandidates />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('invite candidates page (core behaviour moved from the candidates list)', () => {
  it("sends the invitation to the current workspace's API only and confirms it", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    renderInvite();

    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'maya@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Role/), { target: { value: 'Senior .NET Engineer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Invitation emailed to maya@example.com.');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/v1/tenants/acme/candidate-invitations');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: 'maya@example.com', displayName: null, roleTitle: 'Senior .NET Engineer', expiresInDays: 14 });
  });

  it('shows the API error and no success message when the invite fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ errors: { email: ['Enter a valid email.'] } }), {
      status: 400, headers: { 'content-type': 'application/problem+json' },
    })));
    renderInvite();

    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));

    expect(await screen.findAllByText('Enter a valid email.')).not.toHaveLength(0);
    expect(screen.queryByText(/Invitation emailed/)).not.toBeInTheDocument();
  });
});
