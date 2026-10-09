# Claude Design — public landing page (2026-10-10)

Owner request: a public landing page (marketing site home). Not previously in the plan; added as a new design item.
Assumptions (owner can change): product name is still TBD (D19) so the placeholder "Technical Recruiter" is used; prices shown are marked "example" except decided items (seats 5/20/50 included, extra seat $8.99/month, evaluators free — D13/D14; credits charged at assessment start, free retake on our failure — D15).
Build note: the landing page ships with the React SPA on Cloudflare (public route `/`, no login, no business data). No third-party trackers without a consent decision.

Copy everything below the line into the Claude Design chat.

---

NEW FILE: "Landing page" — one long public marketing page at 1440 px wide (any height), plus a 390 px mobile version of the hero and pricing. Use the new Indigo + aqua design system from the VISUAL REFRESH (deep indigo, aqua accent, violet→aqua gradient for AI). Fully original: do not resemble HackerRank, CodeSignal, CoderPad, Testlify or HackerEarth pages (no screenshots-in-laptop hero, no logo walls of fake customers, no copied section names).

Core message: "AI agents run the technical assessment. People make the decision." Audience: tech recruiters and engineering managers at small and mid-size companies.

Sections, top to bottom:
1. Top bar: logo "Technical Recruiter" (placeholder name), links How it works · For candidates · Pricing · Security, buttons "Sign in" and "Start free" (indigo gradient).
2. Hero: headline "Agents run the assessment. Your team makes the call." Sub-line about real coding work, evidence for every score, and a human confirming every decision. Buttons "Start free" and "Try a 10-minute sample assessment". Visual: an animated live "agent activity" card stack (Interview Agent asking a follow-up → Coding Agent proposing a step the candidate approves → Hiring Assistant drafting a Decision Brief with citations → "Human decision: pending"), cycling every few seconds. No device mockups.
3. Proof strip: three facts with count-up animation, labelled as targets, e.g. "Every score cites its evidence", "0 auto-rejections", "Camera optional, never recorded".
4. How it works: 4 steps in a horizontal flow with an animated connecting line: Role Blueprint (agent drafts, you approve) → Candidate works with a supervised coding agent → Evidence trail links code, tests and answers to the rubric → You confirm or override the AI suggestion with a reason.
5. What makes it different (3 cards): candidate-supervised AI coding; evidence-first Decision Brief ("NOT ASSESSED" instead of guessing); integrity without punishment (Integrity Agent pauses, never fails anyone).
6. For candidates: plain-language promise — no passwords, type instead of speak, camera optional, see and correct your transcript, request deletion. Friendly tone.
7. Pricing: three plans with 5 / 20 / 50 team seats included, extra seat $8.99/month, evaluators always free; assessment credits charged only when a candidate starts, free retake if our platform fails. Plan prices shown as "Example pricing" placeholders. Annual/monthly toggle.
8. Security and privacy: tenant isolation, local AI models (candidate data not used for training by default), audit log, data export and deletion. Do NOT claim certifications (no SOC 2 / ISO badges) — say "Security details on request".
9. FAQ accordion (5 questions) and a final call-to-action band with gradient background.
10. Footer: product, company, legal links (placeholders), "© 2026".

Animations (on scroll, gentle, all off under prefers-reduced-motion): section fade-up stagger; hero agent cards cycling with soft slide; how-it-works line drawing between steps; gradient border slowly rotating on the "different" cards; pricing cards lift on hover; count-up numbers. No autoplay video, no sound.

Accessibility: WCAG AA contrast, visible focus rings, real heading order.

ALSO IN THE SAME FILE (gap check vs competitor websites, see docs/COMPETITOR_WEBSITE_GAPS.md) — four more public pages at 1440 px, same header/footer, calm and readable, light animation only:
11. "How our AI works" — what each agent does and does not do; a person confirms every decision; models run on our own servers; candidate data is not used to train models by default; what "NOT ASSESSED" means; how to ask for a human review. Plain language, short sections with icons.
12. "For candidates: before your assessment" — what to expect (3 stages, about 78 minutes, breaks allowed), device needs (desktop or laptop for coding; phone fine for invitations, status and privacy), camera optional and never recorded, how to request accommodations (extra time, typed answers, captions), a link to try the practice task, how to get help, your data rights (see, correct, delete).
13. "Security and privacy" — honest page: tenant isolation, encryption, local AI, audit log, data export and deletion, published subprocessor list placeholder, DPA "available on request", "Report a security issue" contact. No certification badges; "Security details on request".
14. "Request a pilot" — a simple contact panel with an email link (no form), what a pilot includes, and the next steps.
Footer links to placeholder legal pages: Privacy notice, Candidate privacy notice, Terms, Cookie notice (we use only essential cookies), Accessibility statement (target: WCAG 2.2 AA), AI use. Mark all legal text as "Draft — needs legal review".

Reply with a short summary when done.
