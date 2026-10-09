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
