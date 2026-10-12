# Threat model and trust-boundary register (P00-06, 2026-10-09)

**Method:** STRIDE per trust boundary (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege). **Status:** design-time review of a system that does not exist yet — no control below is implemented or tested. Each mitigation names the ticket that must implement it and the test that must prove it. Requires independent security review before real candidate data (D11, stop-ship list).

## 1. Assets
Candidate PII, resumes, transcripts, voice, code, scores and verdicts (Restricted-Assessment); invitation and guest-link tokens (Secret); tenant business data; credit ledger; model configuration and prompts; scenario content (leak = test compromise); service credentials; audit trail.

## 2. Actors
| Actor | Trust |
|---|---|
| Candidate | Untrusted; may cheat, inject prompts, submit malicious code |
| Recruiter / Evaluator / Owner / Member | Authenticated, tenant-scoped; may be careless or rogue |
| Guest reviewer (scoped link) | Minimal trust; one candidate, time-limited |
| Platform staff | Privileged; no default candidate-data access (break-glass only) |
| External attacker | Untrusted; credential stuffing, scraping, DoS |
| Malicious dependency / compromised CI | Supply-chain threat |
| LLM output | Untrusted text; may be manipulated by candidate input |

## 3. Trust boundaries and threats
| ID | Boundary | Key threats (STRIDE) | Mitigations (planned) | Implement | Prove (test) |
|---|---|---|---|---|---|
| TB1 | Browser ↔ SPA (Cloudflare) | **T** malicious script injection (XSS); **I** tokens in bundle | Strict CSP, no secrets in Vite bundle, output encoding, dependency scanning | P01-05, P01-09 | CSP header test; bundle secret scan in CI |
| TB2 | SPA ↔ API | **S** stolen session/token; **E** role escalation via hidden routes; **I** IDOR on IDs | Short-lived tokens, refresh rotation, secure cookies or PKCE; server-side authorization on every request (menus are not security); tenant + assignment checks; rate limits | P02-01..05 | Authz matrix tests per role; IDOR tests on every ID route |
| TB3 | API ↔ PostgreSQL | **I** cross-tenant read; **T** SQL injection | EF Core parameterized queries; global tenant filter; RLS second lock; composite (tenant_id, id) FKs; least-privilege app role (no superuser); DB localhost/private only | P01-03/04, P02-03 | `scripts/check_schema_tenancy.py`; cross-tenant negative suite (P02-09) |
| TB4 | Candidate ↔ invitation link | **S** link sharing / replay; **E** reuse after completion | Token hashed at rest, single use per policy, expiry, bound to candidate email OTP on first open (D07 proposal below), revocable | P02-06 | Expired/reused/revoked token tests |
| TB5 | API ↔ AI gateway ↔ model | **T** prompt injection from candidate answers/code; **I** model leaks scenario answers or other data; **R** untraceable AI output | Candidate text treated as data in prompts; structured output schema validation with bounded retry; no tools that touch DB/network; model and prompt version logged (ModelInvocation); AI cannot change candidate status (ADR-0006); gateway private + service auth; dev Ollama on 127.0.0.1 only (verified) | P03-01..07 | Injection red-team prompts; schema-violation tests; no-status-change test |
| TB6 | Queue ↔ sandbox worker | **E** container escape; **D** fork bomb / infinite loop / huge output; **I** network exfiltration; **T** tampered results | Per-run ephemeral container/VM, no network, non-root, read-only root FS, CPU/mem/time/pids caps, output truncation, no Docker socket, results signed + hashed by worker; gVisor/microVM review (ADR-0005) | P05-03/04/10 | Abuse suite: fork bomb, network call, disk fill, escape attempts — **built 2026-10-12** (`SandboxAbuseTests`, real gVisor, local only; contract §10) |
| TB7 | Sandbox ↔ disposable assessment DB | **I** reaching app DB; **T** persisting state | Separate DB instance per run, never the app DB; destroyed after run | P05-05 | Connection-string isolation test — built 2026-10-12: per-run DB on an internal network, candidate role without superuser (`Sql_answer_cannot_run_programs_or_read_server_files`) |
| TB8 | Agent Arena tools | **E** agent runs unapproved actions; **T** hidden changes | Every agent action is a proposed step needing candidate approval; action log hashed into evidence; tool allowlist; no egress | P06-02..08 | Unapproved-action and egress tests |
| TB9 | Guest reviewer link | **S** forwarded link; **I** sees other candidates | One candidate, evaluator view only, 7-day default expiry, revocable, email OTP, every view audited, no download of raw media | P08, P10-04 | Scope/expiry/revocation tests |
| TB10 | Workspace join request | **S** attacker with lookalike domain; **E** self-approval | Verified email; Owner approval required, no auto-join; audit | P02-02 | Join without approval denied |
| TB11 | Credits / billing | **T** ledger manipulation; **R** disputed charges; double consume | Append-only ledger, idempotency key per session start, server-side only, audit | P09-05 | Double-start and replay tests |
| TB12 | Platform staff ↔ tenant data | **E/I** insider access to candidates | Redacted by default; break-glass with justification, customer authorization, time limit, two-person approval, full audit | P02, P10 | Break-glass negative tests |
| TB13 | Evaluator / recruiter decisions | **R** denying a decision; **T** editing evidence | Immutable decision records with reason; evidence and test results read-only; deterministic facts locked | P07-01/07 | Edit-attempt tests; audit completeness test |
| TB14 | File uploads (resumes, repos) | **T** malware, zip-slip, archive bombs | Size/type limits, archive extraction in sandbox with path checks, malware scan, short-lived signed URLs | P05-01, P10-04 | Zip-slip and bomb tests |
| TB15 | Supply chain / CI / dev laptop | **T** malicious package; **I** secret leak in repo | License + SBOM register (P00-03), dependency and secret scanning in CI, pinned versions, `.gitignore` for secrets/weights, no secrets in chat or repo; private GitHub repo | P01-09 | CI secret scan, dependency audit |
| TB16 | Public API edge | **D** request floods, credential stuffing | Rate limits, WAF, lockout/backoff, CAPTCHA-free alternatives reviewed for accessibility | P02-01, P11 | Load and lockout tests |

## 4. Privacy and fairness risks (non-technical)
- AI suggested verdicts and sorting by AI rating (ADR-0006) increase reliance risk → uncertainty always shown, reason required for human decision, audit; legal review per market (D03, D17).
- No face/emotion analysis (ADR-0007); presence check only by tenant choice with consent and alternative.
- Candidate data not used for model training; transcripts and code are Restricted-Assessment with retention limits (DATA_CLASSIFICATION.md).

## 5. D07 proposal — candidate account vs invitation access
**Proposal:** no password account for candidates in the pilot. Access via the invitation link **plus a one-time email code** on first open and on new devices; session bound to that invitation only. The candidate privacy page (access/deletion requests) uses the same email-code flow. Owner decision needed.

## 6. Findings needing action before Phase 1
| # | Finding | Action |
|---|---|---|
| F1 | Composite `(tenant_id, id)` foreign keys not yet in schema plan | Add before first migration (P01-03) |
| F2 | Sandbox isolation backend undecided | Isolation design review before P05 (D06) |
| F3 | Paid AI API after deployment changes TB5 (data leaves our servers) | DPA, retention terms and gate change before enabling (ADR-0004) |
| F4 | Dev laptop: PostgreSQL and Ollama on localhost only | Verified 2026-10-09 (127.0.0.1/::1) |
| F5 | Independent security reviewer not named | Owner to name before real candidate data (D11) |

## 7. Tests
None executable yet (no code) — **NOT RUN**. Each threat above maps to a future ticket and test.
