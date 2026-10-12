import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import { CandidateGate } from '../auth/candidateSession';
import { RequirePortal } from '../auth/session';
import { CandidateLayout } from '../components/layout/CandidateLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { StaffLayout } from '../components/layout/StaffLayout';
import { EmailCodeAuth } from '../pages/auth/EmailCodeAuth';
import { OpenInvitation } from '../pages/candidate/OpenInvitation';
import { Landing } from '../pages/Landing';
import { Denied, LinkExpired, NotFound, PortalPlaceholder } from '../pages/Simple';
import { portalLabel, staffNav, type PortalId } from './portals';

/** Each area is loaded only when it is opened (keeps the first download small). */
function page<M>(load: () => Promise<M>, name: keyof M) {
  return lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
}

const AdminSettings = page(() => import('../pages/admin/AdminSettings'), 'AdminSettings');
const AuditLog = page(() => import('../pages/admin/AuditLog'), 'AuditLog');
const Billing = page(() => import('../pages/admin/Billing'), 'Billing');
const Policies = page(() => import('../pages/admin/Policies'), 'Policies');
const Team = page(() => import('../pages/admin/Team'), 'Team');
const JoinRequested = page(() => import('../pages/auth/JoinRequested'), 'JoinRequested');
const CreateWorkspace = page(() => import('../pages/auth/Onboarding'), 'CreateWorkspace');
const Welcome = page(() => import('../pages/auth/Onboarding'), 'Welcome');
const Assessment = page(() => import('../pages/candidate/Assessment'), 'Assessment');
const CandidateInvitations = page(() => import('../pages/candidate/CandidatePages'), 'CandidateInvitations');
const CandidateOnboarding = page(() => import('../pages/candidate/CandidatePages'), 'CandidateOnboarding');
const CandidatePrivacy = page(() => import('../pages/candidate/CandidatePages'), 'CandidatePrivacy');
const CandidateProfile = page(() => import('../pages/candidate/CandidateProfile'), 'CandidateProfile');
const CandidateStatus = page(() => import('../pages/candidate/CandidateStatus'), 'CandidateStatus');
const CodeReview = page(() => import('../pages/evaluator/CodeReview'), 'CodeReview');
const EvaluatorHistory = page(() => import('../pages/evaluator/History'), 'EvaluatorHistory');
const ReviewQueue = page(() => import('../pages/evaluator/ReviewQueue'), 'ReviewQueue');
const GuestReview = page(() => import('../pages/guest/GuestReview'), 'GuestReview');
const PlatformAuditExports = page(() => import('../pages/platform/AuditExports'), 'PlatformAuditExports');
const PlatformCompanies = page(() => import('../pages/platform/Companies'), 'PlatformCompanies');
const PlatformIncidents = page(() => import('../pages/platform/Incidents'), 'PlatformIncidents');
const PlatformModels = page(() => import('../pages/platform/Models'), 'PlatformModels');
const PlatformSecurity = page(() => import('../pages/platform/Security'), 'PlatformSecurity');
const PlatformStatus = page(() => import('../pages/platform/StatusPage'), 'PlatformStatus');
const ForCandidates = page(() => import('../pages/public/ForCandidates'), 'ForCandidates');
const HowAiWorks = page(() => import('../pages/public/HowAiWorks'), 'HowAiWorks');
const Legal = page(() => import('../pages/public/Legal'), 'Legal');
const RequestPilot = page(() => import('../pages/public/RequestPilot'), 'RequestPilot');
const SecurityPage = page(() => import('../pages/public/SecurityPage'), 'SecurityPage');
const Adjudication = page(() => import('../pages/recruiter/Adjudication'), 'Adjudication');
const Candidates = page(() => import('../pages/recruiter/Candidates'), 'Candidates');
const DecisionBrief = page(() => import('../pages/recruiter/DecisionBrief'), 'DecisionBrief');
const DecisionBriefs = page(() => import('../pages/recruiter/DecisionBriefs'), 'DecisionBriefs');
const EvidenceTrail = page(() => import('../pages/recruiter/EvidenceTrail'), 'EvidenceTrail');
const FlowBoard = page(() => import('../pages/recruiter/FlowBoard'), 'FlowBoard');
const InviteCandidates = page(() => import('../pages/recruiter/InviteCandidates'), 'InviteCandidates');
const JobBlueprint = page(() => import('../pages/recruiter/JobBlueprint'), 'JobBlueprint');
const Jobs = page(() => import('../pages/recruiter/Jobs'), 'Jobs');
const RecruiterOverview = page(() => import('../pages/recruiter/Overview'), 'RecruiterOverview');
const RecruiterSettings = page(() => import('../pages/recruiter/RecruiterSettings'), 'RecruiterSettings');
const Reviews = page(() => import('../pages/recruiter/Reviews'), 'Reviews');
const Sessions = page(() => import('../pages/recruiter/Sessions'), 'Sessions');
const SignalHealth = page(() => import('../pages/recruiter/SignalHealth'), 'SignalHealth');
/** Development-only design preview of the interview screens (sample data); its route exists only in dev builds. */
const InterviewPreview = import.meta.env.DEV
  ? page(() => import('../pages/preview/InterviewPreview'), 'InterviewPreview')
  : null;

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

const platformPages = (
  <>
    <Route index element={<Navigate to="companies" replace />} />
    <Route path="companies" element={<PlatformCompanies />} />
    <Route path="models" element={<PlatformModels />} />
    <Route path="security" element={<PlatformSecurity />} />
    <Route path="incidents" element={<PlatformIncidents />} />
    <Route path="audit-exports" element={<PlatformAuditExports />} />
    <Route path="status" element={<PlatformStatus />} />
    <Route path=":page" element={<PageFromParam portal="platform" />} />
  </>
);

export function AppRoutes() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-ink-muted" role="status">Loading…</p>}>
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
        {import.meta.env.DEV && InterviewPreview && <Route path="preview/interview" element={<InterviewPreview />} />}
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
        {platformPages}
      </Route>

      {/* Development only: platform screens with sample data, viewable before platform staff accounts exist (Phase 10). */}
      {import.meta.env.DEV && (
        <Route path="preview/platform" element={<StaffLayout base="/preview/platform" groups={staffNav.platform} roleLabel={portalLabel.platform} />}>
          {platformPages}
        </Route>
      )}
    </Routes>
    </Suspense>
  );
}
