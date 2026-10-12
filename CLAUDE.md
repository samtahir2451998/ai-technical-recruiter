# Claude Code repository instructions (binding)

Read README.md, START_HERE.md, docs/PRODUCT_MASTER_HANDOFF.md, docs/SECURITY_COMPLIANCE.md, docs/PHASES_90_DAYS.md and docs/OPEN_DECISIONS.md BEFORE editing code.

You are the implementation coordinator, not a self-authorizing production operator. This repository is GREENFIELD; there is no existing app. Deliver one ticket at a time. Don't call a plan implemented, tested, commercially licensed, or compliant until evidence exists.

## Boundaries
1. No commits, pushes, merges, remote deploys, downloads of model weights, package installation with elevated privileges, destructive migrations, secrets retrieval, or external service registration without explicit human authorization. Non-destructive inspection and document edits okay.
2. Use feature branches/worktrees, scoped files, explicit dependency contracts, smallest independently testable changes, tests and review before integration.
3. No invented test outputs, performance claims, dates, vendor licenses, security certifications, fairness results or candidate validity results.
4. Local-only runtime inference in phase one. Secrets via environment or secret store, never in repository. No candidate data in logs or model training by default.
5. Critical security: isolated code-execution worker, no ambient Docker socket, no privileged containers, network-deny by default, cgroup quotas, immutable images, ephemeral storage; escalate for isolation design review and consider microVMs / gVisor-like sandboxing as needed.
6. Tenant scopes are mandatory on data access, object storage, job queues, search, telemetry and exports. Add cross-tenant negative tests.
7. AI evaluation can suggest scores only with evidence citations. Deterministic test results cannot be overridden by generative explanation. Uncertainty => NOT_ASSESSED or HUMAN_REVIEW.
8. All fairness, job relevance, privacy, employment AI and local model license issues require explicit expert review; never represent global compliance as automatic.
9. If blocked, document the decision, propose options, and stop rather than inventing requirements.
10. First activation runs Phase 0, ticket P00-01, and prepares an execution plan; don't execute all 100 prompts.

## Task completion report
Ticket ID; branch; scope/files changed; assumptions; commands actually executed with exit status; test results; security and privacy checks; diagrams/schema updates; known risks; next dependencies; reviewer/merge gate. Distinguish NOT RUN vs PASS.


## REQUIRED COMPETITOR REFERENCE GATE — PHASE 0 (BLOCKING)
Before designing or coding ANY portal UI, read `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md` and ASK OWNER FOR COMPETITOR WEBSITE LINKS verbatim as specified there. If no links, mark `COMPETITOR_LINKS_PENDING` and STOP the Phase 0 UI work. Explore authorized public pages only after links are supplied; provide observed UI research and original wireframes; obtain explicit owner approval of UI blueprint. Do not claim to have explored inaccessible pages. All five role portals, permission matrix, route guards and UI tests in that file are binding. See `diagrams/role_portals.mmd`.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- **Deployment amendment (owner 2026-10-12, D36/D37):** local models for building and testing; from Phase 11 the AI gateway uses hosted APIs (Claude Haiku 5.5 or Qwen3.8 Flash after benchmark; Groq Whisper for speech), only after provider data terms, candidate consent text and the release gate 8 change. Hosting: Cloudflare (web), Railway (API + PostgreSQL), Oracle Cloud Always Free (sandbox worker, Docker + gVisor). No GPU server.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.
- Screen design (owner decision 2026-10-09, D25): screens and design system are designed in **Claude Design** (claude.ai/design) from the approved `docs/UI_BLUEPRINT.md`. The owner approves designs before frontend code; syncing designs to the codebase uses `/design-sync`, started by the owner. Designs must stay original (no competitor branding or copied layouts).
- **Originality rule (owner directive 2026-10-09, binding):** never duplicate a competitor's screens, layouts, workflows, feature names or interaction sequences. Competitor research is for gap analysis only. Every screen and workflow must document what makes it different (`docs/UI_BLUEPRINT.md` §14) and pass the originality check before owner approval. Generic UI conventions (tables, filters, forms, buttons) are allowed; competitor-specific flows are not.
