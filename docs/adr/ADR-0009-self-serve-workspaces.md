# ADR-0009 — Self-serve workspaces (tenant per sign-up)

- **Status:** Accepted (D21); D22 Proposed; D23 post-pilot
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D21, D22, D23

## Context
The owner wants individuals to sign up without an enterprise setup.

## Decision
Every sign-up creates a workspace (tenant); the first user is Owner; simple mode uses Owner/Member with a 'can review and confirm scores' toggle; full roles can be switched on later. Same-domain users send a join request that an Owner approves (no auto-join). Guest reviewer links (one candidate, expiring, audited) are proposed; agency mode is post-pilot.

## Consequences
+ Low-friction onboarding. − Personal-email sign-ups need fraud checks; guest links need a security review (P10-04).
