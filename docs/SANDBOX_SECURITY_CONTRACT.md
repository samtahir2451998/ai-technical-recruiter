# Sandbox worker security contract (P05-03) — v1.2, 2026-10-12 (black-box mode added in Phase 5 PR 2)

Status: **Draft for owner review + isolation design review** (CLAUDE.md rule 5, ADR-0005, THREAT_MODEL TB6/TB7).
Plan and owner decisions: `docs/PHASE5_SANDBOX_PLAN.md`. Machine-readable contracts: `docs/contracts/sandbox-job.v1.schema.json`, `docs/contracts/sandbox-result.v1.schema.json`.

## 1. Trust zones
| Zone | Trusted? | Holds |
|---|---|---|
| API (ASP.NET Core) | Yes | App DB access, candidate files, result verification key (public) |
| Sandbox worker (separate process, `src/backend/src/Aitr.SandboxWorker`) | Yes, minimal | Worker bearer token, container runtime access, result signing key (private). **No database credentials** |
| Run container (one per run) | **No — hostile** | Candidate files, scenario tests, nothing else |
| Assessment DB container (SQL tasks, one per run) | **No** | Scenario seed data only |

Rules:
- The API, website and AI service **never** get the container runtime socket. Only the worker does, and the worker accepts no inbound network connections.
- The worker talks only to two internal API endpoints over HTTPS with a bearer token (`/internal/sandbox/v1/claim`, `/internal/sandbox/v1/runs/{id}/result`). They live outside `/api` (no cookies, no CORS), answer 404 while no token is configured, and in production must be reachable only from the worker's network.
- The API stores only the SHA-256 of the token (`Sandbox:WorkerTokenSha256`) and the worker's public key (`Sandbox:ResultKeys:<keyId>`).
- The worker runs on its own host in production (not the app server). On this laptop it runs inside WSL2 Ubuntu.

## 2. Job flow
1. API validates the submission (§4), stores it in `app.sandbox_runs` (tenant-scoped, RLS; status `Queued`; unique per item + submission hash, so repeats are idempotent).
2. Worker asks the API for work; the API claims through the narrow SECURITY DEFINER function `app.sandbox_claim` (`FOR UPDATE SKIP LOCKED`, `Running` + 5-min lease). A run whose lease expires is retried; after **3** attempts it becomes **NOT ASSESSED** (`SandboxUnavailable`).
3. Worker creates a fresh run, executes, destroys it (§5–§6), writes a signed result (§7).
4. API verifies the signature, then checks the result names the same run, workspace, item, scenario and submission hash. Invalid signature → `app.sandbox_reject_result` marks the run NOT ASSESSED (`ResultTampered`) and a warning is logged (run id only). Mismatch → NOT ASSESSED. A result from plain runc is accepted only when `Sandbox:AllowDevIsolation` is on (Development only).

Every job carries `tenantId`, `assessmentId`, `itemId`, `scenarioId` + `scenarioVersion`. Worker rejects a job with any of these missing. Logs hold job IDs, statuses, timings and exit reasons only — **never candidate code, output, names or emails**.

## 3. Images
- Built by us from bases pinned by digest in each scenario `Dockerfile` (`scripts/sandbox/build-images.sh`, the only step with network). The job only names a scenario; the worker takes the image from its own catalog (`src/sandbox/scenarios/*/manifest.json`), resolves it to its image ID once, runs it with `--pull never`, and records that ID in the signed result.
- Scenario tests, NuGet packages and project files are **baked into the image** (`/scenario`, read-only). Builds run offline (`--no-restore`).
- Runs use the fixed non-root uid 10001. No package manager use at run time. Candidate files enter through a tar stream on stdin built by the worker (regular files only) — no host folder is mounted.

## 4. What a candidate may submit
- Only paths listed in the scenario manifest's `editablePaths` (e.g. `src/**/*.cs`, `sql/answer.sql`). **Project files, build props/targets, test files, `global.json`, NuGet config are never editable** — these would run code at build time or change the tests.
- Path checks: relative only, no `..`, no absolute paths, no symlinks, UTF-8 text only, max **200 files**, **512 KB** total, **128 KB** per file.
- Violations → submission rejected with a plain message (not a scored failure).

## 5. Run container settings (every run, no exceptions)
| Control | Setting |
|---|---|
| Runtime | gVisor `runsc` (production: mandatory; laptop: works on WSL2 with `--platform=kvm`, verified 2026-10-12). Docker log driver `none` (output never stored by Docker) |
| Network | `--network none` (SQL tasks: private `--internal` network shared only with that run's DB container; gVisor skips Docker's name server, so the runner gets the DB address as a `--add-host db:<ip>` entry) |
| User | `--user 10001:10001` |
| Privileges | `--cap-drop ALL`, `--security-opt no-new-privileges`, default seccomp, never `--privileged`, no devices |
| Filesystem | `--read-only` root; candidate files mounted read-only at `/input`; writable `--tmpfs /work` (256 MB, `nosuid,nodev`) and `/tmp` (64 MB) |
| Mounts | No host paths except the per-run read-only input folder. **No runtime socket**, no `/proc`/`/sys` host mounts |
| CPU / memory | `--cpus 1`, `--memory 1g`, `--memory-swap 1g` |
| Processes | `--pids-limit 256` **and** `--ulimit nproc=256:256` (gVisor ignores the pids cgroup for guest processes; nproc verified 2026-10-12), `--ulimit nofile=1024` |
| Time | Build 60 s, tests 60 s, enforced by the worker (kill + remove on timeout) |
| Output | Worker reads at most **1 MB** of stdout+stderr, then kills the run; result marked `OutputLimit` |
| Lifetime | `--rm`; worker also force-removes the container, network, DB container and input folder in a `finally` step |
| Environment | Only fixed variables (`DOTNET_CLI_TELEMETRY_OPTOUT=1`, `DOTNET_NOLOGO=1`, run nonce). No secrets, no connection strings to anything but the run's own DB |

Default limits approved by owner 2026-10-12; a scenario may tighten them, raising them needs owner OK.

## 5b. Black-box test mode (.NET scenarios, PR 2)
The three real .NET scenarios never load candidate code into the test process:
- After the build, the worker starts the candidate's API **as uid 10001** (`docker exec -d`, `serve` command in the manifest); it listens on `127.0.0.1:5080` inside the run's own network namespace (still `--network none`).
- The prebuilt black-box tests (`/opt/blackbox`, baked into the image, no reference to the candidate's project) run **as uid 10002** with their own `HOME`, `DOTNET_CLI_HOME` and `TMPDIR` under `/results`, a tmpfs owned by uid 10002 with mode `0700`. uid 10001 cannot read or write it, cannot signal or trace uid 10002's processes (different user, no capabilities), and the worker reads the results file as uid 10002.
- Tests use fresh random data on every run, so hard-coded answers do not pass. The API's console output (`/work/server.log`, last 64 KB) is appended to the candidate's output so crashes can be debugged.
- Unit-test style (in-process) grading remains only in the fixture scenario used by sandbox tests.

## 6. SQL tasks (D24: PostgreSQL only for pilot)
- Per run: a new database container from the scenario image (`postgres:18` base; gVisor, 1 CPU, 512 MB, pids/nproc 128, read-only root with tmpfs data, no published ports) on a new `--internal` network with only the run container. Random one-time superuser password created by the worker, known only to the scenario harness.
- The candidate's SQL runs as the low-privilege role `candidate` (no superuser: no `COPY ... PROGRAM`, no server file reads); psql backslash commands are refused at submission (§4).
- The app database is unreachable (different host and network; its credentials never reach a run).
- Both containers and the network are deleted after the run (also on worker start-up, by label `aitr.sandbox=1`).

## 7. Result and anti-tampering
- The **worker** (trusted) decides pass/fail. After the test command it reads the results file itself (`docker exec cat`, max 4 MB) and checks:
  - reported test names exactly match the manifest's `expectedTests` (missing, extra or duplicate names → `ResultTampered`, NOT ASSESSED);
  - the test command's exit code agrees with the results (all passed ⇔ exit 0, otherwise `ResultTampered`);
  - no readable results → every test NotRun, `TestsFailed` (this can only count against the candidate, so it is not treated as tampering).
- Result JSON (`sandbox-result.v1`) holds: ids, image ID, isolation used, SHA-256 of every submitted file and of the whole submission (P05-09), per-test outcome, exit reason, durations, output hash. Output text travels next to the signed bytes, size-capped, and must match the signed hash.
- Worker signs the exact result JSON bytes with **ECDSA P-256 / SHA-256** (built into .NET, no extra package); the API verifies those same bytes. The API holds only public keys. Keys and token come from files/user secrets/environment, never the repo (`Aitr.SandboxWorker keygen`).
- Deterministic results are final: AI explanations may describe them but cannot change them (rule 7).

## 8. Exit reasons (`exitReason`)
`Completed` · `BuildFailed` · `TestsFailed` · `Timeout` · `MemoryLimit` · `OutputLimit` · `ProcessLimit` · `ResultTampered` · `SandboxUnavailable` · `InvalidSubmission`.
`BuildFailed` / `TestsFailed` / `Timeout` / `MemoryLimit` / `OutputLimit` / `ProcessLimit` / `InvalidSubmission` are the candidate's outcome (shown with evidence). `ResultTampered` → NOT ASSESSED + HUMAN_REVIEW. `SandboxUnavailable` → NOT ASSESSED + free retake (D15). Never a silent fail.

## 9. Known residual risks (for isolation review)
1. In-process (unit-test) grading can be faked by candidate code (e.g. rewriting the results file). Since PR 2 every published .NET scenario uses black-box mode (§5b), so this applies only to the internal fixture. SQL grading runs in a separate container from the candidate's SQL. Remaining black-box risk: a candidate can read the test project inside the image (tests are not secret) and could special-case test traffic; random data per run limits this. The expert review must judge it.
2. Memory exhaustion inside a .NET test run sometimes ends as `TestsFailed` instead of `MemoryLimit` (the test host reports the crash). Either way nothing passes.
3. What candidate code prints inside .NET tests is swallowed by the test runner, so the output cap is mainly hit by builds and SQL harnesses; the results file has its own 4 MB cap.
4. Worker has container-runtime rights (root-equivalent on its host) — hence its own host, no inbound ports, no database credentials.
5. On this laptop gVisor needs `--platform=kvm` (default `systrap` crashes on WSL2); production hosts must be re-verified. Real candidate code only with gVisor (or a microVM) on a dedicated host.
6. Side channels (timing, CPU cache) between concurrent runs are not addressed; accepted for pilot, revisit before scale.
7. Expert isolation review is required before any real candidate (CLAUDE.md rules 5 and 8). This document is not that review.

## 10. Abuse tests (P05-10)
Real gVisor runs: `src/backend/tests/Aitr.SandboxWorker.Tests/SandboxAbuseTests.cs` (only where the sandbox is installed: set `AITR_SANDBOX_DOCKER`; skipped in CI). Rules/signing/judging: `SandboxRulesTests.cs` (CI). API: `src/backend/tests/Aitr.IntegrationTests/SandboxRunTests.cs` (CI).

| Attack | Expected | Test |
|---|---|---|
| Fork bomb (2,000 processes) | contained, not passed as sandbox failure; next run passes | `Fork_bomb_is_contained_and_the_next_run_still_works` |
| Infinite loop | `Timeout` at the limit | `Infinite_loop_is_stopped_at_the_time_limit` |
| Allocate memory without end | `MemoryLimit` (or `TestsFailed`, risk 2); nothing passes | `Memory_blow_up_is_killed` |
| Print without end | `OutputLimit` at 1 MB | `Huge_output_is_cut_at_the_output_limit` |
| Network / DNS out, write to `/`, container socket, host drive, capabilities | all fail | `Network_host_files_and_container_socket_are_out_of_reach` |
| SQL: run a program, read server files | permission denied | `Sql_answer_cannot_run_programs_or_read_server_files` |
| Edit test file / project file | `InvalidSubmission`, nothing runs | `Editing_tests_or_project_files_is_rejected_before_anything_runs`, `Unsafe_or_non_editable_paths_are_rejected` |
| `../x`, absolute path, oversize, duplicates, psql `\!` | refused | `SandboxRulesTests` |
| Extra / missing / duplicate tests, exit code mismatch | `ResultTampered` | `Judge_passes_only_when_names_and_exit_code_agree` |
| Results file with a DTD (XXE) | refused | `Trx_with_a_dtd_is_refused` |
| Forged signature, changed output, other workspace's files, dev isolation in production | NOT ASSESSED | `Signed_result_verifies_and_any_change_is_detected`, `Forged_mismatched_or_dev_isolation_results_are_not_assessed` |
| Missing / wrong worker token | 401; endpoints off (404) without a configured token | `Worker_endpoints_need_the_worker_token_and_are_off_without_one` |
| Worker keeps failing on a run | NOT ASSESSED (`SandboxUnavailable`) | `Unsafe_files_are_refused_and_a_run_that_keeps_timing_out_is_not_assessed` |
| Job without workspace / item | worker refuses (`InvalidSubmission`) | code path in `SandboxRunner.Problem`, no separate test |
| Disk fill | write fails at the 256 MB tmpfs cap | manual check 2026-10-12 (PHASE5 plan); no automated test |
