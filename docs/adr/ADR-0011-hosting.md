# ADR-0011 — Hosting: Cloudflare frontend, Railway backend and database

- **Status:** Proposed (owner intent 2026-10-09; not binding yet)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D02, ADR-0005

## Context
The owner plans Railway for API, PostgreSQL and AI gateway; Cloudflare for the frontend; a .ai domain.

## Decision
Frontend on Cloudflare (free tier). Backend, PostgreSQL and AI gateway on Railway (Hobby to start, Pro once there are paying customers). Domain .ai at Cloudflare Registrar. Final choice after P11 readiness and a cost check.

## Consequences
− Railway Hobby is single-developer with 7-day logs; candidate-code sandbox placement follows ADR-0005.
