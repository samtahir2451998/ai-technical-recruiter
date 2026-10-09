# Backup and restore runbook (P01-10)

Tool: `scripts/db/backup-restore.ps1` (pg_dump custom format + SHA-256 checksum file). Passwords via `PGPASSWORD` or a pgpass file — never on the command line or in git.

## Back up
```powershell
$env:PGPASSWORD = '<superuser password>'   # current session only
./scripts/db/backup-restore.ps1 backup -Database aitr_dev -OutDir D:\aitr-backups
Remove-Item Env:PGPASSWORD
```
Produces `aitr_dev_<timestamp>.dump` and `.dump.sha256`.

## Restore (always into a new database first, then verify)
```powershell
./scripts/db/backup-restore.ps1 restore -Database aitr_restore_check -File D:\aitr-backups\aitr_dev_<timestamp>.dump
```
Safety: checksum verified before restore; refuses to overwrite a database that already has `app` tables unless `-Force`.

## Data handling
Once real candidates exist, dumps contain Restricted-PII and Restricted-Assessment data (`docs/DATA_CLASSIFICATION.md`): encrypt at rest, restrict access, delete per retention policy, never upload to chat, email or public storage. Production backups on the hosting provider follow the same rules (decided with hosting, ADR-0011).

## Verified 2026-10-09 (throwaway cluster)
Source DB with full schema plan (36 tables) and 25 rows → backup → restore into new DB: 25 rows, 36 tables. Restore over non-empty DB without `-Force`: blocked. Tampered dump: blocked by checksum. Temp data removed.

## Local Docker stack (NOT RUN)
`deploy/docker-compose.yml` + `src/backend/Dockerfile` (non-root, read-only, localhost-only ports). Not executed: Docker is not installed on the dev laptop (deferred to Phase 5).
