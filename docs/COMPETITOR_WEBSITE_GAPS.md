# Competitor public-website gap check — 2026-10-10

Method: public pages only (homepage nav/footer + up to 4 links each), no sign-ups/forms/logins. Text-only fetch: chat widgets, cookie banners and mobile layouts not visible, so "—" = not seen, not "absent". Vendor badges/numbers are their claims, unverified. Complements `COMPETITOR_UI_RESEARCH.md` (product UI only).
Vendors: HackerRank (HR), CodeSignal (CS), CoderPad (CP), HackerEarth (HE), Coderbyte (CB), Testlify (TL), Codility (CO), TestGorilla (TG), Karat (KA).

## What competitors show publicly
| Surface | Seen at |
|---|---|
| Landing page, customer stories, book-a-demo | all 9 |
| Public pricing page | HR, CS, CP, CB, TL, TG (HE, CO partial) |
| Free trial / free plan / self-serve | HR, CP, CB, TL, CO, TG (CS self-serve plans) |
| Public sample / demo / try-it | CS, CB (TL partial) |
| Browsable test library | CS, CB, TL, TG (HR, HE partial) |
| Candidate prep / practice / candidate help | HR, CS, CP, HE, TG, KA |
| Employer help center | HR, CS, CP, CB, TL, CO, TG |
| Public API docs | CS, CB (HR MCP docs) |
| ATS integrations page | HR, CS, CP, CB, TL, TG |
| SSO | HR, CS, CP, TG; SCIM: HR, CS (enterprise) |
| Status page | HR, CS, CB |
| Trust / security center | HR, CS, CP, CB, TL, CO |
| Public DPA | CB only; public subprocessor list: none seen |
| Vulnerability disclosure policy | CS, CP |
| Accessibility statement | CS (CO mentions WCAG 2.2 AA) |
| Candidate accommodations explained publicly | none seen |
| AI-use terms / policy | CB only |
| Assessment science / validity page | CS, CO |
| Changelog | HR, CB, TL, CO, TG |
| Blog / reports / events / partners / careers / comparison pages / ROI calculator | marketing scale-up, most vendors |

Evidence URLs: hackerrank.com/work, /trust, status.hackerrank.com, /whats-new · codesignal.com, /pricing, /accessibility, /compliance-trust, developer.codesignal.com, app.codesignal.com/explore-assessments · coderpad.io, /pricing, /security, /vulnerability-disclosure-policy, candidate preparation guide · hackerearth.com/recruit, /practice · coderbyte.com, status., trust., docs., updates., /dpa · testlify.com, trust., /whats-new, /test-library · codility.com, /candidate-experience, trust., /assessment-validity, /compare · testgorilla.com, /pricing · karat.com, /candidate-experience.
Not readable: candidates.testgorilla.com (403), codility.com/ai-info (500), trust.testlify.com (title only), HackerEarth and CoderPad headers/footers.

## What we are missing
### Public website (MUST for pilot)
1. Landing page — brief `CLAUDE_DESIGN_LANDING_PAGE.md`. No fake logos, stats or certifications.
2. Privacy notice (company + candidate), terms, cookie notice — legal review required; aim for no non-essential cookies.
3. "How our AI works" page — what agents do, human decides, local models, no training on candidate data, NOT ASSESSED. Original angle; only Coderbyte publishes AI terms. Legal review required.
4. Candidate "Before your assessment" page — what to expect, camera optional, accommodations, device needs, support. No competitor explains accommodations publicly.
5. Request-a-pilot contact path (plain email link for pilot; a form collects personal data).

### Public website (SHOULD)
Honest security page ("details on request", no badges we don't hold) · DPA template + public subprocessor list (original: none publish it; legal review) · accessibility statement as a target, not a claim · security.txt / vulnerability disclosure · pricing page (prices still open, D14) · public sample report on synthetic data · employer getting-started help.

### LATER
Status page · assessment-science page (only with real validity evidence) · changelog · blog/reports/case studies/webinars/partners/careers/comparison pages/ROI calculator · language selector.

### Product capabilities
- MUST: written device/browser requirements (coding desktop-only; candidate pages mobile-friendly); candidate "Need help?" wired to a real incident path with automatic credit release.
- SHOULD: employer SSO (OIDC/SAML, via OpenIddict review); in-app catalogue of vetted .NET/SQL tasks showing depth per task; opt-in anonymised candidate experience survey.
- LATER: SCIM, public REST API + docs, ATS integrations, MCP integration (tenant-scoped), in-app "what's new", UI localisation.
