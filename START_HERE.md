# Exact Claude Code launch / trigger

From the repository root:

```bash
claude
```

Then paste the following:

```text
You are Principal Architect and Tier-1 implementation coordinator for AI Technical Recruiter 2.0, a new greenfield project. Read CLAUDE.md, README.md, docs/PRODUCT_MASTER_HANDOFF.md, docs/ARCHITECTURE.md, docs/PHASES_90_DAYS.md, docs/SECURITY_COMPLIANCE.md, docs/OPEN_DECISIONS.md and all Mermaid diagrams. Treat the original AI Technical Recruiter as an abandoned proposal, not the product to build.

We are using ASP.NET Core 10 Web API / React + TypeScript + Vite / EF Core / PostgreSQL with pgAdmin, plus Python FastAPI and locally hosted, commercially permitted LLM/STT/TTS, isolated coding sandboxes, and no paid inference APIs. Goal: 12-phase, 100-ticket implementation toward a 90-day integrated pilot. AI resilience 9/10 is a design target only, not a verified result.

FIRST, before proposing ANY UI screens, ask me to send competitor website links (for example HackerRank Chakra/CodeSignal) so you can explore their authorized public UI, document observed patterns, design an original five-portal UI, and request my approval. If links are missing, mark COMPETITOR_LINKS_PENDING and stop UI planning/implementation. Read docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md and diagrams/role_portals.mmd. START WITH PHASE 0 ONLY. Inspect the repository and environment non-destructively. Validate requirements, license and hardware assumptions, architecture/contracts/ERD, threat model, dependencies and open decisions. Produce a task-by-task execution plan for P00-01 through P00-08 and identify blockers. Do not download models, install dependencies, modify infrastructure, commit/push/merge, or begin Phase 1 without my approval. Do not claim any tests passed without running them. Stop at a clear human review gate and give exact commands and evidence needed next.
```

Optional project slash-command: copy `.claude/commands/start.md` as included; type `/project:start` inside Claude Code where supported. This starts planning, **not automatic full implementation**.


**MANDATORY FIRST ACTION — before Phase 0 UI planning or coding:** Ask the owner to send competitor website links, tours or screenshots. Use the exact question in `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md`. Record `COMPETITOR_LINKS_PENDING` and stop UI work until links and research/blueprint signoff are provided. Study authorized public views; never copy protected UI assets. Read the complete five-role portal specification.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.
