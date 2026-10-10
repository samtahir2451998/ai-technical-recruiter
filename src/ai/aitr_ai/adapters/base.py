"""The adapter contract every model backend implements (P03-01). Streaming chat and tool plans arrive with Phases 4 and 6."""

from __future__ import annotations

from typing import Protocol

from ..contracts import GenerateStructuredRequest, AdapterAnswer, HealthResponse, ModelInfo


class InferenceAdapter(Protocol):
    name: str

    async def generate_structured(self, request: GenerateStructuredRequest) -> AdapterAnswer: ...

    async def health(self) -> HealthResponse: ...

    async def model_info(self) -> ModelInfo: ...

    async def warm_up(self) -> bool:
        """Loads the model ahead of the first question (no output). Returns whether it is ready."""
        ...

    async def aclose(self) -> None: ...
