# Threat model, privacy, license and jurisdictional gates

**Not legal advice.** Review regulatory requirements per launch jurisdiction and intended use with qualified counsel. For EU, evaluate GDPR and EU AI Act recruitment/high-risk classification and phased applicability at deployment date; for US check federal/state/local employment discrimination, biometric/video, NYC AEDT where relevant; for UK UK GDPR/ICO; for UAE/Saudi and other regions local data rules and transfer mechanisms. Maintain legal register with owner/date/source.

## High-risk assets / adversaries
Assets: candidate PII, resumes, voices, video, code, assessment outcomes, employer repositories, hiring decisions, model configuration, tokens. Attackers: malicious candidate submissions, prompt injection, cross-tenant access, compromised worker, malicious dependency, rogue recruiter and replay of signed links.

## Mandatory technical gates
- Threat-model STRIDE on API, AI tools, sandbox, artifact store, queue and tenant data.
- Tenant-bound authorization every request, cross-tenant negative tests on list/filter, session, blob, queue, cache and export.
- Scoped service credentials; workload identity where feasible, TLS, secrets rotation and audit.
- Harden sandbox, no Docker socket, no host mounts, no root, egress denied, quotas; review VM-level separation if workloads arbitrary.
- Malware scanning and archive-bomb/zip-slip prevention for uploads; size/rate limits; strong authentication for invited candidates.
- Consent/notice version records; optional camera; accessible equivalent paths; separate media retention permissions.
- Data retention, deletion request workflow, backups retention and legal holds; encryption at rest and transit; signed artifact URLs short-lived.
- CI dependency/SBOM, SAST, secret scans, DAST, license scans; human triage of critical findings.
- Never use LLM-generated hiring recommendation as sole basis for rejection; no face/emotion/protected-attribute scoring; no unverifiable AI-detection accusation.

## Open-source/commercial use policy
Maintain SBOM with component version, upstream URL, code license, model checkpoint license, dataset license, voice asset license, distribution constraints, approval and last review. Database: PostgreSQL (PostgreSQL License, permissive) for the application; record exact version, Npgsql provider and pgAdmin licenses; if any candidate scenario uses SQL Server (D24), its edition license must be recorded separately. For Claude Code and any coding agents, separate developer-tool fees from runtime inference. Zero **paid AI inference APIs** in MVP does not mean zero development or infrastructure costs.
