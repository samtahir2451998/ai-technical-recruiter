# Data classification and tenancy (P00-05, 2026-10-09)

**Classes:** `Public` (price catalog) · `Internal` (config, catalogs) · `Confidential` (tenant business data) · `Restricted-PII` (identifies a person) · `Restricted-Assessment` (candidate performance, transcripts, code, scores — high-risk hiring data) · `Secret` (token hashes, credentials — never logged).
Retention values are **proposals** pending D03 per-market legal review. No candidate data in logs or model training (CLAUDE.md rule 4).

| Table | Tenant-scoped | Class | Personal data | Retention (proposed) | Notes |
|---|---|---|---|---|---|
| tenants | root | Confidential | company name | life of account + 90 d | |
| app_users | global identity | Restricted-PII | email | until account deletion | access to tenants only via memberships |
| user_memberships | ✔ | Confidential | links user to tenant | life of membership | |
| candidates | ✔ (**fixed in P00-05**) | Restricted-PII | email, name | tenant policy; default 12 months after decision | same person in 2 tenants = 2 records; erasure on request |
| invitations (`candidate_invitations`) | ✔ | Secret (token hash) | — | 30 d after expiry | token stored as HMAC only; token travels only in the email (URL fragment) |
| candidate_access_codes | ✔ | Secret (code hash) | — | delete 30 d after expiry (job TBD) | 6-digit code, HMAC only, single use |
| assessment_sessions, stage_attempts | ✔ | Restricted-Assessment | via candidate | with candidate | one per invitation (P04-01); stage, deadlines, credit-consumed time |
| interview_items (built instead of interview_turns) | ✔ | Restricted-Assessment | answer text, drafts | with candidate | question + answer per item; drafts overwritten on submit |
| candidate_claims | ✔ | Restricted-Assessment | quotes of the candidate's own words | with candidate | always 'Unverified' until evidence (Phase 7) |
| session_events | ✔ | Restricted-Assessment | none (event kind + paste size only, never content) | with candidate | append-only; integrity hooks (#138); never used to fail anyone |
| sandbox_runs (built 2026-10-12; replaces executions, execution_tests) | ✔ tenant_id + RLS | Restricted-Assessment | candidate code and build/test output may contain PII | with candidate | **Gap (open):** output is stored as size-capped text (≤1 MB) in `sandbox_runs.output`, not yet redacted refs; retention purge not built yet — decide before pilot |
| coding_workspaces, coding_runs (built 2026-10-12, P05-02) | ✔ tenant_id + RLS | Restricted-Assessment | candidate's code | with candidate | Latest saved files and links to sandbox runs; same open retention gap as sandbox_runs |
| agent_turns, agent_steps, agent_actions (built 2026-10-15, P06-02/03/05/06/07) | ✔ tenant_id + RLS | Restricted-Assessment | candidate's prompts and code the agent proposed | with candidate | Agent Arena evidence (ADR-0016). agent_actions is append-only (UPDATE rejected by trigger); DELETE stays possible so retention deletion can work. **Open: no retention purge yet (D39), same gap as sandbox_runs**. agent_actions also holds the oversight summary and the requirement change (counts only, no candidate prose) |
| interview_turns | ✔ | Restricted-Assessment | transcript text | with candidate | raw audio not retained by default |
| (voice answers, ADR-0015) | — | Restricted-Assessment | spoken audio | **not stored**: transcribed in memory, discarded | only the text the candidate submits is kept (interview_items.answer) |
| evidence | ✔ | Restricted-Assessment | artifacts | with candidate | encrypted object store, sha256 |
| competency_scores, evidence_links | ✔ (**tenant_id added to links**) | Restricted-Assessment | scores | with candidate | |
| review_decisions | ✔ | Restricted-Assessment | reviewer and verdict | legal hold possible | human decision audit |
| consent_records | ✔ | Restricted-PII | consent history | longest of candidate data or legal minimum | proves lawful basis |
| model_invocations | ✔ | Internal | none (hashes and counts only, no prompt/output text) | 12 months | append-only; model digest, prompt id/version/hash, input hash, tokens, latency |
| audit_events | ✔ | Confidential | actor refs | per policy (append-only) | no secret payloads |
| outbox_events | ✔ | Confidential | may reference IDs | delete 7 d after processed | |
| jobs, role_templates, role_competencies, scenarios | ✔ (NULL = platform) | Confidential | — | life of account | |
| subscriptions, subscription_add_ons, credit_ledger | ✔ | Confidential | — | finance retention (legal) | ledger append-only |
| workspace_settings, join_requests | ✔ | Confidential | requester email via user | 90 d after decision | |
| scoped_access_links | ✔ | Secret (token hash) | recipient email | 30 d after expiry | one candidate, expiring, revocable |
| review_requests | ✔ | Confidential | reviewer ref | with candidate | blind second opinion |
| competencies, rubric_versions, scenario_versions, roles, role_permissions | global | Internal | — | permanent (versioned) | |
| packages, package_entitlements | global | Public | — | permanent (versioned) | |

## Enforcement (planned; tested in P02-09)
- Every query filtered by tenant (EF Core global filter + API authorization); PostgreSQL row-level security as a second lock.
- Composite foreign keys `(tenant_id, id)` to block cross-tenant references — **TODO before the first migration**.
- Cross-tenant negative tests on list, filter, session, blob, queue, cache and export (SECURITY_COMPLIANCE.md).
- Automated check: `python -I scripts/check_schema_tenancy.py` — every tenant-owned table has `tenant_id`.
