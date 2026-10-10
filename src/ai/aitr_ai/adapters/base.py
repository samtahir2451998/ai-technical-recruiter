"""The adapter contract every model backend implements (P03-01). Streaming chat and tool plans arrive with Phases 4 and 6."""

from __future__ import annotations

from typing import Protocol

from ..contracts import GenerateStructuredRequest, GenerateStructuredResponse, HealthResponse, ModelInfo


class InferenceAdapter(Protocol):
    name: str

    async def generate_structured(self, request: GenerateStructuredRequest) -> GenerateStructuredResponse: ...

    async def health(self) -> HealthResponse: ...

    async def model_info(self) -> ModelInfo: ...

    async def aclose(self) -> None: ...
