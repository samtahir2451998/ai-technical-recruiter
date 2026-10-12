# Phase 5 sandbox plan (for owner approval) — 2026-10-12

Status: **PROPOSED — nothing installed.** Ticket P05-03 (security contract) comes first. Related: ADR-0005, THREAT_MODEL TB6/TB7, CLAUDE.md rule 5.

## 1. What the sandbox must do
Run a candidate's code (.NET build + tests, SQL against a throw-away database) and return pass/fail results that nobody — candidate, AI or recruiter — can change afterwards.

## 2. This laptop today (checked 2026-10-12)
| Item | Found |
|---|---|
| WSL2 | Enabled, **no Linux installed yet** |
| Docker | Not installed |
| Virtualisation in BIOS | On |
| RAM | ~11.7 GB (shared with Qwen 4b + Whisper) |
| CPU threads | 16 |
| GPU | RTX 4050, 6 GB (used by AI, not by sandbox) |

## 3. Options
| Option | Isolation strength | Cost | Works on this laptop? | Notes |
|---|---|---|---|---|
| **A. Docker Engine in WSL2 Ubuntu + gVisor (`runsc`)** — **APPROVED by owner 2026-10-12** | Strong (gVisor gives each run its own kernel layer) | Free (Docker Engine: Apache-2.0; gVisor: Apache-2.0; Ubuntu: free) | Yes (gVisor on WSL2 is not officially documented → we test it; fallback = plain Docker hardened for local dev only) | Same setup later on a small Linux server for the pilot |
| B. Docker Desktop | Weaker by default | Paid for firms >250 staff or >US$10M revenue; we'd be free today, but terms can change | Yes | Not needed — Engine in WSL2 does the same job free |
| C. Firecracker / Kata microVMs | Strongest | Free (Apache-2.0) | Unreliable (needs nested virtualisation inside WSL2) | Re-check for production only if gVisor review says so |
| D. Hosted sandbox service (e.g. E2B, Railway) | Depends on vendor | Monthly fee + candidate code leaves our servers | Yes | Conflicts with "local-only" phase-one rule; not recommended now |

Licences above are as published by each project; I'll re-check the exact versions on the day of install and record them in `LICENSE_REGISTER`.

## 4. Security design (the "contract", P05-03)
Every run gets a **new, single-use container** that is deleted afterwards.
- **No network** at all (`--network none`). Packages are pre-loaded into the image, so builds work offline (`dotnet build --no-restore`).
- **Not root**, all Linux capabilities dropped, `no-new-privileges`, default seccomp profile.
- **Read-only system files**; only a small temporary work folder (size-limited, deleted after run).
- **Limits:** CPU (e.g. 1 core), memory (e.g. 1 GB), max processes (e.g. 256 — stops fork bombs), time (e.g. 60 s build + 60 s tests), output capped (e.g. 1 MB, then cut off).
- **App never touches Docker directly.** A separate small "sandbox worker" process is the only thing allowed to start containers; the API sends it jobs through the database queue. The API and website never get the Docker socket.
- **Fixed images:** images pinned by hash (digest), built by us, never pulled from the internet at run time.
- **Results are signed:** the worker hashes the candidate's files + test results and signs them; the evidence screen shows "verified". AI explanations cannot change these results (rule 7).
- **SQL tasks (D24, PostgreSQL default):** a separate throw-away PostgreSQL container per run, on its own private network with only the candidate's runner — never the app database; deleted after the run.
- **If the sandbox is down:** coding task is marked **NOT ASSESSED** (never failed), candidate gets a free retake (D15).
- **Tenant scope:** every job carries the workspace ID; worker refuses jobs without one; logs contain no candidate code or names.

## 5. Abuse tests we will run (P05-10, minimal set)
Fork bomb · infinite loop · memory blow-up · disk fill · huge output · network call (must fail) · read host files / Docker socket (must fail) · reach app database (must fail) · tamper with result after run (signature check fails).

## 6. What needs your OK (install list)
| # | What | Size (approx.) | Cost |
|---|---|---|---|
| 1 | Ubuntu 24.04 LTS in WSL2 (`wsl --install -d Ubuntu-24.04`) | ~1–2 GB | Free |
| 2 | Docker Engine (inside Ubuntu, official apt repo) | ~0.5 GB | Free |
| 3 | gVisor `runsc` (official release, checksum verified) | ~50 MB | Free |
| 4 | Base images: `mcr.microsoft.com/dotnet/sdk:10.0` (MIT), `postgres:18` (PostgreSQL licence), pinned by digest | ~1.5 GB | Free |

Windows may ask for admin rights once (WSL install). RAM: I'll cap WSL2 at ~4 GB (`.wslconfig`) so Qwen + Whisper keep working.

**Pilot server later (not now):** the sandbox should NOT run on the same server as the app. A small separate Linux server with this exact setup — roughly PKR 1,500–5,000/month depending on size; prices to be checked when we get there. Needs a security review before real candidates (ADR-0005).

## 7. Build order
1. P05-03 security contract (doc + job/result JSON schema + ADR-0005 update) → owner review.
2. Install (items 1–4) → P05-04 .NET runner → P05-10 abuse tests (run early, not last).
3. P05-05 disposable PostgreSQL → P05-01 scenario catalog → P05-06/07/08 scenarios → P05-02 Monaco editor (Stage 2 arena design) → P05-09 hashing → P05-11 expert review (needs a human expert; I can't sign that off).

## 8. Owner decisions needed
1. **Option A approved by owner 2026-10-12** ("proceed"). Install blocked: Windows "Virtual Machine Platform" is off — owner must enable it (admin + restart).
2. SQL tasks: **PostgreSQL only for the pilot** — owner decided 2026-10-12 (D24).
3. Default limits: **1 core, 1 GB, 60 s + 60 s, 1 MB output** — owner approved 2026-10-12 (tunable per scenario).

## 9. Progress (2026-10-12)
- Owner: Phase 5 in **2 PRs**. PR 1 (P05-03, 04, 05, 09, 10) built and tested — see `docs/SESSION_HANDOFF.md`. PR 2 (P05-01, 02, 06, 07, 08, 11) next.
- Change from §4: the worker reaches the API over HTTPS with a token instead of a database role (no extra role, no RLS bypass).

