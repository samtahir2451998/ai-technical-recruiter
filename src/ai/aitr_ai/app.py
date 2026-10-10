"""P03-02: the local AI service. Internal only: bound to 127.0.0.1, every call needs the shared key.

Privacy: prompts and outputs can contain candidate data, so they are never logged — only task name, adapter,
latency, token counts and outcome (CLAUDE.md rule 4).
"""

from __future__ import annotations

import hmac
import logging
from contextlib import asynccontextmanager
from typing import Annotated, AsyncIterator

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status

from .adapters.base import InferenceAdapter
from .adapters.ollama import OllamaAdapter
from .adapters.stub import StubAdapter
from .config import Settings
from .contracts import AdapterError, GenerateStructuredRequest, GenerateStructuredResponse, HealthResponse, ModelInfo

log = logging.getLogger("aitr_ai")


def _current_adapter(request: Request) -> InferenceAdapter:
    return request.app.state.adapter


#: Module level so FastAPI can resolve it with postponed annotations.
Adapter = Annotated[InferenceAdapter, Depends(_current_adapter)]


def build_adapter(settings: Settings) -> InferenceAdapter:
    if settings.adapter == "ollama":
        return OllamaAdapter(settings.ollama_url, settings.model, timeout_s=settings.timeout_s, license_id=settings.model_license)
    if settings.adapter == "stub":
        return StubAdapter()
    raise RuntimeError(f"Unknown AITR_AI_ADAPTER '{settings.adapter}' (use 'ollama' or 'stub').")


def create_app(settings: Settings | None = None, adapter: InferenceAdapter | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.adapter = adapter or build_adapter(settings)
        yield
        await app.state.adapter.aclose()

    app = FastAPI(title="AITR AI service", version="1", lifespan=lifespan,
                  docs_url="/docs" if settings.docs else None, redoc_url=None,
                  openapi_url="/openapi.json" if settings.docs else None)

    def require_key(x_aitr_ai_key: Annotated[str | None, Header()] = None) -> None:
        if x_aitr_ai_key is None or not hmac.compare_digest(x_aitr_ai_key.encode(), settings.api_key.encode()):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing or wrong service key.")

    @app.get("/health", response_model=HealthResponse, dependencies=[Depends(require_key)])
    async def health(a: Adapter) -> HealthResponse:
        return await a.health()

    @app.get("/v1/model", response_model=ModelInfo, dependencies=[Depends(require_key)])
    async def model(a: Adapter) -> ModelInfo:
        return await a.model_info()

    @app.post("/v1/generate-structured", response_model=GenerateStructuredResponse, dependencies=[Depends(require_key)])
    async def generate_structured(body: GenerateStructuredRequest, a: Adapter) -> GenerateStructuredResponse:
        try:
            result = await a.generate_structured(body)
        except AdapterError as exc:
            log.warning("generate task=%s adapter=%s outcome=failed reason=%s", body.task, a.name, exc)
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE if exc.unavailable else status.HTTP_502_BAD_GATEWAY, str(exc)) from exc
        log.info("generate task=%s adapter=%s outcome=ok latency_ms=%s out_tokens=%s",
                 body.task, a.name, result.usage.latency_ms, result.usage.output_tokens)
        return result

    return app


def app() -> FastAPI:
    """Factory for uvicorn: `uvicorn aitr_ai.app:app --factory --host 127.0.0.1 --port 8100`."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    return create_app()
