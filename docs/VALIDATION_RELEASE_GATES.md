# Release and quality gates

## Phase gate template
Requirements and acceptance list approved; architecture/ADR updated; threat impact screened; branch change reviewed; unit/integration/UI tests executed and evidenced; migration/rollback checked if any; SBOM/licensing updated; artifacts and docs updated; human sign-off. If not run, mark NOT RUN.

## Day-90 pilot acceptance (synthetic/sample data first)
1. Invite candidate -> join -> accommodation selection -> Stage1 -> Stage2 -> Stage3 -> completed -> reviewer report end to end.
2. At least five expert-reviewed .NET/SQL scenarios with fixed expected behavior, seeded fixtures, versioned rubrics and deterministic test results.
3. At least one AI-assisted task and one flawed-agent-output recovery task with protected tool scopes.
4. Every final competence claim has evidence ID/sha256 and rubric version or is NOT_ASSESSED. Reviewer can override with audit.
5. Two model adapters or one model swap dry-run verifying application contracts remain stable; measured quality and latency regression reported honestly.
6. Tenant-isolation red-team negative suite passes including artifacts/queues/export; sandbox escape/security tests and threat review performed by qualified reviewers.
7. Data deletion, consent withdrawal, non-voice accessibility route and human correction workflow tested.
8. No paid inference calls; model license manifest and production database hosting/licensing decision documented (PostgreSQL, ADR-0003); any paid inference adapter requires a documented gate change (ADR-0004).
9. Observability, backups/restores, health/readiness, safe degraded mode and recovery runbook tested.
10. At least one full trial with engineer reviewers; record unresolved issues. No claim of validated hiring efficacy without appropriate study.

## Future 9/10 AI resilience evidence (not a release badge)
- Reproducible model-swap validation under defined error/score tolerance.
- Quantified expert inter-rater agreement and assessment validity for actual job context.
- Adversarial AI-agent code oversight cases and scenario provenance.
- Meaningful external customer adoption and retention, enterprise integrations and audited operational controls.
- Independent accessibility, privacy and security evaluation.

## Stop-ship
Uncontained code execution; cross-tenant leak; missing legal basis for processing real candidate data; automatic discriminatory scoring; unlicensed model voice/data/software; unverifiable scores presented as fact; unknown critical vulnerabilities.


## Phase 0 UI research hard gate
`COMPETITOR_LINKS_PENDING` => Phase 0 UI/design gate BLOCKED; Claude Code must explicitly ask owner for competitor links, not silently invent review. `COMPETITOR_REVIEW_APPROVED` requires documented authorized website inspection, an original UI blueprint for all five portals and explicit owner approval. No frontend feature implementation until cleared. Pilot gate requires five-role journey and permission E2E tests.
