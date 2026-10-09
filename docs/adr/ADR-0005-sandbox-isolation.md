# ADR-0005 — Isolated execution for candidate code

- **Status:** Proposed — requires isolation design review
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D06, P05-03, P05-10

## Context
Candidate code and agent tools are hostile input (CLAUDE.md rule 5).

## Decision
A separate sandbox worker; per-run ephemeral container or VM with no network, non-root user, read-only root filesystem, CPU/memory/time/process caps, no Docker socket, and a disposable database per run. Local development: Docker Engine inside WSL2 (free), installed when Phase 5 starts. Production: evaluate Railway sandboxes versus gVisor/microVM isolation before any real candidate code runs.

## Consequences
− Security review required before pilot. Coding tasks are not scored if the sandbox is unavailable (NOT_ASSESSED).
