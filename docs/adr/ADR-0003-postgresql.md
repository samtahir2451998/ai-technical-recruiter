# ADR-0003 — PostgreSQL as application database

- **Status:** Accepted (owner decision 2026-10-09; supersedes SQL Server)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D02, D24, database/SCHEMA_PLAN.sql

## Context
SQL Server is proprietary with production licensing cost; the owner prefers open source.

## Decision
PostgreSQL 18 (18.6 installed locally, listening on localhost only) with EF Core + Npgsql; schema `app`, snake_case names, uuid keys, timestamptz, jsonb, xmin concurrency tokens. Row-level security is defense in depth only; API authorization remains authoritative.

## Consequences
+ No database license cost. − Candidate SQL tasks default to PostgreSQL; SQL Server-specific skills need D24. Production hosting (Railway vs managed) remains open (D02).
