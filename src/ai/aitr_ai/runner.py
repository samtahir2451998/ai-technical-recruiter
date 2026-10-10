"""P03-06 + P03-07: validate every answer, retry a bounded number of times, and record provenance for every call.

If the model still cannot produce a valid answer, the caller gets a clear failure (and should mark the item
NOT_ASSESSED or send it to human review — CLAUDE.md rule 7). Nothing is ever repaired by guessing.
"""

from __future__ import annotations

import hashlib
import json
import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Protocol

from .adapters.base import InferenceAdapter
from .contracts import (AdapterAnswer, AdapterError, ChatMessage, GenerateStructuredRequest, GenerateStructuredResponse,
                        InvocationRecord, Outcome)
from .schema import validate

log = logging.getLogger("aitr_ai.invocations")

MAX_ATTEMPTS = 3  # first try + 2 corrections


@dataclass(frozen=True)
class PromptRef:
    id: str
    version: int
    hash: str


class InvocationSink(Protocol):
    def record(self, invocation: InvocationRecord) -> None: ...


class JsonLinesSink:
    """Appends invocation metadata (never content) to a local JSON-lines file; also logs one line per call."""

    def __init__(self, path: str | None) -> None:
        self._path = Path(path) if path else None
        if self._path:
            self._path.parent.mkdir(parents=True, exist_ok=True)

    def record(self, invocation: InvocationRecord) -> None:
        log.info("invocation id=%s task=%s outcome=%s attempts=%s latency_ms=%s", invocation.invocation_id, invocation.task,
                 invocation.outcome, invocation.attempts, invocation.latency_ms)
        if self._path:
            with self._path.open("a", encoding="utf-8") as f:
                f.write(invocation.model_dump_json() + "\n")


class InvocationFailed(Exception):
    def __init__(self, invocation: InvocationRecord, message: str) -> None:
        super().__init__(message)
        self.invocation = invocation


def problem_kinds(problems: list[str]) -> list[str]:
    """Content-free categories of refusal reasons, safe to log (the reasons themselves can contain candidate words)."""
    def kind(p: str) -> str:
        if p.startswith("$"):
            return "schema"
        if "copied exactly" in p:
            return "quote"
        if " cite" in p:
            return "grounding"
        if "verdicts" in p:
            return "forbidden"
        if "JSON" in p or "json" in p:
            return "not_json"
        return "other"
    return sorted({kind(p) for p in problems})


def input_hash(request: GenerateStructuredRequest) -> str:
    payload = json.dumps({"messages": [m.model_dump() for m in request.messages], "schema": request.json_schema},
                         sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


Check = Callable[[dict[str, Any]], list[str]]
Finalize = Callable[[dict[str, Any]], dict[str, Any]]


async def run_structured(adapter: InferenceAdapter, request: GenerateStructuredRequest, sink: InvocationSink,
                         prompt: PromptRef | None = None, max_attempts: int = MAX_ATTEMPTS,
                         check: Check | None = None, finalize: Finalize | None = None) -> GenerateStructuredResponse:
    """`check` adds code-enforced rules after schema validation (same bounded retry); `finalize` overwrites fields the
    caller controls (e.g. difficulty) so the model's value is never used for them."""
    messages = list(request.messages)
    attempts = 0
    latency = 0
    tokens_in: int | None = None
    tokens_out: int | None = None
    last: AdapterAnswer | None = None
    problems: list[str] = []
    seen: list[str] = []  # every refusal reason across attempts, reduced to categories in the record

    def record(outcome: Outcome) -> InvocationRecord:
        inv = InvocationRecord(
            invocation_id=str(uuid.uuid4()), created_at=datetime.now(timezone.utc), task=request.task,
            prompt_id=prompt.id if prompt else None, prompt_version=prompt.version if prompt else None,
            prompt_hash=prompt.hash if prompt else None, input_hash=input_hash(request),
            model=last.model if last else None, attempts=attempts, outcome=outcome,
            input_tokens=tokens_in, output_tokens=tokens_out, latency_ms=latency,
            problem_kinds=problem_kinds(seen) if outcome != "ok" else [])
        sink.record(inv)
        return inv

    def add(a: int | None, b: int | None) -> int | None:
        return b if a is None else a if b is None else a + b

    while attempts < max_attempts:
        attempts += 1
        try:
            last = await adapter.generate_structured(request.model_copy(update={"messages": messages}))
        except AdapterError as exc:
            if exc.unavailable:
                raise InvocationFailed(record("unavailable"), str(exc)) from exc
            problems = [str(exc)]  # e.g. not JSON: worth one more try
            seen += problems
            messages = messages + [ChatMessage(role="user", content="Your last reply was not a JSON object. Reply only with JSON that matches the schema.")]
            continue
        latency += last.usage.latency_ms
        tokens_in = add(tokens_in, last.usage.input_tokens)
        tokens_out = add(tokens_out, last.usage.output_tokens)
        problems = validate(last.output, request.json_schema)
        if not problems and check is not None:
            problems = check(last.output)
        seen += problems
        if not problems:
            output = finalize(last.output) if finalize is not None else last.output
            return GenerateStructuredResponse(output=output, invocation=record("ok"))
        messages = messages + [
            ChatMessage(role="assistant", content=json.dumps(last.output, ensure_ascii=False)[:4_000]),
            ChatMessage(role="user", content="That answer is not acceptable: " + "; ".join(problems[:10])
                        + ". Reply again with corrected JSON only."),
        ]

    raise InvocationFailed(record("invalid_output"), "the model did not produce a valid answer: " + "; ".join(problems[:5]))
