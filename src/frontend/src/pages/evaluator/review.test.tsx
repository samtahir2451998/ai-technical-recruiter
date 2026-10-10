import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { DecisionBrief } from '../recruiter/DecisionBrief';
import { DecisionBriefs } from '../recruiter/DecisionBriefs';
import { EvidenceTrail } from '../recruiter/EvidenceTrail';
import { CodeReview } from './CodeReview';
import { EvaluatorHistory } from './History';
import { ReviewQueue } from './ReviewQueue';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/org/:tenantId/evaluator/queue" element={<ReviewQueue />} />
        <Route path="/org/:tenantId/evaluator/queue/:reviewId" element={<CodeReview />} />
        <Route path="/org/:tenantId/evaluator/history" element={<EvaluatorHistory />} />
        <Route path="/org/:tenantId/recruiter/briefs" element={<DecisionBriefs />} />
        <Route path="/org/:tenantId/recruiter/briefs/:briefId" element={<DecisionBrief />} />
        <Route path="/org/:tenantId/recruiter/briefs/:briefId/evidence" element={<EvidenceTrail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('review and decision screens (sample data until Phase 7)', () => {
  it.each([
    '/org/acme/evaluator/queue',
    '/org/acme/evaluator/queue/c-20498',
    '/org/acme/evaluator/history',
    '/org/acme/recruiter/briefs',
    '/org/acme/recruiter/briefs/c-20481',
    '/org/acme/recruiter/briefs/c-20481/evidence',
  ])('%s renders, is marked as sample data and never says "verdict"', (path) => {
    const { container } = renderAt(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(/Sample data/).length).toBeGreaterThan(0);
    expect(container.textContent?.toLowerCase()).not.toContain('verdict');
  });

  it('does not let anyone lock a decision before the review API exists', () => {
    renderAt('/org/acme/evaluator/queue/c-20498');
    expect(screen.getByRole('button', { name: 'Submit and lock' })).toBeDisabled();
    renderAt('/org/acme/recruiter/briefs/c-20481');
    expect(screen.getByRole('button', { name: 'Confirm AI suggestion' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Override' })).toBeDisabled();
  });

  it('keeps a review blocked while a possible conflict is unresolved', () => {
    renderAt('/org/acme/evaluator/queue/c-20474');
    expect(screen.getByRole('heading', { name: /not ready to start/ })).toBeInTheDocument();
  });
});
