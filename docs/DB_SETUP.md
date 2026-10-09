# PostgreSQL setup — development and tests (P01-02)

## One-command setup (recommended)
```powershell
./scripts/db/setup-dev-database.ps1
```
You type only the `postgres` superuser password. Random passwords for `aitr_migrator` and `aitr_app` are generated and stored in .NET user secrets (`ConnectionStrings:Aitr`, `ConnectionStrings:AitrMigrator`) — outside the repo, never printed. Migrations are applied as `aitr_migrator`; the script then checks `aitr_app` cannot create tables. Run the API with `ASPNETCORE_ENVIRONMENT=Development` so user secrets load.

**Done on the owner laptop 2026-10-09:** roles + `aitr_dev` created, 2 migrations applied, API `/health/ready` = 200 Healthy as `aitr_app`.

## Manual setup (alternative)
Run once as the PostgreSQL superuser. psql asks for the superuser password; choose two new passwords for the roles. Nothing is stored in git.
```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -h 127.0.0.1 -U postgres -v migrator_password="<password-1>" -v app_password="<password-2>" -f scripts/db/create-app-role.sql
cd src/backend/src/Aitr.Api
dotnet user-secrets set "ConnectionStrings:Aitr" "Host=127.0.0.1;Port=5432;Database=aitr_dev;Username=aitr_app;Password=<password-2>"
```
| Role | Purpose | Can |
|---|---|---|
| `aitr_migrator` | owns schema `app`, runs migrations | create/alter/drop tables in `app` |
| `aitr_app` | runtime API | SELECT/INSERT/UPDATE/DELETE only; cannot create or drop tables |
| superuser `postgres` | administration only | never used by the app |

## Throwaway test database (no admin, no password)
```powershell
./scripts/db/test-postgres.ps1 start          # prints connection string (127.0.0.1:55432, user aitr_test)
./scripts/db/test-postgres.ps1 stop -Remove   # stops and deletes all test data
```
Data lives in `%TEMP%\aitr-pgtest`; trust auth is limited to loopback. Override binaries path with `AITR_PG_BIN`. Integration tests use this cluster locally and a PostgreSQL service container in CI (P01-09).

## Verified 2026-10-09 (commands in PR)
Start in ~9 s on 127.0.0.1 only; role script exit 0; migrator CREATE TABLE ok; app role INSERT/SELECT ok; app role CREATE TABLE → `permission denied for schema app`; app role DROP TABLE → `must be owner`; `database/SCHEMA_PLAN.sql` applied with ON_ERROR_STOP → 36 tables; cluster removed.
