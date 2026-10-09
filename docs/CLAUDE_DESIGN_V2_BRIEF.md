# Claude Design — Version 2 brief (copy everything below the line into the Claude Design chat)

Project: "AI Technical Recruiter 2.0" at claude.ai/design. Based on UI_BLUEPRINT.md §11–§15 and owner decisions D17, D18, D21, D26, D28 and team-seat pricing.

---

Please create VERSION 2 as a new page in this file (keep version 1 untouched). Same design system. Three goals.

GOAL 1 — MORE AGENTIC: the product's main differentiator is that AI agents act and humans only confirm final decisions. Show agents working (status chips like "Interview Agent: asking follow-up", "Integrity Agent: paused – candidate out of frame, waiting", "Hiring Assistant: Decision Brief drafted"), with an "Agent activity" timeline where relevant.

GOAL 2 — FULLY ORIGINAL: do not resemble HackerRank Chakra, CodeSignal, CoderPad or Testlify. No video-player-first report, no warning flag next to scores, no suspicious-activity side panel, no chat-panel AI helper.

GOAL 3 — COMPETITIVE. Add a small label on each screen with step number and user (e.g. "Step 4 – Candidate").

Screens:
1. WORKSPACE OWNER HOME + BILLING — Owner/Member team list, invite by email, "Can review and confirm scores" toggle (Evaluators are free and never use a paid seat), Workspace join request approved by an Owner (no auto-join), seats card "Team seats 4 of 5 included – extra seat $8.99/month", credits card "Assessments used 34 of 60", credit history list.
2. ROLE BLUEPRINT (replaces campaign builder) — paste job description; agent proposes editable competency cards, a .NET/SQL Scenario Pack card (seniority, duration) and rubric version as accept/reject suggestion cards, versioned with a short hash; policy panel (AI assistance None/Assisted/Recovery, camera presence check ON by default, window 7 days); Publish.
3. HIRING FLOW BOARD — columns Invited, Assessing, With reviewer, Decision; cards show candidate, current holder, time in step, auto-reminder sent, AI rating with uncertainty (e.g. 3.2 ±0.4) and an "AI suggests: Advance" chip clearly separate from "Human decision: pending".
4. CANDIDATE CONSENT + ONBOARDING — plain-language notice; one camera consent screen "Allow camera to confirm you are present? Yes / No" (No is allowed and continues); device check; practice task; note "Your consent choice is recorded".
5. CANDIDATE ASSESSMENT — AGENT SUPERVISION ARENA — code editor with file tree; the coding agent's proposed actions as numbered step cards with Approve / Reject / View diff and an action log; run-tests panel; timer; autosave; captions + "type instead of speak"; small Integrity Agent status (presence OK). Also show the auto-pause overlay state: "We can't see you – the test is paused and will resume when you return".
6. EVIDENCE TRAIL REPORT — header with locked FACTS band (tests 41/44, build ok, artifact hash); per competency a vertical evidence chain: claim → code artifact (hash) → test run → transcript quote with timestamp → rubric anchor → evaluator decision; score 0–4 with uncertainty; one competency NOT ASSESSED with hatched style; Integrity Summary card by the Integrity Agent with confidence High/Medium/Low and cited events; camera consent shown from the consent record; replay only as a small secondary link.
7. EVALUATOR RUBRIC — AI suggestion with citations; Approve / Amend 0–4 / NOT ASSESSED; reason required; conflict-of-interest checkbox; "Get blind second opinion"; "Share guest reviewer link (1 candidate, expires in 7 days)".
8. DECISION BRIEF by the Hiring Assistant — strengths, gaps, open questions for the next interview, NOT ASSESSED areas, reviewer disagreements, Integrity Summary, AI suggested verdict with uncertainty; every line with a citation chip; buttons "Confirm AI suggestion" / "Override", both requiring a reason; label "AI suggests, a human decides".
9. SIGNAL HEALTH dashboard — completion rate, time to review, reviewer agreement, NOT ASSESSED rate, drop-off by stage, agent actions automated this week vs human minutes saved; no candidate ranking.

Staff screens use the left sidebar and tenant/role switcher; candidate screens use the minimal shell. Placeholder data only.
