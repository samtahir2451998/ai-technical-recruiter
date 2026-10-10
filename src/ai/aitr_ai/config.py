"""Settings from environment variables only (secrets never in code or git)."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    #: Shared secret the ASP.NET API sends in X-AITR-AI-Key. Required: the service refuses to start without it.
    api_key: str
    adapter: str = "ollama"
    ollama_url: str = "http://127.0.0.1:11434"
    model: str = "qwen3.5:4b"
    model_license: str | None = "Apache-2.0"
    timeout_s: float = 120.0
    keep_alive: str = "30m"
    #: Local speech-to-text model folder (faster-whisper format). Empty = speech-to-text off.
    stt_model_dir: str = "models/whisper-large-v3-turbo"
    stt_device: str = "auto"
    #: Exposes /docs and /openapi.json. Development only.
    docs: bool = False
    #: JSON-lines file for invocation metadata (P03-07). Never contains prompt or output text. Empty = log lines only.
    invocation_log: str | None = None

    @staticmethod
    def from_env() -> "Settings":
        key = os.environ.get("AITR_AI_KEY", "")
        if len(key) < 32:
            raise RuntimeError("AITR_AI_KEY must be set to a random secret of at least 32 characters.")
        return Settings(
            api_key=key,
            adapter=os.environ.get("AITR_AI_ADAPTER", "ollama"),
            ollama_url=os.environ.get("AITR_AI_OLLAMA_URL", "http://127.0.0.1:11434"),
            model=os.environ.get("AITR_AI_MODEL", "qwen3.5:4b"),
            model_license=os.environ.get("AITR_AI_MODEL_LICENSE", "Apache-2.0") or None,
            timeout_s=float(os.environ.get("AITR_AI_TIMEOUT_S", "120")),
            keep_alive=os.environ.get("AITR_AI_KEEP_ALIVE", "30m"),
            stt_model_dir=os.environ.get("AITR_AI_STT_MODEL_DIR", "models/whisper-large-v3-turbo"),
            stt_device=os.environ.get("AITR_AI_STT_DEVICE", "auto"),
            docs=os.environ.get("AITR_AI_DOCS", "") == "1",
            invocation_log=os.environ.get("AITR_AI_INVOCATION_LOG") or None,
        )
