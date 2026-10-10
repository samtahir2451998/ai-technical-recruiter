"""P03-01..04: contract, service security and both adapters. Deterministic: no GPU, no network, no real model."""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from aitr_ai.adapters.ollama import OllamaAdapter
from aitr_ai.adapters.stub import StubAdapter
from aitr_ai.app import create_app
from aitr_ai.config import Settings
from aitr_ai.contracts import AdapterError, GenerateStructuredRequest

KEY = "k" * 40
SCHEMA = {
    "type": "object",
    "properties": {"question": {"type": "string", "minLength": 5}, "difficulty": {"enum": ["easy", "medium", "hard"]},
                   "cites_lines": {"type": "array", "items": {"type": "integer"}, "minItems": 1}},
    "required": ["question", "difficulty", "cites_lines"],
}
REQUEST = {"task": "interview.follow_up", "messages": [{"role": "user", "content": "Ask about lines 20-35."}], "json_schema": SCHEMA}


def client(adapter=None) -> TestClient:
    return TestClient(create_app(Settings(api_key=KEY, adapter="stub"), adapter=adapter or StubAdapter()))


def test_every_endpoint_needs_the_service_key():
    with client() as c:
        for method, path in [("GET", "/health"), ("GET", "/v1/model"), ("POST", "/v1/generate-structured")]:
            assert c.request(method, path, json=REQUEST).status_code == 401
            assert c.request(method, path, json=REQUEST, headers={"X-AITR-AI-Key": "wrong" * 10}).status_code == 401
        assert c.get("/openapi.json").status_code == 404  # API docs are off unless explicitly enabled


def test_stub_returns_an_answer_that_matches_the_schema():
    with client() as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers={"X-AITR-AI-Key": KEY})
    assert r.status_code == 200
    body = r.json()
    assert body["invocation"]["model"]["provider"] == "stub"
    out = body["output"]
    assert set(out) == {"question", "difficulty", "cites_lines"}
    assert len(out["question"]) >= 5 and out["difficulty"] == "easy" and len(out["cites_lines"]) == 1


@pytest.mark.parametrize("change", [
    {"json_schema": {"type": "string"}},                                   # output must be an object
    {"messages": [{"role": "user", "content": "x" * 16_001}]},            # one message too long
    {"messages": [{"role": "user", "content": "x" * 15_000}] * 4},        # all messages too long
    {"max_output_tokens": 100_000},                                        # output budget capped
    {"task": "Has Spaces"},                                                # task names are simple ids
    {"tool": "shell"},                                                     # unknown fields refused
])
def test_bad_or_oversized_requests_are_refused(change):
    with client() as c:
        r = c.post("/v1/generate-structured", json={**REQUEST, **change}, headers={"X-AITR-AI-Key": KEY})
    assert r.status_code == 422


def test_service_will_not_start_without_a_strong_key(monkeypatch):
    monkeypatch.setenv("AITR_AI_KEY", "short")
    with pytest.raises(RuntimeError):
        Settings.from_env()


def fake_ollama(chat_reply: dict | None = None, *, fail: Exception | None = None, seen: list | None = None):
    def handler(request: httpx.Request) -> httpx.Response:
        if fail is not None:
            raise fail
        if request.url.path == "/api/chat":
            if seen is not None:
                seen.append(json.loads(request.content))
            return httpx.Response(200, json=chat_reply)
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": "qwen3.5:4b", "digest": "d8b0f5e9760c"}]})
        if request.url.path == "/api/version":
            return httpx.Response(200, json={"version": "0.40.2"})
        return httpx.Response(404)
    return httpx.MockTransport(handler)


def test_ollama_adapter_sends_the_schema_and_records_model_provenance():
    seen: list = []
    reply = {"message": {"role": "assistant", "content": json.dumps({"question": "Why lines 20-35?", "difficulty": "medium", "cites_lines": [20]})},
             "prompt_eval_count": 41, "eval_count": 17, "done": True}
    adapter = OllamaAdapter("http://127.0.0.1:11434", "qwen3.5:4b", license_id="Apache-2.0", transport=fake_ollama(reply, seen=seen))
    with client(adapter) as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers={"X-AITR-AI-Key": KEY})
    assert r.status_code == 200
    sent = seen[0]
    assert sent["format"] == SCHEMA and sent["stream"] is False and sent["options"]["num_predict"] == 512
    body = r.json()
    assert body["output"]["difficulty"] == "medium"
    inv = body["invocation"]
    assert inv["model"] == {"provider": "ollama", "name": "qwen3.5:4b", "digest": "d8b0f5e9760c"}
    assert (inv["input_tokens"], inv["output_tokens"], inv["attempts"], inv["outcome"]) == (41, 17, 1, "ok")


@pytest.mark.parametrize("reply, fail, expected", [
    ({"message": {"content": "not json"}}, None, 502),                    # model talked instead of answering in JSON
    ({"message": {"content": "[1, 2]"}}, None, 502),                      # JSON, but not an object
    (None, httpx.ConnectError("refused"), 503),                           # Ollama not running
    (None, httpx.ReadTimeout("slow"), 503),                               # model too slow
])
def test_ollama_failures_become_clear_errors_never_guesses(reply, fail, expected):
    adapter = OllamaAdapter("http://127.0.0.1:11434", "qwen3.5:4b", transport=fake_ollama(reply, fail=fail))
    with client(adapter) as c:
        r = c.post("/v1/generate-structured", json=REQUEST, headers={"X-AITR-AI-Key": KEY})
    assert r.status_code == expected


def test_both_adapters_honour_the_same_contract():
    request = GenerateStructuredRequest.model_validate(REQUEST)
    reply = {"message": {"content": json.dumps({"question": "Explain it.", "difficulty": "hard", "cites_lines": [1]})}}
    for adapter in (StubAdapter(), OllamaAdapter("http://x", "qwen3.5:4b", transport=fake_ollama(reply))):
        result = asyncio.run(adapter.generate_structured(request))
        assert set(result.output) == {"question", "difficulty", "cites_lines"}
        assert result.model.provider == adapter.name
        assert asyncio.run(adapter.health()).model_reachable is True


def test_adapter_error_marks_outages():
    assert AdapterError("x", unavailable=True).unavailable and not AdapterError("y").unavailable


def test_warm_up_needs_the_key_and_loads_the_model_with_keep_alive():
    seen: list = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.url.path, json.loads(request.content) if request.content else None))
        return httpx.Response(200, json={"done": True})

    adapter = OllamaAdapter("http://127.0.0.1:11434", "qwen3.5:4b", keep_alive="30m", transport=httpx.MockTransport(handler))
    with client(adapter) as c:
        assert c.post("/v1/warmup").status_code == 401
        assert c.post("/v1/warmup", headers={"X-AITR-AI-Key": KEY}).json() == {"ready": True}
    assert seen == [("/api/generate", {"model": "qwen3.5:4b", "keep_alive": "30m"})]
