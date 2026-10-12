# Handoff changelog

2026-10-08: New AI Technical Recruiter 2.0 greenfield handoff produced, 12 phases, 100 prompts, SQL Server plan and six architecture diagrams. No software implementation or runtime tests claimed.


- Added binding specification for five role-based portals, detailed screens, routes, permissions and acceptance tests.
- Added mandatory Phase 0 owner request for competitor site links, authorized UI research, original UI blueprint and owner signoff blocker.
- Added role portal diagram and strengthened relevant prompts and release gates.

## 2026-10-08: frontend/backend stack decision
- Replace all React SPA predecessor (Blazor) specifications and prompts with React + TypeScript + Vite.
- Cloudflare Workers Static Assets serves the frontend only; ASP.NET Core 10 remains separate backend.
- Updated architecture/deployment diagram, Phase 1 scaffold, QA scope, local setup and binding instructions.
- Phase 0 competitor-link research approval gate remains mandatory.

## 2026-10-09: Phase 0 research and owner decisions (documents only; no code, installs or tests)
- Competitor research (11 vendors, public pages via Claude in Chrome) in `docs/COMPETITOR_UI_RESEARCH.md`: UI, pricing, roles, self-serve sign-up, ranking.
- Draft `docs/UI_BLUEPRINT.md` v0.2 (awaiting owner approval): roles, packages, credit rules, self-serve workspaces, stand-out features.
- Open decisions D13–D25 added; proposed phase revisions added to `docs/PHASES_90_DAYS.md`.
- **Owner decision:** database switched from SQL Server to **PostgreSQL** across binding docs, diagrams, prompts, license register and `database/SCHEMA_PLAN.sql`.
- **Owner decision:** screens to be designed in **Claude Design** (claude.ai/design) from the approved blueprint.

## 2026-10-12: Phase 5 PR 1 — sandbox engine (P05-03, 04, 05, 09, 10)
- Owner approved Option A (WSL2 Ubuntu + Docker Engine + gVisor, all free), PostgreSQL-only SQL tasks (D24), default run limits. Installed and verified on the owner laptop.
- `docs/SANDBOX_SECURITY_CONTRACT.md` v1.1 + JSON contracts; ADR-0005 accepted for local build (isolation review still required before real candidates).
- Code: shared sandbox contracts (rules, hashing, ECDSA signing), Execution module (`app.sandbox_runs` + RLS + two SECURITY DEFINER functions, internal worker endpoints), `Aitr.SandboxWorker` (.NET build/test runner and throw-away PostgreSQL per run), two fixture scenarios, `scripts/sandbox/build-images.sh`.
- Tests: rules/signing/judge (CI), API queue/token/signature/tenant/lease (CI, PostgreSQL), real gVisor abuse suite (local only).
- Open: output stored as capped text (not redacted refs) and no retention purge yet (DATA_CLASSIFICATION gap); expert isolation review (P05-11).
