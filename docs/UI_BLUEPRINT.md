# UI Blueprint — AI Technical Recruiter 2.0 (DRAFT v0.2, 2026-10-09)

> v0.2 changes: pilot portal scope (§12), recruiter one-page summary, sort-by-facts instead of ranking, Stage 3 identity-consistency probe, opt-in candidate feedback, roles and packages (§11), stand-out matrix (§13). Product name still undecided (D19).

**Status:** `UI_BLUEPRINT_DRAFT` — **not approved**. No frontend design system, component or portal code may be started until the owner signs off (`COMPETITOR_REVIEW_APPROVED`).
**Date:** 2026-10-09 · **Inputs:** `docs/ROLE_BASED_PORTALS_AND_UI_RESEARCH.md` (binding routes/permissions), `docs/PRODUCT_MASTER_HANDOFF.md`, `docs/COMPETITOR_UI_RESEARCH.md`.
**Originality:** Layouts, names and wireframes below are original. Competitor research informed gap analysis only; no competitor assets, copy or layouts are reused.

## 1. Design principles (what makes this UI different)
1. **Evidence before score.** Every number on screen is one click from its proof: artifact hash, test run, transcript span, rubric anchor, reviewer. Scores without evidence render as `NOT_ASSESSED`.
2. **Deterministic first.** Test results are shown in a locked, visually distinct "Facts" band above any AI narrative; AI text can never restyle or hide them.
3. **Humans decide.** AI gives skill scores, an overall rating and a AI suggestion; a person confirms or overrides. No auto-reject. Recruiters may sort by AI rating, always shown with uncertainty and NOT_ASSESSED warnings (D17).
4. **Uncertainty is visible.** Confidence bands and NOT_ASSESSED appear as first-class states, not hidden.
5. **Camera-optional, biometric-free.** Integrity signals are non-biometric (focus loss, paste volume, environment/tool rule breaks) and always "for human review".
6. **One shell, five workspaces.** Single SPA shell; workspace = role × tenant. Hidden menus are convenience only; the API authorizes.

## 2. Information architecture

```
App shell
├─ Tenant/role switcher (top-left)   ← memberships from GET /api/v1/me
├─ Workspace nav (left rail, collapsible; bottom tab bar < 768px)
├─ Command palette (Ctrl/Cmd+K), notifications, help, profile
└─ Workspaces
   ├─ /platform/*                         PlatformSuperAdmin
   ├─ /org/{tenantId}/admin/*             CompanyAdmin
   ├─ /org/{tenantId}/recruiter/*         Recruiter
   ├─ /org/{tenantId}/evaluator/*         TechnicalEvaluator
   └─ /candidate/*                        Candidate (separate minimal shell, no tenant switcher)
```

### Sitemaps (routes are binding from the portal spec; groupings are this blueprint's proposal)
**Platform** — Operate: overview, operations · Customers: companies, subscriptions, support · Content & AI: assessment-library, models · Trust: users, security (break-glass queue lives here).
**Company Admin** — Home: overview · People: team, departments · Hiring setup: jobs, assessments · Connect: integrations · Governance: policies, audit · Billing (only if billing permission).
**Recruiter** — Home: overview · Pipeline: jobs, candidates, campaigns, sessions · Outcomes: reports, reviews · settings.
**Evaluator** — queue · (per task) submission → code-review → evidence → rubric · disagreements · history.
**Candidate** — invitations → onboarding → assessment (3 stages, code, agent-arena) → status · privacy · profile.

## 3. Key wireframes (low fidelity)

### 3.1 Recruiter — Campaign builder (`campaigns`)
```
┌ Job: Senior .NET Backend ▾ ─────────────────────────── [Preview as candidate] [Save draft] [Publish v3] ┐
│ ① Role signals            │ ② Session plan (versioned)                         │ ③ Policy               │
│ JD paste / upload         │ Onboarding (unscored) ......... 8 min              │ AI assistance: ○None   │
│ Must-have skills [chips]  │ Stage 1 Claims (voice/text) ... 10 min  [edit]     │   ●Assisted ○Recovery  │
│ Nice-to-have   [chips]    │ Stage 2 .NET/SQL incident ..... 45 min  scenario   │ Camera: Off (default)  │
│ Seniority  [Senior ▾]     │        INC-API-014 v2.1 hash 9f3a…                 │ Window: 7 days         │
│ [Suggest plan (AI)]       │ Stage 3 Follow-up (grounded) .. 15 min  cap 6 Qs   │ Accommodations: on     │
│                           │ Rubric: Backend-Senior v4 (8 competencies)         │ Retention: tenant pol. │
└───────────────────────────┴────────────────────────────────────────────────────┴────────────────────────┘
```
AI suggestions appear as diff-style proposals the recruiter accepts per line; publishing creates an immutable version.

### 3.2 Recruiter — Candidates (`candidates`)
```
Filters: Job ▾ Status ▾ (Invited · Started · Completed · Needs review · Expired) Signals ▾ (None · Review)  [Import CSV] [Invite]
┌──────────────┬────────────┬───────────┬──────────────┬────────────────────┬──────────────────────┐
│ Candidate    │ Campaign   │ Status    │ Deadline     │ Review state       │ Actions              │
│ C-7Q2 (name) │ BE-Sr v3   │ Completed │ —            │ Awaiting evaluator │ Open · Resend · Revoke│
└──────────────┴────────────┴───────────┴──────────────┴────────────────────┴──────────────────────┘
Default sort = invitation date. Optional AI rating column (with ± range and NOT_ASSESSED warning) and AI suggestion chip; human decision shown separately (D17).
Sorts: tests passed, completion date, review state, deadline, AI rating.
```

### 3.3 Report (Recruiter `reports/{id}`, Evaluator `evidence/{id}`)
```
┌ Candidate C-7Q2 · BE-Sr v3 · Review: PENDING (no decision without human sign-off) ───────────────────────┐
│ FACTS (deterministic, locked)  Tests 41/44 passed · 3 failed [view] · Build ok · Runtime 38m · Hash 9f3a… │
├───────────────────────────────────────────────┬─────────────────────────────────────────────────────────┤
│ Competencies (0–4, with uncertainty)          │ Evidence panel (selected: "Concurrency handling")       │
│ API debugging        ███░ 3  ±0.5   ●cited    │ ▸ Test ConcurrencyTests.cs#L40 — PASS (run r-112)       │
│ SQL performance      ██░░ 2  ±1.0   ●cited    │ ▸ Diff: OrderService.cs +12 −4 (commit 3)               │
│ Concurrency          ███░ 3  ±0.5   ●cited    │ ▸ Transcript 14:02–14:40 "I used rowversion because…"   │
│ Security             NOT_ASSESSED  (no evidence)│ ▸ Agent action #7: tool=run_tests, approved by cand.   │
│ AI-agent supervision ██░░ 2  ±1.0   ●cited    │ ▸ Rubric anchor 3: "Identifies race + safe fix"         │
├───────────────────────────────────────────────┴─────────────────────────────────────────────────────────┤
│ Timeline replay: ▕Onboard▏Stage1▕────Stage2 code/tests/agent────▏Stage3▕   ▶ 1x  [transcript ⇄ code]   │
│ Integrity signals (for review only): 2 focus losses · 0 rule breaks              [Request evaluator]     │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.4 Evaluator — Rubric (`rubric/{id}`)
```
Competency: SQL performance      AI suggestion: 2 (±1.0) — 3 citations
Your decision: (●) Approve  ( ) Amend → [0][1][2][3][4]  ( ) NOT_ASSESSED
Reason (required if amend/NOT_ASSESSED): [______________________]   Conflict of interest? [ ] declare
Evidence opened: 3/3 ✓   Tests: read-only   [Save] [Submit — locks; disagreements route to second reviewer]
```

### 3.5 Candidate — Assessment (`assessment/{id}`, `code/{id}`, `agent-arena/{id}`)

> **Built 2026-10-12 (Phase 5), completed 2026-10-15 (Phase 6):** the Stage 2 coding screen follows the approved arena design (files · Monaco editor · right column · dark test panel). The right column now holds the task brief, the **Coding assistant** panel and the checks. Each suggestion shows its reason and opens as a diff; Approve applies it, Reject asks for a one-line why, and nothing is applied without the candidate. A changed requirement appears above the panel in amber. **The Claude Design Stage 2 frame still shows the older "Coding Agent plan" column and needs updating to match (owner).**
```
┌ Stage 2 of 3 · Incident: API returns 500 under load · 31:12 left · Autosaved 4s ago · [Pause per policy] ┐
│ Files │ Monaco editor                                  │ Task / Rules / AI assistant (Assisted mode)    │
│ src/  │                                                │ Agent proposes: edit OrderService.cs          │
│ tests/│                                                │ [Approve] [Reject] [View diff]                │
├───────┴────────────────────────────────────────────────┴───────────────────────────────────────────────┤
│ Terminal / Test results  [Run tests]   Captions ON · Type instead of speak · Need help?               │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
Mobile: candidate coding stages show "continue on a larger screen" with saved progress; onboarding, stage 1 and status are fully mobile.

### 3.6 Platform — Security (`/platform/security`)
Break-glass request card: requester, tenant, justification, customer authorization ref, scope, expiry timer, two-person approval, auto-revoke; all candidate identifiers redacted by default.

## 4. Component inventory (to be built on shadcn/ui + Radix after license review)
AppShell, WorkspaceSwitcher, RoleGuard (UX only), CommandPalette, DataTable (TanStack; server pagination, column visibility, CSV export with permission check), StatusBadge, ScoreBar (0–4 + uncertainty + NOT_ASSESSED), FactsBand (locked), EvidenceList/EvidenceDrawer, EvidenceGraph (navigable), TimelineReplay (transcript/code/test/agent tracks), DiffViewer, TestResultTable, RubricDecisionForm (RHF + Zod), AgentActionLog with approve/reject, MonacoWorkspace, CaptionPanel, TypedFallbackInput, DeviceCheck, ConsentNotice, AccommodationRequest, IntegritySignalList, AuditTimeline, BreakGlassCard, EmptyState/LoadingSkeleton/ErrorState/DeniedState (mandatory for every page).

## 5. Responsive patterns
≥1280px: three-pane (nav · content · evidence drawer). 768–1279: two-pane, evidence drawer overlays. <768: single column, bottom tab bar, tables become stacked cards; evaluator/coding pages read-only summary + "open on desktop".

## 6. Accessibility provisions (WCAG 2.2 AA design target — not verified)
Keyboard-complete flows; visible focus; skip links; focus return after drawers/dialogs; Radix primitives for ARIA; captions and transcripts for all AI voice; typed alternative everywhere voice exists; no time-pressure without extension/pause accommodation; color is never the only signal (score bars carry numbers/labels); reduced-motion support; 200% zoom without loss; axe checks in Playwright.

## 7. Design tokens (proposal)
Neutral slate base; one brand accent (to be chosen by owner); semantic tokens: `--fact` (deterministic band), `--ai-suggestion` (distinct hue + "AI" label), `--uncertain`, `--not-assessed` (hatched pattern + text), `--signal-review`, `--danger`, `--success`. Type: system UI stack, 14/16 base; spacing 4px grid; radius 6/10; light and dark themes from the same tokens.

## 8. Primary user journeys
1. Company Admin invites Recruiter + Evaluator → sets policies (retention, camera off, AI-assistance default).
2. Recruiter creates job → builds and publishes campaign v1 → imports candidates → invites.
3. Candidate opens invitation → onboarding (notices, consent if required, device check, accommodations) → Stage 1 → Stage 2 (code + agent) → Stage 3 → status.
4. Evaluator takes queue task → reviews facts, evidence, replay → approves/amends each competency with reasons → disagreement routed if needed.
5. Recruiter reads report → records human decision → candidate status updated per release policy.
6. Candidate files privacy request → tenant audit → completion notice.
7. Platform admin rolls out a new local model version only after regression suite passes; rollback path visible.

## 9. Screen-level acceptance criteria (summary; full per-route detail goes into `docs/UI_SCREEN_INVENTORY.md`)
- Every route: loading, empty, error, denied states; keyboard path; Playwright E2E; API denial tested separately from hidden nav.
- Reports: no score renders without ≥1 evidence citation; FactsBand cannot be edited or visually overridden; NOT_ASSESSED shown when evidence missing.
- Candidates list: no AI score/rank column; default sort non-score.
- Rubric: reason required for amend/NOT_ASSESSED; evaluator cannot modify artifacts/tests; self-approval blocked when independence required.
- Candidate: autosave ≤10s (target), resumable after disconnect, captions and typed fallback present, camera never required unless policy + notice + alternative.
- Cross-tenant: `/org/{otherTenant}/…` returns denied state, and API 403/404 verified.
- Platform: candidate identifiers redacted by default; break-glass is time-bound and audited.

## 10. Known risks / open decisions
- Content library is small vs competitors (thousands of items); pilot relies on a vetted .NET/SQL scenario set.
- Rejecting biometric proctoring weakens impersonation defense; needs owner/legal decision and alternative (e.g., ID check at onboarding by policy).
- Local-model latency for voice turns is unbenchmarked; UI must tolerate slow turns (streaming captions, "thinking" state).
- Brand accent, product name styling and illustration style pending owner.
- Placeholder prices are higher per candidate than observed competitors (~$13–$17); justified only if the demo proves deeper signal. Real cost per assessment is unmeasured.

## 11. Roles and packages (proposal, decisions D13–D16)

### 11.1 Roles
| Role | Who | Can | Cannot | Billed? |
|---|---|---|---|---|
| Platform Super Admin | Our staff | Provision/suspend tenants, assign packages, manage models, ops, support | See candidate data without time-bound, two-person-approved, audited break-glass | No |
| Company Admin | Customer owner/manager | Team & roles, policies, billing (if billing permission), audit, usage | Weaken mandatory legal/security controls; grant self platform role | Paid seat |
| Recruiter | Hiring staff | Jobs, campaigns, invites, sessions, reports, record human decision | Edit scores/tests; see unassigned jobs | Paid seat (included seats per plan, extra $8.99/month) |
| Technical Evaluator | Customer engineers | Review evidence, approve/amend/NOT_ASSESSED with reason, disagreements | Edit artifacts/tests; review unassigned candidates; self-approve where independence required | **Free** (never uses a paid seat) |
| Candidate | Person assessed | Invitation, assessment, status, privacy requests, profile | See others or unreleased results | Never; one credit when they **start** the real assessment |

Billing permission is a separate flag on a Company Admin membership, not a separate seat.

### 11.2 Packages (placeholder numbers — D14)
| | Starter | Team | Business | Enterprise |
|---|---|---|---|---|
| Price (billed yearly) | $149/mo | $599/mo | $1,499/mo | Public "from" price |
| Candidate assessments / year | 60 | 300 | 900 | Custom |
| Extra assessment | $35 | $30 | $25 | Custom |
| Team seats included | 5 | 20 | 50 | Custom |
| Extra team seat | $8.99/month | $8.99/month | $8.99/month | Custom |
| Evaluators and guest reviewers | Free | Free | Free | Free |
| Typed interview + .NET/SQL tasks + proof report | ✔ | ✔ | ✔ | ✔ |
| Voice interview, Agent Arena, API/webhooks | — | ✔ | ✔ | ✔ |
| ATS, custom scenarios | — | — | ✔ | ✔ |
| Data region, private/on-prem AI | — | — | — | ✔ |

### 11.3 Credit rules (what makes pricing fair)
1. **Owner decision 2026-10-09 (Option B):** one credit is **consumed when the candidate starts the real assessment** (Stage 1 begins). Invitation, onboarding, notices, device check and practice task are free.
2. If our platform fails (sandbox/AI outage) or the session cannot be assessed for system reasons: **Platform failure (owner decision 2026-10-09): no credit back, but the candidate may retake the assessment free — the consumed credit stays attached to that invitation and does not expire until a complete attempt finishes.** **No refund when a candidate quits** (owner decision 2026-10-09).
3. Unused credits roll over 12 months; base price locked 24 months.
4. All AI features included in the plan; no separate AI meter.
5. Running out never interrupts a started session; admins warned at 80% and 100%.
6. Every credit movement is an append-only ledger row visible to the Company Admin.

### 11.4 Company Admin pages ↔ package
| Page | Package behavior |
|---|---|
| overview | Assessments used/remaining, rollover expiry, staff count |
| team | Invite any number of staff (no seat limit); role changes audited |
| billing | Package, renewal, invoices, buy extra assessments, credit ledger (billing permission only) |
| integrations | API from Team; ATS from Business; disabled items show plan required |
| policies | Data region on Enterprise; camera default; AI-assistance default; candidate feedback opt-in |
| audit | Package, credit and role changes |

### 11.5 Self-serve workspaces and user-to-user logic (D21–D23)
**Model:** every sign-up creates a workspace (= tenant). A solo user is a workspace of one; no separate "individual" system.

**Lifecycle:** sign up (work email or Google/Microsoft; personal email allowed with fraud checks, D21) → workspace created, user is **Owner** → optional "try it yourself" sample assessment as a candidate → trial credits → buy package → invite colleagues → run hiring. Pilot: workspaces provisioned manually, no online payment (D16).

**Simple mode (default for small workspaces):**
| Role | Can | Maps to full role |
|---|---|---|
| Owner | Everything incl. billing, adding Owners/Members | Company Admin + Recruiter + Evaluator |
| Member | Jobs, invites, reports, decisions; no billing, cannot add Owners | Recruiter |
| Member + "Can review & confirm scores" toggle | Above + rubric decisions | Recruiter + Evaluator |

**Full mode:** Owner can switch on Company Admin / Recruiter / Evaluator roles (and departments later) in the same workspace; no migration.

**Joining a workspace:** email invite (Owners; Members may invite Members); same-email-domain sign-ups see "Your team already uses this — ask to join?" and an Owner approves (no auto-join without approval).

**Stand-out user-to-user features:**
1. **Free reviewers** — Evaluators and guest reviewers never use a paid seat; extra hiring seats $8.99/month, below Testlify's $15 (§11.2).
2. **Guest reviewer link (D22)** — secure link scoped to ONE candidate, evaluator view only, expires (default 7 days), revocable, every view audited, no candidate PII beyond what review requires; reviewer verifies email by one-time code.
3. **Second opinion** — one click requests a blind review; second reviewer cannot see first reviewer's scores until both submit; differences go to `disagreements`.
4. **Hand-off tracker** — each candidate shows current step and current holder (Invited → In assessment → With reviewer → Awaiting decision → Decided) with reminders when stuck past a policy threshold.
5. **Agency mode (D23)** — one user can belong to several client workspaces and switch between them; share a finished report with a client via expiring, revocable, audited link. Client data never mixes across workspaces.
6. **Try it yourself** — Owner can take a sample assessment and see a sample report before inviting anyone (synthetic data, no credit used).

### 11.6 Screen design workflow — Claude Design (D25)
1. Owner approves this blueprint (`COMPETITOR_REVIEW_APPROVED`).
2. Design system first in Claude Design (claude.ai/design): tokens from §7 (incl. `--fact`, `--ai-suggestion`, `--not-assessed`), core components from §4, light and dark themes.
3. Screens next, in this order: Candidate assessment (§3.5) → Report (§3.3) → Evaluator rubric (§3.4) → Recruiter candidates (§3.2) → Campaign builder (§3.1) → Owner/Member workspace + billing (§11.4–11.5) → Platform security (§3.6).
4. Each screen must show loading, empty, error and denied states, keyboard focus order and mobile layout.
5. Owner reviews and approves each batch in Claude Design.
6. Owner runs `/design-sync` to bring the approved design system into the repository; implementation (P01-05, P08) builds on shadcn/ui + Radix + Tailwind to match.
7. Playwright screenshot baselines are taken only after approval.

## 14. Originality rule and check (owner directive 2026-10-09, binding)
No screen, layout, workflow, feature name or interaction sequence may duplicate a competitor. Generic conventions (tables, filters, forms) are allowed. Before owner approval each screen records: (a) closest competitor pattern seen, (b) how ours differs, (c) verdict ORIGINAL / NEEDS CHANGE.

### 14.1 Self-audit of current design (2026-10-09)
| Our element | Closest competitor pattern seen | Risk | Change to make it ours |
|---|---|---|---|
| Report: video/transcript replay synced to sections (§3.3) | Chakra report: video + synced transcript + section timeline | **High** | Replace with an **Evidence Trail**: a vertical chain per competency (claim → artifact hash → test run → transcript span → rubric anchor → reviewer). No video-first player; replay is secondary and code/test-first |
| Report: integrity signal side panel | Chakra "Review Suspicious Activity" panel; Coderbyte/iMocha logs | Medium | Show signals inline on the Evidence Trail as neutral "context notes" with a reviewer acknowledgement, never a flag icon next to the score |
| Campaign builder: JD → generated plan | Chakra conversational builder with live timeline; Testlify/Coderbyte JD-to-test | Medium | Keep form-first three-column builder (no chat-first builder); AI suggestions shown as **accept/reject diffs on a versioned plan**; plan is an immutable, hash-identified version |
| Candidates list with status/integrity filters, CSV export | HackerRank Chakra, Testlify | Low (generic table) | Replace integrity filter with **Hand-off tracker** columns (current holder, step, time-in-step); no score/rank column |
| Simple Owner/Member roles | Testlify / CoderPad Admin/Member | Low (generic) | Add the **"Can review & confirm scores" capability toggle** and guest reviewer links, which were not observed |
| Same-domain join | CoderPad "Approved Domains" auto-join; HackerEarth request-invite | Medium | Ours: **no auto-join**; join request shows requester's verified domain + Owner one-click approve with audit; rename to "Workspace join request" |
| Candidate IDE with AI assistant | HackerRank Interview / CoderPad AI Assist | Medium | Ours is an **Agent Supervision Arena**: every agent action is a proposed, approvable step with a visible action log and deliberately defective-AI scenarios; not a chat panel bolted onto an IDE |
| Usage card / credits | Testlify credits, CodeSignal credits | Low | Ours shows an **append-only credit ledger** with automatic platform-failure releases |
| Evaluator rubric | No direct competitor equivalent observed | Low | — |

### 14.2 Action
Claude Design drafts must be revised per §14.1 before owner approval; new screens must include the (a)/(b)/(c) record.

## 15. Competitive upgrade (owner feedback 2026-10-09: "needs to be updated, should be competitive")
Goal: match what buyers expect from top competitors (table stakes) **with our own original version**, and widen the stand-out lead. Every item follows §14.

### 15.1 Table stakes we must match (original implementation)
| Buyer expectation (seen across competitors) | Our original version |
|---|---|
| Fast test creation from a job description | **Role Blueprint**: paste JD → system proposes competencies + scenario variant + rubric as an editable, versioned blueprint card set (not chat-first) in < 2 min |
| Ready-made content | **Scenario Packs**: curated .NET/SQL incident packs by seniority (pilot: ≥5 expert-reviewed), each with difficulty, duration and skills covered |
| Pipeline overview | **Hiring Flow board**: columns by step (Invited → Assessing → With reviewer → Decision) with time-in-step and current holder — no scores on cards |
| Analytics | **Signal Health** dashboard: completion rate, time-to-review, reviewer agreement, NOT_ASSESSED rate, drop-off per stage — never candidate ranking |
| ATS / export | Webhooks + signed evidence export (PDF/JSON) in pilot; ATS connectors later |
| Candidate experience | Mobile-friendly onboarding, practice task before the real one, clear rules screen, captions, typed fallback, opt-in feedback |
| Anti-cheating | Camera presence check on by default with one consent screen (Yes/No); presence only, no face recognition/storage/emotion; leaving frame = reviewer note; decline allowed and shown on report; **consent record is the source of truth** (D18) |
| Trial / demo | **Try it yourself**: owner takes a 10-minute sample assessment and sees a sample Evidence Trail report |

### 15.2 Stand-out features (widened)
1. **Evidence Trail** report (replaces video-first replay): claim → artifact hash → test run → transcript span → rubric anchor → reviewer.
2. **Hiring Assistant agent (owner approved 2026-10-09):** after reviews are done, drafts a **Decision Brief** — strengths, gaps, open questions for the next interview, NOT_ASSESSED areas, reviewer disagreements — every line cited to evidence. It proposes a **AI suggestion** (Advance / Do not advance / Hold) with citations and uncertainty; the recruiter **confirms or overrides with a reason** — the AI suggestion alone never changes candidate status (D17). Also drafts candidate feedback (opt-in) and next-step emails for human approval.
3. Agent Supervision Arena with deliberately defective AI scenarios.
6. **Integrity Agent (D28):** real-time auto-pause/resume on camera absence, targeted own-code follow-ups on paste/tab-switch, stronger Stage 3 if camera declined, evidence-cited Integrity Summary with confidence level in the Decision Brief; never fails a candidate.
4. Blind second opinion, guest reviewer link, hand-off tracker.
5. Fair credits: charged only when the real assessment starts (invite/practice free); automatic release on platform failure.

### 15.3 Screen impact
New/changed screens: Role Blueprint (replaces campaign builder layout), Hiring Flow board, Signal Health, Decision Brief (recruiter), Evidence Trail (report). Claude Design drafts to be regenerated with these and the §14.1 originality fixes; owner approval in Claude Design precedes any frontend work.

## 12. Pilot portal scope (D20)
Full: Candidate, Recruiter, Evaluator. Minimal: Company Admin (overview, team, policies, audit, billing read-only) and Platform (companies, models, security). Pilot tenants are provisioned manually, no online payment (D16).

## 13. Stand-out matrix (design intent — not built, not measured)
| Aspect | How we aim to stand out | Status vs reviewed competitors |
|---|---|---|
| Trust in scores | Every score → artifact hash, test run, transcript span, rubric anchor, reviewer | Not observed elsewhere |
| Deterministic results | Locked Facts band AI cannot override | Not observed elsewhere |
| Uncertainty | NOT_ASSESSED and ± range shown | Not observed elsewhere |
| Human decision | Mandatory sign-off; no ranking | Matches best (CodeSignal/Woven/Karat) |
| AI-era skills | Agent Arena with per-action approval + defective-AI scenarios | Ahead of most; HackerRank/CoderPad close |
| Identity | Explain-your-own-code probe; optional ID check; no biometrics | Different approach; weaker raw impersonation defense (risk) |
| Privacy | Local AI; no candidate-data training; candidate data-rights page | Not observed elsewhere |
| Accessibility | Captions, typed alternative, camera optional, WCAG 2.2 AA target | Ahead on paper; unverified |
| Candidate experience | Opt-in feedback, free retake on our failure | Woven-level feedback; retake rule not observed |
| Pricing fairness | Charge at assessment start (invite/practice free), free retake on our failure (credit kept), extra seats $8.99/month (vs $15 Testlify), free evaluators, rollover | Not observed together elsewhere |
| Admin & tenancy | Per-tenant roles, break-glass, visible credit ledger | Not publicly comparable |
| Teamwork (user-to-user) | Free reviewers, one-candidate guest reviewer link, blind second opinion, hand-off tracker, agency mode | Guest link, blind second opinion by customer's own engineers, and agency mode not observed; Owner/Member and domain join are parity |
| **Where we do NOT stand out** | Content volume (vetted .NET/SQL only), ATS breadth, brand, maturity | Deliberately narrow; behind |
