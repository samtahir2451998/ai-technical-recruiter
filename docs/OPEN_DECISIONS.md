# Open decisions requiring explicit approvals

| ID | Decision | Default proposal | Gate |
|---|---|---|---|
| D01 | Deployment hardware and GPU VRAM | Benchmark local candidate models; never invent throughput | Before Phase 3 |
| D02 | Database engine and production hosting | **Decided 2026-10-09: PostgreSQL** (replaces SQL Server). Open: managed vs self-hosted, version, backups, region | Before real customer production |
| D03 | Data processing geography and first launch markets | Pilot with synthetic data until jurisdiction-specific counsel review | Before customer data |
| D04 | Exact Qwen checkpoint and model license | Verify checkpoint license and provenance before download | Before model pull |
| D05 | TTS engine/voice license | Select voice with express commercial permission | Before voice inclusion |
| D06 | Strong sandbox isolation backend | Threat-model container vs microVM isolation; no unsandboxed Docker socket | Before code evaluation |
| D07 | Candidate account vs secure invitation access | Explicit threat and UX review | Before auth delivery |
| D08 | Consent, accessibility and camera default | Camera optional, typed alternative available | Before pilot |
| D09 | Object storage | Choose permissively licensed self-hosted server with retention controls | Before persistence code |
| D10 | Scope of billing/ATS in 90 days | API/webhooks + billing interfaces; native connectors stretch | Phase 9 |
| D11 | Expert methodology reviewer and legal counsel | Independent third-party/qualified reviewer required for real hiring | Before customer launch |
| D12 | Cloud/software licensing | Document database hosting and coding-tool costs; audit third-party dependencies | Phase 0 and before release |
| D13 | Pricing model | **Decided 2026-10-09:** charge per candidate assessment (credits, consumed at assessment start per D15); paid team seats: plan includes 5 / 20 / 50 seats (Starter / Team / Business; owner chose middle ground 2026-10-09), **extra seat $8.99 per month (owner decision 2026-10-09)**; Evaluators and guest reviewers are free; see `docs/UI_BLUEPRINT.md` §11, ADR-0008 | Before pilot contracts |
| D14 | Package prices and limits | Placeholders only (Starter/Team/Business/Enterprise); final numbers require measured cost per assessment from P03-09/P00-07 benchmark | Before public pricing |
| D15 | Credit charge point and fairness rules | **Decided 2026-10-09 (Option B): credit consumed when the candidate starts the real assessment**; invite/onboarding/practice free; **Platform failure (owner decision 2026-10-09): no credit back, but the candidate may retake the assessment free — the consumed credit stays attached to that invitation and does not expire until a complete attempt finishes.** **no refund when a candidate quits (owner decision 2026-10-09; 3-minute refund rejected)**; pending: 12-month rollover; 24-month price lock | Before billing code (P09-05) |
| D16 | Pilot commercial setup | Pilot tenants provisioned manually by Platform Admin, no online payment; limits still enforced | Before pilot |
| D17 | AI scoring vs human verdict | **Decided 2026-10-09:** AI gives per-skill scores and an overall rating, each with evidence and uncertainty (or NOT_ASSESSED); AI also proposes a **AI suggestion** (Advance / Do not advance / Hold) with evidence; a person must **confirm or override** it with a reason — the AI suggestion alone never changes candidate status. Recruiters **may sort the candidate list by AI rating**, always shown with the uncertainty range and NOT_ASSESSED warnings. Never the sole basis for rejection (SECURITY_COMPLIANCE) | Before UI approval |
| D18 | Identity / anti-impersonation | **Updated 2026-10-09 (owner):** camera presence check **on by default** (tenant may switch off); one consent screen (Allow camera? Yes/No); presence only — no face recognition, no face storage, no emotion analysis; leaving frame creates a reviewer note, never an automatic fail; declining is allowed and the report shows 'camera declined'. **The consent record is the single source of truth** for what the candidate agreed to (choice, time, notice version); report, reviewer view and audit read from it. Stage 3 own-code questions remain part of the interview, not a separate cheating test. Legal review per launch market | Before pilot |
| D19 | Product name | Undecided; "TalentForge" rejected (existing users incl. Eightfold AI); trademark/domain search required | Before branding |
| D20 | Pilot portal scope | Candidate, Recruiter, Evaluator full; Company Admin and Platform minimal | Before Phase 8 |
| D21 | Self-serve sign-up | **Approved by owner 2026-10-09.** Every sign-up creates a workspace (tenant); first user = Owner; simple mode Owner/Member; personal email allowed with fraud checks | Before auth delivery (P02) |
| D22 | Guest reviewer links | One-candidate, evaluator-only, expiring (default 7 days), revocable, audited, email OTP; security review required | Before Phase 7/8 |
| D23 | Agency mode and client report sharing | Multi-workspace membership + expiring audited report links; legal review of data-controller roles | Post-pilot unless owner prioritizes |
| D24 | Database engine for candidate SQL tasks (sandbox) | **Decided by owner 2026-10-12: PostgreSQL only for the pilot.** App DB is PostgreSQL. Candidate SQL scenarios default to PostgreSQL; if target customers need T-SQL/SQL Server skills, offer SQL Server Express in the isolated sandbox only, with its license recorded | Before P05-05 |
| D25 | Screen design tool | **Decided 2026-10-09: Claude Design** (claude.ai/design) for screens and design system, built from the approved `docs/UI_BLUEPRINT.md`; owner approves designs before frontend code; sync to code via `/design-sync` started by the owner | Before P01-05 |
| D26 | Hiring Assistant agent | **Approved by owner 2026-10-09**: drafts evidence-cited Decision Brief with a **AI suggestion** (per D17), feedback and next-step emails; human confirms or overrides with a reason | Before P07/P08 |
| D27 | Design direction | Owner 2026-10-09: blueprint must be more competitive (UI_BLUEPRINT §15) and fully original (§14); Claude Design approval is the first step before frontend | Before UI approval |
| D28 | Integrity Agent | **Integrity Agent (owner approved 2026-10-09):** acts in real time instead of leaving manual notes — auto-pauses when the candidate leaves the camera frame and auto-resumes on return; on repeated absence, large paste or tab switching it asks targeted own-code follow-ups (e.g. 'walk me through lines 20-35'); if camera is declined (consent record = No) it strengthens Stage 3 own-code questioning; at the end it writes an Integrity Summary with a confidence level (High/Medium/Low), every point cited to evidence (timestamps, events, answers). It can never fail or reject a candidate; the human sees the summary inside the Decision Brief at the final decision. No face recognition, storage or emotion analysis | Before P04 |
| D29 | Payment gateway | **Decided by owner 2026-10-10: Paddle** (merchant of record: global customers, handles sales tax per country, no monthly fee, no US company needed). Pilot stays invoice + bank transfer (free, D16). Billing code stays provider-neutral. Stripe rejected: no Pakistani entities (Atlas US company = yearly costs). Owner to confirm seller acceptance/payout method with Paddle when applying | Before first card payment |
| D30 | Email provider | **Decided by owner 2026-10-10: SMTP2GO free plan** (1,000/month, 200/day) via MailKit SMTP (MIT); warning logged at 90% of the daily cap; upgrade or switch (Brevo/SES) by settings only when volume grows (~200+ candidates/month) | Before pilot |
| D31 | Platform break-glass (one platform person) | **Decided by owner 2026-10-10:** solo access allowed with written reason, 2-hour auto-expiry, alert email, full audit; candidate identifiers hidden by default; add a second approver when a second platform person exists | Before Phase 10 |
| D32 | Basic super admin timing | **Decided by owner 2026-10-10:** stays in Phase 10 (not pulled forward) | — |
| D33 | Pilot legal scope | **Owner 2026-10-10 (updated):** Pakistan first. No lawyer for the pilot: plain-English pilot agreement (docs/PILOT_AGREEMENT_DRAFT.md). Terms/privacy from a template generator before the first paying customer; DPA template for EU/UK customers; block sanctioned countries at Cloudflare; payments via Paddle (merchant of record). **One compliance check recommended before large EU/US customers** (EU AI Act likely treats candidate evaluation as high-risk; NYC LL144 may apply if AI output weighs heavily). Not legal advice | Before first paying customer |
| D34 | Camera presence default (amends D18) | **Owner 2026-10-10: camera presence check OFF by default.** A workspace Owner switches it on in Policies; candidates still get the Yes/No screen and may decline. Reason: lower privacy/biometric risk (legal-scope review) | — |
| D35 | AI output wording (amends D17/D26) | **Owner 2026-10-10:** never 'verdict', 'pass' or 'fail' for AI output — use **'AI suggestion'** (Advance / Do not advance / Hold) and show a fixed note: *'AI-generated, unverified. A person makes every hiring decision.'* Only a human decision is called a decision | Before Phase 7/8 UI |
| D36 | Model during build vs after deployment | **Owner 2026-10-10, updated 2026-10-12:** local qwen3.5:4b (Ollama) + local Whisper for all building and testing; from **Phase 11 (deployment)** switch to cheap hosted APIs through new adapters (ADR-0004): interview questions = **Claude Haiku 5.5 or Qwen3.8 Flash** (both run on the golden-set benchmark; the better one is picked; a GPU server was rejected by the owner on cost), speech-to-text = **Groq Whisper large-v3-turbo** (same model as local), agent voice = browser. Estimated ~PKR 7 per interview (to be re-measured). Before switching: benchmark, provider data terms with no training on candidate data, candidate notice/consent text naming the AI providers, documented change to release gate 8. Code guards stay with any model | Before deployment |
| D37 | Production hosting | **Owner 2026-10-12 (for Phase 11):** website on **Cloudflare** (free); API + PostgreSQL on **Railway** (~PKR 6,000-11,000/month); sandbox worker on **Oracle Cloud Always Free** ARM server with Docker Engine + gVisor (free; owner laptop as demo backup). Railway cannot run it (no Docker access, no privileged mode); AI via APIs per D36 (no GPU server). Worker and AI make outbound connections only; worker endpoints need an extra network lock before launch. Prices are estimates, confirmed before buying | Phase 11 |
| D38 | Default coding-assistance mode for a new workspace | **Proposed by Claude 2026-10-15 (ADR-0016), owner confirmation pending:** new workspaces default to `assisted` — the Agent Arena is the product's differentiator, so it is on unless an Owner switches it off in Policies. This is the opposite of the camera choice (D34, off by default), because assistance is a feature the candidate uses, not a measurement taken of them | Before pilot |
| D39 | Retention of candidate prompts to the coding agent | **Open:** agent_turns/agent_steps/agent_actions follow the session's retention; there is still no purge job. Same open gap as sandbox output. Needs an owner decision on how long Agent Arena content is kept | Before first paying customer |
| D40 | Does rejecting a correct agent proposal cost the candidate anything? | **Proposed by Claude 2026-10-15 (ADR-0016), owner confirmation pending:** no. Only approving a defective change counts against oversight; rejecting a good change is at worst neutral, so candidates are never pushed to approve | Phase 6 (P06-06 rubric) |

## Decision owners and status (P00-02, 2026-10-09)
Owner = project owner (samtahir2451998). "Owner + counsel" = needs qualified legal/expert review before real candidate data. ADRs in `docs/adr/`.

| ID | Status | Decides | ADR |
|---|---|---|---|
| D01 Hardware/GPU | Open — P00-07 protocol, P03-09 measurement | Owner (Claude proposes from evidence) | ADR-0004 |
| D02 DB engine / hosting | Engine decided; hosting open | Owner | ADR-0003, ADR-0011 |
| D03 Launch markets / geography | **Owner 2026-10-09: global target.** Approach approved 2026-10-09: design for global (data region, consent, deletion, audit), pilot in 1–2 countries first with a lawyer's check before real candidates, then add countries one at a time. Pilot countries still to name (EU GDPR + AI Act high-risk hiring, US state/city rules e.g. NYC AEDT/Illinois, UK GDPR, others) | Owner + counsel | — |
| D04 Qwen checkpoint license | Dev model decided (qwen3.5:4b, Apache-2.0); production open | Owner | ADR-0004 |
| D05 TTS voice license | Open | Owner | — |
| D06 Sandbox isolation | Open — needs isolation design review | Owner + security reviewer | ADR-0005 |
| D07 Candidate account vs invitation | **Decided 2026-10-09:** no candidate password account in pilot; invitation link + one-time email code on first open and new devices (THREAT_MODEL.md section 5) | Owner | — |
| D08 Consent/camera default | Decided via D18 | Owner + counsel | ADR-0007 |
| D09 Object storage | Open | Owner | — |
| D10 Billing/ATS scope | Proposed (webhooks + billing interface) | Owner | ADR-0008 |
| D11 Expert reviewer and counsel | Open — must be named before real hiring | Owner | — |
| D12 Software/hosting costs | Open (estimates given in chat, not measured) | Owner | ADR-0011 |
| D13 Pricing model | Decided | Owner | ADR-0008 |
| D14 Prices and limits | Open (placeholders) | Owner | ADR-0008 |
| D15 Charge point | Decided (Option B; no quit refund; crash = free retake, no credit back) | Owner | ADR-0008 |
| D16 Pilot commercial setup | Proposed (manual provisioning) | Owner | ADR-0008 |
| D17 AI score vs human verdict | Decided | Owner + counsel | ADR-0006 |
| D18 Integrity / camera | Decided | Owner + counsel | ADR-0007 |
| D19 Product name | Deferred | Owner | — |
| D20 Pilot portal scope | Proposed | Owner | — |
| D21 Self-serve sign-up | Decided | Owner | ADR-0009 |
| D22 Guest reviewer links | Proposed | Owner + security reviewer | ADR-0009 |
| D23 Agency mode | Post-pilot | Owner + counsel | ADR-0009 |
| D24 SQL engine for candidate tasks | Decided 2026-10-12 (PostgreSQL only for pilot) | Owner | ADR-0003 |
| D25 Claude Design | Decided | Owner | ADR-0010 |
| D26 Hiring Assistant agent | Decided | Owner + counsel | ADR-0006 |
| D27 Design direction | Decided | Owner | ADR-0010 |
| D28 Integrity Agent | Decided | Owner + counsel | ADR-0007 |
| D29 Payment gateway | Decided (Paddle; invoices during pilot) | Owner | ADR-0008 |
| D30 Email provider | Decided (SMTP2GO free) | Owner | ADR-0012 |
| D31 Break-glass | Decided (solo + reason + 2 h + alert) | Owner + security reviewer | — |
| D32 Super admin timing | Decided (Phase 10) | Owner | — |
| D33 Pilot legal scope | Decided (Pakistan first; pilot agreement; templates; compliance check before large EU/US customers) | Owner | — |
| D34 Camera default | Decided (off by default; Owner enables) | Owner | ADR-0007 |
| D35 AI wording | Decided ('AI suggestion' + fixed note) | Owner | ADR-0006 |
| D36 Build vs deploy model | Decided (local now; Claude Haiku 5.5 or Qwen3.8 Flash + Groq Whisper APIs from Phase 11, after benchmark + data terms + consent text) | Owner | ADR-0004 |
| D37 Production hosting | Decided (Cloudflare + Railway + Oracle Always Free worker; no GPU server) | Owner | ADR-0011 |
| D38 Default assistance mode | Proposed (assisted) — owner confirmation pending | Owner | ADR-0016 |
| D39 Agent Arena retention | Open | Owner | ADR-0016 |
| D40 Cost of rejecting a good proposal | Proposed (none) — owner confirmation pending | Owner | ADR-0016 |

## UI research gate status (2026-10-09)
Competitor research done (`docs/COMPETITOR_UI_RESEARCH.md`, owner delegated competitor selection). `COMPETITOR_REVIEW_APPROVED` is **not** set: blueprint v0.2 + Claude Design v2 screens await owner approval.

## BLOCKER: competitor reference links and original UI approval
- `COMPETITOR_LINKS_PENDING` until the project owner gives competitor website URLs, product tours or authorized screenshots.
- Claude Code MUST ASK the owner for links in Phase 0 before UI design or implementation. If inaccessible, disclose and request public alternative references.
- Owner must approve `docs/COMPETITOR_UI_RESEARCH.md` and `docs/UI_BLUEPRINT.md` to set `COMPETITOR_REVIEW_APPROVED`.
- Final screen inventory, navigation, visual tokens and role-specific user journeys require explicit owner approval. Do not infer from competitor branding or clone proprietary layouts.
