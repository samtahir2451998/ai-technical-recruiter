# P00-04 — Diagram review (2026-10-09)

**Branch:** p00-04-diagram-review · **Scope:** diagrams only (documents). **ERD changes are deferred to P00-05** (its ticket scope).

## Findings and changes
| Diagram | Gap found | Change made |
|---|---|---|
| 01 System architecture | Only Candidate + Recruiter portals; no credits, Hiring Assistant, guest view; LLM shown generically | All 5 portals + guest view; credits/ledger module; Hiring Assistant; dev model qwen3.5:4b on loopback, prod adapter per ADR-0004; SeaweedFS as object store candidate |
| 03 Interview sequence | No credit consumption, no crash path, single "Reviewer", no suggested/human verdict | Credit consumed at real start; platform-failure free retake; Stage 3 own-code check; Evaluator vs Recruiter roles; suggested verdict + human confirm/override |
| 04 Session state machine | No practice step, crash treated as pause, single "Reviewed" | Practice state; `PlatformFailed` → free retake (same credit, no expiry); quit = no refund; EvaluatorReviewed → Decided |
| 05 Deployment zones | No hosting target; dev vs prod unclear | Railway group (proposed, ADR-0011); prod AI adapter needs owner approval; sandbox placement per ADR-0005 |
| 06 Evidence graph | No NOT_ASSESSED branch, no context notes, no verdict chain | Evidence Trail incl. context notes, NOT_ASSESSED branch, blind second opinion, Decision Brief, human verdict |
| role_portals | No self-serve simple mode, no guest link | Owner/Member simple mode, guest reviewer path, break-glass note |
| 02 ERD | Missing packages/credits/workspace/guest-link/review-request entities; ERD omits TenantId on several tenant-owned entities | **Deferred to P00-05** |

## Issues raised for P00-05 (data review)
1. **`app.candidates` has no `tenant_id`** in `database/SCHEMA_PLAN.sql` — candidate PII would be shared across tenants. Must be tenant-scoped (or a deliberate, reviewed global identity with per-tenant profiles).
2. `execution_tests` and `evidence_links` lack `tenant_id` (rely on parent joins) — add for defense in depth and RLS.
3. ERD attribute drift vs schema (e.g. `ContentHash` vs `manifest_hash`, `Stage` string vs smallint).

## Tests
- Mermaid syntax: **rendered by GitHub** from the blocks below after push (visual check). No local Mermaid CLI installed — local syntax check **NOT RUN**.

## Diagrams (rendered)

### 01_system_architecture

```mermaid
%% Updated P00-04 (2026-10-09). Frontend on Cloudflare; backend, DB, AI gateway on Railway (proposed, ADR-0011).
flowchart TD
 subgraph SPA[React + Vite SPA on Cloudflare - five portals]
  C[Candidate portal]
  RE[Recruiter portal]
  EV[Evaluator portal]
  CA[Company Admin / Owner portal]
  PA[Platform Admin portal]
  GL[Guest reviewer view - scoped link]
 end
 C --> API[ASP.NET Core 10 Modular Monolith API + SignalR]
 RE --> API
 EV --> API
 CA --> API
 PA --> API
 GL --> API
 API --> SQL[(PostgreSQL + EF Core / Npgsql)]
 API --> OBJ[(Encrypted Evidence Object Store - SeaweedFS candidate)]
 API --> Q[Durable Jobs / Outbox]
 API --> BILL[Credits + Entitlements module - append-only ledger]
 BILL --> SQL
 API --> AIG[Python FastAPI AI Gateway - provider-neutral adapters]
 AIG --> LLM[Dev: qwen3.5:4b via Ollama on loopback / Prod: adapter per ADR-0004]
 AIG --> STT[Local STT - candidate]
 AIG --> TTS[Local TTS - license open D05]
 AIG --> HA[Hiring Assistant agent - Decision Brief draft]
 Q --> S[Isolated Sandbox Worker Pool - no network, non-root]
 S --> OBJ
 S --> Q
 API --> REV[Evidence Trail + Rubric + AI suggested verdict + Human verdict]
 REV --> SQL
 API --> OBS[OpenTelemetry + Prometheus]
 AIG --> OBS
 S --> OBS
```

### 03_interview_sequence

```mermaid
%% Updated P00-04 (2026-10-09): credit at start (D15), crash = free retake, Stage 3 own-code check (D18), suggested verdict + human verdict (D17, D26).
sequenceDiagram
 actor Candidate
 participant UI as React SPA Portal
 participant API as ASP.NET API
 participant DB as PostgreSQL
 participant AI as FastAPI AI Gateway
 participant Worker as Sandbox Worker
 actor Evaluator
 actor Recruiter
 Candidate->>UI: Accept invitation + notices (+ optional presence check consent)
 UI->>API: Onboarding, device check, practice task (free)
 API->>DB: Persist consent and session state
 Candidate->>UI: Start real assessment
 UI->>API: Start Stage 1
 API->>DB: Consume one credit (ledger) - first start only
 Candidate->>UI: Introduction (voice or text)
 UI->>API: Save answer
 API->>AI: Bounded follow-up
 AI-->>API: Schema-validated question + model trace
 API->>DB: Persist turn and references
 API-->>UI: Stage 2 task
 Candidate->>UI: Code + approve/reject agent steps
 UI->>API: Submit signed artifact ref
 API->>Worker: Queue isolated execution
 Worker-->>API: Deterministic tests + evidence hashes
 API->>DB: Save results / evidence
 alt Platform failure during session
  API->>DB: Mark free retake on same invitation (no new credit, no expiry)
 end
 API-->>UI: Stage 3 explain-your-own-code
 Candidate->>UI: Explain submitted solution
 API->>AI: Follow-up grounded in evidence
 AI-->>API: Question + cited evidence IDs
 API->>AI: Score proposals + suggested verdict (cited, with uncertainty)
 API->>DB: Persist transcript, proposals, NOT_ASSESSED where no evidence
 Evaluator->>API: Approve / amend / NOT_ASSESSED per skill (reason required)
 API->>AI: Draft Decision Brief (Hiring Assistant)
 Recruiter->>API: Confirm or override suggested verdict with reason
 API->>DB: Immutable human decision audit
```

### 04_session_state_machine

```mermaid
%% Updated P00-04 (2026-10-09): credit consumed on entering Stage1; platform failure gives free retake (D15); human verdict outcomes (D17).
stateDiagram-v2
 [*] --> Invited
 Invited --> Onboarding : token validated
 Invited --> Expired : invite deadline
 Onboarding --> Practice : notices/consent validated
 Practice --> Stage1 : candidate starts real assessment (credit consumed once)
 Onboarding --> Withdrawn : candidate withdraws
 Stage1 --> Stage2 : introduction complete
 Stage2 --> Stage3 : verified submission/timeout
 Stage3 --> AwaitingReview : technical viva complete
 Stage1 --> Paused : disconnect/accessibility pause
 Stage2 --> Paused : disconnect
 Stage3 --> Paused : disconnect
 Paused --> Stage1 : resume
 Paused --> Stage2 : resume
 Paused --> Stage3 : resume
 Paused --> Withdrawn : withdrawal (no refund)
 Stage1 --> PlatformFailed : our infrastructure failure
 Stage2 --> PlatformFailed : sandbox/AI outage
 Stage3 --> PlatformFailed : LLM/STT outage
 PlatformFailed --> Practice : free retake, same credit, no expiry
 AwaitingReview --> EvaluatorReviewed : evaluator confirms skills
 AwaitingReview --> Inconclusive : insufficient evidence
 Inconclusive --> EvaluatorReviewed : human confirmation
 EvaluatorReviewed --> Decided : recruiter confirms/overrides AI suggested verdict
 Decided --> Archived : retention process
```

### 05_deployment_zones

```mermaid
%% Updated P00-04 (2026-10-09): hosting per ADR-0011 (proposed). Dev laptop: PostgreSQL and Ollama bound to localhost only.
flowchart LR
 Browser[Candidate / Staff / Guest reviewer browser] --> CF[Cloudflare Workers Static Assets: React SPA]
 CF -.HTTPS API calls.-> Edge[Public API endpoint / WAF / rate limits]
 subgraph Railway[Railway project - proposed]
  API[ASP.NET Core 10 API + SignalR]
  DB[(Private PostgreSQL)]
  AI[Private FastAPI AI gateway]
  Q[Queue / Outbox]
 end
 Edge --> API
 API --> DB
 API --> AI
 AI -.prod adapter per ADR-0004, owner approval.-> LLMP[Model provider or self-hosted model]
 API --> Store[(Encrypted Artifact Store)]
 API --> Q
 Q --> Exec[Isolated assessment workers - placement per ADR-0005]
 Exec --> Store
 Exec --> Q
```

### 06_evidence_graph

```mermaid
%% Updated P00-04 (2026-10-09): Evidence Trail with context notes, suggested verdict and human verdict.
flowchart TD
 TASK[Versioned scenario + job competency] --> RUN[Sandbox tests / runtime results]
 TASK --> DIFF[Candidate code diff + agent action log]
 TASK --> VIVA[Transcript segment - own-code explanation]
 RUN --> HASH[Hashed Evidence Registry]
 DIFF --> HASH
 VIVA --> HASH
 NOTES[Integrity context notes - human acknowledgement] --> HASH
 HASH --> RULE[Versioned rubric criterion]
 RULE --> CHECK[Locked deterministic facts + AI score proposal with uncertainty]
 CHECK --> NA{Evidence present?}
 NA -->|No| NOTA[NOT_ASSESSED]
 NA -->|Yes| EVAL[Evaluator approve / amend - reason required]
 EVAL --> SECOND[Optional blind second opinion]
 EVAL --> BRIEF[Hiring Assistant Decision Brief + AI suggested verdict]
 SECOND --> BRIEF
 BRIEF --> HUMAN[Recruiter confirms or overrides verdict - reason required]
 HUMAN --> REPORT[Auditable report - Evidence Trail]
 REPORT --> APPEAL[Candidate correction / appeal]
```

### role_portals

```mermaid
%% Updated P00-04 (2026-10-09): self-serve Owner/Member simple mode (D21), guest reviewer scoped link (D22), break-glass.
flowchart TD
 U[Visitor] --> T{Access path?}
 T -->|Platform staff| A[Super Admin Portal - break-glass for candidate data]
 T -->|Sign-up / member of workspace| W{Workspace mode}
 T -->|Candidate invitation link| C[Candidate Portal]
 T -->|Guest reviewer link - one candidate, expiring| G[Guest Review View]
 W -->|Simple| SM{Simple role}
 W -->|Full| R{Full role}
 SM --> OW[Owner = Company Admin + Recruiter + Evaluator]
 SM --> ME[Member = Recruiter, optional review toggle = Evaluator]
 R --> CA[Company Admin Portal]
 R --> RE[Recruiter Portal]
 R --> EV[Technical Evaluator Portal]
 A --> API[ASP.NET Core Policy Enforcement]
 OW --> API
 ME --> API
 CA --> API
 RE --> API
 EV --> API
 C --> API
 G --> API
 API --> TEN[(Tenant-scoped PostgreSQL data)]
 API --> AU[(Audited access decisions)]
```
