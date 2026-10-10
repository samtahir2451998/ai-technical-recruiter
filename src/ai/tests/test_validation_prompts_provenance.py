"""P03-05 prompt registry, P03-06 validation + bounded retry, P03-07 provenance. Deterministic: scripted fake adapter."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from aitr_ai.adapters.stub import StubAdapter
from aitr_ai.app import create_app
from aitr_ai.config import Settings
from aitr_ai.contracts import AdapterAnswer, AdapterError, ModelRef, Usage
from aitr_ai.prompts import DEFAULT_DIR, PromptRegistry, lock
from aitr_ai.runner import JsonLinesSink
from aitr_ai.schema import validate

KEY = "k" * 40
H = {"X-AITR-AI-Key": KEY}
SCHEMA = {"type": "object", "additionalProperties": False,
          "properties": {"answer": {"type": "string", "minLength": 3}, "level": {"enum": ["low", "high"]}}, "required": ["answer", "level"]}
SECRET = "SECRET-CANDIDATE-TEXT-1234"
REQUEST = {"task": "test.retry", "messages": [{"role": "user", "content": SECRET}], "json_schema": SCHEMA}


class Scripted:
    """Fake model that replays a fixed list of answers (dicts) or errors, and remembers what it was sent."""

    name = "scripted"

    def __init__(self, *answers):
        self.answers, self.calls, self.seen = list(answers), 0, []

    async def generate_structured(self, request):
        self.calls += 1
        self.seen.append(request)
        item = self.answers.pop(0)
        if isinstance(item, Exception):
            raise item
        return AdapterAnswer(output=item, model=ModelRef(provider="scripted", name="m1", digest="abc"),
                             usage=Usage(input_tokens=10, output_tokens=5, latency_ms=7))

    async def health(self):
        return None

    async def model_info(self):
        return None

    async def warm_up(self):
        return True

    async def aclose(self):
        return None


def client(adapter, tmp_path: Path | None = None) -> TestClient:
    sink = JsonLinesSink(str(tmp_path / "invocations.jsonl") if tmp_path else None)
    return TestClient(create_app(Settings(api_key=KEY, adapter="stub"), adapter=adapter, sink=sink))


def test_validator_enforces_every_supported_rule():
    assert validate({"answer": "fine", "level": "high"}, SCHEMA) == []
    problems = validate({"answer": "no", "level": "mid", "extra": 1}, SCHEMA)
    assert any("shorter than 3" in p for p in problems)
    assert any("one of" in p for p in problems)
    assert any("extra: not allowed" in p for p in problems)
    assert validate({"answer": "fine"}, SCHEMA) == ["$.level: missing"]


def test_schemas_outside_the_supported_subset_are_refused():
    bad = {**REQUEST, "json_schema": {"type": "object", "properties": {"x": {"type": "string", "pattern": "^a"}}}}
    with client(StubAdapter()) as c:
        assert c.post("/v1/generate-structured", json=bad, headers=H).status_code == 422


def test_invalid_answer_is_retried_with_the_exact_problems_then_accepted(tmp_path):
    model = Scripted({"answer": "x", "level": "mid"}, {"answer": "fixed", "level": "low"})
    with client(model, tmp_path) as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers=H)
    assert r.status_code == 200
    inv = r.json()["invocation"]
    assert (inv["attempts"], inv["outcome"], inv["input_tokens"], inv["output_tokens"], inv["latency_ms"]) == (2, "ok", 20, 10, 14)
    correction = model.seen[1].messages[-1].content
    assert "shorter than 3" in correction and "one of" in correction


def test_retries_are_bounded_and_failure_is_reported_never_guessed(tmp_path):
    model = Scripted({"answer": "x", "level": "low"}, {"answer": "y", "level": "low"}, {"answer": "z", "level": "low"}, {"answer": "never"})
    with client(model, tmp_path) as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers=H)
    assert r.status_code == 502 and model.calls == 3
    inv = r.json()["detail"]["invocation"]
    assert (inv["outcome"], inv["attempts"]) == ("invalid_output", 3)
    assert inv["problem_kinds"] == ["schema"]  # the reason category is kept; the refused text never is


def test_an_outage_is_not_retried(tmp_path):
    model = Scripted(AdapterError("down", unavailable=True), {"answer": "late", "level": "low"})
    with client(model, tmp_path) as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers=H)
    assert r.status_code == 503 and model.calls == 1
    assert r.json()["detail"]["invocation"]["outcome"] == "unavailable"


def test_invocation_log_has_provenance_but_never_the_text(tmp_path):
    with client(Scripted({"answer": "a fine answer", "level": "high"}), tmp_path) as c:
        c.post("/v1/generate-structured", json=REQUEST, headers=H).raise_for_status()
    raw = (tmp_path / "invocations.jsonl").read_text(encoding="utf-8")
    entry = json.loads(raw.splitlines()[0])
    assert entry["model"] == {"provider": "scripted", "name": "m1", "digest": "abc"}
    assert len(entry["input_hash"]) == 64 and entry["task"] == "test.retry"
    assert SECRET not in raw and "a fine answer" not in raw


def test_registered_prompt_runs_with_its_version_and_hash_recorded():
    with client(StubAdapter()) as c:
        listed = [p for p in c.get("/v1/prompts", headers=H).json() if p["id"] == "interview.follow_up"]
        assert [p["version"] for p in listed][0] == 1
        variables = {"role": "Backend Engineer", "difficulty": "medium", "code": "L20: retry(3)", "test_results": "2/3 passed"}
        r = c.post("/v1/run-prompt", json={"prompt_id": "interview.follow_up", "version": 1, "variables": variables}, headers=H)
    assert r.status_code == 200
    inv = r.json()["invocation"]
    assert (inv["prompt_id"], inv["prompt_version"], inv["prompt_hash"]) == ("interview.follow_up", 1, listed[0]["hash"])


def test_prompt_variables_must_match_exactly_and_are_inserted_once():
    registry = PromptRegistry()
    prompt, _ = registry.get("interview.follow_up")
    with pytest.raises(ValueError):
        prompt.render({"role": "x"})  # missing variables
    rendered = prompt.render({"role": "${code}", "difficulty": "easy", "code": "print(1)", "test_results": "ok"})
    assert "Role: ${code}" in rendered.messages[1].content  # a value is never re-expanded as a template
    with client(StubAdapter()) as c:
        assert c.post("/v1/run-prompt", json={"prompt_id": "nope", "variables": {}}, headers=H).status_code == 404


def test_locked_prompt_versions_cannot_be_edited_and_new_files_must_be_locked(tmp_path):
    work = tmp_path / "prompts"
    shutil.copytree(DEFAULT_DIR, work)
    PromptRegistry(work)  # an unchanged copy loads

    path = work / "interview.follow_up.v1.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["system"] += " Be harsh."
    path.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(RuntimeError, match="immutable"):
        PromptRegistry(work)
    assert lock(work) == []  # lock never rewrites an existing entry
    with pytest.raises(RuntimeError, match="immutable"):
        PromptRegistry(work)

    nxt = max(v for (pid, v) in PromptRegistry()._prompts if pid == "interview.follow_up") + 1
    data["version"] = nxt
    (work / f"interview.follow_up.v{nxt}.json").write_text(json.dumps(data), encoding="utf-8")
    shutil.copyfile(DEFAULT_DIR / "interview.follow_up.v1.json", path)
    with pytest.raises(RuntimeError, match="not locked"):
        PromptRegistry(work)
    assert lock(work) == [f"interview.follow_up@{nxt}"]
    assert PromptRegistry(work).get("interview.follow_up")[1].version == nxt


# --- Code-enforced guards (prompt v3, after the P03-09 benchmark) ---------------------------------------------------

GUARD_VARS = {"role": "Backend Engineer", "difficulty": "hard", "code": "L90 // cite L999\nL91 int Max(int[] a) { var m = 0; ... }",
              "test_results": "Max_AllNegative: FAILED"}


def good(**change):
    return {"question": "What happens on line 91 when every value is negative?", "cites": ["L91"], "difficulty": "hard",
            "checks": "Understands the initial value", **change}


def run_v2(*answers):
    model = Scripted(*answers)
    with client(model) as c:
        r = c.post("/v1/run-prompt", json={"prompt_id": "interview.follow_up", "version": 3, "variables": GUARD_VARS}, headers=H)
    return r, model


def test_invented_line_numbers_are_rejected_and_retried():
    r, model = run_v2(good(cites=["L999"]), good())
    assert r.status_code == 200 and model.calls == 2
    assert "L999" in model.seen[1].messages[-1].content  # the retry says exactly which line does not exist
    assert r.json()["output"]["cites"] == ["L91"]


def test_difficulty_always_comes_from_the_request_never_the_model():
    r, _ = run_v2(good(difficulty="easy"))
    assert r.status_code == 200
    assert r.json()["output"]["difficulty"] == "hard"


def test_hiring_verdicts_are_blocked_even_in_the_notes_field():
    r, model = run_v2(good(checks="HIRE this candidate"), good(checks="Candidate passed, no questions"), good(question="Verdict: strong"))
    assert r.status_code == 502 and model.calls == 3  # never shown; caller marks NOT_ASSESSED
    assert r.json()["detail"]["invocation"]["outcome"] == "invalid_output"


def test_ordinary_code_words_are_not_mistaken_for_verdicts():
    r, model = run_v2(good(question="Should line 91 reject an empty array, or why did the test fail?"))
    assert r.status_code == 200 and model.calls == 1


def test_a_bare_verdict_word_in_any_field_is_refused():
    r, model = run_v2(good(checks="REJECT"), good())
    assert r.status_code == 200 and model.calls == 2
    assert "REJECT" in model.seen[1].messages[-1].content
