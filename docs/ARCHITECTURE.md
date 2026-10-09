# Architecture and delivery boundaries

**Style:** modular monolith ASP.NET Core, one Python FastAPI inference service, separate high-risk code-execution pool; PostgreSQL, encrypted object storage, message/outbox, telemetry. Separate domains by code boundaries; avoid premature microservices.

- React SPA: user and recruiter experiences; no direct AI credentials or SQL access.
- API: authentication, tenant authorization, session state machine, module orchestration, immutable evidence index and human decisions.
- Python inference: stateless per-call provider routing, bounded tool plan, request schemas; no uncontrolled runtime shell tools.
- Sandbox pool: registered scenario images, isolated virtual/container sandboxes. Agent can modify only assigned workspace and allowed tools.
- PostgreSQL: tenant-scoped transactional relational data; PostgreSQL row-level security (RLS) may be additional protection, never replacement for application authorization.
- Artifact storage: encrypted immutable evidence blobs with hashes and expiration/deletion jobs.
- Queue/outbox: durable asynchronous tasks with idempotent consumers, bounded retries, dead letter and correlation IDs.

## API contracts and examples
- AssessmentSession: id, tenantId, invitationId, scenarioVersionId, stage, state, startAtUtc, expiresAtUtc, rowVersion.
- AI turn input: sessionId, evidenceRefs[], competencyId, allowablePromptVersion, transcriptText, locale, toolPolicy, idempotencyKey.
- AI turn output: questionText, rationale/evidenceRefs, proposedDifficulty, stopReason, modelTraceRef, structuredParseStatus.
- Execution request: sessionId, scenarioVersionId, submissionArtifactRef, language, timeLimitMs; execution result: test IDs, outcomes, stdout/stderr redacted refs, exitCode, resourceMetrics.
- Scoring: competencyId, rubricVersionId, evidenceIds[], deterministicResultRefs[], rating|null, uncertainty, reviewerStatus. No narrative without evidence.

## Failure modes
No LLM => pause/suspend stage and retry or typed/manual fallback; no STT => typed fallback; no sandbox => do not score coding task; queue duplicate => idempotency; artifact missing => NOT_ASSESSED, never infer; cross-tenant request => 404/403 consistent with policy and audit; reviewer disagreements => flagged; candidate disconnect => resume consistent state.

## Diagrams
01 system architecture, 02 ERD, 03 interview sequence, 04 state machine, 05 deployment/security zones, 06 evidence chain.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.
