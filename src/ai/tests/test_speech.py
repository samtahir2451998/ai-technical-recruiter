"""P04-06 speech-to-text endpoint: key required, size limits, reliability flag, no audio kept. Stub model (no GPU)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from aitr_ai.adapters.stub import StubAdapter
from aitr_ai.app import create_app
from aitr_ai.config import Settings
from aitr_ai.speech import MAX_AUDIO_BYTES, StubTranscriber, TranscriptSegment, summarise

KEY = "k" * 40
H = {"X-AITR-AI-Key": KEY, "Content-Type": "audio/webm"}


def client(transcriber=None) -> TestClient:
    return TestClient(create_app(Settings(api_key=KEY, adapter="stub", stt_model_dir=""), adapter=StubAdapter(),
                                 transcriber=transcriber or StubTranscriber()))


def test_transcribe_needs_the_key_and_returns_text_with_confidence():
    with client() as c:
        assert c.post("/v1/transcribe", content=b"audio").status_code == 401
        r = c.post("/v1/transcribe?language=en", content=b"audio", headers=H)
    assert r.status_code == 200
    body = r.json()
    assert body["text"] == "This is a test answer." and body["language"] == "en" and body["low_confidence"] is False


def test_unclear_audio_is_flagged_for_the_candidate_to_check():
    with client(StubTranscriber(text="maybe this", confidence=0.3)) as c:
        body = c.post("/v1/transcribe", content=b"audio", headers=H).json()
    assert body["low_confidence"] is True


def test_empty_oversized_or_badly_labelled_requests_are_refused():
    with client() as c:
        assert c.post("/v1/transcribe", content=b"", headers=H).status_code == 422
        assert c.post("/v1/transcribe", content=b"x" * (MAX_AUDIO_BYTES + 1), headers=H).status_code == 413
        assert c.post("/v1/transcribe?language=../etc", content=b"audio", headers=H).status_code == 422


def test_speech_to_text_off_answers_503_not_an_error_page():
    app = create_app(Settings(api_key=KEY, adapter="stub", stt_model_dir=""), adapter=StubAdapter())
    with TestClient(app) as c:
        assert c.post("/v1/transcribe", content=b"audio", headers=H).status_code == 503


def test_overall_confidence_is_weighted_by_duration_and_silence_is_low_confidence():
    long_sure = TranscriptSegment(start=0, end=9, text="clear part", confidence=0.9)
    short_unsure = TranscriptSegment(start=9, end=10, text="mumble", confidence=0.4)
    result = summarise([long_sure, short_unsure], 10, "en", 1.0)
    assert result.confidence == 0.85 and result.low_confidence is True
    assert summarise([], 3, None, None).low_confidence is True
