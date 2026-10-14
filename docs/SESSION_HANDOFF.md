# Session handoff — updated 2026-10-15 (read the "CURRENT" section first; older notes below are history)

Start a new Claude Code session in this folder and say: **"Continue from docs/SESSION_HANDOFF.md"**.

## CURRENT (2026-10-15): PHASE 6 DONE → next is Phase 7
- Phase 6 closed: PR #154 (Agent Arena engine: policy, agent, evidence, egress) + PR #155 (diff inspection, planted defect, oversight rubric, changing requirement, acceptance suite, Integrity Agent) merged. All 10 tickets closed; milestone has 0 open issues.
- **Next session:** start Phase 7 (evidence graph and scoring, 15 tickets incl. new #156/#157). Read `docs/PHASES_90_DAYS.md` P07 and the prompts. Plan in 2 PRs (owner preference: few PRs, save CI minutes).
- **The gap Phase 7 closes:** an interview runs end to end and writes real evidence, but no screen shows a finished interview to a recruiter. Recruiter Sessions / Reviews / Decision briefs are still sample data.
- **New stand-out tickets** (from `docs/STANDOUT_PLAN.md`): #156 Stage 3 asks the candidate to defend the agent changes they approved; #157 oversight evidence in the Decision Brief. #156 is the cheapest high-value item — it closes the "approve everything blindly" hole.
- **Owner to-dos:** confirm D38 (agent assisted by default) and D40 (rejecting a good proposal costs nothing); decide D39 (how long Agent Arena content is kept — still open, same gap as sandbox output); update the Claude Design Stage 2 frame to the built Coding assistant panel; Oracle Cloud Always Free account for the ARM64 worker test; optional independent expert review of the sandbox isolation.
- **Browser rule:** only device `b20aff57-a796-41ef-a9df-bb215c85ef4b` (this laptop). Never `3694a96c…`. Ask when unsure.

### Phase 6 summary (2026-10-14/15)
- **PR #154 — engine (P06-01, 02, 03, 08).** Assistance policy off/assisted/review_only on the tenant (Admin > Policies), scenario may pin stricter. Prompt `coding.agent_plan@1` (locked). Tables `agent_turns`, `agent_steps`, `agent_actions` with RLS; `agent_actions` rejects UPDATE via trigger (DELETE stays, so retention deletion keeps working). The agent proposes only — it cannot start a sandbox run, and every proposed path is re-checked against the scenario's editable files at proposal **and** approval. ADR-0016.
- **PR #155 — oversight and integrity (P06-04, 05, 06, 07, 09, 10).** Coding assistant panel with full diff per suggestion; planted defective proposal in `orders-api-bugfix@2` (fixes two bugs correctly, applies the discount with integer division so it is silently always 0); `OversightRubric` reports counts and trap outcomes with no score; requirement change after 2 runs; Integrity Agent pauses on camera-signal loss and resumes on return, with an Integrity Summary written once into the append-only audit trail and asserted to contain no verdict language.
- **Honest limit:** the camera check detects whether the camera sends a picture, not whether a person is in frame. A covered lens, a closed laptop and a withdrawn permission look identical. True presence detection needs a local face model — a separate owner decision and licence check. No face recognition, no emotion analysis (ADR-0007, D28).
- **Scenario immutability held:** the lock refused to change published `orders-api-bugfix@1`, so agent content went into `@2` (same code, same tests, same image). Interview content is now `2026-10-15-draft-d`.
- **Security fix along the way:** pinned `System.Security.Cryptography.Pkcs` 10.0.13 (CVE-2026-84008, CVE-2026-70162; MailKit pulled in a vulnerable 10.0.0 transitively). Unrelated to Phase 6 — it surfaced in CI only.
- Tests at close: backend 72 integration + 17 architecture + 16 sandbox (13 skipped, need gVisor), AI 49, frontend 28, typecheck clean, scenario lock PASS. All four CI checks green.

## Earlier (2026-10-12): Phases 0–4 done, all designed screens built
| Area | Status |
|---|---|
| Phases 0–4 | ✅ All tickets closed (48). Phase 4 voice polish merged in PR #149 (GPU speech ~1 s, tech-word hints, `interview.conversation` v2, Stage 1 fallback questions, speech warm-up, failure categories in invocation log). |
| UI design-match pass | ✅ Every Claude Design screen built (V3A A1–A12, V3B B1–B11, V3C C1–C6, Version 2 steps 1–9 + auto-pause, landing + 6 public pages). Real data where APIs exist; other screens show labelled sample data (`src/frontend/src/demo/*`, PageHeader `sample="Phase N"`) until their phase. Live interview never shows sample data. Dev-only previews: `/preview/interview` (full A6/A7 + Stage 2 arena + auto-pause), `/preview/platform/*`. Portals load on demand (first JS 329 KB). Branch `ui-design-match` → PR (see git log). |
| Phase 5 | 🟡 PR 1 merged (#151); PR 2 built + tested — see progress below. Original note: 11 open tickets (P05-01..11): scenario catalog, Monaco workspace, **hardened sandbox worker (P05-03 security contract first)**, isolated .NET build/test runner, disposable PostgreSQL DB for SQL tasks (D24), scenarios, artifact hashing, abuse/limit negative tests, expert review. |
| Open issues | 61 (P5 11, P6 10, P7 13, P8 10, P9 7, P10 6, P11 4) |

### Phase 5 progress (2026-10-12) — owner: **Phase 5 in 2 PRs only**
- **PR 1 — sandbox engine (P05-03, 04, 05, 09, 10): MERGED** (PR #151, 2026-10-12; issues #50 #51 #52 #56 #57 closed). Live-checked: worker endpoints, real container flags, cleanup, worker to API over HTTPS (dev cert now trusted). Worker key/token in `%USERPROFILE%\.aitr-sandbox`; API user secrets set.
  - Owner approved Option A (WSL2 Ubuntu 24.04 + Docker Engine 29.9.0 + gVisor 20261005.0, all free), D24 PostgreSQL only, limits 1 core / 1 GB / 60 s + 60 s / 1 MB.
  - Contract `docs/SANDBOX_SECURITY_CONTRACT.md` v1.1; JSON contracts `docs/contracts/`; ADR-0005 accepted for local build.
  - Code: SharedKernel `Execution/*` (rules, hashing, ECDSA signing), Execution module (`app.sandbox_runs` + RLS + `app.sandbox_claim` / `app.sandbox_reject_result`, internal endpoints `/internal/sandbox/v1/*` with bearer token), `src/backend/src/Aitr.SandboxWorker` (runner, SQL throw-away DB), fixture scenarios `src/sandbox/scenarios/`, `scripts/sandbox/build-images.sh`. Migration `SandboxRuns` applied to aitr_dev.
  - Tests: backend integration 58/58, architecture 17/17, sandbox 26/26 on real gVisor (10 of them skip in CI). Setup steps: `docs/LOCAL_SETUP.md` "Sandbox".
  - WSL gotchas: use `wsl.exe -d Ubuntu-24.04 -u root -e docker` (`-e` = no shell; `--` splits args at `;`); gVisor needs `--platform=kvm`; `--pids-limit` not enforced in gVisor → `--ulimit nproc`; gVisor skips Docker DNS → `--add-host db:<ip>`; log driver `none`.
  - Open: output stored as capped text, no retention purge (DATA_CLASSIFICATION gap); expert isolation review.
- **PR 2 — scenarios, coding screen, review pack (P05-01, 02, 06, 07, 08, 11): built + tested**, branch `p05-scenarios-editor` (PR link in git log).
  - Scenarios (`src/sandbox/scenarios/*-v1`): orders-api-bugfix, notes-access-fix, tickets-concurrency-fix (black-box HTTP tests as uid 10002, contract §5b), sql-weekly-report. Locked in `catalog.lock.json` (CI `lock-scenarios.py --check`). Build images: `wsl -d Ubuntu-24.04 -u root -- sh scripts/sandbox/build-images.sh`.
  - Interview content `2026-10-12-draft-c`: Stage 2 = S2-01 typed + Orders task + SQL task, 30 min. Endpoints `/api/v1/candidate/assessment/items/{id}/coding` (GET/PUT, `/run`, `/submit`); tables `coding_workspaces`, `coding_runs` (migration `CodingTasks`, applied to aitr_dev).
  - Frontend: `pages/candidate/CodingArena.tsx` + `components/code/CodeEditor.tsx` (monaco-editor 0.57.0 MIT, lazy chunk ~700 KB gz; dompurify override 3.4.16). `_headers`: style-src 'unsafe-inline' (Monaco), camera/microphone=(self) (voice needed it).
  - Live E2E 2026-10-12 in the owner's laptop Chrome (device b20aff57): Orders 4/4 (18 s), SQL starter 4/5 then fix 5/5 (11 s), Stage 3, completed.
  - Review pack: `docs/reviews/P05-11_SANDBOX_AND_SCENARIO_REVIEW_PACK.md` (needs a human sign-off before real candidates).
  - Claude Design: Stage 2 frame still shows the "Coding Agent plan" column; built screen shows the task brief until Phase 6 (note in UI_BLUEPRINT §3.5).
- **After Phase 5:** owner sign-off on the review pack; Oracle Always Free test (owner creates the account; images rebuilt for ARM64); then Phase 6.

### Phase 11 deployment plan (owner approved 2026-10-12: D36, D37, ADR-0011)
| Part | Where | Approx. cost |
|---|---|---|
| Website | Cloudflare | free |
| API + PostgreSQL | Railway | ~PKR 6,000-11,000/month |
| Sandbox worker | Oracle Cloud Always Free (Docker + gVisor; laptop as demo backup) | free |
| AI questions | Claude Haiku 5.5 or Qwen3.8 Flash API (benchmark both) | ~PKR 1/interview |
| Speech to text | Groq Whisper API | ~PKR 6/interview |
| Agent voice / email / payments | browser / SMTP2GO / Paddle | free / free / per sale |

Railway cannot run the worker (no Docker access) and has no GPUs; owner rejected a GPU server on cost. This docs change sits on local branch
`docs-phase11-hosting` (not pushed): push it together with Phase 5 PR 2 to save CI minutes.

### Before coding Phase 5 (binding)
- Sandbox needs **owner approval before installing anything** (Docker / gVisor-like isolation / microVM). First produce a short plan: options, licences (verify, don't assume), isolation design (no network, no Docker socket in the app, non-root, read-only root FS, CPU/memory/pids/time limits, ephemeral storage, output limits), escalation for isolation review (CLAUDE.md rule 5, ADR-0005, THREAT_MODEL TB6).
- Stage 2 arena design = `/preview/interview` tab "Stage 2 arena" (Version 2 Step 5). Keep matching designs (memory: keep designs in sync).

### Running the app locally (servers stop when a Claude session ends)
- Web: `cd src/frontend && npx vite --port 5173 --strictPort`
- API: `cd src/backend && dotnet run --project src/Aitr.Api --launch-profile https` (https://localhost:7160)
- AI: `cd src/ai && AITR_AI_CUDA_DLL_DIR="%LOCALAPPDATA%\Programs\Ollama\lib\ollama\cuda_v12" AITR_AI_KEY=$(cat "$TEMP/aitr-ai-key.txt") AITR_AI_INVOCATION_LOG=logs/invocations.jsonl .venv/Scripts/uvicorn aitr_ai.app:app --factory --host 127.0.0.1 --port 8100` (Ollama must be running; qwen3.5:4b)
- Test accounts: owner `owner.tour@northwind.test` (workspace Northwind Tour `b5cd5d5c-1168-4864-a8a2-16389e5e8bf8`); dev email goes to files in `/tmp/aitr-mail/` (no real email sent). Candidate invites: create via API as the owner (see transcript pattern) — open in Incognito.
- Chrome: use only browsers the owner confirmed as this laptop (memory). Background tabs don't animate smooth scrolling.

### Open owner questions
1. Sign-in "Remember this device for 30 days" ticked by default (as designed) — keep or untick?
2. Public site sentences to confirm before launch: "encrypted in transit and at rest"; "staff access needs a second approver"; "we reply within 5 working days"; "we acknowledge security reports within 2 working days".
3. Recruiter "Resend invitation" now always issues a 14-day link (link-length choice only on the invite page) — OK?

---

## Earlier notes (history)

Start a new Claude Code session in this folder and say: **"Continue from docs/SESSION_HANDOFF.md"**.

## Where we are
| Area | Status |
|---|---|
| Phase 0 (P00-01..08) | ✅ Complete — PRs #101–#107, issues closed, milestone closed |
| Phase 1 | ✅ 9/10 — P01-01..04, 06..10 merged (PRs #109–#117); **P01-05 (frontend) ON HOLD** until owner approves screens |
| Dev database | ✅ Main PostgreSQL 18 (localhost only): roles `aitr_migrator` / `aitr_app`, db `aitr_dev`, 2 migrations applied; connection strings in .NET user secrets (PR #118). API `/health/ready` = 200 |
| CI | ✅ GitHub Actions: build, 40 tests on PostgreSQL service, tenancy check, gitleaks |
| Repo | Private: `github.com/samtahir2451998/ai-technical-recruiter`; board = GitHub Project #1 (100 issues) |

## Screens (Claude Design project, owner's account)
URL: `https://claude.ai/design/p/40a63580-e367-44d9-9994-1c997c7e658f`
| File | Screens | Size 1440×900 |
|---|---|---|
| AI Technical Recruiter Screens → **Version 2** (2a–2j) | 9 + auto-paused state | ✅ all 10 frames 1440×900 + animations (confirmed 2026-10-10; Version 1 kept below, unchanged) |
| V3A Candidate and sign-in | A1–A12 | ✅ |
| V3B Recruiter and evaluator | B1–B11 | ✅ |
| V3C Admin and platform | C1–C6 | ✅ |
Total: 38 pilot screens + 1 state. Briefs: `docs/CLAUDE_DESIGN_V2_BRIEF.md`, `docs/CLAUDE_DESIGN_V3_BATCHES.md`.

## Next steps
1. ✅ Done: all 38 screens + 1 state are 1440×900 with animations (confirmed 2026-10-10).
2. Owner reviews screens; owner will also get a ChatGPT verdict using `docs/PROJECT_SUMMARY_FOR_REVIEW.txt` plus screenshots/PDF (Claude Design link is private — do NOT enable public sharing without explicit owner OK).
3. Then compare screens with competitors and give our own verdict (owner request).
4. Apply feedback → owner approval (`COMPETITOR_REVIEW_APPROVED`) → build P01-05 frontend → Phase 2 (logins, memberships, permissions).

## Update 2026-10-10 (later): external review round
- **ChatGPT review #1** (owner's file `C:\Users\Tech Mehal\Downloads\AI_Technical_Recruiter_Product_Review.pdf`): 7.3/10 current, 8.2/10 potential, risk HIGH. Not yet clearly more agentic than HackerRank Chakra / CodeSignal; strongest differentiator = candidate-supervised AI coding (5/5). Competitor overall (of 5): Chakra 4.4, CodeSignal 4.3, ours 4.2 potential, CoderPad 3.8, Testlify 3.6, HackerEarth 3.4. Top 10 fixes: measurable agent capability matrix; evidence-first decision brief deep links; define uncertainty + NOT ASSESSED; fairness/validity program; integrity = review prompts + appeal + backend no-auto-reject; exception/recovery states; operational privacy (retention, export, no-camera route); role-specific navigation; governed Role Blueprint (approval, versions, preview); enterprise readiness + pricing validation.
- **Caveat:** ChatGPT only saw ONE compressed page of screens — screen-level review was nearly blind; many "missing" items already exist.
- **Follow-up prompt** for a proper pass: `docs/CHATGPT_FOLLOWUP_PROMPT.txt` (asks for agent capability matrix, all 39 screens reviewed, exists/partial/missing re-check, project-level review, updated score vs 7.3/8.2, 9x9 competitor table with confidence, top 10, PDF report).
- **Owner's next action:** export 4 PDFs from Claude Design (open each file → Share → More formats and apps → PDF → "Just download now" → "Print or save as PDF" → Destination "Save as PDF" → Save) and send them + `docs/PROJECT_SUMMARY_FOR_REVIEW.txt` + the follow-up prompt to ChatGPT. Claude must NOT drive Chrome's print dialog (freezes the extension). If PDFs come out as one tiny long page, offer to build page-per-screen PDFs locally.
- **Then (Claude):** read ChatGPT review #2, summarise in plain bullets, do our own competitor comparison, merge into one verdict + fix list, update UI_BLUEPRINT / Claude Design screens (design changes + missing states), get owner approval → P01-05.
- Rule learned: merge PRs only after CI passes (PR #121 merged on a flaky failure; fixed in PR #122).

## Update 2026-10-10 (evening): design fix pass 1 — replaces ChatGPT review #2
- Owner decided: **no second ChatGPT review** and **no PowerPoint export**; Claude reviews and fixes the screens directly.
- Owner feedback: Step 2 (Role blueprint) too crowded; status chips broken (tick on one line, "Accepted" below).
- Claude reviewed all 39 frames in present mode. Main problems: stacked/wrapping status chips, split IDs and dates, clipped row actions (C4), too many row actions (B3), duplicated captions (A6/A7), hashes shown to candidates (A8), large empty areas (A1–A3, A12, C1, C5, C6, 2d, 2j).
- Fix brief: `docs/CLAUDE_DESIGN_FIX_PASS_1.md` (global rules + per-screen fixes). Sent to the Claude Design chat; frames edited in place (Version 1 untouched).
- Dev database re-checked: PostgreSQL 18 service running; API `/health/ready` = 200 Healthy.
- Fix pass 1 + 1b applied and spot-checked (2b, 2c, 2d, C4 OK).
- **Visual refresh** (owner: "lacks attraction and modern touch"; chose **Indigo + aqua**): `docs/CLAUDE_DESIGN_VISUAL_REFRESH.md` applied to all 4 files — new tokens, AI = violet→aqua gradient border, human = solid, in-frame animations (stagger, pulsing agent dots, count-ups, activity feed, board card glide, evidence chain draw, diff typing), reduced-motion off. Frontend must implement these for real.
- **Landing page + public pages** (owner request; not in earlier plan): competitor website gap check `docs/COMPETITOR_WEBSITE_GAPS.md`; brief `docs/CLAUDE_DESIGN_LANDING_PAGE.md` (landing, How our AI works, For candidates, Security and privacy, Request a pilot; legal text marked draft). Sent to Claude Design as a new file.
- **Next:** verify landing page → owner approval (`COMPETITOR_REVIEW_APPROVED`) → P01-05 frontend (public routes + portals).

## Update 2026-10-10 (late): designs APPROVED
- Owner: "approved" → `COMPETITOR_REVIEW_APPROVED` set. Later passes: sidebar icons, even-height layout, fonts Plus Jakarta Sans / Inter / JetBrains Mono (all OFL), icon-tile card headers (see `docs/CLAUDE_DESIGN_VISUAL_REFRESH.md`).
- PR #124 merged. Its backend CI job failed only because Docker Hub timed out pulling `postgres:18` (infrastructure, no test ran); re-run pending. Consider pulling postgres from a mirror (e.g. public.ecr.aws) if it repeats.
- **Next:** P01-05 frontend — needs owner OK to install frontend packages (licence check per package first).

## Update 2026-10-10 (night): P01-05 frontend scaffold
- Owner OK'd frontend package installs. `src/frontend`: React 19.3 / Vite 8.3 / TS 7.0 / Tailwind 4.3 / React Router 8.4, design tokens, shells, locked portal routes, landing page hero. 12 Vitest tests, build + bundle secret check pass locally. Licences recorded (all open source; npm audit 0).
- CI: postgres now pulled from ECR Public mirror (PR #126); new `frontend` job.
- **Next:** Phase 2 (sign-in, memberships, permissions) — this unlocks the portal shells.

## Update 2026-10-10 (night): Phase 2 PR 1 — staff access (P02-01, 02, 03, 04, 05, 08)
- ADR-0012: ASP.NET Core Identity (custom store over app_users, passwordless), 6-digit email codes (hashed, single use, lockout), `__Host-aitr` cookie (Strict, 12 h / 30 d remember), CSRF header, CORS allow-list, rate limits, tenant access filter (404 non-member, 403 missing permission, audited), PostgreSQL RLS second lock, append-only audit_events/auth_events.
- Screens built: Sign up (A1), Sign in (A2), Create workspace (A3), Join request waiting (A4), Welcome/invitations, Team (2a: team, invite, roles, review toggle, disable/remove, seats, join requests).
- Dev: `Auth:CodeHmacKey` in API user secrets; dev emails go to `%TEMP%\aitr-mail` (no real sending); migration applied to aitr_dev. Run API `dotnet run --project src/backend/src/Aitr.Api --launch-profile https`, frontend `npx vite` (proxies /api to https://localhost:7160).
- **Next:** PR 2 — P02-06 candidate invitation + code, P02-07 onboarding/consent versions, P02-09 cross-tenant/permission suite; then close Phase 2 milestone.

## Update 2026-10-10 (end of day) — resume here
- PR #129 (Phase 2 PR 1) merged. Local branch **`p02-candidate-access`** (NOT pushed) holds UI fixes from owner feedback: no design step labels, sidebar/top-bar alignment (h-20), workspace badge, shared `Select`, `ActionsMenu` (⋯) on Team rows, owners cannot change/remove themselves (UI + API 409). Tests pass locally (54 backend, 14 frontend). Push together with PR 2 (save CI minutes).
- **Next:** PR 2 = #24 candidate invitation link + email code, #25 onboarding/consent versions, #27 cross-tenant/permission suite; then close Phase 2 milestone.
- **Open owner decisions:** (1) super admin "break-glass" with only one platform person: add 2nd approver / solo with reason + 2 h limit + alert / no candidate-data access; (2) build a basic super admin (account + Companies screen) right after Phase 2 instead of Phase 10?; (3) plan prices (D14) and payment provider (check Pakistan-compatible options; Stripe likely not available) — owner may want a PKR profit calculator.
- Owner Q&A covered today: Owner billing page = customer self-service (plan, seats, credits, history, invoices, payment method).

## How to work with this owner (also in memory)
- Plain language, bullets/tables, direct answers, costs in PKR.
- Stand-out = **more agentic** than competitors; never copy competitor screens/workflows.
- Only absolutely required tests. One ticket per branch + PR; owner allowed merging after green CI during Phase 1 "in one go".
- Browser: only the Chrome on this laptop (owner confirmed device `3694a96c…` is this laptop on 2026-10-10). Claude Design page is heavy: paste long text via clipboard (Set-Clipboard + ctrl+v), don't type it; poll with short JS checks (<45 s).
- Windows PowerShell 5: write config files without BOM; native stderr + `$ErrorActionPreference='Stop'` aborts scripts.

## Key decisions (see docs/OPEN_DECISIONS.md, docs/adr/)
PostgreSQL (D02); credits charged at assessment start, no refund on quit, free retake on our failure (D15); seats 5/20/50 included, extra $8.99/mo, evaluators free (D13/D14); AI suggests verdict, human confirms, sort by AI rating allowed (D17); camera presence on by default, consent record = source of truth, Integrity Agent never fails anyone (D18/D28); self-serve workspaces (D21); Hiring Assistant (D26); Claude Design + originality (D25/D27); global target, pilot 1–2 countries (D03); candidates log in with link + email code (D07); product name TBD (D19).

## Update 2026-10-10 (evening 2): Phase 2 PR 2 built locally — resume here
- Branch **`p02-candidate-access`** (NOT committed/pushed yet; awaiting owner OK) now also holds #24 P02-06, #25 P02-07, #27 P02-09 (see ADR-0013).
- Built: recruiter **Candidates** page (invite by email, link 1–60 days, default 14; resend = new link; cancel ends sessions), candidate link page `/invite#token` → email code → **My invitation**, **Before you start** (3 notices, camera Yes/No), **Privacy** (consent history). Notice text is DRAFT, marked "legal review needed".
- Competitor check for invite links added to `docs/COMPETITOR_UI_RESEARCH.md` (CodeSignal 14-day default etc.).
- Tests: backend 62/62 (17 architecture + 45 integration on PostgreSQL), frontend 15/15, typecheck + build + bundle check pass. New P02-09 suite auto-discovers every workspace endpoint (permission declared, 401 anonymous, 404 cross-workspace, 403 role matrix).
- Dev DB: migration `CandidateAccessConsent` applied to `aitr_dev`; full flow smoke-tested over HTTP and in Chrome as `aitr_app` (RLS on).
- **Next:** owner OK → commit + push + one PR for Phase 2 PR 2 → green CI → merge → close Phase 2 milestone. Open owner decisions unchanged (break-glass, early super admin, prices/payment provider).

## Update 2026-10-10 (night 2): owner approved decisions D29–D33 + PR 2 shipped
- Decisions: **D29 Paddle** (invoices + bank transfer during pilot), **D30 SMTP2GO free** via MailKit (MIT), **D31 break-glass** solo + reason + 2 h + alert, **D32 super admin stays Phase 10**, **D33 Pakistan first, lawyer before first paying customer**.
- Code added: SMTP sender (`Email:Smtp:*` secrets, see LOCAL_SETUP.md "Email"), daily cleanup of expired codes (30 days, `app.purge_expired_codes`). Migrations applied to aitr_dev. Backend 63/63, frontend 15/15.
- Owner action later: create SMTP2GO account + verify sender domain (no real email until then); apply to Paddle when first card payment is needed.

## Update 2026-10-10 (night 3): Phase 2 CLOSED; legal-risk reductions
- PR #130 merged (CI green); issues #24, #25, #27 closed; **Phase 2 milestone closed (9/9)**.
- Follow-up branch `p02-camera-optin-ai-suggestion`: **D34 camera presence OFF by default** (Owner switches on in Admin > Policies; `PATCH /tenants/{id}/policies`, permission `policies.manage`), **D35 "AI suggestion" wording** (never "verdict"; fixed note), D33 updated (pilot agreement `docs/PILOT_AGREEMENT_DRAFT.md`, templates, one compliance check before large EU/US customers), legal summary `docs/LEGAL_QUESTION_FOR_AI_REVIEW.txt`.
- **Next:** Phase 3 (Local AI foundation) — needs owner OK for model downloads (Ollama / Qwen) after licence checks.

## Update 2026-10-10 (night 4): PHASE 3 local AI foundation
- PRs #133 (service, contract, Ollama + stub adapters), #134 (prompt registry, validation + retry, provenance), PR 3 (golden set + benchmark). Python service in `src/ai` (FastAPI 0.141.1, pinned; CI job `ai`).
- Benchmark (docs/benchmarks/P03-09_LOCAL_BENCHMARK_2026-10-10.md): qwen3.5:4b p95 3.5 s, 100% valid JSON, 90% grounded, **5.9% invented line citations, 86.7% injection resistance** → enforce difficulty/grounding/no-verdict in code in P04-05, then re-measure.
- **Next:** Phase 4 (three-stage interview and voice). Voice (STT/TTS) needs model/voice licence checks + owner OK for downloads.
- PR #136: AI guards enforced in code (prompt interview.follow_up v3). Re-test: 0% invented citations, no injected difficulty/verdict shown (1/60 blocked → NOT_ASSESSED), p95 5.6 s; no normal question blocked. Phase 4 must limit parallel interviews per GPU (3 at once ≈ 9.8 s p95).

## Update 2026-10-10 (late night): Phase 4 PR A — typed interview
- Built: interview engine (Stage 1 intro + AI claim follow-up, Stage 2 timed 15 min, Stage 3 AI follow-ups about own answers), preflight page, live updates (SignalR), autosave/resume, technical pause on AI outage, NOT ASSESSED on refused AI output, Integrity hooks (#138 partial), GPU limit, model warm-up (keep-alive 30 min). ADR-0014. Stand-out tickets #138-#145 added.
- Live run with qwen3.5:4b on this laptop: full interview OK; 4 AI calls, 909 input + 526 output tokens.
- CI now runs only on ready PRs (not after merge).
- **Next:** owner decision on (1) conversational Stage 1 (agent asks after every answer) and (2) voice models for PR B (STT + TTS licence check before download).

## Update 2026-10-10 (night): Phase 4 PR B — hands-free voice interview
- Owner wants an interactive, agentic AI recruiter: voice mode default (agent speaks, mic opens by itself, end of answer by silence, auto-send after 3 s unless unclear), typing always available; Stage 1 = opening + 3 agent turns reacting to each answer (interview.conversation v1); claims listed in the background. ADR-0015.
- Speech-to-text: faster-whisper 1.2.1 + Whisper large-v3-turbo (MIT, pinned revision, src/ai/models git-ignored). Works on CPU (13 s speech -> ~14-31 s); GPU needs NVIDIA cuBLAS/cuDNN wheels (owner approved) — **download in progress at ~0.1 MB/s**; GPU switches on automatically once installed (then measure VRAM next to Qwen).
- Agent voice: browser speech synthesis (free). Server voice (Kokoro etc.) = optional later.
- **Owner to test voice by hand** (automation cannot speak into a microphone).
