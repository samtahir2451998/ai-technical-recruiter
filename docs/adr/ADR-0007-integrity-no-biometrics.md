# ADR-0007 — Integrity without face recognition

- **Status:** Accepted (owner decision 2026-10-09, D18)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D08, D18

## Context
Biometric data rules (e.g. GDPR special categories, EU AI Act, Illinois BIPA) and fairness risks of face analysis.

## Decision
Camera off by default. Stage 3 explain-your-own-code consistency check plus copy-paste and tab-switch context notes. A tenant may enable a presence-only check (person in frame; no identity matching, no face storage, no emotion analysis) with notice, consent and a no-camera alternative. Alerts are human-review notes only.

## Consequences
− Weaker against impersonation than face matching. Legal review before enabling the presence check in each market. Not legal advice.
