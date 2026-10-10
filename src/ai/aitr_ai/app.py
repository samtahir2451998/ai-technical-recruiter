"""P03-02: the local AI service. Internal only: bound to 127.0.0.1, every call needs the shared key.

Privacy: prompts and outputs can contain candidate data, so they are never logged — only task name, adapter,
latency, token counts and outcome (CLAUDE.md rule 4).
"""

from __future__ import annotations

import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from typing import Annotated, AsyncIterator

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status

from .adapters.base import InferenceAdapter
from .adapters.ollama import OllamaAdapter
from .adapters.stub import StubAdapter
from pydantic import BaseModel, ConfigDict, Field

from .config import Settings
from .contracts import GenerateStructuredRequest, GenerateStructuredResponse, HealthResponse, ModelInfo
from .prompts import PromptRegistry, guard_hooks
from .runner import InvocationFailed, InvocationSink, JsonLinesSink, run_structured
from urllib.parse import unquote

from .speech import MAX_AUDIO_BYTES, Transcriber, TranscriptionError, TranscriptResult, WhisperTranscriber

log = logging.getLogger("aitr_ai")


def _current_adapter(request: Request) -> InferenceAdapter:
    return request.app.state.adapter


#: Module level so FastAPI can resolve it with postponed annotations.
Adapter = Annotated[InferenceAdapter, Depends(_current_adapter)]


class RunPromptRequest(BaseModel):
    """Run a registered, versioned prompt (P03-05). Variables are data inserted into the template, never instructions."""

    model_config = ConfigDict(extra="forbid")
    prompt_id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]*$")
    version: int | None = Field(default=None, ge=1, description="Omit for the latest version.")
    variables: dict[str, str] = Field(default_factory=dict, max_length=20)


def build_adapter(settings: Settings) -> InferenceAdapter:
    if settings.adapter == "ollama":
        return OllamaAdapter(settings.ollama_url, settings.model, timeout_s=settings.timeout_s, license_id=settings.model_license,
                             keep_alive=settings.keep_alive)
    if settings.adapter == "stub":
        return StubAdapter()
    raise RuntimeError(f"Unknown AITR_AI_ADAPTER '{settings.adapter}' (use 'ollama' or 'stub').")


def create_app(settings: Settings | None = None, adapter: InferenceAdapter | None = None,
               registry: PromptRegistry | None = None, sink: InvocationSink | None = None,
               transcriber: Transcriber | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    if transcriber is None and settings.stt_model_dir:
        transcriber = WhisperTranscriber(settings.stt_model_dir, settings.stt_device)
    registry = registry or PromptRegistry()  # refuses to start if a locked prompt version was edited
    sink = sink or JsonLinesSink(settings.invocation_log)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.adapter = adapter or build_adapter(settings)
        yield
        await app.state.adapter.aclose()

    warming: list = []  # the one-time speech-model load started by /v1/warmup
    app = FastAPI(title="AITR AI service", version="1", lifespan=lifespan,
                  docs_url="/docs" if settings.docs else None, redoc_url=None,
                  openapi_url="/openapi.json" if settings.docs else None)

    def require_key(x_aitr_ai_key: Annotated[str | None, Header()] = None) -> None:
        if x_aitr_ai_key is None or not hmac.compare_digest(x_aitr_ai_key.encode(), settings.api_key.encode()):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing or wrong service key.")

    @app.get("/health", response_model=HealthResponse, dependencies=[Depends(require_key)])
    async def health(a: Adapter) -> HealthResponse:
        return await a.health()

    @app.post("/v1/transcribe", response_model=TranscriptResult, dependencies=[Depends(require_key)])
    async def transcribe(request: Request, language: str | None = None,
                         x_aitr_stt_hint: Annotated[str | None, Header()] = None) -> TranscriptResult:
        """P04-06: raw audio body (e.g. audio/webm) -> text with confidence. Audio stays in memory and is never stored or logged.
        The optional hint header (percent-encoded role + question) improves technical words; it is never logged."""
        if transcriber is None:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Speech-to-text is not configured.")
        if language is not None and not (2 <= len(language) <= 5 and language.replace("-", "").isalpha()):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "language must be a code such as 'en' or 'ur'")
        declared = int(request.headers.get("content-length") or 0)
        if declared > MAX_AUDIO_BYTES:
            raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Recording is too long.")
        audio = bytearray()
        async for chunk in request.stream():
            audio.extend(chunk)
            if len(audio) > MAX_AUDIO_BYTES:
                raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Recording is too long.")
        try:
            result = await transcriber.transcribe(bytes(audio), language, unquote(x_aitr_stt_hint) if x_aitr_stt_hint else None)
        except TranscriptionError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
        except RuntimeError as exc:
            log.warning("transcribe outcome=unavailable reason=%s", exc)
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Speech-to-text is unavailable.") from exc
        log.info("transcribe outcome=ok seconds=%s low_confidence=%s", result.duration_s, result.low_confidence)
        return result

    @app.post("/v1/warmup", dependencies=[Depends(require_key)])
    async def warmup(a: Adapter) -> dict:
        """Called when an interview starts so the first question (and the first spoken answer) does not wait for a model to load."""
        stt_warm_up = getattr(transcriber, "warm_up", None)
        if stt_warm_up is not None and not warming:
            warming.append(asyncio.create_task(stt_warm_up()))  # in the background; kept so it is not garbage-collected
        return {"ready": await a.warm_up()}

    @app.get("/v1/model", response_model=ModelInfo, dependencies=[Depends(require_key)])
    async def model(a: Adapter) -> ModelInfo:
        return await a.model_info()

    async def run(a: InferenceAdapter, request: GenerateStructuredRequest, prompt=None, check=None, finalize=None) -> GenerateStructuredResponse:
        try:
            return await run_structured(a, request, sink, prompt, check=check, finalize=finalize)
        except InvocationFailed as exc:
            code = status.HTTP_503_SERVICE_UNAVAILABLE if exc.invocation.outcome == "unavailable" else status.HTTP_502_BAD_GATEWAY
            # The caller records NOT_ASSESSED / human review (CLAUDE.md rule 7) with this invocation id; no guessed answer.
            raise HTTPException(code, {"message": str(exc), "invocation": exc.invocation.model_dump(mode="json")}) from exc

    @app.post("/v1/generate-structured", response_model=GenerateStructuredResponse, dependencies=[Depends(require_key)])
    async def generate_structured(body: GenerateStructuredRequest, a: Adapter) -> GenerateStructuredResponse:
        return await run(a, body)

    @app.get("/v1/prompts", dependencies=[Depends(require_key)])
    async def prompts() -> list[dict]:
        return registry.list()

    @app.post("/v1/run-prompt", response_model=GenerateStructuredResponse, dependencies=[Depends(require_key)])
    async def run_prompt(body: RunPromptRequest, a: Adapter) -> GenerateStructuredResponse:
        try:
            prompt, ref = registry.get(body.prompt_id, body.version)
        except KeyError as exc:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"unknown prompt {exc}") from exc
        try:
            request = prompt.render(body.variables)
        except ValueError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
        check, finalize = guard_hooks(prompt, body.variables)
        return await run(a, request, ref, check, finalize)

    return app


def app() -> FastAPI:
    """Factory for uvicorn: `uvicorn aitr_ai.app:app --factory --host 127.0.0.1 --port 8100`."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    return create_app()
