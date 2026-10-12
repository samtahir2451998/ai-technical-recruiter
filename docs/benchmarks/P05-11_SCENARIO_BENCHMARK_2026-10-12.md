# P05-11 scenario benchmark — 2026-10-12

Measured on the owner laptop (Windows 11, WSL2 Ubuntu 24.04 with 4 vCPU / 4 GB, Docker Engine 29.9.0, gVisor 20261005.0 `--platform=kvm`).
Command: `AITR_SANDBOX_DOCKER="wsl.exe -d Ubuntu-24.04 -u root -e docker" AITR_SANDBOX_BENCHMARK=3 dotnet test src/backend/tests/Aitr.SandboxWorker.Tests --filter Benchmark_published` (exit 0, 4 m 29 s).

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
