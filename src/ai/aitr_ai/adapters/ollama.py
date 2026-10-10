"""P03-03: Ollama adapter (development model qwen3.5:4b, Apache-2.0). Talks only to a local Ollama on 127.0.0.1."""

from __future__ import annotations

import json
import time

import httpx

from ..contracts import (AdapterError, GenerateStructuredRequest, AdapterAnswer, HealthResponse, ModelInfo,
                         ModelRef, Usage)


class OllamaAdapter:
    name = "ollama"

    def __init__(self, base_url: str, model: str, *, timeout_s: float = 120.0, license_id: str | None = None,
                 keep_alive: str = "30m", transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._model = model
        #: How long Ollama keeps the model in GPU memory after a call (its default is 5 minutes; a cold load took ~7-15 s).
        self._keep_alive = keep_alive
        self._license = license_id
        self._digest: str | None = None
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _model_digest(self) -> str | None:
        if self._digest is None:
            try:
                tags = (await self._client.get("/api/tags")).json()
                self._digest = next((m.get("digest") for m in tags.get("models", []) if m.get("name") == self._model), None)
            except (httpx.HTTPError, ValueError):
                return None
        return self._digest

    async def generate_structured(self, request: GenerateStructuredRequest) -> AdapterAnswer:
        body = {
            "model": self._model,
            "messages": [m.model_dump() for m in request.messages],
            "format": request.json_schema,  # Ollama constrains decoding to this JSON schema
            "stream": False,
            "think": False,
            "keep_alive": self._keep_alive,
            "options": {"temperature": request.temperature, "num_predict": request.max_output_tokens},
        }
        started = time.perf_counter()
        try:
            response = await self._client.post("/api/chat", json=body)
        except httpx.TimeoutException as exc:
            raise AdapterError("the model did not answer in time", unavailable=True) from exc
        except httpx.HTTPError as exc:
            raise AdapterError("the model service is unreachable", unavailable=True) from exc
        latency_ms = int((time.perf_counter() - started) * 1000)
        if response.status_code != 200:
            raise AdapterError(f"the model service answered {response.status_code}", unavailable=response.status_code >= 500)

        data = response.json()
        try:
            output = json.loads(data["message"]["content"])
        except (KeyError, TypeError, json.JSONDecodeError) as exc:
            raise AdapterError("the model did not return valid JSON") from exc
        if not isinstance(output, dict):
            raise AdapterError("the model did not return a JSON object")

        return AdapterAnswer(
            output=output,
            model=ModelRef(provider=self.name, name=self._model, digest=await self._model_digest()),
            usage=Usage(input_tokens=data.get("prompt_eval_count"), output_tokens=data.get("eval_count"), latency_ms=latency_ms,
                        generation_ms=data["eval_duration"] // 1_000_000 if isinstance(data.get("eval_duration"), int) else None),
        )

    async def warm_up(self) -> bool:
        try:
            # A generate call without a prompt only loads the model (documented Ollama behaviour).
            response = await self._client.post("/api/generate", json={"model": self._model, "keep_alive": self._keep_alive})
            return response.status_code == 200
        except httpx.HTTPError:
            return False

    async def health(self) -> HealthResponse:
        try:
            reachable = (await self._client.get("/api/version", timeout=3.0)).status_code == 200
        except httpx.HTTPError:
            reachable = False
        return HealthResponse(status="ok" if reachable else "degraded", adapter=self.name, model_reachable=reachable)

    async def model_info(self) -> ModelInfo:
        context: int | None = None
        try:
            details = (await self._client.post("/api/show", json={"model": self._model})).json()
            context = next((v for k, v in details.get("model_info", {}).items() if k.endswith(".context_length")), None)
        except (httpx.HTTPError, ValueError):
            pass
        return ModelInfo(model=ModelRef(provider=self.name, name=self._model, digest=await self._model_digest()),
                         license=self._license, context_tokens=context)
