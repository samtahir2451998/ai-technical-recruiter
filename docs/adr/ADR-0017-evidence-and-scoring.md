# ADR-0017 — Evidence graph and scoring: facts first, opinions on top

**Status:** Accepted for the local build (owner approval of D41/D42 still required before the pilot)
**Date:** 2026-10-15
**Phase:** P07 — Evidence graph and scoring
**Tickets:** P07-01, 02, 03, 05, 15 (PR 1); P07-04, 06, 07, 08, 09, 10, 11, 12, 13, 14 (PR 2)
**Builds on:** ADR-0005 (sandbox), ADR-0014 (interview engine), ADR-0016 (Agent Arena)

## Context

Six phases produced a complete assessment and no way to read it. The rows exist — answers, code, signed
sandbox results, every agent suggestion and decision — and nothing turns them into something a hiring
manager can act on.

The binding rules this phase has to satisfy were set long before it:

- Every conclusion traceable to an immutable artifact hash, test result, rubric anchor and reviewer
  (PRODUCT_MASTER_HANDOFF §16.3)
- Objective tests are deterministic; the subjective rubric is 0..4 with explicit anchors, NOT_ASSESSED and
  uncertainty (§43)
- No score renders without at least one evidence citation; the Facts band cannot be edited or overridden
  (UI_BLUEPRINT §9)
- AI suggests, a human confirms; the AI suggestion alone never changes a candidate's status (D17, D35)
- Uncertainty means NOT_ASSESSED or HUMAN_REVIEW, never a guess (CLAUDE.md rule 7)

## Decision

### 1. Two layers that must never mix

**Facts** are things that happened and can be recomputed: which tests passed, in which signed sandbox run,
against which file hashes; what the candidate approved and rejected; when the window lost focus. A fact has
no opinion in it and no model touched it.

**Judgements** are rubric scores and narrative. They are proposed by a person or by the AI, always carry
citations to facts, and always carry uncertainty.

The separation is enforced in the data, not by convention: facts live in their own append-only table, and a
judgement row cannot exist without at least one citation to a fact. **Nothing a model returns can change a
fact.** This is what "the Facts band cannot be overridden" means in practice.

### 2. The evidence index (P07-01)

One append-only table of evidence items, tenant-scoped with RLS like every other candidate table. Each row
says what kind of evidence it is, which assessment and item it belongs to, where the underlying artifact
lives, and its SHA-256. Evidence is **referenced, never copied**: the index points at the sandbox run, the
interview item, the agent step or the session event that already holds the content.

Hashes exist so a report written today can be checked against the artifacts tomorrow. If an artifact's hash
no longer matches, the report says so rather than quietly rendering stale content.

### 3. Rubrics are versioned and immutable once used (P07-02)

A rubric version pins its competencies, their 0..4 anchors and their weights. An assessment records which
rubric version scored it, and that version can never be edited afterwards — the same reason scenario
versions are locked. Changing anchors means a new version; past results stay comparable.

Competency mapping says which evidence kinds may support which competency, so a score for "SQL correctness"
cannot cite a focus-lost event.

### 4. Deterministic scoring is computed, never proposed (P07-03)

Everything that can be derived arithmetically is: tests passed over tests run, per scenario, from the signed
sandbox result only. The pipeline refuses to score from an unsigned or NOT_ASSESSED run.

A deterministic score is recomputed on demand and must match what was stored. If it does not, that is a bug
worth surfacing, not a value to overwrite.

### 5. Every claim is checked, and uncertainty is said out loud (P07-05)

A judgement that cites nothing is rejected at the boundary — it never reaches storage, and never reaches a
screen. A competency with no admissible evidence is `NOT_ASSESSED`, which is a first-class value and not a
zero: it sorts separately, renders as hatched, and never contributes to an average.

`HUMAN_REVIEW` marks a competency where evidence exists but conflicts.

### 6. Oversight is evidence like anything else (P07-15)

What the candidate approved, rejected and fixed (ADR-0016) becomes evidence items, so a judgement about
their judgement cites the same way everything else does. Approving a planted defective change is a fact
that a reviewer reads — never an automatic mark against anyone (D40).

## Consequences

**Good.** A report can be audited line by line. A model cannot launder an opinion into a fact. NOT_ASSESSED
becomes cheap to say, which is what makes it honest.

**Costs.** More tables and more joins than scoring directly off the session. Every judgement write costs a
citation check. Reports become slower to render than a denormalised blob would be.

**Risks.** (1) Hash checking is only as good as the artifacts kept — and retention is still undecided (D39),
so a purge could orphan evidence a report cites. The report must degrade honestly rather than break.
(2) Competency mapping is a judgement call made once and baked in; getting it wrong is a content problem that
needs expert review before real candidates (CLAUDE.md rule 8).

## Open owner decisions

| # | Question | Default taken here |
|---|---|---|
| D41 | Does a deterministic test score ever contribute directly to a competency score, or only as cited evidence a human weighs? | **Cited evidence only.** A passing test proves the test passed, not that someone is good at SQL |
| D42 | What happens to a report whose evidence has been purged under retention? | Renders with the missing items marked unavailable, never silently omitted. Needs D39 settled |

Neither is assumed settled. No fairness, validity or adverse-impact claim is made anywhere in this phase;
that work requires qualified expert review (CLAUDE.md rule 8) and has not been done.


## What PR 2 added (2026-10-15)

- **P07-04** The model is given a *numbered* list of evidence and cites numbers, so it cannot invent a reference —
  anything outside the list does not resolve. A proposal that ends up citing nothing is downgraded to NOT_ASSESSED
  rather than stored as a confident score.
- **P07-06** Two passes over the same evidence, compared and never merged. A gap of more than one rubric point is
  `HUMAN_REVIEW`; averaging two guesses would manufacture a confidence neither pass had. A smaller gap widens the
  uncertainty instead of disappearing.
- **P07-07** A reviewer's judgement always needs a reason, including when agreeing. "I agree because the tests cover
  the edge case" is reviewable; a bare 3 is not.
- **P07-08** A candidate can say the result is wrong. Nothing is resolved automatically, only one request is open at
  a time, and an appeal cannot be closed without a written reply.
- **P07-09** The report shows every competency, including ones nobody judged, and reports a score that arrived with
  no evidence as a problem rather than rendering it as sound. Evidence that has gone is shown as unavailable, never
  silently dropped (D42).
- **P07-11** The AI suggestion and the human decision are separate columns. A brief with a suggestion and no decision
  means nobody has decided — not that the AI did. Redrafting is refused once a decision is recorded, because it would
  change what that person appeared to have read.
- **P07-13** A blind second opinion sees only its own author's judgement. Showing the first score first is how two
  independent opinions quietly become one.
- **P07-14** Stage 3 asks the candidate about a change they *approved* rather than only code they wrote. The question
  is about what the change does and never hints that anything was wrong with it, so the planted defect stays hidden.

### Still not claimed

No fairness, validity, adverse-impact or calibration claim is made. P07-10 added reproducibility and behaviour tests,
not a validity study: that needs qualified expert review (CLAUDE.md rule 8) and real outcome data, neither of which
exists yet.
