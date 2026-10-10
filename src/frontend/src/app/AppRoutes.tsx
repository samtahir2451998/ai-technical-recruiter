import { Navigate, Route, Routes, useParams } from 'react-router';
import { CandidateGate } from '../auth/candidateSession';
import { RequirePortal } from '../auth/session';
import { CandidateLayout } from '../components/layout/CandidateLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { StaffLayout } from '../components/layout/StaffLayout';
import { AdminSettings } from '../pages/admin/AdminSettings';
import { AuditLog } from '../pages/admin/AuditLog';
import { Billing } from '../pages/admin/Billing';
import { Policies } from '../pages/admin/Policies';
import { Team } from '../pages/admin/Team';
import { EmailCodeAuth } from '../pages/auth/EmailCodeAuth';
import { JoinRequested } from '../pages/auth/JoinRequested';
import { CreateWorkspace, Welcome } from '../pages/auth/Onboarding';
import { Assessment } from '../pages/candidate/Assessment';
import { CandidateInvitations, CandidateOnboarding, CandidatePrivacy } from '../pages/candidate/CandidatePages';
import { CandidateProfile } from '../pages/candidate/CandidateProfile';
import { CandidateStatus } from '../pages/candidate/CandidateStatus';
import { OpenInvitation } from '../pages/candidate/OpenInvitation';
import { CodeReview } from '../pages/evaluator/CodeReview';
import { EvaluatorHistory } from '../pages/evaluator/History';
import { ReviewQueue } from '../pages/evaluator/ReviewQueue';
import { GuestReview } from '../pages/guest/GuestReview';
import { Landing } from '../pages/Landing';
import { PlatformAuditExports } from '../pages/platform/AuditExports';
import { PlatformCompanies } from '../pages/platform/Companies';
import { PlatformIncidents } from '../pages/platform/Incidents';
import { PlatformModels } from '../pages/platform/Models';
import { PlatformSecurity } from '../pages/platform/Security';
import { PlatformStatus } from '../pages/platform/StatusPage';
import { ForCandidates } from '../pages/public/ForCandidates';
import { HowAiWorks } from '../pages/public/HowAiWorks';
import { Legal } from '../pages/public/Legal';
import { RequestPilot } from '../pages/public/RequestPilot';
import { SecurityPage } from '../pages/public/SecurityPage';
import { Adjudication } from '../pages/recruiter/Adjudication';
import { Candidates } from '../pages/recruiter/Candidates';
import { DecisionBrief } from '../pages/recruiter/DecisionBrief';
import { DecisionBriefs } from '../pages/recruiter/DecisionBriefs';
import { EvidenceTrail } from '../pages/recruiter/EvidenceTrail';
import { FlowBoard } from '../pages/recruiter/FlowBoard';
import { InviteCandidates } from '../pages/recruiter/InviteCandidates';
import { JobBlueprint } from '../pages/recruiter/JobBlueprint';
import { Jobs } from '../pages/recruiter/Jobs';
import { RecruiterOverview } from '../pages/recruiter/Overview';
import { RecruiterSettings } from '../pages/recruiter/RecruiterSettings';
import { Reviews } from '../pages/recruiter/Reviews';
import { Sessions } from '../pages/recruiter/Sessions';
import { SignalHealth } from '../pages/recruiter/SignalHealth';
import { Denied, LinkExpired, NotFound, PortalPlaceholder } from '../pages/Simple';
import { portalLabel, staffNav, type PortalId } from './portals';

type StaffPortal = Exclude<PortalId, 'candidate' | 'platform'>;

/** Which phase connects each screen to real data; screens show sample data until then. */
const buildPhase: Record<PortalId, Record<string, string>> = {
  recruiter: {
    overview: 'Phase 8', jobs: 'Phase 8', sessions: 'Phase 8', flow: 'Phase 8', reviews: 'Phase 7',
    briefs: 'Phase 7', 'signal-health': 'Phase 8', settings: 'Phase 9',
  },
  evaluator: { queue: 'Phase 7', history: 'Phase 7' },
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
      <StaffLayout base={base} groups={staffNav[portal]} roleLabel={portalLabel[portal]} />
    </RequirePortal>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="how-our-ai-works" element={<HowAiWorks />} />
        <Route path="for-candidates" element={<ForCandidates />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="request-pilot" element={<RequestPilot />} />
        <Route path="legal" element={<Legal />} />
        <Route path="denied" element={<Denied />} />
        <Route path="link-expired" element={<LinkExpired />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="sign-in" element={<EmailCodeAuth mode="sign-in" />} />
      <Route path="sign-up" element={<EmailCodeAuth mode="sign-up" />} />
      <Route path="welcome" element={<Welcome />} />
      <Route path="workspace/new" element={<CreateWorkspace />} />
      <Route path="join-requested" element={<JoinRequested />} />

      <Route path="invite" element={<OpenInvitation />} />
      {/* A11: one candidate shared with a guest reviewer by link (sample until Phase 7). */}
      <Route path="review/:token" element={<GuestReview />} />

      {/* Candidates have their own session (invitation link + email code), never a staff sign-in. */}
      <Route path="candidate" element={<CandidateGate><CandidateLayout /></CandidateGate>}>
        <Route index element={<Navigate to="invitations" replace />} />
        <Route path="invitations" element={<CandidateInvitations />} />
        <Route path="onboarding" element={<CandidateOnboarding />} />
        <Route path="assessment" element={<Assessment />} />
        <Route path="status" element={<CandidateStatus />} />
        <Route path="privacy" element={<CandidatePrivacy />} />
        <Route path="profile" element={<CandidateProfile />} />
        <Route path=":page" element={<PageFromParam portal="candidate" />} />
      </Route>

      <Route path="org/:tenantId/recruiter" element={<TenantPortal portal="recruiter" />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<RecruiterOverview />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/:jobId" element={<JobBlueprint />} />
        <Route path="candidates" element={<Candidates />} />
        <Route path="candidates/invite" element={<InviteCandidates />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="flow" element={<FlowBoard />} />
        <Route path="reviews" element={<Reviews />} />
        <Route path="reviews/:reviewId" element={<Adjudication />} />
        <Route path="briefs" element={<DecisionBriefs />} />
        <Route path="briefs/:briefId" element={<DecisionBrief />} />
        <Route path="briefs/:briefId/evidence" element={<EvidenceTrail />} />
        <Route path="signal-health" element={<SignalHealth />} />
        <Route path="settings" element={<RecruiterSettings />} />
        <Route path=":page" element={<PageFromParam portal="recruiter" />} />
      </Route>

      <Route path="org/:tenantId/evaluator" element={<TenantPortal portal="evaluator" />}>
        <Route index element={<Navigate to="queue" replace />} />
        <Route path="queue" element={<ReviewQueue />} />
        <Route path="queue/:reviewId" element={<CodeReview />} />
        <Route path="history" element={<EvaluatorHistory />} />
        <Route path=":page" element={<PageFromParam portal="evaluator" />} />
      </Route>

      <Route path="org/:tenantId/admin" element={<TenantPortal portal="admin" />}>
        <Route index element={<Navigate to="team" replace />} />
        <Route path="team" element={<Team />} />
        <Route path="policies" element={<Policies />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="billing" element={<Billing />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path=":page" element={<PageFromParam portal="admin" />} />
      </Route>

      <Route
        path="platform"
        element={
          <RequirePortal portal="platform">
            <StaffLayout base="/platform" groups={staffNav.platform} roleLabel={portalLabel.platform} />
          </RequirePortal>
        }
      >
        <Route index element={<Navigate to="companies" replace />} />
        <Route path="companies" element={<PlatformCompanies />} />
        <Route path="models" element={<PlatformModels />} />
        <Route path="security" element={<PlatformSecurity />} />
        <Route path="incidents" element={<PlatformIncidents />} />
        <Route path="audit-exports" element={<PlatformAuditExports />} />
        <Route path="status" element={<PlatformStatus />} />
        <Route path=":page" element={<PageFromParam portal="platform" />} />
      </Route>
    </Routes>
  );
}
