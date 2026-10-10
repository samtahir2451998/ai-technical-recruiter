import { Navigate, Route, Routes, useParams } from 'react-router';
import { CandidateGate } from '../auth/candidateSession';
import { RequirePortal } from '../auth/session';
import { CandidateLayout } from '../components/layout/CandidateLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { StaffLayout } from '../components/layout/StaffLayout';
import { Policies } from '../pages/admin/Policies';
import { Team } from '../pages/admin/Team';
import { EmailCodeAuth } from '../pages/auth/EmailCodeAuth';
import { CreateWorkspace, Welcome } from '../pages/auth/Onboarding';
import { Assessment } from '../pages/candidate/Assessment';
import { CandidateInvitations, CandidateOnboarding, CandidatePrivacy } from '../pages/candidate/CandidatePages';
import { OpenInvitation } from '../pages/candidate/OpenInvitation';
import { Landing } from '../pages/Landing';
import { Candidates } from '../pages/recruiter/Candidates';
import { ComingSoon, Denied, NotFound, PortalPlaceholder } from '../pages/Simple';
import { staffNav, type PortalId } from './portals';

type StaffPortal = Exclude<PortalId, 'candidate' | 'platform'>;

const roleLabel: Record<Exclude<PortalId, 'candidate'>, string> = {
  recruiter: 'Recruiter',
  evaluator: 'Evaluator',
  admin: 'Owner',
  platform: 'Platform admin',
};

/** Which phase builds each not-yet-built screen (from the GitHub milestones), so placeholders never promise a finished phase. */
const buildPhase: Record<PortalId, Record<string, string>> = {
  recruiter: {
    overview: 'Phase 8', jobs: 'Phase 8', sessions: 'Phase 4', flow: 'Phase 8', blueprints: 'Phase 8',
    briefs: 'Phase 7', 'signal-health': 'Phase 8',
  },
  evaluator: { queue: 'Phase 7', decisions: 'Phase 7' },
  admin: { audit: 'Phase 8', billing: 'Phase 9', settings: 'Phase 9' },
  platform: {},
  candidate: { status: 'Phase 8', profile: 'Phase 8' },
};

const defaultPhase: Record<PortalId, string> = {
  recruiter: 'Phase 8', evaluator: 'Phase 7', admin: 'Phase 9', platform: 'Phase 10', candidate: 'Phase 8',
};

export function phaseFor(portal: PortalId, page: string): string {
  return buildPhase[portal][page] ?? defaultPhase[portal];
}

function PageFromParam({ portal }: { portal: PortalId }) {
  const { page = '' } = useParams();
  const title = page.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return <PortalPlaceholder title={title} phase={phaseFor(portal, page)} />;
}

function TenantPortal({ portal }: { portal: StaffPortal }) {
  const { tenantId = '' } = useParams();
  const base = `/org/${encodeURIComponent(tenantId)}/${portal}`;
  return (
    <RequirePortal portal={portal} tenantId={tenantId}>
      <StaffLayout base={base} groups={staffNav[portal]} roleLabel={roleLabel[portal]} />
    </RequirePortal>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="how-our-ai-works" element={<ComingSoon title="How our AI works" />} />
        <Route path="for-candidates" element={<ComingSoon title="Before your assessment" />} />
        <Route path="security" element={<ComingSoon title="Security and privacy" />} />
        <Route path="request-pilot" element={<ComingSoon title="Request a pilot" />} />
        <Route path="legal" element={<ComingSoon title="Legal (draft, needs legal review)" />} />
        <Route path="denied" element={<Denied />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="sign-in" element={<EmailCodeAuth mode="sign-in" />} />
      <Route path="sign-up" element={<EmailCodeAuth mode="sign-up" />} />
      <Route path="welcome" element={<Welcome />} />
      <Route path="workspace/new" element={<CreateWorkspace />} />

      <Route path="invite" element={<OpenInvitation />} />

      {/* Candidates have their own session (invitation link + email code), never a staff sign-in. */}
      <Route path="candidate" element={<CandidateGate><CandidateLayout /></CandidateGate>}>
        <Route index element={<Navigate to="invitations" replace />} />
        <Route path="invitations" element={<CandidateInvitations />} />
        <Route path="onboarding" element={<CandidateOnboarding />} />
        <Route path="privacy" element={<CandidatePrivacy />} />
        <Route path="assessment" element={<Assessment />} />
        <Route path=":page" element={<PageFromParam portal="candidate" />} />
      </Route>

      {(['recruiter', 'evaluator', 'admin'] as const).map((portal) => (
        <Route key={portal} path={`org/:tenantId/${portal}`} element={<TenantPortal portal={portal} />}>
          <Route index element={<Navigate to={staffNav[portal][0]!.items[0]!.path} replace />} />
          {portal === 'admin' && <Route path="team" element={<Team />} />}
          {portal === 'admin' && <Route path="policies" element={<Policies />} />}
          {portal === 'recruiter' && <Route path="candidates" element={<Candidates />} />}
          <Route path=":page" element={<PageFromParam portal={portal} />} />
        </Route>
      ))}

      <Route
        path="platform"
        element={
          <RequirePortal portal="platform">
            <StaffLayout base="/platform" groups={staffNav.platform} roleLabel={roleLabel.platform} />
          </RequirePortal>
        }
      >
        <Route index element={<Navigate to="companies" replace />} />
        <Route path=":page" element={<PageFromParam portal="platform" />} />
      </Route>
    </Routes>
  );
}
