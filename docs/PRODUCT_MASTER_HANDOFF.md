# Product Master Handoff — A to Z

## A. Objective and positioning
AI Technical Recruiter 2.0 is an employer-facing, globally deployable **engineering competency verification platform**, not an autonomous hiring decision maker. Flagship value: engineering incident simulation + controlled AI-agent supervision + reproducible evidence graph. Initial buyer: engineering managers and recruiters assessing senior .NET/SQL/backend candidates. Competitor benchmark: HackerRank Chakra; no claim of superiority without measured comparison.

## B. 90-day scope
**Pilot must-have:** org/recruiter/candidate portals; invitations; three stages; local LLM inference; typed and basic voice workflow with accessible text fallback; .NET/SQL assessment sandbox; controlled AI-agent exercise; scenario versioning; deterministic tests; evidence capture; rubric-linked report; reviewer override; tenant isolation; audit; deletion; basic API/webhooks; operational telemetry.
**Stretch / later:** broad multilingual languages, native ATS connectors, payments, cross-border legal readiness for every market, private dedicated regions, skill-passport network, AI tournament catalog, highly realistic avatars, 24/7 enterprise SLAs.

## C. Three-stage candidate lifecycle
Onboarding (unscored): invitation, disclosures, consent where required, accommodations, tech-check, allowed AI/tool rules. Stage 1: introduction and claims gathered, **unverified** unless corroborated; voice or text, optional camera only with lawful notice/consent, no face/emotion scores. Stage 2: timed .NET/SQL task with real repository and reproducible tests; independent, assisted, or error-recovery mode defined beforehand. Stage 3: adaptive follow-up grounded in stage 2 artifacts, tests and claims; local voice/typed fallback; cap probing and log rationale. Post-stage: rubric engine, uncertainty/not-assessed, recruiter human review, candidate correction/appeal process.

## D. Core products and premium modules
1. Engineering simulator: .NET API debugging, SQL query improvement, concurrency/security, architecture and incident exercises; changing requirement variants must be calibrated.
2. AI Agent Supervision Arena: controlled agent access, prompt/tool history, diff review, failure recovery and verification.
3. Evidence graph: every conclusion traceable to immutable artifact hash, test result, rubric and review.
4. Local AI gateway: provider-neutral contracts, model provenance, evaluations, fallbacks and structured output validation.
5. Recruiter console: job/role matrix, assessment templates, review, exports and API keys.
6. Governance: jurisdiction rules, least retention, accessibility, review disputes, audit and independent validity studies.

## E. Stack
C# / ASP.NET Core (.NET LTS release validated at implementation), React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui (license review required), EF Core with Npgsql, PostgreSQL/pgAdmin; Python FastAPI AI worker; Ollama for dev and optional llama.cpp/vLLM adapters for subsequent inference; an independently licensed Qwen-family model for initial benchmark, not hardcoded; faster-whisper/whisper.cpp, local commercially licensed TTS; Monaco; SignalR and WebRTC (only if voice transport needs it); Docker Compose for dev; isolated execution worker separate from main app; xUnit/pytest/Playwright; OpenTelemetry/Prometheus/Grafana; self-hosted storage with commercially suitable license and lifecycle policies. License model weights, voices, agent runtime and transitive dependencies individually.

## F. Modular monolith boundaries
Modules: Identity/Tenant; Jobs/RoleTemplates; Candidate/Invitation; Assessment/Session; ScenarioLibrary; Execution; AIInterview; Evidence/Scoring; ReviewerDecisions; Compliance/Consent; Integration/Webhooks; Billing (stretch); Reporting/Audit. API owns authoritative state; Python AI service cannot update hiring decisions or access unrelated tenants. Async work by durable queue and outbox; retry with idempotency keys.

## G. Persistence and ERD
PostgreSQL (owner decision 2026-10-09), EF Core + Npgsql migrations as schema source of truth after plan review. ULID/GUID-like unique IDs stored consistently; TenantId for tenant-owned entities; composite uniqueness where appropriate; optimistic concurrency token (PostgreSQL xmin or version column); UTC timestamptz; soft deletion only where retention law permits; encrypted object store for raw artifacts; SQL holds references and hashes. See diagrams/02_erd.mmd and database/SCHEMA_PLAN.sql.

## H. APIs (draft version 1)
POST /api/v1/orgs; GET /api/v1/me; POST /api/v1/jobs; POST /api/v1/invitations; GET /api/v1/sessions/{id}; POST /api/v1/sessions/{id}/start; POST /api/v1/sessions/{id}/answers; POST /api/v1/executions; GET /api/v1/executions/{id}; POST /api/v1/ai/turns; POST /api/v1/sessions/{id}/complete; GET /api/v1/reports/{sessionId}; POST /api/v1/reviews/{sessionId}; POST /api/v1/privacy/requests; GET /api/v1/audit. Internal AI and worker endpoints use service authentication and tenant-scoped claims; contracts versioned in OpenAPI.

## I. Local LLM orchestration
LLM adapters interface GenerateStructured, StreamChat, ToolPlan (restricted), Health, ModelInfo. Server persists model ID/checkpoint hash, quantization, prompt version, model parameters, inference timestamp and evaluator version. JSON schemas checked and repaired only within bounded retries. No candidate-facing claims of perfect factuality. Benchmark local throughput, turn latency and concurrency on real target hardware before selecting model size.

## J. Voice
VAD->STT->transcript correction option->question/state->LLM->TTS->player with cancellation. Always offer typed input and caption output. Per turn, log timing/error reason without retaining unnecessary raw audio. Voice data retention configurable by region and company.

## K. Code execution threat model
Untrusted ZIPs/repositories, prompts and candidate code. Isolated sandbox workers with no Internet by default, nonroot, read-only root FS, masked credentials, seccomp/AppArmor, CPU/memory/time/process/file caps, output truncation, ephemeral filesystem, hardened network policy, no Docker socket exposure. Assess whether stronger VM/microVM isolation needed before customer use. SQL scenarios run on disposable scoped DB, never application DB.

## L. Evaluation and fairness
Objective tests must be deterministic. Subjective rubric 0..4 with explicit anchors, NOT_ASSESSED, error bars/uncertainty and cited evidence. No unreviewed automatic pass/fail or candidate ranking. Blind expert review of benchmark cases, inter-rater reliability, accent/language/accessibility stress tests and measured adverse impact where appropriate. Do not imply automated audit certification.

## M. Global markets
Build configurable notices, consent, retention, deletion, accommodation, audit, data residence and processor/subprocessor registry; launch-country legal reviews mandatory. Do not infer that human-in-the-loop removes applicability of AI hiring laws. Privacy defaults: no candidate-data training, no unauthorized exports, no silent video capture, no protected-trait or emotion analysis.

## N. Agentic coding
One ticket per prompt (prompts/PXX-YY.md). Agents work on isolated branches and contracts. Architect reviews schema/contract migrations; Backend, UI, AI, Assessment implement disjoint scopes; QA/Security independently reviews. No autonomous merge or production deploy; human approves gates.

## O. Nonfunctional targets (provisional, validate with hardware)
99.5% monthly availability aspirational for pilot; p95 API reads <500ms excluding inference; task execution timeout by scenario (typically 10–60 seconds), voice turn target <4s for first feedback only after benchmark; WCAG 2.2 AA design target; auditable deletion workflows; cross-tenant leakage zero in tests. These are targets not achieved numbers.

## P. Commercial differentiation and measured 9/10 resilience target
Model swap with only adapter/config changes and passing eval suite; evidence report reproduces key findings; vetted .NET/SQL scenario set; agent assistance rules enforced; reviewer agreement and candidate fairness measured; customer repeat-usage and willingness to pay. Scores remain unrated until these gates are met.

## Q. Exit criteria
Day 90: E2E pilot demo with sample/synthetic candidates only until security, privacy, legal and validity gates completed. Independent security review before real hiring data. Explicitly label unfinished enterprise features. Refer to VALIDATION_RELEASE_GATES.md.


## Five portal UI scope — binding addition
Implement five secure, role-based portals in a shared React + TypeScript SPA: Platform Super Admin, Company Admin, Recruiter/HR, Technical Evaluator, Candidate. Exact routes, screens, personas, permission matrix, negative security tests and research gate appear in `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md`. Phase 0 MUST ask the owner to supply competitor website links before any UI design or coding; conduct authorized observational UI research, propose original wireframes and obtain owner approval. See `diagrams/role_portals.mmd`. A feature group is not complete until all relevant roles, APIs, permissions and E2E tests are accepted.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.
