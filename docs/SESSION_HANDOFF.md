# Session handoff — 2026-10-10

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
- **Next:** verify each fixed frame in present mode → owner approval (`COMPETITOR_REVIEW_APPROVED`) → P01-05 frontend.

## How to work with this owner (also in memory)
- Plain language, bullets/tables, direct answers, costs in PKR.
- Stand-out = **more agentic** than competitors; never copy competitor screens/workflows.
- Only absolutely required tests. One ticket per branch + PR; owner allowed merging after green CI during Phase 1 "in one go".
- Browser: only the Chrome on this laptop (owner confirmed device `3694a96c…` is this laptop on 2026-10-10). Claude Design page is heavy: paste long text via clipboard (Set-Clipboard + ctrl+v), don't type it; poll with short JS checks (<45 s).
- Windows PowerShell 5: write config files without BOM; native stderr + `$ErrorActionPreference='Stop'` aborts scripts.

## Key decisions (see docs/OPEN_DECISIONS.md, docs/adr/)
PostgreSQL (D02); credits charged at assessment start, no refund on quit, free retake on our failure (D15); seats 5/20/50 included, extra $8.99/mo, evaluators free (D13/D14); AI suggests verdict, human confirms, sort by AI rating allowed (D17); camera presence on by default, consent record = source of truth, Integrity Agent never fails anyone (D18/D28); self-serve workspaces (D21); Hiring Assistant (D26); Claude Design + originality (D25/D27); global target, pilot 1–2 countries (D03); candidates log in with link + email code (D07); product name TBD (D19).
