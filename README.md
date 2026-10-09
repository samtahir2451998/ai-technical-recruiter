# AI Technical Recruiter 2.0 — Claude Code A-to-Z Handoff

**Status:** GREENFIELD SPECIFICATION ONLY; no code, benchmark, compliance approval, or production environment is claimed to exist. **Date:** 2026-10-08.

This is the **only** product being built. The earlier AI Technical Recruiter document was a proposal; **do not migrate or implement the earlier architecture**.

## Start in Claude Code

1. Create a new empty Git repository for this project and copy this handoff folder into its root (preserve `CLAUDE.md`, `docs/`, `prompts/`, `scripts/`).
2. Install Claude Code on your development machine, open a terminal in the repository root, run `claude`.
3. Paste the trigger prompt from [`START_HERE.md`](START_HERE.md) (or run `/project:start` if you install the optional command from `.claude/commands/start.md`).
4. Approve **only Phase 0 discovery and planning** at first. Do not blindly implement 100 prompts or run unrestricted agent actions.
5. At each task: separate branch/worktree -> implement -> tests -> independent review -> human approval -> merge.

**Initial local command:** `claude`  (requires Claude Code installed and an authenticated session; Claude Code itself may be a paid service. All *runtime inference* is local and has no paid-API requirement.)

## Package index
- [`START_HERE.md`](START_HERE.md): exact orchestration trigger.
- [`CLAUDE.md`](CLAUDE.md): binding agent operating rules.
- [`docs/PRODUCT_MASTER_HANDOFF.md`](docs/PRODUCT_MASTER_HANDOFF.md): A-Z product, architecture, privacy, release scope.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): module ownership, API boundaries and failure modes.
- [`diagrams/`](diagrams/): Mermaid architecture, ERD, sequence, state machine, deployment and evidence flow.
- [`database/SCHEMA_PLAN.sql`](database/SCHEMA_PLAN.sql): **review-only baseline PostgreSQL schema draft**; EF migrations will be authoritative after implementation.
- [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md): data meaning and relationships.
- [`docs/SECURITY_COMPLIANCE.md`](docs/SECURITY_COMPLIANCE.md): safety, privacy, global use and licensing.
- [`docs/VALIDATION_RELEASE_GATES.md`](docs/VALIDATION_RELEASE_GATES.md): objective gates.
- [`docs/PHASES_90_DAYS.md`](docs/PHASES_90_DAYS.md): 12 phases / 100 scoped tasks.
- [`prompts/`](prompts/): one prompt per implementation ticket, with instructions and acceptance evidence.
- [`docs/OPEN_DECISIONS.md`](docs/OPEN_DECISIONS.md): decisions that cannot safely be guessed.

## Nonnegotiable product boundaries
- 3 interview stages: (1) introduction; (2) real-world coding/engineering assessment; (3) adaptive technical viva/voice; accommodations and text alternatives built in.
- Role-first: Senior .NET/SQL/backend engineering. Support job-relevant competency matrices and subsequent expansion.
- Local LLMs, local STT and local TTS; no paid external inference endpoint in baseline; inference adapters are replaceable.
- ASP.NET Core 10 modular monolith, React + TypeScript + Vite, PostgreSQL + pgAdmin, EF Core (Npgsql), isolated Python FastAPI AI service and isolated assessment worker.
- Open-source/permissively licensed dependencies preferred. Database switched from SQL Server to **PostgreSQL** (open source) by owner decision 2026-10-09, removing database license cost; hosting cost still applies.
- Candidate code and agent tools are hostile inputs. Never run them directly in the API or AI process.
- Hiring outcomes are HUMAN controlled; no automatic reject, hidden protected-trait inference, emotion detection or AI-writing guilt inference.
- 90 days targets a feature-complete **pilot candidate**, not legal certification, proven 9/10 resilience, or broad enterprise readiness.


## Five-role portals and competitor UI review
See `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md` and `diagrams/role_portals.mmd`. Phase 0 MUST request owner-provided competitor site links and stop UI design until references are reviewed and an original five-portal blueprint is approved.

**Current binding stack:** React + TypeScript + Vite frontend on Cloudflare Workers Static Assets; ASP.NET Core 10 API; PostgreSQL/pgAdmin; Python FastAPI + local AI. See `docs/FRONTEND_CLOUDFLARE_DEPLOYMENT.md`.
