<#
.SYNOPSIS
  Start, stop or reset a throwaway PostgreSQL cluster for local tests (P01-02).

.DESCRIPTION
  Uses the locally installed PostgreSQL binaries. Runs as the current Windows user (no admin),
  listens on 127.0.0.1 only, on a separate port, with trust auth restricted to localhost.
  Data lives under %TEMP%\aitr-pgtest and is deleted by 'reset' / 'stop -Remove'.
  It never touches the main PostgreSQL service on port 5432.

.EXAMPLE
  ./scripts/db/test-postgres.ps1 start      # prints the connection string
  ./scripts/db/test-postgres.ps1 stop -Remove
#>
param(
    [Parameter(Mandatory)][ValidateSet('start', 'stop', 'status', 'reset')][string]$Action,
    [int]$Port = 55432,
    [string]$PgBin = $(if ($env:AITR_PG_BIN) { $env:AITR_PG_BIN } else { 'C:\Program Files\PostgreSQL\18\bin' }),
    [switch]$Remove
)
$ErrorActionPreference = 'Stop'
$dataDir = Join-Path $env:TEMP 'aitr-pgtest'
$logFile = Join-Path $env:TEMP 'aitr-pgtest.log'
$pgCtl = Join-Path $PgBin 'pg_ctl.exe'
$initdb = Join-Path $PgBin 'initdb.exe'

function Test-Running { & $pgCtl status -D $dataDir *> $null; return $LASTEXITCODE -eq 0 }

switch ($Action) {
    'start' {
        if (-not (Test-Path (Join-Path $dataDir 'PG_VERSION'))) {
            & $initdb -D $dataDir -U aitr_test --auth=trust --encoding=UTF8 --locale=C *> $null
            if ($LASTEXITCODE -ne 0) { throw 'initdb failed' }
            # Defense in depth: trust auth only for loopback connections.
            Set-Content -Path (Join-Path $dataDir 'pg_hba.conf') -Encoding ascii -Value @(
                'host all all 127.0.0.1/32 trust',
                'host all all ::1/128 trust'
            )
        }
        if (-not (Test-Running)) {
            # Launch detached: on Windows PowerShell, waiting on pg_ctl also waits on the server it spawns.
            Start-Process -FilePath $pgCtl -WindowStyle Hidden `
                -ArgumentList @('start', '-D', "`"$dataDir`"", '-l', "`"$logFile`"", '-W', '-o', "`"-p $Port -c listen_addresses=127.0.0.1`"") | Out-Null
            $pgIsReady = Join-Path $PgBin 'pg_isready.exe'
            $deadline = (Get-Date).AddSeconds(30)
            do {
                Start-Sleep -Milliseconds 500
                & $pgIsReady -h 127.0.0.1 -p $Port -q
            } until ($LASTEXITCODE -eq 0 -or (Get-Date) -gt $deadline)
            if ($LASTEXITCODE -ne 0) { throw "test PostgreSQL did not become ready in 30 s; see $logFile" }
        }
        "Host=127.0.0.1;Port=$Port;Username=aitr_test;Database=postgres"
    }
    'stop' {
        if (Test-Running) { & $pgCtl stop -D $dataDir -m fast -w *> $null }
        if ($Remove -and (Test-Path $dataDir)) { [IO.Directory]::Delete($dataDir, $true) }
        'stopped'
    }
    'reset' {
        if (Test-Running) { & $pgCtl stop -D $dataDir -m fast -w *> $null }
        if (Test-Path $dataDir) { [IO.Directory]::Delete($dataDir, $true) }
        'reset'
    }
    'status' { if (Test-Running) { "running on port $Port" } else { 'not running' } }
}
