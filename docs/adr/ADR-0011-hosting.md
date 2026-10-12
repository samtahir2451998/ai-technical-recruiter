# ADR-0011 — Hosting: Cloudflare frontend, Railway backend and database, free Oracle server for the sandbox

- **Status:** Accepted for Phase 11 (owner 2026-10-12, D37); prices confirmed before buying
- **Date:** 2026-10-09, updated 2026-10-12
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D02, D36, D37, ADR-0004, ADR-0005

## Context
The owner planned Railway for the API, PostgreSQL and AI; Cloudflare for the frontend. Phase 5 showed the sandbox worker must start its own
gVisor containers, which Railway does not allow (no Docker socket, no privileged mode, no nested containers; Railway forum answers, 2026).
Railway also has no GPUs, and a dedicated GPU server (~PKR 60,000/month) was rejected by the owner as too expensive.

## Decision
| Part | Host | Approx. monthly cost |
|---|---|---|
| Website (React SPA) | Cloudflare Workers Static Assets | free |
| API + SignalR | Railway (Pro once paying customers) | ~PKR 3,000-6,000 |
| PostgreSQL | Railway | ~PKR 3,000-5,000 |
| Sandbox worker | Oracle Cloud Always Free ARM VM (reported 2 OCPU / 12 GB since June 2026), Docker Engine + gVisor; owner laptop as demo backup | free |
| AI questions / speech-to-text | Hosted APIs per D36 (Claude Haiku 5.5 or Qwen3.8 Flash; Groq Whisper) | ~PKR 7 per interview |
| Email / payments | SMTP2GO (D30) / Paddle (D29) | free / per sale |

Domain .ai at Cloudflare Registrar. Region: EU or Singapore for Railway; nearest Oracle region with free ARM capacity.

## Consequences
+ Pilot runs for roughly PKR 6,000-11,000 a month plus per-interview AI cost.
- The worker reaches the API's internal endpoints over the internet: add an IP allow-list or private tunnel before launch (contract §1).
- Oracle may reclaim idle Always Free VMs; upgrading the account to pay-as-you-go (still free within limits) avoids this. Scenario images must be built for ARM64.
- If Oracle free capacity is unavailable, the fallback is a small paid VPS (~PKR 6,500/month).
- Isolation expert review (ADR-0005) and the AI data terms / consent text (D36) are still required before real candidates.
