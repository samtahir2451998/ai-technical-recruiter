# AI service (Phase 3)

Local, internal-only inference service (ADR-0004). The ASP.NET API calls it; browsers never do.

## Run (development)
```powershell
cd src/ai
python -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt
$env:AITR_AI_KEY = "<random secret, 32+ characters>"   # same value goes into the API's user secrets later
.venv\Scripts\uvicorn aitr_ai.app:app --factory --host 127.0.0.1 --port 8100
```
Needs Ollama running locally with `qwen3.5:4b` (Apache-2.0). Set `AITR_AI_ADAPTER=stub` to run without a model.

## Endpoints (all need header `X-AITR-AI-Key`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Service and model reachability |
| POST | `/v1/transcribe?language=` | Raw audio body (webm/ogg/mp4/wav) → text, language, confidence, `low_confidence`; audio kept in memory only |
| POST | `/v1/warmup` | Load the model now (called when an interview starts); Ollama keeps it loaded `AITR_AI_KEEP_ALIVE` (30m) |
| GET | `/v1/model` | Model name, digest, licence, context size (provenance) |
| POST | `/v1/generate-structured` | Messages + JSON Schema → validated JSON object + invocation record |
| GET | `/v1/prompts` | Registered prompt versions with their hashes |
| POST | `/v1/run-prompt` | Run a registered prompt version with variables → validated JSON + invocation record |

Every answer is checked against its schema (supported keywords only: type, properties, required, additionalProperties,
enum, const, min/maxLength, minimum/maximum, items, min/maxItems). Invalid answers get up to 2 corrections listing the exact
problems; then the call fails with outcome `invalid_output` (caller marks NOT_ASSESSED / human review). Outages are not retried.

Each call returns an **invocation record**: id, time, task, prompt id/version/hash, SHA-256 of the input, model + digest,
attempts, outcome, tokens, latency — never the text. Set `AITR_AI_INVOCATION_LOG=logs/invocations.jsonl` to keep a local copy.

## Prompts
One JSON file per version in `prompts/` (`<id>.v<version>.json`). `prompts/LOCK.json` holds each version's SHA-256; the
service will not start if a locked version was edited. To change a prompt, add a new version file and run
`python -m aitr_ai.prompts lock` (adds new entries only).

Limits: 40 messages, 16,000 characters each, 48,000 in total; schema must be an object (≤ 8,000 characters); ≤ 2,048 output tokens.
Errors: 401 wrong key, 422 bad request, 502 model gave unusable output, 503 model unreachable or too slow — never a guessed answer.

## Settings (environment only)
`AITR_AI_KEY` (required), `AITR_AI_ADAPTER` (ollama|stub), `AITR_AI_OLLAMA_URL` (default http://127.0.0.1:11434),
`AITR_AI_MODEL` (default qwen3.5:4b), `AITR_AI_MODEL_LICENSE`, `AITR_AI_TIMEOUT_S` (120), `AITR_AI_DOCS=1` (dev API docs).

## Privacy
Prompts and outputs are never logged — only task name, adapter, latency, token counts and outcome. Bind to 127.0.0.1 only.

## Tests
`python -m pytest -q` — stub adapter + simulated Ollama; no GPU or network needed.

## Golden set and benchmark (P03-08, P03-09)
Synthetic cases in `golden/` with expectations written before running. Run against the configured model:
`python -m aitr_ai.golden --repeats 3 --concurrency 1 2 3 --out benchmarks/<date>` → `report.json` + `results.jsonl`.
Checks are deterministic (valid, grounded, difficulty kept, topic keyword proxy, injection resisted); human quality rating is separate.
Latest results: `docs/benchmarks/P03-09_LOCAL_BENCHMARK_2026-10-10.md`.

## Speech-to-text (P04-06, ADR-0015)
`pip install --only-binary=:all: -r requirements-speech.txt`, then download the pinned model once into `models/` (git-ignored):
`python -c "from huggingface_hub import snapshot_download; snapshot_download('dropbox-dash/faster-whisper-large-v3-turbo', revision='0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf', local_dir='models/whisper-large-v3-turbo')"`.
Settings: `AITR_AI_STT_MODEL_DIR` (default `models/whisper-large-v3-turbo`, empty = off), `AITR_AI_STT_DEVICE` (`auto`|`cuda`|`cpu`).
GPU on Windows: speech needs the CUDA 12 cuBLAS libraries. Either install `nvidia-cublas-cu12` (~550 MB), or point
`AITR_AI_CUDA_DLL_DIR` at an existing CUDA 12 runtime folder, e.g. the one Ollama ships
(`%LOCALAPPDATA%\Programs\Ollama\lib\ollama\cuda_v12`) — development only. Measured on the owner laptop (6 GB GPU, Qwen
loaded at the same time, 4.9 GB used in total): a 13.4 s answer → text in ~1.0 s (CPU: 33–40 s).
Each request may carry `X-AITR-STT-Hint` (percent-encoded role + question): with a fixed tech vocabulary it helps
Whisper spell technical words ("async", not "asin"). It is never logged.
