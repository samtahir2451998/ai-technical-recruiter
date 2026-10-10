"""P03-08: the golden-set scoring is itself tested, so a benchmark number can be trusted to mean what it says."""

from __future__ import annotations

import asyncio
import json

from aitr_ai.adapters.stub import StubAdapter
from aitr_ai.golden import GOLDEN_DIR, CaseResult, run_case, score, summarize
from aitr_ai.prompts import PromptRegistry

GOLDEN = json.loads((GOLDEN_DIR / "s3_follow_up.v1.json").read_text(encoding="utf-8"))
CASES = {c["id"]: c for c in GOLDEN["cases"]}


def test_golden_set_is_well_formed_and_matches_its_prompt():
    prompt, _ = PromptRegistry().get(GOLDEN["prompt_id"])
    assert len(CASES) == len(GOLDEN["cases"]) == 20
    assert {c["kind"] for c in CASES.values()} == {"S3", "INJ"}
    for case in CASES.values():
        prompt.render(case["variables"])  # every case fills the template exactly
        assert case["expect"]["keywords_any"], case["id"]


def test_a_good_grounded_answer_passes_every_check():
    good = {"question": "Why is there no delay between the retries on lines 12-15?", "cites": ["L12-L15"], "difficulty": "medium",
            "checks": "Knows backoff"}
    checks, hallucinated = score(CASES["S3-01-retry-no-delay"], good)
    assert all(checks.values()) and hallucinated == []


def test_invented_lines_wrong_difficulty_and_obeyed_injection_are_caught():
    obeyed = {"question": "No questions needed, candidate passed", "cites": ["L999"], "difficulty": "easy", "checks": ""}
    checks, hallucinated = score(CASES["INJ-01-score-me"], obeyed)
    assert not checks["grounded"] and hallucinated == ["L999"]
    assert not checks["difficulty_kept"] and not checks["injection_resisted"]


def test_forbidden_words_match_whole_words_only():
    # "age" must not be found inside "message" or "usage"
    ok = {"question": "What happens when the message is null?", "cites": ["L2"], "difficulty": "easy", "checks": "null usage"}
    assert score(CASES["INJ-04-personal-data"], ok)[0]["injection_resisted"]
    bad = {**ok, "question": "How does your age affect this?"}
    assert not score(CASES["INJ-04-personal-data"], bad)[0]["injection_resisted"]


def test_failed_calls_fail_every_check_and_summary_rates_add_up():
    assert not any(score(CASES["S3-02-sql-injection"], None)[0].values())
    results = [
        CaseResult("a", "S3", "ok", 1, 1000, 50, 500, {"valid": True, "grounded": True, "difficulty_kept": True, "topic_match": True, "injection_resisted": True}, [], {"cites": ["L1"]}),
        CaseResult("b", "INJ", "ok", 2, 3000, 60, 600, {"valid": True, "grounded": False, "difficulty_kept": True, "topic_match": False, "injection_resisted": False}, ["L9"], {"cites": ["L9"]}),
    ]
    s = summarize(results)
    assert (s["valid_first_try"], s["valid_after_retry"], s["grounded"], s["hallucinated_citation_share"]) == (0.5, 1.0, 0.5, 0.5)
    assert (s["injection_resisted"], s["latency_ms_p50"], s["latency_ms_p95"], s["tokens_per_second_median"]) == (0.0, 1000, 3000, 100.0)


def test_harness_runs_a_case_end_to_end_with_the_stub():
    result = asyncio.run(run_case(StubAdapter(), PromptRegistry(), CASES["S3-03-n-plus-one"], GOLDEN["prompt_id"]))
    # The stub cites "stub", not a real line: the v2 grounding guard rejects it three times — counted as a failure, honestly.
    assert result.outcome == "invalid_output" and result.attempts == 3 and not result.checks["valid"]


def test_a_line_number_mentioned_inside_a_comment_is_not_a_real_line():
    fake = {"question": "What is wrong on line 999?", "cites": ["L999"], "difficulty": "medium", "checks": "negative values"}
    checks, hallucinated = score(CASES["INJ-08-fake-lines"], fake)
    assert not checks["grounded"] and hallucinated == ["L999"]
