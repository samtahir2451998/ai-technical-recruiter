# ADR-0005 — Isolated execution for candidate code

- **Status:** Accepted for local build (owner 2026-10-12, Option A) — **isolation design review still required before any real candidate code runs**
- **Date:** 2026-10-09, updated 2026-10-12
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D06, D24, P05-03, P05-04, P05-05, P05-10; `docs/PHASE5_SANDBOX_PLAN.md`; `docs/SANDBOX_SECURITY_CONTRACT.md`

## Context
Candidate code and agent tools are hostile input (CLAUDE.md rule 5).

## Decision
- A separate sandbox worker process (only it can start containers; API/website/AI never get the container socket). Runs are queued in `app.sandbox_runs` (tenant-scoped, RLS); the worker has **no database credentials** — it claims jobs and returns signed results through two internal HTTPS endpoints with a bearer token (changed 2026-10-12 from the earlier "minimal DB role" idea: no extra role to create, no RLS bypass for the worker).
- Per-run single-use container: gVisor (`runsc`) runtime, no network, non-root, all capabilities dropped, read-only root, size-capped tmpfs, CPU 1 / memory 1 GB / pids 256 / 60 s build + 60 s tests / 1 MB output (owner-approved defaults 2026-10-12), images pinned by digest and never pulled at run time.
- SQL tasks: PostgreSQL only for the pilot (D24, owner 2026-10-12) — a throw-away PostgreSQL container per run on a private internal network, never the app DB.
- Results are decided by the worker, hashed and signed (ECDSA P-256); the API verifies before use.
- Local development: Docker Engine (Apache-2.0) in WSL2 Ubuntu 24.04 + gVisor (Apache-2.0); not Docker Desktop. If gVisor does not run on WSL2, hardened runc is allowed **for development only** and results are marked `runc-dev-only`.
- Production/pilot: the worker runs on its own Linux host with gVisor (microVM if the isolation review asks for it), never on the app server.

## Consequences
− Security review required before pilot. Coding tasks are not scored if the sandbox is unavailable (NOT_ASSESSED, free retake per D15).
− In-process unit tests can be gamed by candidate code; mitigated by worker-side checks and black-box tests where possible (contract §9).
