# Development setup — commands are examples, not executed

Prerequisites: Git, .NET SDK approved LTS, PostgreSQL (version pinned at P00; local via approved container or installer), pgAdmin, Python 3.10 (already installed; owner decision 2026-10-09 to reuse it — note 3.10 reaches end of security support around Oct 2026, revisit before production), Node (if frontend tooling chosen), Docker Engine for approved local infrastructure, Claude Code, hardware capable of chosen model. All version pinning must be reviewed at P00.

```powershell
# From the NEW project repository root on Windows PowerShell
claude
# Inside Claude Code paste START_HERE.md trigger or invoke /project:start
```

After human approval at P01, expected implementation commands will be along these lines (actual paths may differ):

```powershell
dotnet restore
dotnet build --no-restore
dotnet test --no-build
python -m pytest
```

**Local LLM:** installer, model and model checkpoint downloads only after checkpoint license and hardware gate approval. Ollama endpoint should bind loopback/private network; no public unauthenticated inference port. Real voice and agentic coding require capacity benchmarks.

**Secrets:** provide `.env.example` with placeholders only once modules are scaffolded; never commit connection strings, tokens, candidate media or model auth data. Create the PostgreSQL database and an application role with least privilege (no superuser for the app); pgAdmin is a management UI, not the data engine.


## Binding stack decision (2026-10-08; database amended to PostgreSQL 2026-10-09)
- Frontend: React + TypeScript + Vite single-page application, deployed as static assets on Cloudflare Workers Static Assets. Frontend code is untrusted; access business data only via versioned ASP.NET Core APIs.
- Frontend components: Tailwind CSS, shadcn/ui and Radix UI; React Router, TanStack Query/Table, React Hook Form + Zod, Monaco; Vitest and Playwright. Validate exact versions and commercial licenses before installing.
- Backend: ASP.NET Core **10 LTS Web API**, modular monolith; EF Core with Npgsql (PostgreSQL), ASP.NET Core Identity / OpenIddict subject to design review; SignalR for application events. No NestJS and no separate Next.js server.
- Data: **PostgreSQL** (open source, PostgreSQL License) with pgAdmin for management — owner decision 2026-10-09, supersedes SQL Server. Pin and license-check exact versions; production hosting (managed vs self-hosted) to be decided.
- AI: Python FastAPI, locally hosted commercially permitted Qwen-family model (e.g. Qwen3-8B), Ollama during development; STT/TTS local. Model checkpoints and voices require individual license checks.
- Deploy: Cloudflare **frontend only**. Host ASP.NET API, SignalR, PostgreSQL and local AI separately, behind secure HTTPS endpoints and appropriate network restrictions. Configure specific origins, credential policies, secure tokens/session strategy, WebSocket upgrades, CSP and environment-specific API URLs. Do not expose database, model inference, or internal workers publicly.
- Use Cloudflare Git integration/CI for frontend preview and release, explicit approval for real deployment, and safe SPA route fallback; no secrets embedded in Vite client bundles.
- Keep all five role-based portals in the React SPA. Phase 0 competitor website links and owner-approved original UI remain mandatory before ANY frontend design/coding.

## Email (D30)
Development without settings writes emails to the local folder `%TEMP%\aitr-mail` (nothing is sent). To send real email through SMTP2GO
(free: 1,000/month, 200/day), create an SMTP user in SMTP2GO, verify your sender domain there, then store the settings as user secrets
(never in git):
```powershell
cd src/backend/src/Aitr.Api
dotnet user-secrets set "Email:Smtp:Host" "mail.smtp2go.com"
dotnet user-secrets set "Email:Smtp:Port" "587"
dotnet user-secrets set "Email:Smtp:Username" "<smtp2go user>"
dotnet user-secrets set "Email:Smtp:Password" "<smtp2go password>"
dotnet user-secrets set "Email:Smtp:From" "Technical Recruiter <no-reply@your-domain>"
```
When `Email:Smtp:Host` is set the API sends real email (TLS required) and logs a warning at 90% of `Email:Smtp:DailyLimit` (default 200).
Remove the Host secret to go back to the local folder.

## AI service for the interview (Phase 4)
The API calls the local AI service for interview questions. Use the same random secret on both sides (never in git):
```powershell
$key = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
cd src/backend/src/Aitr.Api; dotnet user-secrets set "Ai:Key" $key
cd ../../../ai; $env:AITR_AI_KEY = $key; .venv\Scripts\uvicorn aitr_ai.app:app --factory --host 127.0.0.1 --port 8100
```
Optional: `Ai:BaseUrl` (default http://127.0.0.1:8100), `Ai:MaxConcurrent` (default 2 for one laptop GPU). Without `Ai:Key` the interview
still runs, but AI questions pause with a "technical pause" message.

## Sandbox for candidate code (Phase 5)
Security rules: `docs/SANDBOX_SECURITY_CONTRACT.md`. Installed on the owner laptop 2026-10-12 (all free, open source):
WSL2 Ubuntu 24.04 (`%USERPROFILE%\.wslconfig`: 4 GB, 4 CPUs, mirrored networking), Docker Engine 29.9.0 and gVisor `runsc`
20261005.0 inside Ubuntu. `/etc/docker/daemon.json` there: runtime `runsc` = `--platform=kvm` (the default `systrap` crashes on WSL2),
`runsc-ptrace` as backup, log driver `none`. Docker Desktop is **not** used.

1. Build the scenario images (only step with network): `wsl -d Ubuntu-24.04 -u root -- sh scripts/sandbox/build-images.sh` (run from the repo folder under `/mnt/c/...`).
2. Create the worker's key and token once, outside the repo:
   ```powershell
   dotnet run --project src/backend/src/Aitr.SandboxWorker -- keygen "$env:USERPROFILE\.aitr-sandbox"
   ```
   It prints the two API settings. Put them in API user secrets (`cd src/backend/src/Aitr.Api`):
   `dotnet user-secrets set "Sandbox:WorkerTokenSha256" <hash>` and
   `dotnet user-secrets set "Sandbox:ResultKeys:worker-1" (Get-Content "$env:USERPROFILE\.aitr-sandbox\signing-public.pem" -Raw)`.
3. Run the worker (Windows side, Docker reached through WSL; `-e` = no shell in between):
   ```powershell
   $env:AITR_SANDBOX_API = "https://localhost:7160"
   $env:AITR_SANDBOX_TOKEN_FILE = "$env:USERPROFILE\.aitr-sandbox\worker-token.txt"
   $env:AITR_SANDBOX_KEY_FILE = "$env:USERPROFILE\.aitr-sandbox\signing-key.pem"
   $env:AITR_SANDBOX_SCENARIOS = "src/sandbox/scenarios"
   $env:AITR_SANDBOX_DOCKER = "wsl.exe -d Ubuntu-24.04 -u root -e docker"
   dotnet run --project src/backend/src/Aitr.SandboxWorker -- run
   ```
4. Live interview with coding tasks: start the AI service, API and website (see "AI service" and the session handoff), then the worker
   (step 3). Stage 2 opens the Orders API and SQL tasks; "Run tests" goes API → worker → gVisor → signed result → screen.
5. Scenario checks: `dotnet test src/backend/tests/Aitr.SandboxWorker.Tests --filter ScenarioTests` (starter must fail, reference must pass).
   Benchmark: set `AITR_SANDBOX_BENCHMARK=3` and `AITR_SANDBOX_BENCHMARK_OUT=<file.md>` and run the `Benchmark_published_scenarios_repeatedly` test.
6. New scenario version: add a new folder `src/sandbox/scenarios/<id>-v<n>/` (never edit a published one), rebuild images, then
   `python -I scripts/sandbox/lock-scenarios.py --write` (CI runs `--check`).
7. Sandbox attack tests (real gVisor, ~4 min): `$env:AITR_SANDBOX_DOCKER = "wsl.exe -d Ubuntu-24.04 -u root -e docker"; dotnet test src/backend/tests/Aitr.SandboxWorker.Tests`.
   Without `AITR_SANDBOX_DOCKER` (e.g. in CI) those tests are skipped; the rule/signing tests still run.
