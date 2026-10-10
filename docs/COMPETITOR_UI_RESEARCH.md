# Competitor UI Research — Phase 0

**Status:** `COMPETITOR_REVIEW_APPROVED` — owner approved the screen designs on 2026-10-10 ("approved") after fix pass 1, visual refresh, landing page and layout/type passes.
**Review date:** 2026-10-09
**Method:** Claude in Chrome, public pages only. No sign-in, no demo/trial accounts, no forms submitted, non-essential cookies rejected where a banner appeared.
**Owner authorization:** The owner did not supply a link list; on 2026-10-09 the owner delegated competitor selection to Claude ("use claude in chrome extension to analyze at least 10 competitors"). Competitors below were chosen by Claude and should be confirmed by the owner.

## Evidence limits (read first)
- Evidence is **public marketing pages, a vendor blog and a public help center**. No logged-in product UI was explored. Visual layout observations are limited: only HackerRank pages yielded usable screenshots; several screenshot captures timed out. Most findings come from page text.
- Vendor statements (accuracy %, time saved, satisfaction %) are **vendor claims, not verified** by this project.
- "Observed" = stated or visible on the cited public page on the review date. "Inferred" = Claude's interpretation; marked explicitly.
- No competitor branding, logos, screenshots, copy or layouts are reproduced in this repository.

## Coverage

| # | Competitor | Pages read | Result |
|---|---|---|---|
| 1 | HackerRank (Screen, Interview, **Chakra**) | hackerrank.com/products/, /products/screen/, /products/interview/, /chakra (animated, no text), blog/how-chakra-by-hackerrank-works/, support.hackerrank.com articles: Introduction to Chakra, Create an AI Interviewer, View Candidate Report in Chakra (/articles/6818900787), Chakra Integrity Signals | Covered (deepest) |
| 2 | CodeSignal | codesignal.com/, /ai-interviewer/, /skills-assessments/ | Covered |
| 3 | HackerEarth | hackerearth.com/recruit/ | Covered |
| 4 | Karat (byteboard.dev now redirects to karat.com) | karat.com/ | Covered |
| 5 | CoderPad | coderpad.io/ | Covered |
| 6 | Coderbyte | coderbyte.com/ (incl. pricing and FAQ) | Covered |
| 7 | Testlify | testlify.com/ | Covered |
| 8 | iMocha | imocha.io/, /products/skills-assessment | Covered |
| 9 | Qualified | qualified.io/ | Covered |
| 10 | Woven | woventeams.com/ | Covered |
| 11 | Interviewer.AI | interviewer.ai/ | Covered |
| — | Codility, TestGorilla | — | **Not explored**: extension denied navigation to domain |
| — | HireVue | — | **Not explored**: site-permission prompt declined by owner |
| — | DevSkiller | — | **Not explored**: page-read permission denied |
| — | Glider AI | — | **Not explored**: HTTP 504 Gateway Time-out |
| — | Mercor, micro1 | homepages | Excluded: homepages now position as AI-training-data labs, not hiring assessment |

Market note (observed): Google results and TechCrunch headline dated 2026-10-05 state Chakra became generally available after ~6 months beta. HackerRank help center lists "Interview Creator Agent — Anthropic Claude — Generally Available" under AI features.

## Per-competitor findings

### 1. HackerRank / Chakra (primary benchmark per PRODUCT_MASTER_HANDOFF §A)
Observed:
- Top nav: Products · Solutions · Resources · Pricing · Human Data; Sign in · Request a demo · Create a free account (screenshot).
- Product lines: Screen (take-home), Interview (live pair programming in a real repo with agentic IDE, terminal, file navigation), Chakra (autonomous AI interviewer), SkillUp, Engage (hackathons).
- Chakra setup is **conversational**: recruiter pastes a JD or speaks it (mic → transcript → send); Chakra asks follow-ups (level, location, must-have/nice-to-have skills) and renders a live **"Timeline of the interviewer"** pane: sections, duration per section, evaluation goals, sample questions. Prompts can reorder/refocus sections; "Must have" toggles weight requirements. "Try Interviewer" previews as candidate. Interviewers live under **My Interviewers**; each has Overview and Candidates tabs.
- Candidates tab: search, filters Status (Invited / In Progress / Completed) and Integrity Issue (None / Medium / High), Export CSV.
- Candidate report: overall recommendation on a **5-point scale**, flag icon opens a right-hand **Review Suspicious Activity** panel (screenshots, webcam images, timestamps); overall summary; **video + synchronized transcript** with section-aligned timeline, playback speed, "Go to" section, download; section-based feedback with 5-point score and bullets; clicking a bullet shows **expected criteria + timestamped transcript references + highlighted candidate response**.
- Integrity: interview auto-pauses on full-screen exit, extra monitor/mirroring, leaving webcam view; webcam face analysis (no/multiple faces), phone/tablet object detection, screenshot analysis for unauthorized tools/AI assistants. Interview product adds "Screen-to-Interview Identity Match" using facial recognition.
- Blog: three-layer bar (CS fundamentals, AI fluency, judgment); adaptive branching; candidates may use AI and AI use is evaluated; "reasoning trail" rather than a single number.
- Claims: "AI plagiarism detection boasts 95% accuracy" (vendor claim, unverified).
Inferred: Chakra's report is the market reference for "evidence-linked AI scoring"; its evidence is transcript/time-based, not artifact-hash/test-based.

### 2. CodeSignal
Observed: platform tabs AI Interviewer · Skills Assessments · Live Tech Interviews · Skills Development · Skills Intelligence. AI Interviewer uses **named persona agents** (role-specific characters, plus "Create your own"); candidates can join by phone or browser; "Try AI Interviewer" public demo. Flow: short interview → probes thin answers → report with overall score, skill evaluation, insights → recruiter shortlists. FAQ: "Humans review and make the decision—always." Calibration of AI ratings against customer reviewers by I/O psychologists. Agentic assessments name Claude Code, Cursor, Codex. ROI calculator on page. Cookie banner offers Reject all.
Inferred: strong legal-defensibility positioning; persona agents are a branding choice we should not copy (our policy forbids implying a human).

### 3. HackerEarth
Observed: Source (hackathons, TalentMatch job hub) · Screen (AI Screener, Technical Assessment 40k+ problems, soft-skill) · Interview (AI Interviewer, FaceCode live coding with proctoring) · Engage · Upskill. "VibeCode Arena" referenced in blog. Support positioning: "0 bots", 1-hr ticket turnaround.

### 4. Karat (incl. Byteboard)
Observed: human **Interview Engineers** run interviews; "600,000+ technical interviews"; benchmarking against peer companies; Direct Hiring, Partner Talent (contractor vetting), AI Readiness; publishes "Human + AI technical interview rubrics".
Inferred: competes on consistency and benchmarking data rather than self-serve UI.

### 5. CoderPad
Observed: products Qualify (async video + AI reviewer, ranked shortlist), Screen (real-world tasks), Interview (collaborative multi-file IDE). AI assistant runs inside the pad with code context; **prompts are captured**. Real-time suspicious-behavior alerts and **playback reports**. Claims 96–97% completion/preference (vendor claim).

### 6. Coderbyte
Observed: public **transparent pricing** (Pro $1,799/yr unlimited, monthly, pay-as-you-go, enterprise from $12,495/yr); MCP integration for ChatGPT/Claude; question types incl. multi-file, Jupyter, spreadsheet, whiteboard, video; AI chat & agent mode in IDE; **AI features are opt-in via an AI Terms addendum** and "never train on your data"; cheating list (identity, plagiarism, AI, Google search, playback, screenshot-proof, tab-leave, paste, IP, webcam incl. eye tracking/deepfake detection); personality (DISC/Big 5/Enneagram); public "Preview assessment / Preview interview" per role; free built-in ATS; validity/adverse-impact studies only on Enterprise.

### 7. Testlify
Observed: JD → generated assessment; module builder with per-module minutes and total estimate; invite via shareable link with Sent/Started/Completed funnel counts; **ranked leaderboard** with "Top Match / Strong Fit / Good Fit" labels and numeric scores; 3,500+ tests; claims SOC 2 Type 2, ISO 27001, "EEOC-defensible" (vendor claims).
Inferred: automatic ranking conflicts with our "no unreviewed ranking" rule (§L).

### 8. iMocha
Observed: repositioned to "Skills & Work Intelligence"; Skills Assessment page lists 10,000+ tests, 30+ compilers, AI-LogicBox (code-free logic), AI-EnglishPro (CEFR), Smart Proctoring with timestamped violation logs, live/async interviews, conversational AI interviews with transcripts, **"50+ languages & WCAG 2.1 compliant"** (vendor claim).

### 9. Qualified
Observed: embeddable assessments ("you control the user experience"); IDE with real unit-test frameworks (Mocha, RSpec, PHPUnit, JUnit), **unit tests drive automated scoring**; code playback; similarity checks; convert assessment into pair session; .NET listed among demo frameworks.

### 10. Woven
Observed: human-scored, **double-blind scoring by two certified engineers**; scenarios: PR code review, debugging a production bug, system design, collaboration; **every candidate gets detailed technical feedback**; results "by tomorrow".

### 11. Interviewer.AI
Observed: async video interviews, avatar-led conversational AI interviewers, university admissions, mock interviews for candidates; 3-step flow Create → Invite → Review/Shortlist; 10+ languages.

## Navigation / interaction pattern inventory (cross-vendor)
| Pattern | Seen at | Notes for our design |
|---|---|---|
| JD-to-assessment generation | HackerRank, Coderbyte, Testlify, Interviewer.AI, CodeSignal | Table stakes. We must show the generated plan as an editable, versioned scenario, not a black box. |
| Conversational interview builder with live plan pane | HackerRank Chakra | Useful idea; our version uses a form + structured plan (original), with chat as optional assist. |
| Candidate list with status + integrity filters + CSV export | HackerRank, Testlify | Table stakes for Recruiter portal. |
| Video/transcript replay synced to sections | HackerRank Chakra, CoderPad, Qualified (code playback) | We replay **code, tests, agent actions and transcript** on one timeline. |
| Bullet → evidence drill-down | HackerRank Chakra | Our evidence graph goes further: bullet → artifact hash → test run → rubric anchor → reviewer decision. |
| Integrity side panel | HackerRank, Coderbyte, iMocha | Ours: shown as "signals for human review", never auto-fail, no facial recognition / emotion. |
| Ranked leaderboard | Testlify, CoderPad Qualify | **Deliberately not adopted** (handoff §L: no unreviewed ranking). |
| Persona/avatar interviewers | CodeSignal, Interviewer.AI | **Not adopted**; AI is labeled as AI. |
| Captured AI prompts / agent mode in IDE | CoderPad, Coderbyte, HackerRank Interview | Core to our Agent Supervision Arena; we add tool-approval log + diff review. |
| Transparent pricing / public preview | Coderbyte | Consider for go-to-market; out of portal scope. |
| Candidate feedback | Woven | Adopt as candidate `status` page option (policy-gated). |
| Double-blind human scoring | Woven | Supports our evaluator `disagreements` page. |

## Accessibility observations
- Only iMocha publicly claims WCAG 2.1 conformance; HackerRank Chakra's integrity rules (mandatory full-screen, webcam presence) imply camera dependence (inferred). No vendor page reviewed described a non-camera alternative or captions for AI voice interviews.
- No accessibility audit of competitor pages was performed; no screen-reader testing done.

## Feature gaps / differentiation opportunities (inferred)
1. **Artifact-level evidence provenance** (hash → test → rubric → reviewer) — no reviewed vendor exposes this; Chakra's is transcript-level.
2. **Deterministic tests cannot be overridden by AI narrative** — not stated by any vendor.
3. **NOT_ASSESSED / uncertainty** as a first-class score state — not seen; all vendors show a number.
4. **Local inference, no candidate-data training by default** — Coderbyte states no training; nobody reviewed offers local/on-prem models.
5. **No biometric / face recognition / emotion signals** with camera-optional flow — opposite of Chakra's identity match and face analysis; a privacy differentiator, but weaker anti-impersonation (risk).
6. **Senior .NET/SQL incident simulations** — HackerRank/Woven have debugging/PR review; none positions on .NET/SQL incident depth.
7. **Candidate data-rights portal** (access, correction, deletion) — not seen on reviewed pages.
8. **Platform-admin least-privilege / break-glass** — not discussed publicly by any vendor (not observable; may exist internally).

## Feature comparison matrix
Legend: ✔ = observed on public page · ~ = partial/indirect · — = not observed (may exist behind login) · ◆ = planned in our design (not built, not tested).

| Capability | HR/Chakra | CodeSignal | HackerEarth | Karat | CoderPad | Coderbyte | Testlify | iMocha | Qualified | Woven | Interviewer.AI | **AITR 2.0 (planned)** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Autonomous AI interviewer | ✔ | ✔ | ✔ | — | ~ (AI reviewer of video) | ✔ (phone screen) | ✔ | ✔ | — | — | ✔ | ◆ 3-stage |
| Voice interview | ✔ | ✔ | ~ | human | ~ async video | ✔ | ~ | ✔ | — | — | ✔ | ◆ local STT/TTS + typed fallback |
| Real-repo coding task | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ~ | ✔ | ✔ | ✔ | — | ◆ .NET/SQL sandbox |
| Candidate uses AI agent, observed | ✔ | ✔ | ~ | ✔ | ✔ | ✔ | — | — | — | — | — | ◆ Agent Arena w/ tool approvals |
| Follow-up grounded in candidate's code | ✔ | ~ | — | ✔ human | — | — | — | — | — | — | — | ◆ Stage 3 |
| Evidence drill-down from score | ✔ transcript | ~ | — | — | ~ playback | ~ | — | ~ logs | ~ playback | ✔ report | ~ | ◆ evidence graph to artifact hash |
| Deterministic unit-test scoring | — | — | ~ | — | — | ✔ | — | ✔ | ✔ | — | — | ◆ immutable, non-overridable |
| NOT_ASSESSED / uncertainty state | — | — | — | — | — | — | — | — | — | — | — | ◆ |
| Human review required for decision | ~ | ✔ | — | ✔ | — | — | ~ | — | — | ✔ | ~ | ◆ mandatory |
| Independent / double-blind review | — | ~ calibration | — | ✔ | — | — | — | — | — | ✔ | — | ◆ disagreements page |
| Auto ranking/leaderboard | — | — | — | — | ✔ | ~ pass/fail | ✔ | — | — | — | ✔ compare | **✘ by policy** |
| Face/biometric/object proctoring | ✔ | ~ | ✔ | — | — | ✔ | ✔ | ✔ | — | — | — | **✘ by policy**; non-biometric signals only |
| Local / on-prem model inference | — | — | — | — | — | — | — | — | — | — | — | ◆ |
| No training on customer data stated | ~ PII removed | — | — | — | — | ✔ | — | — | — | — | — | ◆ default |
| Candidate data-rights self-service | — | — | — | — | — | — | — | — | — | — | — | ◆ `/candidate/privacy` |
| Candidate feedback | — | — | — | — | — | — | — | — | — | ✔ | ✔ mock | ◆ policy-gated |
| Accessibility claim | — | — | — | — | — | — | — | ✔ WCAG 2.1 | — | — | — | ◆ WCAG 2.2 AA target |
| ATS integrations | ✔ | ✔ | ✔ | — | ✔ | ✔ | ✔ | ✔ | — | — | ✔ | stretch (webhooks in pilot) |
| Large content library | ✔ | ✔ | ✔ 40k | — | ~ | ✔ 10k | ✔ 3.5k | ✔ 10k | ~ | ~ | — | **gap**: vetted .NET/SQL set only |
| Public transparent pricing | ✔ page exists | — | — | — | — | ✔ | ✔ trial | — | — | ✔ trial | ✔ trial | open decision |

## Competitor pricing (public pages, observed 2026-10-09)
Prices as displayed on the date; they change frequently. Per-candidate cost is Claude's arithmetic (annual price ÷ included candidates), not a vendor figure.

| Competitor | Plan | Price | Candidates included | Staff users | ≈ per candidate |
|---|---|---|---|---|---|
| HackerRank | Starter | $79/mo ($948/yr billed annually) | 60 attempts/yr | Unlimited | ~$16 |
| | Pro | $419/mo ($5,028/yr) | 360 attempts/yr | Unlimited | ~$14 |
| | Enterprise | Custom | Custom | Custom | — |
| CodeSignal | Build | $79/mo billed annually | 60 credits/yr | Not stated | ~$16 |
| | Grow | $479/mo billed annually | 420 credits/yr | Not stated | ~$14 |
| | Pro | Custom | Custom | RBAC on Pro | — |
| CoderPad | Starter | $80/mo (annual) | 60 interviews/yr | Unlimited | ~$16 |
| | Team | $400/mo (annual) | 360 interviews/yr | Unlimited | ~$13 |
| HackerEarth | Growth | $99/mo billed monthly | 10 credits/mo | 1 admin | ~$10 |
| | Scale | $399/mo billed monthly | 25 credits/mo | Unlimited admins | ~$16 |
| Testlify | Standard | $139/mo ($1,668/yr) | 100 credits/yr; extra $21; charged when candidate **starts**; credits expire at cycle end | 3 users, +$15/user/mo | ~$17 |
| Coderbyte | Pro | $1,799/yr | Unlimited | Unlimited | flat |
| | Monthly / PAYG | $99/mo for 20 invites; $500 per 50 | — | — | ~$5–$10 |
| | Enterprise | from $12,495/yr | Unlimited | Unlimited | — |
| Interviewer.AI | Essential | $199/mo | 50 credits/mo (rollover; conversational AI interview = 2 credits) | 15 licenses | ~$4 |
| | Professional | $399/mo | 120 credits/mo | 25 licenses | ~$3 |

Not observed: public prices for Karat, Woven, iMocha, Qualified (pages visited showed demo/contact paths only).

**Observed market patterns:** per-candidate credits are the norm; unlimited staff users at HackerRank/CoderPad/Coderbyte; entry price ~$80–$200/mo; ~$13–$17 per coding candidate; ~20% annual discount; ATS gated to higher tiers; Testlify charges on start and expires unused credits; Interviewer.AI rolls credits over.

**Pricing gaps we can stand out on (not observed at reviewed vendors — not proof nobody offers them):** charge only when a report is delivered; automatic credit refund on platform failure; evaluator seats explicitly free; all AI features included (no separate AI meter); 12-month rollover; public "from" price for Enterprise.

## Competitor user roles (public help centers, observed 2026-10-09)
| Competitor | Default roles | Notable |
|---|---|---|
| HackerRank | Company Admin, Recruiter, Developer, Interviewer; plus Team Admin / Member per team | Developer can build tests but cannot send invites; Interviewer has no test access; admins can adjust ~30 entitlements per role ("Flexible User Roles") |
| CodeSignal | Organization Admin, Assessments Manager, Interviewer, Assessments & Interviews Manager; Custom Roles | Manage-team page shows licenses in use vs allotted |
| CoderPad | Admin, Member; Team admin; per-feature permissions (Tests, Candidates, Questions, Account mgmt incl. "Billing only") | Users limited to same email domain; extra workspaces Enterprise-only |
| HackerEarth | Company-level: Super Admin, Tests Admin, Interviews Admin, Library Admin, Send API Requests; Test-level: All access, Questions & reports, Only questions, Only reports, Questions & comments | Only Super Admin sees billing and adds users |
| Testlify | Admin, Member (from search-result snippet; article not opened); role-based access control article exists | Plan includes a set number of users |
| Interviewer.AI | Super Admin, Admin, Power User, Business User licenses (pricing page) | License counts differ per plan |

**Patterns:** every vendor has an all-powerful admin; most split "builds tests" from "sends invites" from "conducts interviews"; most allow team/workspace scoping and custom permissions on higher tiers; billing is usually admin-only or a separate permission. **Not observed:** a dedicated independent evaluator role with no-self-approval rules, a candidate-facing role/portal for data rights, or a platform-staff break-glass process.

## Self-serve sign-up and user-to-user invites (observed 2026-10-09)
| Competitor | Solo sign-up | First user becomes | Who can invite others | Same-company join | Extra users cost |
|---|---|---|---|---|---|
| HackerRank | Free 14-day trial at /work/signup | Company Admin (inferred from "only Company Admins can add new users") | Company Admin only | — | Unlimited users on plans |
| Testlify | Business email or Google/Microsoft SSO; 7-day trial, 50 credits, no card | Workspace admin (inferred) | Admin (Settings → Users), roles Admin / Member | — | $15/user/month beyond plan |
| CoderPad | Self-serve "Buy now" / 2-week trial | Team admin (inferred) | **Admins and Members** can invite members; only admins add admins | **Approved Domains**: same-email-domain users auto-join | Unlimited users |
| HackerEarth | Sign up with company email | If company already has an account: new user clicks **Request Invite**; Super Admin approves | Super Admin | Request-to-join by company email | 1 admin on Growth; unlimited on Scale |

**Pattern:** even a single person gets their own workspace (tenant); the first user is its admin; teammates join by email invite, by same-domain auto-join, or by request-to-join approved by the admin. Small plans use only two roles (Admin / Member).

## Ranking (Claude's judgment from public pages, 2026-10-09 — not a measured benchmark)
Scale 1–5 per aspect. "Pricing" = transparency + value (non-public pricing scores 1). AITR 2.0 scores are **design intent if built as specified**; today it is unbuilt.

| Rank | Product | Proof behind scores | AI interviewer | Real coding + AI agent | Fairness / human control | Privacy | Pricing | Teamwork | Content library | Integrations | Maturity | **Total /50** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | HackerRank (Chakra) | 4 | 5 | 5 | 3 | 2 | 4 | 4 | 5 | 5 | 5 | **42** |
| 2 | CodeSignal | 3 | 5 | 5 | 4 | 2 | 3 | 3 | 5 | 5 | 5 | **40** |
| 3 | **AITR 2.0 (planned)** | 5 | 4 | 5 | 5 | 5 | 5 | 5 | 2 | 2 | 1 | **39** |
| 4 | CoderPad | 3 | 3 | 5 | 3 | 2 | 4 | 4 | 4 | 5 | 5 | **38** |
| 5 | Coderbyte | 3 | 3 | 4 | 2 | 3 | 5 | 4 | 4 | 4 | 4 | **36** |
| 6 | HackerEarth | 2 | 4 | 4 | 2 | 2 | 3 | 3 | 5 | 4 | 5 | **34** |
| 7 | Testlify | 2 | 4 | 2 | 2 | 2 | 3 | 2 | 4 | 5 | 4 | **30** |
| 7 | iMocha | 2 | 4 | 3 | 2 | 2 | 1 | 3 | 5 | 4 | 4 | **30** |
| 9 | Interviewer.AI | 2 | 4 | 1 | 3 | 2 | 4 | 3 | 2 | 4 | 3 | **28** |
| 10 | Karat | 3 | 1 | 4 | 5 | 2 | 1 | 2 | 2 | 2 | 5 | **27** |
| 11 | Woven | 4 | 1 | 4 | 5 | 2 | 1 | 2 | 2 | 1 | 3 | **25** |
| 11 | Qualified | 3 | 1 | 4 | 3 | 2 | 1 | 3 | 3 | 2 | 3 | **25** |

Today, as a shipping product, AITR 2.0 ranks last (nothing built). Its planned lead is in proof, fairness, privacy, pricing and teamwork; it trails on content, integrations and maturity by design.

## Sources
All accessed 2026-10-09: https://help.testlify.com/article/420-getting-started-with-testlify · https://help.testlify.com/article/400-add-additional-users-to-your-testlify-workspace · https://coderpad.io/resources/docs/interview/account-mgmt/team-management/ · https://help.hackerearth.com/hc/en-us/articles/360003089273-becoming-an-admin · https://support.hackerrank.com/articles/9603546665-types-of-user-roles · https://support.hackerrank.com/articles/2203617737-manage-team-members · https://support.codesignal.com/hc/en-us/articles/22112048790807-User-Roles-Permissions-Management · https://coderpad.io/resources/docs/screen/account-management/managing-users/ · https://help.hackerearth.com/hc/en-us/articles/360002969714-user-roles-and-permissions · https://www.hackerrank.com/work/pricing · https://codesignal.com/pricing/ · https://coderpad.io/pricing/ · https://www.hackerearth.com/recruit/pricing · https://testlify.com/pricing/ · https://interviewer.ai/pricing/ · https://www.hackerrank.com/products/ · https://www.hackerrank.com/products/screen/ · https://www.hackerrank.com/products/interview/ · https://www.hackerrank.com/chakra · https://www.hackerrank.com/blog/how-chakra-by-hackerrank-works/ · https://support.hackerrank.com/articles/6908366644-introduction-to-chakra · https://support.hackerrank.com/articles/8041423965-create-an-ai-interviewer · https://support.hackerrank.com/articles/6818900787 · https://support.hackerrank.com/articles/1736975315-chakra-integrity-signals · https://codesignal.com/ · https://codesignal.com/ai-interviewer/ · https://codesignal.com/skills-assessments/ · https://www.hackerearth.com/recruit/ · https://karat.com/ · https://coderpad.io/ · https://coderbyte.com/ · https://testlify.com/ · https://www.imocha.io/products/skills-assessment · https://www.qualified.io/ · https://www.woventeams.com/ · https://interviewer.ai/

## Open items for owner
1. Confirm or replace the competitor set; supply authorized screenshots/demos if available (logged-in UI not reviewed).
2. Allow codility.com, testgorilla.com, hirevue.com, devskiller.com in Claude in Chrome if those should be covered; retry glider.ai.
3. Approve the deliberate non-adoptions (auto-ranking, biometric proctoring, persona avatars) — this is a product/legal decision.


## Candidate invitation links (checked 2026-10-10, public help pages; gap analysis only)
| Competitor | Link expiry | Extend / reopen | Identity check on opening |
|---|---|---|---|
| HackerRank | Off by default; recruiter sets days or a date (help centre "Configure Test Invites Settings") | Yes | Plain email link (no code described) |
| CodeSignal | **14 days default**, 1 day – 6 months; "2 weeks recommended" (support article 4534944275863) | Extend + reactivate expired | Plain email link |
| Codility | Off by default; 1–90 days; recommends 3–14; auto reminder after 7 days (support 1500008658641, 4415859889175) | Extend per candidate | Plain email link |
| Testlify | Recruiter sets per assessment (help 385) | Recruiter re-sends | Optional email OTP on "private invite" |
**Our choice (ADR-0013):** default 14 days, recruiter picks 1–60; resend = new link + new date, old link dies; **always** an email code (not optional); opening the link does nothing until the candidate asks for a code (safe from email scanners); cancelling ends open sessions at once. Expiry reminders go to the Reminder Agent later. Sources were read only; nothing copied.
