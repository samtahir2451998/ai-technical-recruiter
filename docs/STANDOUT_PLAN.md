# What would make this stand out — proposals, 2026-10-15

**Status:** proposals for the owner. Nothing here is approved or built.
**Written after:** Phase 6 (Agent Arena) was finished and merged.

## The honest starting point

The category is not new. `docs/COMPETITOR_UI_RESEARCH.md` (2026-10-09, public pages only) records six
competitors whose candidates already use an AI agent while coding, and CoderPad already captures the prompts.
The outside review of 2026-10-10 put it plainly: not yet clearly more agentic than HackerRank Chakra or
CodeSignal, with candidate-supervised AI coding as the strongest differentiator (5/5).

Two things were **not observed** at any reviewed vendor: making the candidate approve or reject each change
with the diff in front of them, and deliberately defective AI output. Phase 6 built both.

That lead is thin. Any competitor could add a planted bad suggestion in a few weeks. **The idea is not the
moat — the trap library, the proof, and the evidence trail are.**

## 1. Make them defend what they approved — tickets #156, #157

The hole Phase 6 leaves: approving every suggestion without reading costs nothing until the tests fail.
Stage 3 should ask about the diffs they approved. Someone who read it answers at once; someone who clicked
Approve has nothing to say.

Cheap, because Phase 6 already stores the diff, the decision and the timestamp. **Do this first.**

## 2. A real trap library — the actual moat

One trap exists today (`discount-integer-division`, orders-api-bugfix@2). A library of 30–50, each drawn from
a failure that has really hurt a production system, is content and calibration work — slow, unglamorous, and
exactly why it cannot be copied quickly.

- Group by what they test: money arithmetic, security, performance, concurrency, data loss
- Calibrate: if 95% catch it, it is too easy; if 5% do, it is unfair. Both need measuring, not guessing
- Needs a scenario-authoring workflow, since every new version is immutable once locked
- Needs expert review before any trap is used on a real candidate

**Estimate: not given.** It depends on how many scenarios and how much calibration data; say so rather than
invent a number.

## 3. Evidence that it predicts job performance

`COMPETITOR_UI_RESEARCH.md` records that public validity evidence is rare and mostly Enterprise-only. If, in a
year, we can show that candidates who caught traps were rated higher by their managers at six months, we stop
competing on features.

- Start collecting the data now; it cannot be analysed for a year
- **Must be designed by a qualified expert** — this is regulated employment territory and cannot be improvised
  (CLAUDE.md rule 8). No fairness or validity claim may be made before that review
- Needs pilot customers who agree to share outcomes

## 4. One timeline that replays everything

Competitors have partial playback (HackerRank Chakra, CoderPad, Qualified). Not observed: the conversation,
the code as it was typed, the test runs **and** every agent suggestion with its decision on one scrubber.

Mostly a UI job over data already kept. Demonstrates extremely well: a recruiter drags the slider and watches
the moment the candidate spotted the bad discount fix.

## 5. Publish the method, keep the content (owner decision — has a real downside)

Define the oversight method publicly: the trap format, what is recorded, how it is reported. The library stays
private.

- Upside: becomes something others reference, which is the cheapest answer to having no brand
- Downside: hands competitors the design. The counter is that calibrated traps, not the method, are the moat
- This is a business decision, not an engineering one

## Deliberately not doing

- **Breadth of content and integrations.** That is where competitors are years ahead; fighting there loses
- **Any AI that decides.** "A person always decides" is a selling point in a market growing wary of AI hiring
  (D17, D28). Do not trade it away
- **Face recognition, eye tracking, deepfake detection.** HackerRank already does this. It is an arms race we
  would lose, and candidates dislike it. ADR-0007 rules it out anyway

## The thing that matters more than any of this

A hiring manager still cannot read a finished interview. The assessment runs end to end and the results go
nowhere. **Phases 7 and 8 fix that, and no amount of cleverness matters until they are done.**
