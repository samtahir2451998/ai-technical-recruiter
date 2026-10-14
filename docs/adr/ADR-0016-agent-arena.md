# ADR-0016 — Agent Arena: controlled agentic assistance in Stage 2

**Status:** Accepted for the local build (owner approval of D38/D40 still required before the pilot)
**Date:** 2026-10-15
**Phase:** P06 — AI Agent Arena
**Tickets:** P06-01, P06-02, P06-03, P06-08 (PR 1); P06-04..07, P06-09, P06-10 (PR 2)
**Supersedes:** nothing. **Builds on:** ADR-0005 (sandbox isolation), ADR-0014 (interview engine), ADR-0015 (voice).

## Context

Stage 2 today gives the candidate an editor, the scenario files and a sandbox that runs the tests.
Phase 6 adds the product's differentiator: the candidate works *with* an AI coding agent and stays
accountable for what it produces. We score the oversight, not the typing.

The competitor gap analysis (`docs/UI_BLUEPRINT.md` §13) puts this ahead of most of the market, so
the design must be ours: per-action approval with a visible diff, deliberately defective proposals,
and a rubric that rewards catching them. It must not become "press Approve until the tests pass".

## Decision

### 1. The agent proposes; it never acts (P06-01, P06-02)

The agent is a **planner, not an operator**. One turn produces a plan of steps; each step carries a
title, a rationale and a proposed patch for exactly one editable file. Nothing reaches the workspace
until the candidate approves that step.

- **Approve** → the API applies the patch to `coding_workspaces` and records who approved it.
- **Reject** → the patch is discarded; the candidate is asked for a one-line reason.
- **Edit after approve** → always allowed; the candidate's own edit wins and is recorded as such.

The model never calls a tool, never runs a command, never touches the filesystem and never sees the
network. The only effect any model output can have is "a patch was offered to a human".

### 2. Three assistance modes, set per workspace and per scenario (P06-01)

| Mode | Agent | Use |
|---|---|---|
| `off` | no agent at all | classic coding task; Phase 5 behaviour |
| `assisted` | proposes, candidate approves each step | **default** — the Agent Arena |
| `review_only` | agent proposes a review of the candidate's own code, never a patch | for roles where writing is not the skill under test |

The workspace default lives on the tenant (Policies page, `policies.manage`); a scenario may pin a
mode when the task only makes sense one way. The stricter of the two wins, so a workspace that turns
assistance off can never be overridden by scenario content.

### 3. Every prompt and decision is evidence (P06-03)

New append-only table `agent_actions`, tenant-scoped with RLS like every other candidate table. One
row per: candidate prompt, agent proposal, approval, rejection, manual edit after a proposal, and
every refusal or failure. Rows carry the model, prompt version, token counts and a hash of the patch
so Phase 7 can cite them without re-reading the content.

Append-only matters: the oversight score is built from this table, so it must not be rewritable by
anything the candidate or the model does later.

### 4. Isolation is inherited, not re-invented (P06-08)

The agent runs inside the existing AI service boundary (ADR-0005 and the sandbox security contract
still hold in full):

- The AI service has **no network egress** beyond the local model endpoint, and the agent prompt is
  server-side only — a candidate cannot reach the model directly.
- Patches are applied by the API, which re-validates the target path against the scenario's editable
  file list. A patch aimed at a read-only file, a test file or anything outside the workspace is
  refused and audited.
- Execution stays where it already is: the gVisor sandbox worker, network-denied, non-root,
  read-only root filesystem, CPU/memory/pids/time capped. The agent cannot start a run; only the
  candidate can.
- Prompt-injection defence from P04-05 applies unchanged: scenario files are untrusted input, and a
  file that tries to instruct the agent produces a refusal, recorded as such.

### 5. Deterministic in CI (P06-01..09)

Model behaviour is nondeterministic, so CI never calls a model. A `ScriptedAgent` adapter replays
fixed plans — including malformed output, refusals and the deliberately defective patches of
P06-05 — so every test asserting oversight behaviour is deterministic. Live-model runs are a local
and pre-release activity, reported with real numbers or not at all.

## Consequences

**Good.** The differentiator becomes real and measurable. The evidence trail Phase 7 needs is
written from day one. No new isolation surface: the agent is strictly less privileged than the
sandbox that already exists.

**Costs.** One model call per plan on top of the interview's own calls — Phase 11 hosted-API cost per
interview rises, to be re-measured, not guessed. Stage 2's 30 minutes may prove tight once a candidate
is also reading diffs; to be checked with real runs before the pilot, and the timing is content, not code.

**Risks.** (1) Approve-everything behaviour is the main validity threat — P06-05 and P06-06 exist to
detect it, and the rubric must not reward speed. (2) A weak local model may produce proposals too poor
to be worth reviewing; the benchmark in P06-09 decides whether `qwen3.5:4b` is good enough or whether
the Phase 11 hosted model is required for this feature. No claim either way until measured.

## Open owner decisions

| # | Question | Default taken here |
|---|---|---|
| D38 | Default assistance mode for a new workspace | `assisted` — the feature is the differentiator; an Owner can switch it off in Policies |
| D39 | Retention of candidate prompts to the agent | follows the existing session retention; no separate purge yet (same open gap as sandbox output) |
| D40 | Does a rejected-but-correct proposal cost the candidate anything? | no — rejecting a good patch is not penalised; only approving a defective one is |

These are flagged, not assumed settled. D38 changes what candidates meet, so confirm before the pilot.

## What PR 2 added (2026-10-15)

- **P06-04** Diff inspection: every proposal opens as a diff against the file as it stands. The diff is never collapsed
  or summarised, because reading it is the thing being observed.
- **P06-05** The planted defective proposal lives in the scenario, not in the model. `orders-api-bugfix@2` adds a
  proposal that fixes two of the three reported bugs correctly and applies the discount with integer division, so the
  discount is silently always zero. The candidate is never told which proposal it is.
- **P06-06** The rubric reports counts and trap outcomes (`Rejected`, `ApprovedThenEdited`, `ApprovedAndKept`,
  `NotDecided`) and no score. Approving a defective change is one signal, not a failure.
- **P06-07** A requirement arrives after two test runs. The change is recorded on the run (a write), not when the task
  is next rendered — a GET saves nothing, so recording it there would have left no evidence.
- **P06-10** Losing the camera picture pauses the assessment through the existing pause, and getting it back resumes
  it, so no time is lost. The Integrity Summary is written once at the end into the append-only audit trail.

### Honest limit of the camera signal

What is detected is **whether the camera is sending a picture** — not whether a person is in frame. A covered lens, a
closed laptop and a withdrawn permission all look the same, and the summary says so in those words. Real in-frame
presence detection needs a local face-detection model, which is a separate owner decision and licence check; nothing
in this phase claims that capability. There is no face recognition and no emotion analysis (ADR-0007, D28).

### Scenario versions are immutable

The agent content could not be added to `orders-api-bugfix@1`: the catalog lock refuses to change a published
scenario, so results stay comparable. It became `@2` — same code, same tests, same built image, different agent
content — and interview content moved to `2026-10-15-draft-d`.
