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
| D13 | Pricing model (proposed 2026-10-09, awaiting owner) | Charge per **delivered** candidate report (credits); unlimited staff users on every plan; Evaluators never billed; see `docs/UI_BLUEPRINT.md` §11 | Before pilot contracts |
| D14 | Package prices and limits | Placeholders only (Starter/Team/Business/Enterprise); final numbers require measured cost per assessment from P03-09/P00-07 benchmark | Before public pricing |
| D15 | Credit charge point and fairness rules | **Decided 2026-10-09 (Option B): credit consumed when the candidate starts the real assessment**; invite/onboarding/practice free; auto-release on platform failure. **no refund when a candidate quits (owner decision 2026-10-09; 3-minute refund rejected)**; pending: 12-month rollover; 24-month price lock | Before billing code (P09-05) |
| D16 | Pilot commercial setup | Pilot tenants provisioned manually by Platform Admin, no online payment; limits still enforced | Before pilot |
| D17 | AI scoring vs human verdict | **Decided 2026-10-09:** AI gives per-skill scores and an overall rating, each with evidence and uncertainty (or NOT_ASSESSED); AI also proposes a **suggested verdict** (Advance / Do not advance / Hold) with evidence; a person must **confirm or override** it with a reason — the AI verdict alone never changes candidate status. Recruiters **may sort the candidate list by AI rating**, always shown with the uncertainty range and NOT_ASSESSED warnings. Never the sole basis for rejection (SECURITY_COMPLIANCE) | Before UI approval |
| D18 | Identity / anti-impersonation | **Decided 2026-10-09:** camera off by default; Stage 3 explain-your-own-code check + copy-paste/tab-switch context notes; tenant may enable an **optional presence-only check** (person-in-frame, no identity matching, no face storage, no emotion analysis) with notice, consent and a no-camera alternative; alerts are human-review notes only. No face recognition. Legal review per launch market before enabling | Before pilot |
| D19 | Product name | Undecided; "TalentForge" rejected (existing users incl. Eightfold AI); trademark/domain search required | Before branding |
| D20 | Pilot portal scope | Candidate, Recruiter, Evaluator full; Company Admin and Platform minimal | Before Phase 8 |
| D21 | Self-serve sign-up | **Approved by owner 2026-10-09.** Every sign-up creates a workspace (tenant); first user = Owner; simple mode Owner/Member; personal email allowed with fraud checks | Before auth delivery (P02) |
| D22 | Guest reviewer links | One-candidate, evaluator-only, expiring (default 7 days), revocable, audited, email OTP; security review required | Before Phase 7/8 |
| D23 | Agency mode and client report sharing | Multi-workspace membership + expiring audited report links; legal review of data-controller roles | Post-pilot unless owner prioritizes |
| D24 | Database engine for candidate SQL tasks (sandbox) | App DB is PostgreSQL. Candidate SQL scenarios default to PostgreSQL; if target customers need T-SQL/SQL Server skills, offer SQL Server Express in the isolated sandbox only, with its license recorded | Before P05-05 |
| D26 | Hiring Assistant agent | **Approved by owner 2026-10-09**: drafts evidence-cited Decision Brief with a **suggested verdict** (per D17), feedback and next-step emails; human confirms or overrides with a reason | Before P07/P08 |
| D27 | Design direction | Owner 2026-10-09: blueprint must be more competitive (UI_BLUEPRINT §15) and fully original (§14); Claude Design approval is the first step before frontend | Before UI approval |
| D25 | Screen design tool | **Decided 2026-10-09: Claude Design** (claude.ai/design) for screens and design system, built from the approved `docs/UI_BLUEPRINT.md`; owner approves designs before frontend code; sync to code via `/design-sync` started by the owner | Before P01-05 |

## BLOCKER: competitor reference links and original UI approval
- `COMPETITOR_LINKS_PENDING` until the project owner gives competitor website URLs, product tours or authorized screenshots.
- Claude Code MUST ASK the owner for links in Phase 0 before UI design or implementation. If inaccessible, disclose and request public alternative references.
- Owner must approve `docs/COMPETITOR_UI_RESEARCH.md` and `docs/UI_BLUEPRINT.md` to set `COMPETITOR_REVIEW_APPROVED`.
- Final screen inventory, navigation, visual tokens and role-specific user journeys require explicit owner approval. Do not infer from competitor branding or clone proprietary layouts.
