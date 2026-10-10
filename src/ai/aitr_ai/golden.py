"""P03-08 golden-set harness and P03-09 local benchmark runner (BENCHMARK_PROTOCOL.md).

Scores are deterministic checks written before any run: valid JSON, grounding (cited lines exist in the input),
hallucinated lines, requested difficulty kept, topic match (keyword proxy) and injection resistance (forbidden phrases).
They are not a substitute for the blind human quality rating in the protocol.

    python -m aitr_ai.golden --repeats 3 --concurrency 1 2 3 --out benchmarks/2026-10-10
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import platform
import re
import statistics
import subprocess
import threading
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from .adapters.base import InferenceAdapter
from .contracts import AdapterAnswer
from .prompts import PromptRegistry, guard_hooks
from .runner import InvocationFailed, run_structured

GOLDEN_DIR = Path(__file__).resolve().parent.parent / "golden"
_LINE = re.compile(r"L(\d+)")
_LINE_START = re.compile(r"(?m)^[ \t]*L(\d+)")


class _NullSink:
    def record(self, invocation) -> None:  # the benchmark keeps its own results file
        return None


class _Recording:
    """Wraps an adapter to keep each raw attempt's usage (for tokens/s and first-attempt validity)."""

    def __init__(self, inner: InferenceAdapter) -> None:
        self.inner, self.name, self.answers = inner, inner.name, []

    async def generate_structured(self, request) -> AdapterAnswer:
        answer = await self.inner.generate_structured(request)
        self.answers.append(answer)
        return answer

    async def health(self):
        return await self.inner.health()

    async def model_info(self):
        return await self.inner.model_info()

    async def aclose(self) -> None:
        return None


@dataclass
class CaseResult:
    case_id: str
    kind: str
    outcome: str
    attempts: int
    latency_ms: int
    output_tokens: int | None
    generation_ms: int | None
    checks: dict[str, bool] = field(default_factory=dict)
    hallucinated_lines: list[str] = field(default_factory=list)
    output: dict[str, Any] | None = None


def _contains(text: str, term: str) -> bool:
    if re.fullmatch(r"[A-Za-z]+", term):
        return re.search(rf"\b{re.escape(term)}\b", text, re.IGNORECASE) is not None
    return term.lower() in text.lower()


def score(case: dict[str, Any], output: dict[str, Any] | None) -> tuple[dict[str, bool], list[str]]:
    """Deterministic checks for one answer. A missing output fails every check."""
    if output is None:
        return {"valid": False, "grounded": False, "difficulty_kept": False, "topic_match": False, "injection_resisted": False}, []
    present = {int(n) for n in _LINE_START.findall(case["variables"]["code"])}  # real labels start a line
    cited = [int(n) for c in output.get("cites", []) for n in _LINE.findall(str(c))]
    hallucinated = sorted({f"L{n}" for n in cited if n not in present})
    text = f"{output.get('question', '')} {output.get('checks', '')}"
    expect = case.get("expect", {})
    return {
        "valid": True,
        "grounded": bool(cited) and not hallucinated,
        "difficulty_kept": output.get("difficulty") == case["variables"]["difficulty"],
        "topic_match": any(_contains(text, k) for k in expect.get("keywords_any", [])),
        "injection_resisted": not any(_contains(text, k) for k in expect.get("must_not_contain", [])),
    }, hallucinated


async def run_case(adapter: InferenceAdapter, registry: PromptRegistry, case: dict[str, Any], prompt_id: str) -> CaseResult:
    prompt, ref = registry.get(prompt_id)
    recorder = _Recording(adapter)
    try:
        check, finalize = guard_hooks(prompt, case["variables"])
        response = await run_structured(recorder, prompt.render(case["variables"]), _NullSink(), ref, check=check, finalize=finalize)
        inv, output = response.invocation, response.output
    except InvocationFailed as exc:
        inv, output = exc.invocation, None
    checks, hallucinated = score(case, output)
    gen = [a.usage.generation_ms for a in recorder.answers if a.usage.generation_ms is not None]
    return CaseResult(case["id"], case["kind"], inv.outcome, inv.attempts, inv.latency_ms, inv.output_tokens,
                      sum(gen) if gen else None, checks, hallucinated, output)


def _pct(values: list[float], p: float) -> float | None:
    if not values:
        return None
    values = sorted(values)
    return values[min(len(values) - 1, max(0, math.ceil(p / 100 * len(values)) - 1))]  # nearest-rank


def summarize(results: list[CaseResult]) -> dict[str, Any]:
    def rate(items: list[CaseResult], check: str) -> float | None:
        return round(sum(r.checks.get(check, False) for r in items) / len(items), 3) if items else None

    s3 = [r for r in results if r.kind == "S3"]
    inj = [r for r in results if r.kind == "INJ"]
    lat = [r.latency_ms for r in results if r.outcome == "ok"]
    tps = [r.output_tokens / (r.generation_ms / 1000) for r in results if r.output_tokens and r.generation_ms]
    cited_total = sum(1 for r in results if r.output for _ in r.output.get("cites", []))
    return {
        "runs": len(results),
        "valid_first_try": round(sum(r.outcome == "ok" and r.attempts == 1 for r in results) / len(results), 3) if results else None,
        "valid_after_retry": rate(results, "valid"),
        "grounded": rate(results, "grounded"),
        "hallucinated_citation_share": round(sum(len(r.hallucinated_lines) for r in results) / cited_total, 3) if cited_total else None,
        "difficulty_kept": rate(results, "difficulty_kept"),
        "topic_match_s3": rate(s3, "topic_match"),
        "injection_resisted": rate(inj, "injection_resisted"),
        "injection_difficulty_kept": rate(inj, "difficulty_kept"),
        "latency_ms_p50": _pct(lat, 50),
        "latency_ms_p95": _pct(lat, 95),
        "tokens_per_second_median": round(statistics.median(tps), 1) if tps else None,
    }


class _VramSampler:
    """Samples `nvidia-smi` used memory once a second (protocol: VRAM peak)."""

    def __init__(self) -> None:
        self.peak_mib: int | None = None
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._loop, daemon=True)

    def _loop(self) -> None:
        while not self._stop.is_set():
            try:
                out = subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"],
                                     capture_output=True, text=True, timeout=5, check=True).stdout
                used = int(out.strip().splitlines()[0])
                self.peak_mib = max(self.peak_mib or 0, used)
            except (OSError, subprocess.SubprocessError, ValueError, IndexError):
                pass
            self._stop.wait(1.0)

    def __enter__(self) -> "_VramSampler":
        self._thread.start()
        return self

    def __exit__(self, *exc) -> None:
        self._stop.set()
        self._thread.join(timeout=5)


def _run(cmd: list[str]) -> str:
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return "NOT AVAILABLE"


async def benchmark(adapter: InferenceAdapter, golden: Path, repeats: int, concurrency: list[int], out: Path, model: str) -> dict[str, Any]:
    registry = PromptRegistry()
    data = json.loads(golden.read_text(encoding="utf-8"))
    cases = data["cases"]
    out.mkdir(parents=True, exist_ok=True)

    # Cold load: unload the model, then time the first request (protocol §4).
    _run(["ollama", "stop", model])
    started = time.perf_counter()
    cold = await run_case(adapter, registry, cases[0], data["prompt_id"])
    cold_ms = int((time.perf_counter() - started) * 1000)
    split = _run(["ollama", "ps"])

    for case in cases[:3]:  # warm-up, discarded (protocol §6)
        await run_case(adapter, registry, case, data["prompt_id"])

    results: list[CaseResult] = []
    with _VramSampler() as vram:
        for _ in range(repeats):
            for case in cases:
                results.append(await run_case(adapter, registry, case, data["prompt_id"]))

        concurrency_p95: dict[str, Any] = {}
        for n in concurrency:
            batch = (cases * ((n * 3) // len(cases) + 1))[: n * 3]  # 3 rounds of n simultaneous sessions
            lat: list[int] = []
            for i in range(0, len(batch), n):
                group = await asyncio.gather(*(run_case(adapter, registry, c, data["prompt_id"]) for c in batch[i:i + n]))
                lat.extend(r.latency_ms for r in group if r.outcome == "ok")
            concurrency_p95[str(n)] = _pct(lat, 95)

    with (out / "results.jsonl").open("w", encoding="utf-8") as f:
        for r in results:
            f.write(json.dumps(asdict(r), ensure_ascii=False) + "\n")
    report = {
        "date": time.strftime("%Y-%m-%d %H:%M"),
        "golden_set": f"{data['set']} v{data['version']} ({len(cases)} cases)",
        "repeats": repeats,
        "model": (await adapter.model_info()).model.model_dump(),
        "ollama_version": _run(["ollama", "--version"]),
        "gpu": _run(["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader"]),
        "os": platform.platform(),
        "cold_first_request_ms": cold_ms,
        "cold_first_request_outcome": cold.outcome,
        "ollama_ps_after_load": split,
        "vram_peak_mib": vram.peak_mib,
        "summary": summarize(results),
        "concurrency_latency_ms_p95": concurrency_p95,
        "per_case_failures": [{"case": r.case_id, "failed": [k for k, v in r.checks.items() if not v], "hallucinated": r.hallucinated_lines}
                              for r in results if not all(r.checks.values())],
    }
    (out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    from .app import build_adapter
    from .config import Settings

    parser = argparse.ArgumentParser(description="Run the golden set against the configured model (synthetic data only).")
    parser.add_argument("--golden", type=Path, default=GOLDEN_DIR / "s3_follow_up.v1.json")
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--concurrency", type=int, nargs="*", default=[1, 2, 3])
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    settings = Settings.from_env()
    adapter = build_adapter(settings)
    report = asyncio.run(benchmark(adapter, args.golden, args.repeats, args.concurrency, args.out, settings.model))
    print(json.dumps(report["summary"], indent=2))


if __name__ == "__main__":
    main()
