# ADR-0015 — Hands-free voice interview (Phase 4 PR B)

- **Status:** Accepted for pilot build (owner 2026-10-10: "interactive technical recruiter AI bot", hands-free, no buttons; Whisper + NVIDIA runtime approved)
- **Date:** 2026-10-10
- **Related:** P04-06, P04-07, P04-09, ADR-0004, ADR-0014, D18, D34, D36

## Decision
1. **Voice mode is the default; typing is always available** (preflight choice, switch at any time; required for accessibility and fairness).
2. **Turn-taking without buttons:** the agent speaks the question (browser speech synthesis, captions = the question text on screen); the microphone opens by itself; the end of the answer is detected after ~2.5 s of silence (room noise calibrated in the first 0.6 s); the recording becomes text; a clear transcript is sent after a 3-second countdown (Edit / Say it again / Send now); an unclear one (low confidence) waits for the candidate to check it. Code and SQL questions are typed.
3. **Stage 1 is a conversation:** an opening question, then 3 Interview Agent questions, each reacting to the latest answer (`interview.conversation` v1: must quote the candidate's own words; no personal questions; no verdicts). Claims are listed in the background after Stage 1 (`interview.claims`), never blocking the interview.
4. **Speech-to-text:** faster-whisper 1.2.1 + Whisper large-v3-turbo (MIT, 99 languages — global product), pinned model revision, run locally in the AI service: GPU int8_float16 (~1 GB, shares the 6 GB with Qwen) via NVIDIA cuBLAS/cuDNN runtime wheels (free, not open source); automatic CPU fallback. Measured on the owner laptop CPU: 14–31 s for 13 s of speech (too slow for conversation) → GPU required for the pilot laptop.
5. **Privacy:** audio is sent only to our own server, transcribed in memory and never stored or logged; the microphone closes when the turn ends; only the submitted text is kept. Recording max 3 min (10 MB).
6. **Agent voice:** browser built-in speech synthesis (free, no download, many languages; quality depends on the device). A server-side voice (e.g. Kokoro, licence check per voice) is an optional later upgrade.

## Consequences
+ Natural spoken interview on any modern browser, no per-minute cost, accessible typed path, audio never retained.
− Voice quality varies by device; end-of-turn timing (2.5 s) needs tuning with real candidates; GPU memory on a 6 GB laptop is tight (measured in the PR); hosted deployment (D36) needs a GPU or a hosted speech API with a data-processing agreement.
