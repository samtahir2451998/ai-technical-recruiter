# ADR-0004 — Provider-neutral AI gateway; local Qwen during build

- **Status:** Accepted for development; production model Proposed
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D01, D04, P00-07, P03-09

## Context
Binding rule: local-only inference in phase one. Development laptop has an RTX 4050 with 6 GB VRAM. The owner intends a stronger API model (e.g. Claude Sonnet 5.5) after deployment.

## Decision
FastAPI gateway with an adapter contract (GenerateStructured, StreamChat, ToolPlan, Health, ModelInfo). Development model: qwen3.5:4b via Ollama 0.40.1 (Apache-2.0; runs 100% on GPU; bound to 127.0.0.1). The production adapter (Claude API or larger Qwen) is chosen after the P03-09 benchmark and owner approval. A paid API conflicts with release gate 8 and requires a documented gate change, a data processing agreement and a data-handling review.

## Consequences
+ Model swap without application changes. − The small model may under-perform on Stage 3 follow-ups; this must be measured, not assumed.

**Measured 2026-10-10 (P03-09):** qwen3.5:4b on the RTX 4050 — p95 3.5 s, 100% valid JSON, 90% grounded, but 5.9% invented line citations and 86.7% injection resistance. Same day, guards enforced in code (prompt v3): 0% invented citations and no injected difficulty change or verdict reached a person (1 of 60 calls blocked → NOT_ASSESSED); p95 5.6 s. Decision: keep qwen3.5:4b for development with code guards; limit parallel interviews per GPU; re-measure with the human rating before choosing the production model.

**Production choice (owner 2026-10-12, D36):** no GPU server. From Phase 11 the gateway gets hosted-API adapters: interview questions on Claude Haiku 5.5 or Qwen3.8 Flash (both benchmarked on the golden set first; the better one wins), speech-to-text on Groq Whisper large-v3-turbo (same model as local). Local Ollama + Whisper stay for development. Required before switching: provider data terms (no training on candidate data), candidate notice/consent naming the providers, release gate 8 change.
