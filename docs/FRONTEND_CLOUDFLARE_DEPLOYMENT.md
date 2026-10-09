# React + Cloudflare deployment contract

## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.

## Delivery tests
1. `npm run build` produces static output; Cloudflare previews serve deep-linked `/candidate/*`, `/recruiter/*`, `/evaluator/*`, `/company/*`, `/platform/*` URLs using SPA fallback.
2. Browser calls only HTTPS public API origin; CORS rejects unknown origins; cookies/credentials use explicit, tested policy.
3. Candidate cannot access any other tenant or role view by direct URL or API request.
4. Monaco, WebRTC microphone permission flow, and SignalR reconnect work behind Cloudflare edge; test upgrades and restrictive networks.
5. CSP forbids injected scripts; ensure no VITE_ variable or artifact contains credentials.
6. No SSR or server-side application code at the Cloudflare static-assets layer.
7. Document Cloudflare service limits, actual usage and terms; do not assert unlimited free hosting.
