import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SessionProvider, type Session } from '../auth/session';
import { StatusChip } from '../components/ui/StatusChip';
import { AppRoutes } from './AppRoutes';

function renderAt(path: string, session: Session | null = null) {
  return render(
    <SessionProvider session={session}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SessionProvider>,
  );
}

const recruiterInAcme: Session = { userId: 'u1', tenantId: 'acme', portals: ['recruiter'] };

describe('portal route guards', () => {
  it.each([
    '/candidate/invitations',
    '/org/acme/recruiter/overview',
    '/org/acme/evaluator/queue',
    '/org/acme/admin/team',
    '/platform/companies',
  ])('sends signed-out visitors from %s to sign-in', (path) => {
    renderAt(path);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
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
