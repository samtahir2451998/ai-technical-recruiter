# Architecture Decision Records

| ADR | Title | Status |
|---|---|---|
| [ADR-0001](ADR-0001-modular-monolith.md) | ASP.NET Core 10 modular monolith | Accepted (binding stack 2026-10-08) |
| [ADR-0002](ADR-0002-react-spa-cloudflare.md) | React + TypeScript + Vite SPA on Cloudflare | Accepted (binding stack 2026-10-08) |
| [ADR-0003](ADR-0003-postgresql.md) | PostgreSQL as application database | Accepted (owner decision 2026-10-09; supersedes SQL Server) |
| [ADR-0004](ADR-0004-ai-inference.md) | Provider-neutral AI gateway; local Qwen during build | Accepted for development; production = hosted APIs (D36, owner 2026-10-12) |
| [ADR-0005](ADR-0005-sandbox-isolation.md) | Isolated execution for candidate code (gVisor sandbox worker) | Accepted for local build (owner 2026-10-12); isolation review before real candidates |
| [ADR-0006](ADR-0006-evidence-scoring-human-verdict.md) | Evidence-first scoring, AI AI suggestion, human final verdict | Accepted (owner decision 2026-10-09, D17) |
| [ADR-0007](ADR-0007-integrity-no-biometrics.md) | Integrity without face recognition | Accepted (owner decision 2026-10-09, D18) |
| [ADR-0008](ADR-0008-pricing-credits.md) | Credits charged at assessment start; paid team seats | Accepted in part (D15 decided; prices are placeholders) |
| [ADR-0009](ADR-0009-self-serve-workspaces.md) | Self-serve workspaces (tenant per sign-up) | Accepted (D21); D22 Proposed; D23 post-pilot |
| [ADR-0010](ADR-0010-design-originality.md) | Claude Design workflow and originality rule | Accepted (owner decisions 2026-10-09, D25, D27) |
| [ADR-0011](ADR-0011-hosting.md) | Hosting: Cloudflare frontend, Railway backend and database, Oracle Always Free sandbox worker, AI via APIs | Accepted for Phase 11 (owner 2026-10-12, D37) |
| [ADR-0012](ADR-0012-authentication-sessions.md) | Authentication, sessions and API protection (ASP.NET Core Identity, email codes, cookie, RLS, audit) | Accepted (owner 2026-10-10) |
| [ADR-0015](ADR-0015-voice-interview.md) | Hands-free voice interview: spoken turn-taking, local Whisper speech-to-text, browser voice, audio never stored | Accepted for pilot build (2026-10-10) |
| [ADR-0014](ADR-0014-typed-interview-engine.md) | Typed interview engine: server state machine, background Interview Agent, guarded prompts, technical pause, live updates | Accepted for pilot build (2026-10-10) |
| [ADR-0013](ADR-0013-candidate-access-consent.md) | Candidate access (invitation link + email code, 12 h session) and append-only versioned consent records | Accepted for pilot build (2026-10-10) |

New ADRs: copy the structure (Status, Date, Decision owner, Related, Context, Decision, Consequences). Superseded ADRs stay, marked Superseded.
