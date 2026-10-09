# Phase 0 Execution Plan and P00-01 Report

**Ticket:** P00-01 — Inventory requirements and create greenfield repo plan
**Date:** 2026-10-09 · **Status:** DRAFT — awaiting owner review
**Branch:** none — the folder is **not a Git repository** and Git is not installed (blocker B1)
**Scope:** documents only. No code, installs, downloads, commits or deployments.

## 1. Environment inventory (evidence: read-only PowerShell checks, 2026-10-09)
| Item | Found | Required by docs | Gap |
|---|---|---|---|
| Git | not found | Git + one branch per ticket | **Blocker B1** |
| .NET SDK | not found | .NET 10 LTS SDK | Needed for P01 |
| Node.js / npm | not found | Node LTS (Vite, React) | Needed for P01-05 |
| Python | 3.10.11 (`py` launcher present) | 3.12 | Upgrade or approve 3.10 |
| Docker | not found | Docker Engine for local infra + sandbox | Needed for P01-10, P05 (licensing note B4) |
| PostgreSQL / psql | not found | PostgreSQL (version pinned at P00) | Needed for P01-02 |
| Ollama | not found | Ollama for dev inference | Needed for P03 (after license gate) |
| WSL | present | — | Option for Linux containers/sandbox |
| CPU | Intel i5-13450HX | — | — |
| RAM | 11.7 GB | "hardware capable of chosen model" | Tight for LLM + DB + IDE together (B3) |
| GPU | NVIDIA RTX 4050 Laptop, 6,141 MiB VRAM, driver 595.79 | Local LLM/STT/TTS | Qwen3-8B fit unverified (B3) |
| Disk C: free | 97 GB | Model weights, images | Adequate for dev |

Commands run: `Get-Command` for git/dotnet/node/npm/python/py/docker/psql/ollama/nvidia-smi/wsl; `python --version`; `nvidia-smi --query-gpu=...`; `Get-CimInstance Win32_ComputerSystem/Win32_Processor/Win32_VideoController`; `Get-PSDrive`. Exit: success (tools absent reported as "not found").

**Update 2026-10-09 (owner-authorized installs via winget, hashes verified by winget):** Git 2.55.0.windows.5 (GPL-2.0), .NET SDK 10.0.401 (MIT), Node.js 24.20.0 / npm 11.19.0 (MIT), Ollama 0.40.1 (MIT, runtime only — no model pulled) installed and version-checked. Git identity set globally (samtahir2451998). `git init -b main` done — **no commits**. Python 3.10.11 kept by owner decision. PostgreSQL 18.6 installed interactively (owner set the superuser password; not known to Claude); service `postgresql-x64-18` running, automatic start; initially listened on all interfaces (finding S1) — **resolved with owner approval**: `listen_addresses = 'localhost'` (backup `postgresql.conf.bak-2026-10-09`), now listening on 127.0.0.1/::1 only. Incident during the change: Windows PowerShell 5 `Set-Content -Encoding UTF8` wrote a BOM, PostgreSQL failed to start ("syntax error … line 1"); fixed by rewriting the file without BOM; service running. Lesson: write PostgreSQL config without BOM. pgAdmin 4 bundled. qwen3.5:4b pulled (Ollama ID d8b0f5e9760c, 3.3 GB, Apache-2.0 license shipped with model), runs 100% GPU, Ollama bound to 127.0.0.1:11434. Single smoke prompt: 36 tokens, ~13.5 tok/s, 60.4 s wall incl. cold load — **not a benchmark** (P00-07 defines the real one). Docker pending license answer. GitHub private repo `samtahir2451998/ai-technical-recruiter` created; push pending owner sign-in. Git first attempt failed (installer exit 2, likely UAC cancel); retry succeeded.

## 2. Requirements inventory (source → requirement)
| Area | Requirement (summary) | Source |
|---|---|---|
| Product | Engineering competency verification, not autonomous hiring; senior .NET/SQL first | PRODUCT_MASTER_HANDOFF §A |
| Pilot scope | 3 stages, local LLM, typed + basic voice, sandbox, agent exercise, evidence graph, reviewer override, tenancy, audit, deletion, webhooks, telemetry | §B |
| Portals | 5 portals, routes, permission matrix, route + API guard tests | ROLE_BASED_PORTALS… |
| UI | Competitor research done; original blueprint v0.2 awaiting approval; originality rule; Claude Design | UI_BLUEPRINT, CLAUDE.md |
| Stack | React+TS+Vite on Cloudflare; ASP.NET Core 10; EF Core + Npgsql; PostgreSQL; FastAPI; Ollama/Qwen; local STT/TTS | CLAUDE.md binding stack |
| Security | STRIDE threat model; sandbox no Docker socket/root/egress; tenant-bound authz on every request | SECURITY_COMPLIANCE |
| Scoring | Deterministic tests not overridable; evidence or NOT_ASSESSED; no auto reject | §L, CLAUDE.md rule 7 |
| Privacy | No training on candidate data; consent records; retention/deletion; no face/emotion scoring | §M |
| Licensing | SBOM + per-model/voice license checks before install | SECURITY_COMPLIANCE, LICENSE_REGISTER |
| Commercial | Packages, credit ledger, Owner/Member self-serve (proposed) | UI_BLUEPRINT §11, D13–D23 |
| Gates | Phase gate template; Day-90 pilot acceptance (10 items); stop-ship list | VALIDATION_RELEASE_GATES |

**Contradictions / items to reconcile**
- Release gate 8 says "production SQL licensing decision documented" → now PostgreSQL; wording to update in P00-08.
- Release gate 8 "No paid inference calls" vs owner's stated post-deployment plan to use Claude API → record as future decision when owner confirms (currently out of scope: local-only during build).
- UI_BLUEPRINT §3.3 replay design conflicts with new originality rule → revise per §14.1 before approval.

## 3. Proposed greenfield repository layout (plan only — nothing created)
```
/                      CLAUDE.md, README.md, START_HERE.md, .editorconfig, .gitignore, LICENSE (owner decision)
/docs  /diagrams  /prompts  /database      (existing handoff content)
/src/backend           ASP.NET Core 10 solution (modular monolith)
   Api/                 host, auth, versioned endpoints, SignalR
   Modules/<Name>/      Identity.Tenant, Jobs, Candidates, Assessments, Scenarios, Execution, AIInterview,
                        Evidence.Scoring, Reviews, Compliance, Integrations, Billing, Audit
   Infrastructure/      EF Core + Npgsql, outbox, storage adapters
/src/frontend          React + TS + Vite SPA (5 portals) — only after UI approval
/src/ai-service        Python FastAPI provider-neutral inference gateway
/src/sandbox-worker    isolated execution worker (separate trust zone)
/scenarios             versioned .NET/SQL scenario repos + manifests + tests
/tests                 backend unit/integration, cross-tenant negative suite, e2e (Playwright), ai contract tests
/deploy                local compose files (no secrets), environment templates (.env.example placeholders)
/scripts               non-destructive helper scripts
```
Branching: `main` protected; one branch per ticket `p00-01-requirements-inventory`; no commits without owner approval.

## 4. Phase 0 ticket plan
| Ticket | Deliverable | Inputs | Acceptance (evidence) | Can start now? |
|---|---|---|---|---|
| P00-01 | This document | All docs, environment checks | Inventory + layout + plan + blockers reviewed by owner | **Done (draft)** |
| P00-02 | `docs/adr/` ADR-001..: stack, PostgreSQL, modular monolith, local inference, Claude Design, originality rule, pricing model; owner per open decision | OPEN_DECISIONS D01–D25 | Each ADR has context/decision/consequences/status; owners named | Yes |
| P00-03 | Filled `LICENSE_REGISTER` for every planned component with exact version + verified license URL | Public license pages | No row marked verified without a cited source; model/voice rows separate | Yes (web checks) |
| P00-04 | Diagram review notes + corrected Mermaid (incl. self-serve, credits, guest links) | diagrams/*.mmd | Diagrams match docs; diffs listed | Yes |
| P00-05 | ERD review + data classification (PII / sensitive / public) per table; tenant FK review | SCHEMA_PLAN.sql, ERD | Every table classified; tenant_id coverage gaps listed | Yes |
| P00-06 | STRIDE threat model + trust-boundary register (API, AI, sandbox, storage, queue, guest links, join requests) | SECURITY_COMPLIANCE | Each boundary has threats, mitigations, test IDs | Yes |
| P00-07 | Local hardware benchmark protocol (latency, VRAM, Stage-3 question quality rubric) for this RTX 4050 laptop | D01, D04 | Protocol only; **no model download** until owner approves | Yes (protocol) |
| P00-08 | Phase 0 gate report + Phase 1 readiness checklist | P00-01..07 | All blockers resolved or accepted by owner | After 02–07 |

Order: P00-02 → P00-03 → P00-04 → P00-05 → P00-06 → P00-07 → P00-08, one at a time with owner review between.

## 5. Blockers and risks
| ID | Blocker / risk | Impact | Proposed resolution |
|---|---|---|---|
| B1 | Git not installed; folder not a repository | Cannot follow branch-per-ticket rule | Owner installs Git and approves `git init` (no commits without approval) |
| B2 | .NET 10, Node, PostgreSQL, Docker, Ollama absent; Python 3.10 vs 3.12 | Phase 1 cannot start | Owner installs, or authorizes me to give exact commands; versions pinned in P00-03 |
| B3 | 6 GB VRAM / 11.7 GB RAM | Qwen3-8B + STT may not fit together; voice + coding agent concurrency unlikely | Benchmark protocol (P00-07) tests smaller Qwen variant and quantization; no claims until measured |
| B4 | Docker Desktop is free only for small businesses (per Docker's terms — to verify in P00-03) | Possible license cost | Use Docker Engine/Podman inside WSL2 if not eligible |
| B5 | Sandbox isolation on Windows laptop | Rule 5 needs strong isolation | Dev sandbox in WSL2 containers, no socket mount; microVM/gVisor review before any real candidate code |
| B6 | UI blueprint not approved; Claude Design drafts need originality fixes | Frontend blocked | Owner review → approve |
| B7 | Open decisions D13–D25 pending | Billing/sign-up design not final | Owner confirms |
| B8 | Product name undecided | Branding, domain | Later |

## 6. Tests
NOT RUN — no code exists; P00-01 is a documentation ticket. Environment evidence in §1.

## 7. Security / privacy / tenancy
No candidate data, secrets or credentials touched. Plan keeps tenancy enforcement (tenant_id, RLS as defense in depth, cross-tenant negative suite) and sandbox isolation as Phase 1/5 gates.

## 8. Review gate
Owner to review this plan, answer the questions in the session, and approve starting P00-02.
