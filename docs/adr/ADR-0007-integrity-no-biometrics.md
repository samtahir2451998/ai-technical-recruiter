# ADR-0007 — Integrity without face recognition

- **Status:** Accepted (owner decision 2026-10-09, D18)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D08, D18

## Context
Biometric data rules (e.g. GDPR special categories, EU AI Act, Illinois BIPA) and fairness risks of face analysis.

## Decision
Camera off by default. Stage 3 explain-your-own-code consistency check plus copy-paste and tab-switch context notes. A tenant may enable a presence-only check (person in frame; no identity matching, no face storage, no emotion analysis) with notice, consent and a no-camera alternative. Alerts are human-review notes only.

## Update 2026-10-09 (owner)
**Updated 2026-10-09 (owner):** camera presence check **on by default** (tenant may switch off); one consent screen (Allow camera? Yes/No); presence only — no face recognition, no face storage, no emotion analysis; leaving frame creates a reviewer note, never an automatic fail; declining is allowed and the report shows 'camera declined'. **The consent record is the single source of truth** for what the candidate agreed to (choice, time, notice version); report, reviewer view and audit read from it. Stage 3 own-code questions remain part of the interview, not a separate cheating test. Legal review per launch market.

## Consequences
− Weaker against impersonation than face matching. Legal review before enabling the presence check in each market. Not legal advice.
