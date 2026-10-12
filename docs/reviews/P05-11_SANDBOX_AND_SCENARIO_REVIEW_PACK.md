# P05-11 — Sandbox and scenario review pack (for the isolation / scenario reviewer)

Prepared 2026-10-12 by Claude Code for the owner or an outside expert. **This is not the review itself**: CLAUDE.md rules 5 and 8 require a
qualified person to approve isolation and scenarios before any real candidate code runs. Fill in the sign-off table at the end.

## 1. What is being approved
| Item | Where |
|---|---|
| Isolation design and settings | `docs/SANDBOX_SECURITY_CONTRACT.md` (v1.2), ADR-0005, THREAT_MODEL TB6/TB7 |
| Worker code | `src/backend/src/Aitr.SandboxWorker/` (runner: `SandboxRunner.cs`, grading: `ResultJudge.cs`) |
| API side (queue, worker endpoints, signatures) | `src/backend/src/Modules/Aitr.Modules.Execution/`, migration `SandboxRuns` |
| Candidate side (coding tasks in the interview) | `Aitr.Modules.Assessments/Endpoints/CodingEndpoints.cs`, `Engine/CodingSupport.cs`, frontend `pages/candidate/CodingArena.tsx` |
| Scenarios | `src/sandbox/scenarios/*-v1/` (manifest, starter, black-box tests, reference solution) |
| Host setup | `docs/LOCAL_SETUP.md` "Sandbox" (laptop); production host per ADR-0011 (Oracle Always Free, to be tested) |

## 2. Isolation checklist (each item has evidence; reviewer marks Accept / Change)
| # | Control | Evidence | How to check yourself |
|---|---|---|---|
| 1 | gVisor runtime for every run (`runsc`, platform kvm on WSL2) | live `docker inspect` 2026-10-12: `Runtime=runsc`; `dmesg` shows "Starting gVisor" | `docker inspect --format '{{.HostConfig.Runtime}}' <run>` during a run |
| 2 | No network (`--network none`); SQL uses a private `--internal` network with only its DB | inspect: `Network=none`; test `Network_host_files_and_container_socket_are_out_of_reach` | same inspect; the probe test |
| 3 | Non-root uid 10001, all capabilities dropped, `no-new-privileges`, not privileged | inspect: `User=10001:10001`, `CapDrop=[ALL]`, `CapEff: 0000000000000000` | `grep CapEff /proc/self/status` inside a run |
| 4 | Read-only root; writable tmpfs only (`/work` 256 MB, `/tmp` 64 MB, `/results` 64 MB mode 0700 uid 10002); no host mounts; no Docker socket | inspect: `ReadonlyRootfs=true`, `Mounts=[]`; `touch /x` denied; no `/var/run/docker.sock`; `/mnt` empty | as left |
| 5 | Limits: 1 CPU, 1 GB memory (= swap), pids 256 **and** nproc 256 (gVisor ignores the pids cgroup), nofile 1024, 60 s build + 60 s tests, 1 MB output | inspect values; abuse tests (fork bomb, memory, loop, output flood) | `SandboxAbuseTests` |
| 6 | Candidate files enter only by a tar stream of validated regular files; only editable paths; no project/test files | `SandboxSubmissionRules`, API + worker both check; tests `Unsafe_or_non_editable_paths_are_rejected`, `Editing_tests_or_project_files_is_rejected…` | try saving `Program.cs` in the coding screen → refused |
| 7 | Black-box grading for .NET (tests run as uid 10002, never load candidate code) | contract §5b; reference passes / starter fails for all three API scenarios | read `blackbox/*.cs` — no reference to the candidate project |
| 8 | SQL answers run as a non-superuser role; psql backslash commands refused | `Sql_answer_cannot_run_programs_or_read_server_files` (`COPY … PROGRAM`, `pg_read_file` denied) | — |
| 9 | Worker decides pass/fail; results signed (ECDSA P-256) and verified by the API; plain-runc results refused outside Development | `ResultJudge`, `SandboxResultSigning`, `SandboxRunTests` (forged/mismatched/dev-isolation → NOT ASSESSED) | — |
| 10 | Worker has no DB credentials; talks to two internal endpoints with a bearer token; endpoints off without a token | live curl 2026-10-12 (401/401/204/400; not in OpenAPI; no CORS) | — |
| 11 | Everything removed after each run (containers, network); stale leftovers removed at worker start | live check: 0 containers, 0 networks after runs | `docker ps -a --filter label=aitr.sandbox=1` |
| 12 | Logs hold ids, timings, outcomes only — never candidate code or names | worker log sample in the PR | read `%TEMP%\aitr-worker.log` style output |

## 3. Scenarios (all synthetic, original, draft — not yet reviewed by a domain expert)
| Scenario | Skill | Candidate edits | Graded by | Starter | Reference |
|---|---|---|---|---|---|
| `orders-api-bugfix@1` | .NET bug fixing (filtering, decimal maths, 404 handling) | `OrderService.cs` | 4 black-box HTTP tests, random data | 1/4 pass | 4/4 |
| `notes-access-fix@1` | Security: broken access control (IDOR) | `NoteService.cs` | 4 black-box HTTP tests, random users | 1/4 pass | 4/4 |
| `tickets-concurrency-fix@1` | Concurrency: check-then-act race | `ReservationService.cs` | 3 black-box tests incl. 30–60 parallel bookings | 2/3 pass (oversells) | 3/3 |
| `sql-weekly-report@1` | SQL performance (sargable predicate + index) | `answer.sql` | 5 checks in a fresh PostgreSQL 18 (result, data unchanged, no full scan) | 4/5 (full scan) | 5/5 |

Interview content `2026-10-12-draft-c` uses `orders-api-bugfix@1` and `sql-weekly-report@1` in Stage 2 (30 minutes). The other two are
in the catalog for Role Blueprints (Phase 8). Published versions are locked by `src/sandbox/scenarios/catalog.lock.json` (CI check).

**Reviewer questions for scenarios:** right difficulty for ~10–12 minutes each? Instructions clear and fair? Any way to pass without the
real skill (e.g. special-casing test traffic)? Accessibility of the coding screen (keyboard, screen reader) acceptable?

## 4. Deterministic benchmark (measured 2026-10-12, this laptop: WSL2, gVisor kvm, 4 vCPU / 4 GB for WSL)
| Scenario | Code | Runs | Outcomes (exit reason, passed/total) | Build ms (min–max) | Test ms (min–max) | Total ms (min–max) |
|---|---|---|---|---|---|---|
| notes-access-fix-v1 | starter | 3 | TestsFailed 1/4 | 5472–6344 | 3382–4244 | 11252–16318 |
| notes-access-fix-v1 | reference | 3 | Completed 4/4 | 5336–5641 | 3067–4378 | 10606–12396 |
| orders-api-bugfix-v1 | starter | 3 | TestsFailed 1/4 | 5441–6020 | 2957–4196 | 11383–12085 |
| orders-api-bugfix-v1 | reference | 3 | Completed 4/4 | 5544–7139 | 3222–4020 | 11490–14598 |
| sql-weekly-report-v1 | starter | 3 | TestsFailed 4/5 | 0–0 | 944–1208 | 5459–6453 |
| sql-weekly-report-v1 | reference | 3 | Completed 5/5 | 0–0 | 1229–1311 | 6070–6607 |
| tickets-concurrency-fix-v1 | starter | 3 | TestsFailed 2/3 | 5280–5653 | 3905–4343 | 11510–12004 |
| tickets-concurrency-fix-v1 | reference | 3 | Completed 3/3 | 5128–5622 | 4027–4218 | 11572–11956 |

Each scenario ran 3 times as starter and 3 times as reference (24 real gVisor runs, `Benchmark_published_scenarios_repeatedly`, AITR_SANDBOX_BENCHMARK=3). **Every starter/reference got the same grade on every run** (the test fails otherwise). Build/test times exclude container start; Total includes start, DB seeding (SQL) and clean-up. Laptop numbers only — re-measure on the production host.


## 5. Known limits and open items
- Grading is deterministic, but runs take ~10–20 s each on this laptop; parallel capacity on the production host is not measured yet.
- Candidates can read the black-box test project inside the image (tests are not secret); random data limits gaming.
- Memory exhaustion in a .NET run may show as TestsFailed instead of MemoryLimit (nothing passes either way).
- Output stored as text without redaction and no retention purge yet (DATA_CLASSIFICATION gap).
- Production host (Oracle Always Free, ARM64) not yet tested; images must be rebuilt for ARM64 and the 26+ sandbox tests re-run there.
- Worker endpoints need an IP allow-list or private tunnel before launch.

## 6. Sign-off
| Area | Decision (Accept / Change / Reject) | Name | Date | Notes |
|---|---|---|---|---|
| Isolation design (section 2) | Accept | Usama Tahir (repo owner) | 2026-10-12 | Approved by the owner in the Claude Code chat, based on the evidence in this pack and the live checks shown to him; no separate item-by-item walkthrough was done |
| Scenarios (section 3) | Accept | Usama Tahir (repo owner) | 2026-10-12 | Same as above |
| Ready for real candidates | Accept for the pilot (owner decision) | Usama Tahir (repo owner) | 2026-10-12 | Conditions still open: production host (Oracle, ARM64) re-tested with the sandbox suite; worker endpoints locked to the worker's network; output retention decided |
| Independent expert review | **Pending** | — | — | Recommended before the first paying customer (CLAUDE.md rule 8). Recorded by Claude Code at the owner's request; Claude did not approve its own work |
