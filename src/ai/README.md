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
| GET | `/v1/model` | Model name, digest, licence, context size (provenance) |
| POST | `/v1/generate-structured` | Messages + JSON Schema → JSON object, model ref, token usage, latency |

Limits: 40 messages, 16,000 characters each, 48,000 in total; schema must be an object (≤ 8,000 characters); ≤ 2,048 output tokens.
Errors: 401 wrong key, 422 bad request, 502 model gave unusable output, 503 model unreachable or too slow — never a guessed answer.

## Settings (environment only)
`AITR_AI_KEY` (required), `AITR_AI_ADAPTER` (ollama|stub), `AITR_AI_OLLAMA_URL` (default http://127.0.0.1:11434),
`AITR_AI_MODEL` (default qwen3.5:4b), `AITR_AI_MODEL_LICENSE`, `AITR_AI_TIMEOUT_S` (120), `AITR_AI_DOCS=1` (dev API docs).

## Privacy
Prompts and outputs are never logged — only task name, adapter, latency, token counts and outcome. Bind to 127.0.0.1 only.

## Tests
`python -m pytest -q` — stub adapter + simulated Ollama; no GPU or network needed.
