-- P01-02: least-privilege application role and database for local development.
-- Run ONCE as the PostgreSQL superuser; psql prompts for the password, which is never stored in the repo:
--   psql -h 127.0.0.1 -U postgres -v migrator_password="<password-1>" -v app_password="<password-2>" -f scripts/db/create-app-role.sql
-- Then store the connection string in user secrets / environment (never in git), e.g.
--   dotnet user-secrets set "ConnectionStrings:Aitr" "Host=127.0.0.1;Port=5432;Database=aitr_dev;Username=aitr_app;Password=..."
\set ON_ERROR_STOP on
-- Passwords may also come from environment variables (keeps them off the command line):
\if :{?migrator_password}
\else
  \getenv migrator_password AITR_MIGRATOR_PASSWORD
\endif
\if :{?app_password}
\else
  \getenv app_password AITR_APP_PASSWORD
\endif

-- Migration owner: owns schema objects, used only by the migration step.
CREATE ROLE aitr_migrator LOGIN PASSWORD :'migrator_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
-- Application runtime role: data access only, cannot change schema.
CREATE ROLE aitr_app LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

CREATE DATABASE aitr_dev OWNER aitr_migrator ENCODING 'UTF8' TEMPLATE template0;

\connect aitr_dev
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION aitr_migrator;
GRANT USAGE ON SCHEMA app TO aitr_app;
-- Tables created later by aitr_migrator are readable/writable by the app role, nothing more.
ALTER DEFAULT PRIVILEGES FOR ROLE aitr_migrator IN SCHEMA app GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aitr_app;
ALTER DEFAULT PRIVILEGES FOR ROLE aitr_migrator IN SCHEMA app GRANT USAGE, SELECT ON SEQUENCES TO aitr_app;
