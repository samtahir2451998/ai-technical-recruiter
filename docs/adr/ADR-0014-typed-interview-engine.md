# ADR-0014 — Typed interview engine (Phase 4)

- **Status:** Accepted for pilot build (owner approved Phase 4 plan 2026-10-10: typed first, voice in PR B)
- **Date:** 2026-10-10
- **Related:** P04-01..05, P04-08..11, #138 (Integrity Agent hooks), D15, D17, D28, D34, D35, D36, ADR-0004, ADR-0006, ADR-0013

## Decision
1. **One assessment per invitation**, server-side state machine: Stage 1 (introduction, untimed) → Stage 2 (technical questions, **timed on the server**, 15 min) → Stage 3 (AI follow-ups about the candidate's own Stage 2 answers) → Completed. Never backwards; exactly one question open at a time; future questions are not sent to the browser before their turn.
2. **Resumable by design:** every answer and draft (autosave ~5 s) is stored; a reload, lost connection or new device shows the same state. A question marked "being written" that is not in the in-memory queue is queued again when the page reads the state (crash recovery without a cross-tenant scan).
3. **Interview Agent in the background:** AI questions are written by a hosted worker, never while a candidate request waits. It uses only registered, code-guarded prompts: `interview.claims` (claims must quote the candidate verbatim; stored as *Unverified*), `interview.claim_follow_up` (must name a listed claim; no personal questions), `interview.follow_up` v3 (citations must be real line labels; difficulty fixed by the server; no verdict words).
4. **Failures never hurt the candidate:** AI unavailable → 3 retries, then a **technical pause** (clock stopped, Stage 2 deadline extended by the paused time on resume). AI output refused by guards → item **NOT ASSESSED**, nothing shown, the interview moves on.
5. **GPU limit:** at most `Ai:MaxConcurrent` (default 2) AI calls in flight per API process; others queue (P03-09: 3 parallel ≈ 9.8 s p95).
6. **Integrity Agent hooks (#138):** focus lost/returned and paste *size* (never content, keystrokes or video) are stored append-only; a large paste makes that answer the first Stage 3 follow-up target. These events never fail anyone (D28); the Integrity Summary comes later.
7. **Live updates:** SignalR hub `/hubs/assessment` (candidate cookie only, re-validated on connect, one group per invitation) sends only "changed"; the page reloads through the API. Polling fallback every 4 s.
8. **Credits (D15):** `credit.consumed` is audited when the real assessment starts; starting twice (two tabs) creates one assessment and one credit (unique index). The credit ledger arrives with billing (P09-05).
9. **Provenance:** every AI call is stored in `model_invocations` (append-only): prompt id/version/hash, input hash, model digest, attempts, outcome, tokens, latency — the basis for the D36 cost estimate.

## Consequences
+ Candidates can't lose work or be penalised for our outages; nothing AI-invented reaches them; full audit and provenance.
− Content is a draft, role-agnostic question set until Role Blueprints (P08-09) and Scenario Packs (Phase 5). Single API instance assumed for the in-process locks and queue (a distributed lock/queue is needed before running several API instances). Append-only events/invocations need a privileged purge path for retention (P10-01).
