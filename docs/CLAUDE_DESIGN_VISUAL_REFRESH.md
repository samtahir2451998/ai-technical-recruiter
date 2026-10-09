# Claude Design — visual refresh (2026-10-10)

Owner feedback: "design is good but lacks attraction and modern touch" — change colours, add modern animations (micro-interactions, not click-through prototype wiring).
Owner choice: **Indigo + aqua** colour direction.
Frontend note: every animation here is meant to be built for real in P01-05 (CSS transitions/keyframes first; any animation library needs a version + licence check before install). All motion must respect `prefers-reduced-motion`.

Copy everything below the line into the Claude Design chat.

---

VISUAL REFRESH — apply to ALL four files (AI Technical Recruiter Screens → Version 2 only, V3A, V3B, V3C). Edit in place; keep Version 1 untouched. Keep every frame 1440×900, all content, layouts, step labels and the Fix Pass 1 fixes. No click-through wiring between screens. Stay original (no competitor look).

1. NEW COLOUR SYSTEM (update the shared tokens, then every screen)
- Sidebar: deep indigo #1E1B4B with light text; active item = soft aqua pill with a 3px aqua left bar.
- Primary: indigo #4F46E5 (hover #4338CA). Primary buttons get a subtle indigo→violet gradient (#4F46E5→#7C3AED).
- Accent: aqua #06B6D4 for focus rings, links, live dots and highlights.
- AI content (agent proposals, AI rating, AI suggests, Decision Brief draft): replace the grey dashed outline with a 1.5px violet→aqua gradient border plus a tiny "AI" sparkle tag. Human decisions stay solid (white card, solid slate border, small person icon). This keeps the "AI vs human" rule but makes it look premium.
- Agent states: working = aqua, waiting = amber #F59E0B, done/handed to person = slate #64748B. Status: success emerald #10B981, danger rose #E11D48.
- Page background #F6F7FB; cards white with 12px corners and a soft layered shadow (0 1px 2px rgba(15,23,42,.06), 0 8px 24px rgba(79,70,229,.06)). Top bar white at 80% with backdrop blur.
- FACTS band: deep indigo #1E1B4B → #312E81 gradient instead of flat black; numbers in white, OK/passed in emerald.
- Candidate shell: same palette, lighter — white header, indigo buttons, aqua progress.
- Typography: keep IBM Plex Sans/Mono; page titles 600 weight, slightly tighter letter-spacing.
- All text must still pass WCAG AA contrast. Also define dark-mode tokens in the design system (no extra frames needed).

2. MODERN ANIMATIONS (inside each frame only; all loop gently or play on load; switch off under prefers-reduced-motion)
- Load: cards fade-up in a short stagger (40ms apart, 300ms, ease-out).
- Agent chips: "working" dot pulses with a soft aqua ring; "waiting" dot breathes amber; a faint shimmer sweeps across working chips every few seconds.
- AI gradient borders slowly rotate their gradient (8s loop). When a proposal is accepted (2b), show it morphing from gradient border to solid with a check that pops in (one-time, then hold).
- Numbers count up; progress and credit bars fill; charts draw in (bars rise, lines draw left to right).
- Agent activity feeds (2c, B1): every ~4s a new entry slides in at the top and the list eases down (loop through the existing entries).
- Flow board (2c): one card gently glides from "Assessing" to "With reviewer" every ~8s (loop), with a soft shadow lift while moving.
- Evidence trail (2g): the vertical chain line draws top to bottom, then each step node pops in.
- Agent supervision arena (2e): the proposed diff lines type in; the "step 3 targets this line" highlight pulses once; test results tick in one by one.
- Interview screens (A6, A7): the voice waveform animates; caption text appears word by word.
- Sign-in (A2, A5): code boxes fill one by one with a small bounce; focus ring glows aqua.
- Hover states shown on a few items: cards lift 2px with a stronger shadow; buttons brighten; row hover tint in tables.
- Skeleton shimmer on loading placeholders (2f background, B8 "not ready" row).
- Status page/errors (A12): the warning icon does a single gentle shake; the expired-link clock hand sweeps once.

3. CHECK BEFORE FINISHING
Every frame still 1440×900, no clipped text or chips, AA contrast, animations only inside frames, reduced-motion turns them off. Reply with a short per-file list of what changed.

---

## Follow-up: sidebar polish (owner feedback)

SIDEBAR POLISH — apply to every staff screen in all files (Version 2, V3B, V3C incl. Platform console). Owner feedback: the left menu's bullet dots and section headings look odd.
1. Remove the small dot bullets before menu items. Give each item a simple 18px outline icon (1.75px stroke, rounded) to the left of the label, aligned on one baseline, 12px gap: Home/Overview = house, Jobs = briefcase, Candidates = users, Sessions = activity/pulse, Flow board = columns/kanban, Blueprints = layers, Reviews = check-square, Decision briefs = file-text, Signal health = bar-chart, Team / Team and billing = user-cog, Policies = shield, Audit log = scroll/list, Billing = credit-card, Settings = gear; platform: Companies = building, AI models = cpu, Security = lock, Incidents = alert-triangle, Audit exports = download, Status page = signal. Icons: light indigo-grey at rest, white when active.
2. Menu items: 40px tall, 12px horizontal padding, 8px radius, label 14px medium. Hover = subtle white 6% tint. Active = aqua-tinted pill with the 3px aqua left bar and white icon + label (keep). Count badges (e.g. Reviews 2) as small rounded pills right-aligned.
3. Section headings ("ADMIN", "PLATFORM"): replace the monospace caps with a quiet label — 11px, semibold, letter-spacing 0.06em, indigo-grey at 60% opacity, 24px space above and 8px below, plus an optional thin divider line above. Add a first heading "WORKSPACE" over the top group so both groups look consistent.
4. Logo block at top: keep, but align its left edge with the menu icons. The "AGENTS" status box at the bottom: same quiet heading style; rows use the agent status dots (these dots stay — they are status, not bullets).
Do not change anything else. Keep 1440x900.

---

## Follow-up: even layout pass (owner feedback)

EVEN LAYOUT PASS — all 5 files (Version 2, V3A, V3B, V3C, Landing page). Owner feedback on V3A (and all screens): containers must never look uneven.
This REPLACES the earlier "cards size to content" rule.
1. Cards that sit side by side in the same row are always EQUAL HEIGHT (stretch to the tallest) and use an equal-width grid (e.g. 2 x 1fr, 3 x 1fr, 4 x 1fr; or a fixed 2:1 main/side split used consistently). Rows of cards share top and bottom edges.
2. Inside equal-height cards: content starts at the top, primary actions/buttons pin to the bottom edge so buttons line up across the row. Never leave a big blank hole: if a card is much shorter than its neighbour, rebalance the row (move an item, merge two small cards, or switch to a 2-column layout) rather than showing empty space.
3. Columns in two-column screens end at the same bottom line (main panel and side panel equal height).
4. Same paddings everywhere (24px inside cards, 24px gaps between cards), same corner radius, same header style in every card.
5. Check especially: V3A A1 sign-up (left/right halves), A2 sign-in two cards, A3 workspace + try-it, A5 invitations + confirm card, A6/A7 main + side panel, A8 status + help/feedback, A9 privacy 2x2 cards, A10 profile + resume + delete, A11 evidence + opinion, A12 three error cards; Version 2: 2a, 2b, 2d four cards, 2g, 2h, 2i, 2j; V3B and V3C dashboards and side panels; Landing page feature/pricing/info cards.
6. Animations on cards: rows fade-up with a small stagger on load; on hover cards lift 2px with a stronger soft shadow and the AI gradient border brightens; buttons have a gentle press effect. All off under prefers-reduced-motion.
7. Sidebar headings: raise the 11px headings from 60% to about 75% opacity so they pass AA contrast.
Do not change content. Keep frame sizes. Reply with a short list per file.

---

## Follow-up: even layout pass 2 (after Claude's visual check)

EVEN LAYOUT PASS 2 — V3A (and the same patterns anywhere else). I checked V3A on screen; these are still uneven:
1. A1, A2, A3, A4, A12: content is vertically centred, leaving a ~200px empty band at the top and a big gap at the bottom. Fix: content starts 48px below the header. Sign-in/sign-up screens (A1, A2) become a full-height split: left = form (top-aligned), right = full-height indigo→violet gradient panel with the "You'll be the Owner" steps and a soft animated pattern (slow floating gradient blobs or a subtle animated agent-chip stack), so neither half is empty.
2. A12: the three error cards must be equal height with their buttons on one shared bottom line (right now "Request access" sits lower than "Try again" and "Ask for a new link"). Put the reference line / agent chip above the buttons, buttons pinned to the bottom.
3. A5: the invitations table card and the "Confirm it's you" card must share top and bottom edges (wrap the table and its footnote in one card that matches the side card height).
4. A10: left column (Profile + Delete account) and right Resume card must end on the same bottom line — make Resume stretch to match, or move Delete account under both columns full width so both columns match.
5. A6, A7, A8: main panel and side panel equal height; no large empty area at the bottom of the main panel (move the answer box to the bottom of the main panel, or let cards fill).
6. Apply the same check to every screen in all files: no centred content with empty bands, side-by-side cards share top/bottom edges, buttons in a row of cards on one line.
Keep content and frame sizes. Reply briefly.

---

## Follow-up: modern type + container upgrade (owner feedback)

MODERN TYPE + CONTAINER UPGRADE — owner feedback: Step 2 and Step 3 containers look plain, fonts should be catchy and modern.
A. NEW FONTS (all 5 files, incl. Landing page; update the design-system tokens):
- Headings and numbers: "Plus Jakarta Sans" (600/700/800, tight letter-spacing -0.02em on big titles).
- Body/UI text: "Inter" (400/500/600).
- Code, IDs, timestamps: "JetBrains Mono".
All three are SIL Open Font License (commercial use OK). Replace IBM Plex everywhere. Page titles 28-32px/700; card titles 16px/600; small uppercase labels 11px/600 Inter with 0.06em tracking (no monospace caps for labels).
B. CONTAINER STYLE (all staff screens, strongest on 2b Role blueprint and 2c Hiring flow board):
- Cards: white, 16px radius, 1px border #E6E8F0, layered soft shadow; card header row with a 32px rounded-square icon tile (indigo or aqua tint) + title + muted meta on the right. No bare grey boxes.
- 2b Role blueprint: each proposal row becomes a modern card: left icon tile by type (competency = target, scenario pack = puzzle, rubric = ruler), title + source phrase, target level as a pill, status chip, Accept (gradient) / Reject (ghost) on the right. "To review" group has a soft violet→aqua tinted header strip with the count badge. Accepted/Rejected summary lines become collapsible pill rows with avatars of the agent. Policy card: segmented control for AI assistance with sliding highlight; toggles with smooth knob. Job description card: soft paper background, quote mark, "Show all" as a pill link.
- 2c Hiring flow board: each column gets a coloured top accent bar and header (Invited = slate, Assessing = aqua, With reviewer = violet, Decision = indigo) with a round count badge. Columns have a tinted background (4%) and 12px gap. Candidate cards: avatar circle with initials (gradient), name 15px/600, ID in mono under it, holder + time-in-step as small icon rows (user icon, clock icon). AI rating shown as a small radial progress ring with "3.2 ±0.4" next to it, "AI suggests" pill below; Human decision as a solid chip with a person icon. Agent chip inside cards as a glowing pill. Agent activity panel: timeline with icon avatars per agent, relative times, newest item highlighted.
- Same treatment applied consistently to similar cards on other screens (B1 overview, B3 candidates, 2g, 2i, C-screens).
C. MOTION: keep existing animations; add smooth hover lift on cards, a sliding highlight in segmented controls, radial rings animate from 0 on load. Off under prefers-reduced-motion.
D. Also V3A A5: the invitations table card and the "Confirm it's you" card must end on the same bottom line.
Keep content, layout grids and 1440x900 frames. Check no text is clipped after the font change. Reply briefly per file.

---

## Follow-up after type/container check

FOLLOW-UP (after my on-screen check of 2b and 2c — they look great now):
1. 2c and anywhere else: "AI suggests:Advance" / "AI suggests:Hold" is missing the space after the colon — make it "AI suggests: Advance".
2. 2b Versions card: the "History" pill overflows the card's right edge — keep it inside (shrink label or wrap the row).
3. 2b: the left column (Job description, Policy, Versions) ends higher than the right proposals card — make both columns end on the same bottom line.
4. Go ahead with the per-screen icon-tile card headers you mentioned for B1, B3, 2g, 2i and the C screens, plus any other staff screen with plain cards, same style as 2b/2c.
Keep everything else. Reply briefly.
