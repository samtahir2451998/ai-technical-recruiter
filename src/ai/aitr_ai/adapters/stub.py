"""P03-04: deterministic stand-in model for CI and tests (no GPU, no network).

Builds the smallest object that matches the requested schema, so callers can exercise the full contract.
It never pretends to be a real model: provider is "stub" and every answer is clearly synthetic.
"""

from __future__ import annotations

from typing import Any

from ..contracts import GenerateStructuredRequest, AdapterAnswer, HealthResponse, ModelInfo, ModelRef, Usage


def _example(schema: dict[str, Any]) -> Any:
    if "enum" in schema:
        return schema["enum"][0]
    if "const" in schema:
        return schema["const"]
    kind = schema.get("type")
    if isinstance(kind, list):
        kind = next((k for k in kind if k != "null"), "null")
    if kind == "object":
        props = schema.get("properties", {})
        required = schema.get("required", list(props))
        return {k: _example(props[k]) for k in required if k in props}
    if kind == "array":
        return [_example(schema["items"])] * schema.get("minItems", 0) if "items" in schema else []
    if kind == "integer":
        return int(schema.get("minimum", 0))
    if kind == "number":
        return float(schema.get("minimum", 0))
    if kind == "boolean":
        return False
    if kind == "string":
        return "stub" * max(1, -(-schema.get("minLength", 0) // 4))
    return None


class StubAdapter:
    name = "stub"
    MODEL = ModelRef(provider="stub", name="deterministic-stub", digest=None)

    async def aclose(self) -> None:
        return None

    async def generate_structured(self, request: GenerateStructuredRequest) -> AdapterAnswer:
        return AdapterAnswer(output=_example(request.json_schema), model=self.MODEL,
                                          usage=Usage(input_tokens=0, output_tokens=0, latency_ms=0))

    async def health(self) -> HealthResponse:
        return HealthResponse(status="ok", adapter=self.name, model_reachable=True)

    async def warm_up(self) -> bool:
        return True

    async def model_info(self) -> ModelInfo:
        return ModelInfo(model=self.MODEL, license=None, context_tokens=None)
