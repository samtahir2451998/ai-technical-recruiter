# Test matrix

Unit: EF entity invariants, state transitions, role rules, evaluator not-assessed, rubric bounds, prompt schema validation.
Integration: PostgreSQL ephemeral DB; migrations up/down; tenancy filtering; outbox idempotency; signed upload expiry; audit/event consistency.
Contract: React to API, API to FastAPI, API to worker; JSON schema versions; error envelope and retry policy.
Security: cross-tenant reads/writes, hostile archive inputs, prompt injection in transcript/repo, workspace breakout, tool escalation, secrets exfiltration, egress denied, rate exhaustion.
Functional E2E: invite -> consent -> 3 stages -> report -> human decision -> correction/deletion; alternate typed/accessible route; model offline and STT offline.
AI eval: fixed input corpus, rubric-faithfulness, evidence coverage, model swaps, hallucination and inappropriate question tests, latency/cost measured on actual local hardware.
Fairness/validity: qualified assessors, job relevance, inter-rater agreement and candidate accommodations; do not market predictive validity absent study.
Ops: backup/restore, alerting, worker crash and replay, SQL failure, inference timeout, media loss and data retention.


## Five-role UI and security checks
For every role: happy path, empty/loading/error, responsive breakpoints, keyboard and screen-reader labels, role route guards, backend authorization, export/API/attachment access, tenant switch, cross-tenant IDOR, revoked invitation and denied state. Specific evaluator tests require immutable evidence and score-override reason. Platform support tests require time-bound audited access only. Phase 0 UI acceptance blocked on owner-provided competitor links, documented research and blueprint approval.
