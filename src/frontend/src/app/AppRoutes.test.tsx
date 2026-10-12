import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { portalsFor, SessionProvider, type Session } from '../auth/session';
import { StatusChip } from '../components/ui/StatusChip';
import { AppRoutes, phaseFor } from './AppRoutes';

function renderAt(path: string, session: Session | null = null) {
  return render(
    <SessionProvider session={session}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SessionProvider>,
  );
}

const recruiterInAcme: Session = {
  userId: 'u1',
  workspaces: [{ tenantId: 'acme', tenantName: 'Acme', role: 'Member', portals: ['recruiter'] }],
};

describe('portal route guards', () => {
  it.each([
    '/org/acme/recruiter/overview',
    '/org/acme/evaluator/queue',
    '/org/acme/admin/team',
    '/platform/companies',
  ])('sends signed-out visitors from %s to sign-in', (path) => {
    renderAt(path);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('sends a candidate without a session back to their invitation email, never to staff sign-in', async () => {
    renderAt('/candidate/invitations');
    expect(await screen.findByRole('heading', { name: /Open the link from your invitation email/ })).toBeInTheDocument();
  });

  it('shows a clear message when an invitation link has no token', () => {
    renderAt('/invite');
    expect(screen.getByRole('heading', { level: 1, name: /This link doesn't work/ })).toBeInTheDocument();
  });

  it('blocks a recruiter from another company workspace (cross-tenant)', () => {
    renderAt('/org/globex/recruiter/overview', recruiterInAcme);
    expect(screen.getByRole('heading', { name: /don't have access/i })).toBeInTheDocument();
  });

  it('blocks a recruiter from the platform admin portal (cross-role)', () => {
    renderAt('/platform/companies', recruiterInAcme);
    expect(screen.getByRole('heading', { name: /don't have access/i })).toBeInTheDocument();
  });

  it('blocks a recruiter from the evaluator portal of their own company', () => {
    renderAt('/org/acme/evaluator/queue', recruiterInAcme);
    expect(screen.getByRole('heading', { name: /don't have access/i })).toBeInTheDocument();
  });

  it('shows the recruiter shell with its menu for an allowed session', () => {
    renderAt('/org/acme/recruiter/candidates', recruiterInAcme);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Candidates/ })).toHaveAttribute('aria-current', 'page');
  });
});

describe('role to portal mapping (mirrors server permissions)', () => {
  it('gives Owners admin, recruiter and evaluator; Evaluators only evaluator', () => {
    expect(portalsFor({ role: 'Owner', canReviewScores: true })).toEqual(['admin', 'recruiter', 'evaluator']);
    expect(portalsFor({ role: 'Evaluator', canReviewScores: true })).toEqual(['evaluator']);
    expect(portalsFor({ role: 'Member', canReviewScores: false })).toEqual(['recruiter']);
    expect(portalsFor({ role: 'Member', canReviewScores: true })).toEqual(['recruiter', 'evaluator']);
  });

  it('blocks an Evaluator from the admin team page', () => {
    const evaluator: Session = { userId: 'u2', workspaces: [{ tenantId: 'acme', tenantName: 'Acme', role: 'Evaluator', portals: ['evaluator'] }] };
    renderAt('/org/acme/admin/team', evaluator);
    expect(screen.getByRole('heading', { name: /don't have access/i })).toBeInTheDocument();
  });
});

describe('not-built placeholders', () => {
  it('name the phase that connects real data to each screen, never a finished one', () => {
    expect(phaseFor('admin', 'billing')).toBe('Phase 9');
    expect(phaseFor('recruiter', 'sessions')).toBe('Phase 8');
    expect(phaseFor('platform', 'companies')).toBe('Phase 10');
  });
});

describe('public routes', () => {
  it('renders the landing page hero', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: /Agents run the assessment/ })).toBeInTheDocument();
  });

  it('shows not found for unknown URLs', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('StatusChip', () => {
  it('keeps icon and label on one line', () => {
    render(<StatusChip status="accepted" />);
    const chip = screen.getByTestId('status-chip');
    expect(chip).toHaveTextContent('Accepted');
    expect(chip.className).toContain('whitespace-nowrap');
  });
});
