# Five Role-Based Portals — Binding UI, Security and Acceptance Specification

## Mandatory Phase 0 prerequisite: competitor UI reference discovery
BEFORE ANY UI design, frontend implementation, design-system approval, wireframe, or portal coding:
1. Claude Code MUST directly ask the project owner: **"Please send me the website links of the competitors you want me to study (for example HackerRank Chakra and CodeSignal), including any public product tours or screenshots you want considered. I will inspect their publicly accessible UI, flows, navigation and visible features, then propose an original UI design for AI Technical Recruiter 2.0. Please also tell me whether you have authorized reference screenshots or access to product demos."**
2. STOP after the request if no links are provided. Record `COMPETITOR_LINKS_PENDING`; Phase 0 UI research gate is BLOCKED. Do not assume links, fabricate review findings, or silently proceed to UI implementation.
3. When links are supplied, browse/research pages only with authorized tools and user-permitted access. Do not bypass sign-in, paywalls, robots, site restrictions, or scrape protected data. If browser access is unavailable, disclose that limitation and request public screenshots, tours or written descriptions; do not claim to have explored inaccessible pages.
4. Produce `docs/COMPETITOR_UI_RESEARCH.md` with URLs, review date, observable site evidence/screenshots when permitted, navigation inventory, interaction patterns, accessibility observations, feature gaps, differentiated opportunities, and a feature comparison matrix. Separate directly observed from inferred features. Cite source links.
5. Produce `docs/UI_BLUEPRINT.md` with **original** information architecture, low-fidelity wireframes, component inventory, responsive patterns, keyboard/accessibility provisions, five portal sitemaps, user journeys, design tokens and screen-by-screen acceptance criteria. Do NOT copy competitor branding, logos, source code, copyrighted layouts or visual assets. Request owner signoff on the original blueprint before frontend work.
6. Mark `COMPETITOR_REVIEW_APPROVED` only after explicit owner approval. Phase 0 and Phase 1 UI portion cannot be declared ready while pending; backend/security tasks may be proposed separately but not self-authorized.

## Common rules
One React + TypeScript SPA with routed, role-specific workspaces; backend authorization is authoritative. Roles: PlatformSuperAdmin, CompanyAdmin, Recruiter, TechnicalEvaluator, Candidate. A user can have different memberships across tenants; scope actions to selected tenant. Deny by default. Platform support access to candidate data requires a time-bound, justified, audited break-glass workflow and customer/legal authorization. No direct admin access as default. Candidate receives only own permitted assessment data. Screens use accessibility-first responsive layouts and tested empty/loading/error/denied states.

## Portal 1 — Platform Super Admin (`/platform/*`)
**Purpose:** Operate commercial SaaS across tenants without default unrestricted candidate-data access.
Pages:
- `/platform/overview`: tenant count, subscription health, assessment volume, infrastructure health, errors and monthly usage; drill-down respects sensitive-data restrictions.
- `/platform/companies`: provision/suspend tenant, plan assignment, status, region and contact management, audit each action.
- `/platform/subscriptions`: plan catalog, invoices/usage aggregates, billing provider adapters, entitlements, rate-limit and quota configuration.
- `/platform/users`: platform staff RBAC and audited admin lifecycle; no silent tenant impersonation.
- `/platform/models`: local LLM/STT/TTS catalog, approved model versions, benchmark results, rollout/rollback and license manifest.
- `/platform/assessment-library`: approved global scenario versions, publishing, deprecation and content review.
- `/platform/operations`: job failures, queue metrics, worker status, storage, cost and AI inference latency.
- `/platform/security`: audit export, security incidents, privacy requests queue, policy configuration and break-glass approvals.
- `/platform/support`: tenant tickets, request tracking and minimal redacted diagnostics.
Acceptance: only PlatformSuperAdmin can access; tenant candidate identifiers redacted by default; every mutation audited; model rollout gated by regression tests; simulated least-privilege/break-glass negative tests.

## Portal 2 — Company Admin (`/org/{tenantId}/admin/*`)
**Purpose:** Configure one employer's company account.
Pages:
- `overview`: organization usage, jobs, assessment activity, team seats and pending company actions.
- `team`: user invitations, role assignment/revocation and membership audit.
- `departments`: manage business units and job ownership.
- `jobs`: department-wide job templates and assigned recruiters.
- `assessments`: company-specific assessment templates, approved competency mappings and rubric version management.
- `integrations`: webhook keys, ATS settings, integration diagnostics; least-scope credentials.
- `billing`: subscription, quotas and invoices visible only to billing-authorized members.
- `policies`: data retention, region, recording defaults, notices, accommodations and allowed AI-assistance policy within platform-wide legal boundaries.
- `audit`: organization administrative changes, privacy requests and exports.
Acceptance: cross-tenant requests return denied; cannot grant self platform role; billing has separate permission; settings cannot weaken mandatory legal/security controls.

## Portal 3 — Recruiter/HR (`/org/{tenantId}/recruiter/*`)
**Purpose:** Run hiring assessment workflows.
Pages:
- `overview`: assigned open jobs, active invitations, pending reports and exceptions.
- `jobs`: create/edit/publish job and job-relevant skill specification.
- `candidates`: candidate imports, invitation status, resend/revoke links, consent and accommodation routing.
- `campaigns`: assign versioned assessments to jobs and batches; manage time windows.
- `sessions`: track scheduled/in-progress/completed/blocked assessments without exposing more data than necessary.
- `reports`: report summaries, relevant evidence, review status, exports and reviewer notes with appropriate access controls.
- `reviews`: request technical review and respond to gaps/disagreements; no automated rejection.
- `settings`: recruiter preferences and integrations where delegated.
Acceptance: only assigned jobs/candidates visible; protected details gated; invitations expire and can be revoked; decisions require authorized human action.

## Portal 4 — Technical Evaluator (`/org/{tenantId}/evaluator/*`)
**Purpose:** Independently verify assessment evidence.
Pages:
- `queue`: assigned review tasks, priority, review state, conflict-of-interest markers.
- `submission/{id}`: immutable scenario/version and candidate submission with isolated, safe read-only views.
- `code-review/{id}`: diffs, tests, errors, deterministic execution evidence, AI-agent actions and replay where permitted.
- `evidence/{id}`: navigable Proof-of-Competence Evidence Graph, provenance and quality indicators.
- `rubric/{id}`: competency-by-competency approve/amend/NOT_ASSESSED with reason and timestamp.
- `disagreements`: comparison of evaluations, adjudication escalation and no self-approval when reviewer independence is required.
- `history`: decisions and follow-up audit trail.
Acceptance: evaluator cannot edit source evidence or deterministic test results; reason required for score override; tenant and assignment authorization enforced; unassigned candidates inaccessible.

## Portal 5 — Candidate (`/candidate/*`)
**Purpose:** Prepare, participate and exercise appropriate data rights.
Pages:
- `invitations`: valid invitations, status, deadline and employer contact.
- `onboarding`: identity/session entry, plain-language notices, consent if legally required, accessibility and device checks.
- `assessment/{id}`: accessible three-stage interview, pause/resume policy, captions, text alternative and connectivity recovery.
- `code/{id}`: Monaco task, save/autosave, run tests safely, clearly label time/AI assistance controls.
- `agent-arena/{id}`: bounded local coding agent with transparent tool approvals and recorded changes.
- `status`: assessment completion, next steps, support requests and only results authorized for release.
- `privacy`: data access/deletion request initiation, notices, permissions, relevant transcript correction flow.
- `profile`: personal details and resume management, minimal data collection.
Acceptance: invitation cannot be reused beyond policy; no other candidate information accessible; changes autosaved and resumable; accessibility and non-camera alternatives tested; no prohibited inferred-emotion scoring.

## Permission matrix (baseline)
| Action | Platform Super Admin | Company Admin | Recruiter | Evaluator | Candidate |
|---|---|---|---|---|---|
| Tenant provision and SaaS policy | Yes | No | No | No | No |
| Tenant users/roles | Break-glass/support limits | Own tenant | No | No | No |
| Company billing | Platform aggregate | Billing permission | No | No | No |
| Create jobs and assessments | Platform templates | Own tenant | Assigned jobs | Review-only scope | No |
| Invite candidates | No | Delegatable | Assigned jobs | No | No |
| Complete assessment | No | No | No | No | Own invitation |
| See candidate evidence | No by default | Explicit job permission | Relevant summaries | Assigned reviews | Own permitted results |
| Confirm technical rubric | No | Only if evaluator entitlement | No | Assigned evaluation | No |
| Deploy local model revision | Authorized platform ops | Tenant policy selection only | No | No | No |
| View audit events | Platform/redacted | Own tenant | Limited | Own review events | Own applicable data |

## UI build and test gates
- Maintain a `docs/UI_SCREEN_INVENTORY.md` with route, persona, required permission, data contract, navigation, loading/empty/error and mobile behavior for EVERY page.
- All pages need accessible labels, keyboard navigation, focus management, semantic controls, WCAG-oriented checks and no false dark patterns.
- Test route guard + API enforcement separately: hidden menu items do not equal security. Test no tenant crossover, role switching, disabled accounts, leaked ID-based routes, exports, file URLs and background jobs.
- Maintain screen mockups before implementation and Playwright E2E tests after; screenshot regressions after owner blueprint approval.
- Public competitor research is for inspiration and gap analysis only; create an original UI.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.
