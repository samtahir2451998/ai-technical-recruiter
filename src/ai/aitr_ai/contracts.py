"""P03-01: provider-neutral inference contracts (ADR-0004).

The ASP.NET API talks only to these shapes. Adapters (Ollama, test stub, later a larger model) translate them, so a model
swap never changes callers. Limits are part of the contract: oversized requests are refused, not truncated silently.
"""

from __future__ import annotations

from typing import Any, Literal

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .schema import check_schema

MAX_MESSAGES = 40
MAX_MESSAGE_CHARS = 16_000
MAX_TOTAL_CHARS = 48_000
MAX_OUTPUT_TOKENS = 2_048
MAX_SCHEMA_CHARS = 8_000


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ChatMessage(_Strict):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_CHARS)


class GenerateStructuredRequest(_Strict):
    """Ask the model for a JSON object that matches `json_schema`."""

    task: str = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9][a-z0-9._-]*$",
                      description="What the call is for, e.g. 'interview.follow_up'. Logged; never contains candidate data.")
    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)
    json_schema: dict[str, Any] = Field(description="JSON Schema (type: object) the output must match.")
    max_output_tokens: int = Field(default=512, ge=1, le=MAX_OUTPUT_TOKENS)
    temperature: float = Field(default=0.2, ge=0.0, le=1.0)

    @field_validator("messages")
    @classmethod
    def _total_size(cls, messages: list[ChatMessage]) -> list[ChatMessage]:
        if sum(len(m.content) for m in messages) > MAX_TOTAL_CHARS:
            raise ValueError(f"messages are longer than {MAX_TOTAL_CHARS} characters in total")
        return messages

    @field_validator("json_schema")
    @classmethod
    def _object_schema(cls, schema: dict[str, Any]) -> dict[str, Any]:
        if schema.get("type") != "object":
            raise ValueError("json_schema must describe an object (type: object)")
        if len(str(schema)) > MAX_SCHEMA_CHARS:
            raise ValueError(f"json_schema is larger than {MAX_SCHEMA_CHARS} characters")
        check_schema(schema)  # only the subset the validator fully enforces
        return schema


class ModelRef(_Strict):
    """Which model produced an answer — kept with every AI output as evidence provenance."""

    provider: str
    name: str
    digest: str | None = None


class Usage(_Strict):
    input_tokens: int | None = None
    output_tokens: int | None = None
    latency_ms: int
    #: Time the model spent generating output tokens (Ollama eval_duration), for tokens/second.
    generation_ms: int | None = None


class AdapterAnswer(_Strict):
    """One raw attempt from an adapter, before validation."""

    output: dict[str, Any]
    model: ModelRef
    usage: Usage


Outcome = Literal["ok", "invalid_output", "unavailable"]


class InvocationRecord(_Strict):
    """P03-07 provenance: what produced an AI output. Metadata only — no prompt or output text, ever."""

    invocation_id: str
    created_at: datetime
    task: str
    prompt_id: str | None = None
    prompt_version: int | None = None
    prompt_hash: str | None = None
    #: SHA-256 of the exact messages + schema sent, so the input can be proven later without storing it.
    input_hash: str
    model: ModelRef | None = None
    attempts: int
    outcome: Outcome
    input_tokens: int | None = None
    output_tokens: int | None = None
    latency_ms: int
    #: Why the attempts were refused, as fixed categories only (e.g. "schema", "quote") — never the text itself.
    problem_kinds: list[str] = []


class GenerateStructuredResponse(_Strict):
    output: dict[str, Any]
    invocation: InvocationRecord


class HealthResponse(_Strict):
    status: Literal["ok", "degraded"]
    adapter: str
    model_reachable: bool


class ModelInfo(_Strict):
    model: ModelRef
    license: str | None = None
    context_tokens: int | None = None


class AdapterError(Exception):
    """The model could not produce a usable answer (unreachable, timeout or invalid output). Callers get 502/503, never a guess."""

    def __init__(self, message: str, *, unavailable: bool = False) -> None:
        super().__init__(message)
        self.unavailable = unavailable
