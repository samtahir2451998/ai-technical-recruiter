# ADR-0006 — Evidence-first scoring, AI suggested verdict, human final verdict

- **Status:** Accepted (owner decision 2026-10-09, D17)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D17, D26, SECURITY_COMPLIANCE.md

## Context
Hiring is high-risk; trust is the product's core differentiator.

## Decision
Deterministic test results are locked facts. AI proposes per-skill scores (0–4 with uncertainty), an overall rating and a suggested verdict, each with evidence citations; missing evidence means NOT_ASSESSED. A person confirms or overrides with a reason; the AI alone never changes candidate status. Recruiters may sort by AI rating, always displayed with uncertainty.

## Consequences
+ Defensible decisions. − Sorting by AI rating increases reliance risk; mitigated by uncertainty display and audit; legal review per launch market.
