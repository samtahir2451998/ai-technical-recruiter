# ADR-0001 — ASP.NET Core 10 modular monolith

- **Status:** Accepted (binding stack 2026-10-08)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** PRODUCT_MASTER_HANDOFF §F, ARCHITECTURE.md

## Context
Greenfield pilot in 90 days; small team; strong tenant and evidence boundaries needed; microservices would add operational cost early.

## Decision
One ASP.NET Core 10 LTS Web API host with modules (Identity/Tenant, Jobs, Candidates, Assessments, Scenarios, Execution, AIInterview, Evidence/Scoring, Reviews, Compliance, Integrations, Billing, Audit). The Python AI service and the sandbox worker are separate processes and trust zones. Asynchronous work uses an outbox plus a durable queue.

## Consequences
+ Simple deployment and debugging. − Module boundaries must be enforced by review and architecture tests. Revisit splitting only with measured need.
