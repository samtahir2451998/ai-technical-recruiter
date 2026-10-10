"""P04-06: local speech-to-text with reliability indicators (faster-whisper + Whisper large-v3-turbo, both MIT).

Audio is decoded and transcribed in memory and never written to disk or logged (DATA_CLASSIFICATION: raw audio is not
retained). The result says how sure the model is, so the candidate is asked to check the text when confidence is low —
the candidate always reviews and can edit the text before it becomes their answer.
"""

from __future__ import annotations

import asyncio
import importlib.util
import io
import math
import os
import sys
import threading
from dataclasses import dataclass
from typing import Protocol

from pydantic import BaseModel

MAX_AUDIO_BYTES = 10 * 1024 * 1024  # ~10 min of Opus speech; more is refused, never truncated silently
MAX_SECONDS = 300
LOW_SEGMENT_CONFIDENCE = 0.55
NO_SPEECH_THRESHOLD = 0.6
MAX_HINT_CHARS = 600

# Spelling hints so spoken technical words come out right ("async", not "asin"). Whisper uses this only as context for
# the expected vocabulary; it is not added to the transcript.
TECH_VOCABULARY = (
    "Technical interview. Terms: async, await, Task, CancellationToken, thread pool, deadlock, C#, .NET, ASP.NET Core, "
    "EF Core, LINQ, Entity Framework, SignalR, middleware, dependency injection, REST API, gRPC, GraphQL, JSON, OAuth, JWT, "
    "SQL, PostgreSQL, SQL Server, MySQL, MongoDB, Redis, Kafka, RabbitMQ, Elasticsearch, index, query plan, transaction, "
    "Docker, Kubernetes, CI/CD, GitHub Actions, Azure, AWS, GCP, microservices, caching, latency, throughput, "
    "React, TypeScript, JavaScript, Node.js, Python, Java, Go, unit tests, integration tests, refactoring."
)


def build_prompt(hint: str | None) -> str:
    """Vocabulary + the role and question being answered (the context a human listener would have)."""
    hint = " ".join((hint or "").split())[:MAX_HINT_CHARS]
    return f"{TECH_VOCABULARY} {hint}".strip()


class TranscriptSegment(BaseModel):
    start: float
    end: float
    text: str
    confidence: float


class TranscriptResult(BaseModel):
    text: str
    language: str | None
    language_probability: float | None
    duration_s: float
    confidence: float
    #: True when part of the audio was unclear: the page asks the candidate to check the text before submitting.
    low_confidence: bool
    segments: list[TranscriptSegment]


class Transcriber(Protocol):
    name: str

    async def transcribe(self, audio: bytes, language: str | None = None, hint: str | None = None) -> TranscriptResult: ...


class TranscriptionError(Exception):
    """Audio could not be decoded or understood (not a model outage)."""


def summarise(segments: list[TranscriptSegment], duration: float, language: str | None, language_probability: float | None) -> TranscriptResult:
    text = " ".join(s.text.strip() for s in segments if s.text.strip()).strip()
    total = sum(max(0.01, s.end - s.start) for s in segments)
    confidence = sum(s.confidence * max(0.01, s.end - s.start) for s in segments) / total if segments else 0.0
    low = not text or any(s.confidence < LOW_SEGMENT_CONFIDENCE for s in segments)
    return TranscriptResult(text=text, language=language, language_probability=language_probability, duration_s=round(duration, 2),
                            confidence=round(confidence, 3), low_confidence=low, segments=segments)


def _add_nvidia_dll_dirs() -> None:
    """On Windows, make the CUDA runtime from the nvidia-cublas-cu12 / nvidia-cudnn-cu12 wheels (inside this virtual
    environment) loadable — nothing is installed system-wide."""
    if sys.platform != "win32":
        return
    # Optional: an existing CUDA 12 runtime folder (e.g. the one Ollama ships) instead of the large wheels.
    extra = os.environ.get("AITR_AI_CUDA_DLL_DIR")
    if extra and os.path.isdir(extra):
        os.add_dll_directory(extra)
        os.environ["PATH"] = extra + os.pathsep + os.environ.get("PATH", "")
    for package in ("nvidia.cublas", "nvidia.cudnn", "nvidia.cuda_nvrtc"):
        try:
            spec = importlib.util.find_spec(package)
        except ModuleNotFoundError:
            continue
        for root in (spec.submodule_search_locations or []) if spec else []:
            bin_dir = os.path.join(root, "bin")
            if os.path.isdir(bin_dir):
                os.add_dll_directory(bin_dir)
                os.environ["PATH"] = bin_dir + os.pathsep + os.environ.get("PATH", "")


class WhisperTranscriber:
    """faster-whisper on the GPU when available (int8_float16: ~1 GB, leaves room for the language model), otherwise CPU
    (int8). Loaded on first use; one transcription at a time. A GPU failure during use switches to the CPU instead of failing."""

    name = "faster-whisper"

    def __init__(self, model_dir: str, device: str = "auto") -> None:
        self._model_dir = model_dir
        self._device = device
        self._model = None
        self._load_lock = threading.Lock()
        self._run_lock = asyncio.Lock()
        self.device_used: str | None = None

    def _load(self):
        with self._load_lock:
            if self._model is None:
                _add_nvidia_dll_dirs()
                from faster_whisper import WhisperModel  # heavy import only when speech is used

                attempts = [("cuda", "int8_float16"), ("cpu", "int8")] if self._device == "auto" else [
                    (self._device, "int8_float16" if self._device == "cuda" else "int8")]
                last: Exception | None = None
                for device, compute in attempts:
                    try:
                        self._model = WhisperModel(self._model_dir, device=device, compute_type=compute)
                        self.device_used = f"{device}/{compute}"
                        break
                    except Exception as exc:  # e.g. CUDA libraries missing -> fall back to CPU
                        last = exc
                if self._model is None:
                    raise RuntimeError(f"speech model could not be loaded: {last}")
        return self._model

    def _fall_back_to_cpu(self) -> None:
        from faster_whisper import WhisperModel

        with self._load_lock:
            self._model = WhisperModel(self._model_dir, device="cpu", compute_type="int8")
            self.device_used = "cpu/int8 (gpu failed)"

    def _run(self, audio: bytes, language: str | None, prompt: str) -> TranscriptResult:
        try:
            return self._run_once(audio, language, prompt)
        except RuntimeError as exc:
            if "cuda" not in str(exc).lower() and "cublas" not in str(exc).lower() and "cudnn" not in str(exc).lower():
                raise
            if self.device_used and self.device_used.startswith("cpu"):
                raise
            self._fall_back_to_cpu()
            return self._run_once(audio, language, prompt)

    def _run_once(self, audio: bytes, language: str | None, prompt: str) -> TranscriptResult:
        model = self._load()
        try:
            raw_segments, info = model.transcribe(io.BytesIO(audio), language=language, vad_filter=True, beam_size=5,
                                                  condition_on_previous_text=False, initial_prompt=prompt)
            if info.duration > MAX_SECONDS:
                raise TranscriptionError(f"recordings can be up to {MAX_SECONDS // 60} minutes")
            segments = [TranscriptSegment(start=s.start, end=s.end, text=s.text, confidence=round(math.exp(s.avg_logprob), 3))
                        for s in raw_segments if s.no_speech_prob < NO_SPEECH_THRESHOLD]
        except TranscriptionError:
            raise
        except RuntimeError as exc:
            if any(k in str(exc).lower() for k in ("cuda", "cublas", "cudnn")):
                raise  # a GPU problem, handled by _run (switch to CPU) — not the candidate's audio
            raise TranscriptionError("the recording could not be read") from exc
        except Exception as exc:  # undecodable audio
            raise TranscriptionError("the recording could not be read") from exc
        return summarise(segments, info.duration, info.language, round(info.language_probability, 3))

    async def warm_up(self) -> None:
        """Load the speech model now (it takes ~10 s the first time) so the first spoken answer is not slow."""
        await asyncio.to_thread(self._load)

    async def transcribe(self, audio: bytes, language: str | None = None, hint: str | None = None) -> TranscriptResult:
        async with self._run_lock:
            return await asyncio.to_thread(self._run, audio, language, build_prompt(hint))


@dataclass
class StubTranscriber:
    """Deterministic stand-in for tests and CI (no model, no GPU)."""

    name: str = "stub"
    text: str = "This is a test answer."
    confidence: float = 0.92

    async def transcribe(self, audio: bytes, language: str | None = None, hint: str | None = None) -> TranscriptResult:
        if not audio:
            raise TranscriptionError("the recording is empty")
        segment = TranscriptSegment(start=0.0, end=2.0, text=self.text, confidence=self.confidence)
        return summarise([segment], 2.0, language or "en", 1.0)
