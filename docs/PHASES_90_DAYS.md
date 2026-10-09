# 90-day plan — 12 phases / 100 ticket prompts

**Important:** Workstreams overlap selectively; not all tasks can be parallel. 13 calendar weeks (~91 days) is an aggressive *pilot* target. Phase gates can extend schedule.

| Phase | Target week | Tickets | Owner lanes |
|---|---:|---:|---|
| P00 — Architecture and governance | 1 | 8 | Architect + domain agents + independent QA |
| P01 — Foundation and PostgreSQL | 2 | 10 | Architect + domain agents + independent QA |
| P02 — Identity tenant authorization | 3 | 9 | Architect + domain agents + independent QA |
| P03 — Local AI foundation | 4 | 9 | Architect + domain agents + independent QA |
| P04 — Three-stage interview and voice | 6 | 11 | Architect + domain agents + independent QA |
| P05 — Engineering simulation and sandbox | 7 | 11 | Architect + domain agents + independent QA |
| P06 — AI Agent Arena | 8 | 9 | Architect + domain agents + independent QA |
| P07 — Evidence graph and scoring | 9 | 10 | Architect + domain agents + independent QA |
| P08 — Recruiter and candidate UX | 10 | 7 | Architect + domain agents + independent QA |
| P09 — Customization and integrations | 11 | 6 | Architect + domain agents + independent QA |
| P10 — Security privacy internationalization | 12 | 6 | Architect + domain agents + independent QA |
| P11 — Pilot hardening and delivery | 13 | 4 | Architect + domain agents + independent QA |

## Ticket index

### P00: Architecture and governance (target week 1)

- [P00-01](../prompts/P00-01.md) — Inventory requirements and create greenfield repo plan
- [P00-02](../prompts/P00-02.md) — Record ADRs and open-decision owners
- [P00-03](../prompts/P00-03.md) — Validate license and model checkpoint register
- [P00-04](../prompts/P00-04.md) — Review six diagrams and service boundaries
- [P00-05](../prompts/P00-05.md) — Review ERD and tenant data classification
- [P00-06](../prompts/P00-06.md) — Write threat model and trust boundary register
- [P00-07](../prompts/P00-07.md) — Define local hardware benchmark protocol
- [P00-08](../prompts/P00-08.md) — Produce Phase 0 gate report and Phase 1 readiness

### P01: Foundation and PostgreSQL (target week 2)

- [P01-01](../prompts/P01-01.md) — Scaffold solution and modular monolith projects
- [P01-02](../prompts/P01-02.md) — Configure PostgreSQL dev/test and pgAdmin connection guidance
- [P01-03](../prompts/P01-03.md) — Implement EF Core DbContext and initial migration
- [P01-04](../prompts/P01-04.md) — Implement tenant-scoped base entities and concurrency tokens
- [P01-05](../prompts/P01-05.md) — Scaffold React + TypeScript + Vite layout and design system
- [P01-06](../prompts/P01-06.md) — Set up shared typed API contracts and OpenAPI
- [P01-07](../prompts/P01-07.md) — Configure structured logging and OpenTelemetry
- [P01-08](../prompts/P01-08.md) — Implement health readiness endpoints and configuration validation
- [P01-09](../prompts/P01-09.md) — Set up CI and baseline unit/integration suites
- [P01-10](../prompts/P01-10.md) — Add local Docker Compose and backup restore runbook

### P02: Identity tenant authorization (target week 3)

- [P02-01](../prompts/P02-01.md) — Implement user authentication and session protections
- [P02-02](../prompts/P02-02.md) — Implement tenant membership and roles
- [P02-03](../prompts/P02-03.md) — Enforce tenant context through APIs and EF filters
- [P02-04](../prompts/P02-04.md) — Build organization admin CRUD
- [P02-05](../prompts/P02-05.md) — Implement recruiter RBAC and policy authorization
- [P02-06](../prompts/P02-06.md) — Create invite token security and candidate access
- [P02-07](../prompts/P02-07.md) — Build candidate onboarding and consent versioning
- [P02-08](../prompts/P02-08.md) — Implement audit logging and tenant access events
- [P02-09](../prompts/P02-09.md) — Add cross-tenant and permission negative tests

### P03: Local AI foundation (target week 4)

- [P03-01](../prompts/P03-01.md) — Define provider-neutral local inference contracts
- [P03-02](../prompts/P03-02.md) — Create Python FastAPI AI service and typed schemas
- [P03-03](../prompts/P03-03.md) — Integrate Ollama adapter with configurable model
- [P03-04](../prompts/P03-04.md) — Add alternate adapter test stub for model swap
- [P03-05](../prompts/P03-05.md) — Implement prompt template registry and versioning
- [P03-06](../prompts/P03-06.md) — Add structured-output validation and bounded retry
- [P03-07](../prompts/P03-07.md) — Build model provenance and invocation logging
- [P03-08](../prompts/P03-08.md) — Implement AI evaluation golden-set harness
- [P03-09](../prompts/P03-09.md) — Benchmark local hardware, latency and quality

### P04: Three-stage interview and voice (target week 6)

- [P04-01](../prompts/P04-01.md) — Implement session state machine and resumability
- [P04-02](../prompts/P04-02.md) — Build invitation and candidate preflight page
- [P04-03](../prompts/P04-03.md) — Build Stage 1 introduction and claim collection
- [P04-04](../prompts/P04-04.md) — Implement Stage 2 timed question orchestration
- [P04-05](../prompts/P04-05.md) — Build Stage 3 evidence-grounded follow-up policy
- [P04-06](../prompts/P04-06.md) — Integrate local STT and transcript reliability indicators
- [P04-07](../prompts/P04-07.md) — Integrate commercially licensed local TTS and captions
- [P04-08](../prompts/P04-08.md) — Implement real-time transport and cancellation
- [P04-09](../prompts/P04-09.md) — Add typed interview and accessible alternatives
- [P04-10](../prompts/P04-10.md) — Implement reconnect pause resume and error recovery
- [P04-11](../prompts/P04-11.md) — Test full three-stage interview with synthetic candidates

### P05: Engineering simulation and sandbox (target week 7)

- [P05-01](../prompts/P05-01.md) — Create scenario catalog and immutable version manifests
- [P05-02](../prompts/P05-02.md) — Build Monaco code workspace and autosave
- [P05-03](../prompts/P05-03.md) — Design hardened sandbox worker security contract
- [P05-04](../prompts/P05-04.md) — Implement isolated .NET build/test runner
- [P05-05](../prompts/P05-05.md) — Implement disposable assessment database (engine per D24)
- [P05-06](../prompts/P05-06.md) — Create .NET API bug repair scenario and verified tests
- [P05-07](../prompts/P05-07.md) — Create SQL performance scenario and verified tests
- [P05-08](../prompts/P05-08.md) — Create security and concurrency scenarios
- [P05-09](../prompts/P05-09.md) — Implement candidate submission artifact hashing
- [P05-10](../prompts/P05-10.md) — Add sandbox abuse resource limit and negative tests
- [P05-11](../prompts/P05-11.md) — Run expert scenario review and deterministic benchmarks

### P06: AI Agent Arena (target week 8)

- [P06-01](../prompts/P06-01.md) — Define controlled agentic-assistance policies
- [P06-02](../prompts/P06-02.md) — Integrate locally hosted coding-agent workspace
- [P06-03](../prompts/P06-03.md) — Capture candidate prompts and agent tool audit
- [P06-04](../prompts/P06-04.md) — Implement candidate diff inspection workflow
- [P06-05](../prompts/P06-05.md) — Create intentionally defective AI output scenario
- [P06-06](../prompts/P06-06.md) — Implement AI error recovery evaluation rubric
- [P06-07](../prompts/P06-07.md) — Add changing requirements task variants
- [P06-08](../prompts/P06-08.md) — Enforce agent execution permissions and egress policy
- [P06-09](../prompts/P06-09.md) — Run oversight and agent failure acceptance suite

### P07: Evidence graph and scoring (target week 9)

- [P07-01](../prompts/P07-01.md) — Implement immutable evidence index and object references
- [P07-02](../prompts/P07-02.md) — Implement rubric versioning and competency mapping
- [P07-03](../prompts/P07-03.md) — Implement deterministic execution scoring pipeline
- [P07-04](../prompts/P07-04.md) — Add AI narrative score proposals with evidence refs
- [P07-05](../prompts/P07-05.md) — Validate every claim and NOT_ASSESSED fallback
- [P07-06](../prompts/P07-06.md) — Implement multi-pass scorer disagreement reporting
- [P07-07](../prompts/P07-07.md) — Build human reviewer overrides and rationale
- [P07-08](../prompts/P07-08.md) — Implement candidate correction and appeal process
- [P07-09](../prompts/P07-09.md) — Generate traceable PDF/HTML report specification and output
- [P07-10](../prompts/P07-10.md) — Test reproducibility fairness and reviewer calibration

### P08: Recruiter and candidate UX (target week 10)

- [P08-01](../prompts/P08-01.md) — Build employer job and template dashboards
- [P08-02](../prompts/P08-02.md) — Build candidate assessment progress and history
- [P08-03](../prompts/P08-03.md) — Build recruiter evidence inspection console
- [P08-04](../prompts/P08-04.md) — Build score drilldown and report export
- [P08-05](../prompts/P08-05.md) — Add accessibility keyboard and contrast testing
- [P08-06](../prompts/P08-06.md) — Build notification and invitation management UX
- [P08-07](../prompts/P08-07.md) — Run end-to-end usability and workflow tests

### P09: Customization and integrations (target week 11)

- [P09-01](../prompts/P09-01.md) — Implement role skills weighting with safe approvals
- [P09-02](../prompts/P09-02.md) — Implement company stack task proposal draft review
- [P09-03](../prompts/P09-03.md) — Build versioned API keys and webhook signatures
- [P09-04](../prompts/P09-04.md) — Add ATS-ready export contract and delivery retries
- [P09-05](../prompts/P09-05.md) — Implement usage metering and billing interface stub
- [P09-06](../prompts/P09-06.md) — Test integration auth idempotency and retry semantics

### P10: Security privacy internationalization (target week 12)

- [P10-01](../prompts/P10-01.md) — Implement retention and data deletion workflow
- [P10-02](../prompts/P10-02.md) — Implement regional jurisdiction policy configuration
- [P10-03](../prompts/P10-03.md) — Add multilingual UI foundations and language fallback
- [P10-04](../prompts/P10-04.md) — Perform security threat model test and remediation
- [P10-05](../prompts/P10-05.md) — Run accessibility fairness and reviewer stress suite
- [P10-06](../prompts/P10-06.md) — Produce license SBOM and jurisdiction readiness register

### P11: Pilot hardening and delivery (target week 13)

- [P11-01](../prompts/P11-01.md) — Complete full E2E regression and disaster recovery drill
- [P11-02](../prompts/P11-02.md) — Run local model swap performance and quality benchmark
- [P11-03](../prompts/P11-03.md) — Conduct independent pilot security and assessor reviews
- [P11-04](../prompts/P11-04.md) — Prepare release candidate evidence and human go no-go


## Proposed revisions 2026-10-09 (PENDING OWNER APPROVAL — ticket structure unchanged)
- **P00:** competitor research done (`docs/COMPETITOR_UI_RESEARCH.md`); UI blueprint v0.2 awaiting approval. P00-07 also defines a **Stage 3 follow-up quality test** for the local model (not only latency).
- **P01:** P01-05 frontend scaffold only after `COMPETITOR_REVIEW_APPROVED`.
- **P03:** P03-09 benchmark runs as early as possible in the phase; result decides model size before P04 UI work. Also measures cost per assessment for pricing (D14).
- **P04:** typed interview first (P04-09 before P04-06/07/08); voice delivered at end of phase only if time allows, otherwise moved to stretch. P04-05 includes "explain your own code" identity-consistency probe (D18).
- **P07:** P07-05 enforces NOT_ASSESSED; credit is released when a session cannot be assessed due to platform failure (D15).
- **P08:** Candidate, Recruiter, Evaluator full; Company Admin and Platform minimal (D20). Recruiter one-page summary; evaluator full evidence. No AI ranking (D17).
- **P09:** P09-05 implements package entitlements and append-only credit ledger (D13–D16); optional candidate feedback per tenant.
- **P10:** optional policy-based ID check at onboarding, subject to legal review (D18).
- **P11:** pilot uses manually provisioned tenants and synthetic/sample candidates until gates pass.
- **Self-serve workspaces (D21–D23):** P02-01/P02-02 — sign-up creates workspace, first user = Owner, simple mode Owner/Member with "can review" toggle; P02-06 — join requests by verified domain; P02-09 — negative tests for join requests and multi-workspace switching. P07-06/P07-07 — blind "second opinion" review requests. P08-03/P08-06 — hand-off tracker and guest reviewer link UI. P10-04 — security review of guest reviewer links (scoped, expiring, revocable, audited). Agency mode and client report links are post-pilot unless the owner prioritizes them (D23). "Try it yourself" sample assessment uses synthetic data in P08-02.

- **Integrity Agent (D28):** P04-05 (Stage 3 targeted own-code follow-ups), P04-10 (auto-pause/resume on camera absence), P07-04/P07-09 (Integrity Summary with confidence in Decision Brief), P10-04 (security review), P10-05 (fairness/accessibility stress test incl. camera-declined path).

## New Phase 0 UI research blocker and portal coverage
P00-01 MUST request competitor website links directly from owner, record pending URLs and STOP UI design until available. P00-08 MUST verify observed competitor UI research + original five-portal blueprint are reviewed and owner-approved before clearing UI readiness. `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md` is the binding source of screens/routes/permissions. P01-05 may scaffold neutral layout only after UI approval. P02 covers platform/company identity and guards. P08-01 through P08-07 must address all five portals, not just recruiter/candidate; split subtasks and parallel implementation with explicit review gates while keeping the 100-ticket structure. P11 requires five-persona E2E navigation, authorization and accessibility smoke testing.
