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

**Updated 2026-10-10 (owner, D34):** back to **off by default** — a workspace Owner switches the presence check on in Policies; when on, candidates still get the Yes/No screen and may decline. Everything else above (presence only, consent record as source of truth, never an automatic fail) is unchanged.

## Update 2026-10-09 (owner): Integrity Agent
**Integrity Agent (owner approved 2026-10-09):** acts in real time instead of leaving manual notes — auto-pauses when the candidate leaves the camera frame and auto-resumes on return; on repeated absence, large paste or tab switching it asks targeted own-code follow-ups (e.g. 'walk me through lines 20-35'); if camera is declined (consent record = No) it strengthens Stage 3 own-code questioning; at the end it writes an Integrity Summary with a confidence level (High/Medium/Low), every point cited to evidence (timestamps, events, answers). It can never fail or reject a candidate; the human sees the summary inside the Decision Brief at the final decision. No face recognition, storage or emotion analysis.

## Consequences
− Weaker against impersonation than face matching. Legal review before enabling the presence check in each market. Not legal advice.
