<#
.SYNOPSIS
  Back up or restore one PostgreSQL database (P01-10). Custom-format dumps (pg_dump -Fc).

.DESCRIPTION
  Passwords are never passed on the command line: set PGPASSWORD in your session or use a pgpass file.
  Restore refuses to overwrite a database that already has tables in schema 'app' unless -Force is given.
  Dumps contain candidate data once real data exists: store them encrypted, restrict access, follow retention rules.

.EXAMPLE
  ./scripts/db/backup-restore.ps1 backup  -Database aitr_dev -OutDir D:\backups
  ./scripts/db/backup-restore.ps1 restore -Database aitr_restore_test -File D:\backups\aitr_dev_20261009_1200.dump
#>
param(
    [Parameter(Mandatory)][ValidateSet('backup', 'restore')][string]$Action,
    [Parameter(Mandatory)][string]$Database,
    [string]$DbHost = '127.0.0.1',
    [int]$Port = 5432,
    [string]$User = 'postgres',
    [string]$OutDir = (Join-Path $env:USERPROFILE 'aitr-backups'),
    [string]$File,
    [switch]$Force,
    [string]$PgBin = $(if ($env:AITR_PG_BIN) { $env:AITR_PG_BIN } else { 'C:\Program Files\PostgreSQL\18\bin' })
)
$ErrorActionPreference = 'Stop'
$common = @('-h', $DbHost, '-p', $Port, '-U', $User, '-w')

if ($Action -eq 'backup') {
    New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
    $target = Join-Path $OutDir ("{0}_{1}.dump" -f $Database, (Get-Date -Format 'yyyyMMdd_HHmmss'))
    & (Join-Path $PgBin 'pg_dump.exe') @common -d $Database -Fc --no-owner -f $target
    if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed' }
    $hash = (Get-FileHash $target -Algorithm SHA256).Hash
    Set-Content -Path "$target.sha256" -Value $hash -Encoding ascii
    "backup: $target"
    "sha256: $hash"
}
else {
    if (-not $File -or -not (Test-Path $File)) { throw 'restore needs -File pointing to an existing .dump' }
    if (Test-Path "$File.sha256") {
        $expected = (Get-Content "$File.sha256" -Raw).Trim()
        if ((Get-FileHash $File -Algorithm SHA256).Hash -ne $expected) { throw 'checksum mismatch: dump file changed or is corrupt' }
    }
    $psql = Join-Path $PgBin 'psql.exe'
    $exists = & $psql @common -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$($Database -replace "'", "''")'"
    if ($exists -ne '1') {
        & (Join-Path $PgBin 'createdb.exe') @common $Database
        if ($LASTEXITCODE -ne 0) { throw 'createdb failed' }
    }
    elseif (-not $Force) {
        $tables = & $psql @common -d $Database -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'app'"
        if ([int]$tables -gt 0) { throw "database $Database already has $tables app tables; use -Force to restore over it" }
    }
    & (Join-Path $PgBin 'pg_restore.exe') @common -d $Database --no-owner --clean --if-exists $File
    if ($LASTEXITCODE -ne 0) { throw 'pg_restore failed' }
    "restored: $File -> $Database"
}
