# Claude Design — fix pass 1 (2026-10-10)

Source: owner feedback ("Step 2 is flooded with data; tick above, 'Accepted' text below") plus Claude's own review of all 39 frames (V2 2a–2j, V3A A1–A12, V3B B1–B11, V3C C1–C6) in present mode at 1440×900.
The owner decided not to run a second ChatGPT review; this pass replaces it.

Copy everything below the line into the Claude Design chat.

---

FIX PASS 1 — apply to ALL four files (AI Technical Recruiter Screens → Version 2 only, V3A, V3B, V3C). Edit the existing frames in place. Keep Version 1 untouched. Keep every frame 1440×900, the design system, step labels, agent chips and the existing animations. Do not add new screens. Stay original (no competitor layouts).

A. GLOBAL RULES (every screen)
1. Status chips are ONE line: small icon + word side by side (e.g. "✓ Accepted", "● Pending", "✕ Rejected"), never an icon stacked above the text. Use the same chip component everywhere (competency cards, evidence rows, approvers, profile "Verified", consent history, tables). Chips never wrap; give them white-space: nowrap and enough room.
2. No text may wrap awkwardly or be clipped: IDs like C-20488, INC-031, AUD-…, dates ("Jun 12, 2026"), counts ("41 accepted"), "148 · 100%", "3 approved · 1 rejected", "AI suggests: Advance" and holder names must stay on one line (nowrap, widen the column, or shorten the label). Card titles must not be cut off with no ellipsis; either fit, or wrap to two lines cleanly.
3. Less data per screen: one primary job per screen. Hide hashes and version codes behind a small "Details" or tooltip unless the screen is an audit/evidence screen. Max one secondary panel next to the main content.
4. Row actions in tables: one visible primary action ("Open") plus a "⋯" menu for the rest (Resend, Revoke, Guest link, Suspend, Reinstate…). Only show actions that make sense for that row's state (no Resend/Revoke on closed candidates).
5. Fill or remove dead space: no large empty white areas inside cards or below content. Cards in one row size to their content (align-items: start) instead of stretching to the tallest neighbour; sign-in/error screens are vertically centred.
6. Candidate screens use plain language: no "sha256", "artifact #hash" or raw IDs shown to candidates (use "Receipt number" with a short code, or remove).

B. SCREEN FIXES
2b Role blueprint (Step 2 — owner's main complaint)
- Simplify to two columns: left = job description (collapsed to 3 lines with "Show all") + policy; right = agent proposals.
- Proposals as a single vertical list grouped "To review (3)" first, then "Accepted (4)" collapsed into one summary line with "Show", then "Rejected (1)" collapsed. Each row: competency name in full (no truncation), source phrase, target level, one-line status chip, Accept/Reject or Undo on the right.
- Remove the separate "Phrases the agent used" box (the source phrase is already on each row).
- Scenario pack and rubric proposals become two rows in the same list with the same layout; move hashes into a "Details" tooltip. "RUBRIC · PROPOSED" label on one line.
- Versions card: keep only "v4 draft / v3 live (12 candidates)"; older versions behind "History".
2c Flow board: candidate ID on its own small line under the name (no "C-" / "20488" split); "AI suggests" chip on one line; remove the nested dashed box inside the AI rating box (one dashed box per card holding rating + suggestion); holder text on one line.
2d Consent + onboarding: cards size to content; no tall empty white cards; keep the four steps visible.
2g Evidence trail: facts band "Agent steps 4 (3 approved · 1 rejected)" on one line; competency title on max two lines; Integrity Summary confidence shown as a single read-only chip ("Confidence: High"), not a three-button selector that looks clickable.
2j Signal health: "148 · 100%" on one line; remove the empty area under the drop-off chart (chart and agent card equal height, sized to content).
A1, A2, A3, A12: remove the large empty band above the content; centre content vertically.
A6, A7: the caption bar repeats the question word for word right under it — show the caption only while the agent is speaking, or make it a slim single line, so the question is not shown twice.
A8: replace "Receipt: sha256:9f3c…a71e" with "Receipt no. 9F3C-A71E".
A12: "Something went wrong" icon should be a clear warning/alert icon, not three dots (looks like loading).
B3 Candidates: rule A4 (Open + ⋯ menu); state-aware actions.
B5 Sessions: candidate cell = name on line 1, "C-20488 · Sr .NET — Payments" on line 2 without wrapping (truncate role with ellipsis if needed).
B11 My decisions: widen Reason column, clamp reason to 2 lines with "more"; status chips one line.
C1 Company policies: legal notice versions table — date and "41 accepted" on one line each; policy cards size to content (no empty halves).
C4 Companies: row actions are clipped at the table edge ("Sus…", "Rein…", "Finish s…") — fix with rule A4; workspace names on one line.
C5 AI models: remove the empty area inside the evaluation suite card and rollout card.
C6 Security: incident IDs on one line; "Must differ from requester and approver 1" on one line or reworded ("Must be a different person"); break-glass card sized to content (no empty middle).

C. CHECK BEFORE FINISHING
For each of the 39 frames confirm: no wrapped/stacked status chips, no clipped buttons, no orphan words or split IDs, no large empty white areas, still 1440×900. Reply with a short list of what changed per frame.

---

## Follow-up 1b (sent after Claude's visual check)

FIX PASS 1b (small follow-ups after my visual check, AI Technical Recruiter Screens -> Version 2 only):
1. 2c Hiring flow board: the "AI suggests: Advance" chip now sticks out past the right edge of the dashed AI rating box and the card. Keep it inside: let the AI rating box be full card width, put "AI RATING 3.2 ±0.4" on line 1 and the chip on line 2, chip max-width 100%.
2. 2c Agent activity feed: candidate IDs still split across lines ("C-" / "20488", "C-" / "20474"). Keep IDs nowrap.
3. 2d Consent + onboarding: the four cards are now short, but there is a large empty band ABOVE them (about 180px) and below them. Top-align the cards directly under the step indicator (about 24px gap) instead of vertically centring them.
4. 2g Evidence trail: the competency title is cut to "Diagnosing production..." - show the full name on up to two lines.
Do not change anything else. Keep 1440x900.
