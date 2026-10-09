<#
.SYNOPSIS
  One-time setup of the local development database on the main PostgreSQL service (port 5432).

.DESCRIPTION
  - You type ONLY the PostgreSQL superuser (postgres) password, when psql asks for it.
  - Two strong random passwords are generated for aitr_migrator and aitr_app and stored in .NET user secrets
    (your Windows profile, outside the repository). They are never printed or written to the log.
  - Creates roles + database (scripts/db/create-app-role.sql), applies EF Core migrations as aitr_migrator,
    then verifies the app role can read the tables but cannot create tables.
  - A results-only log (no secrets) is written to %TEMP%\aitr-dev-db-setup.log.
#>
$ErrorActionPreference = 'Stop'
$repo = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$apiProject = Join-Path $repo 'src\backend\src\Aitr.Api'
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
$log = Join-Path $env:TEMP 'aitr-dev-db-setup.log'
Set-Content -Path $log -Value "setup started $(Get-Date -Format s)" -Encoding utf8
function Log([string]$m) { Write-Host $m; Add-Content -Path $log -Value $m -Encoding utf8 }

function New-StrongPassword {
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ([Convert]::ToBase64String($bytes) -replace '[+/=]', 'x')
}

try {
    $env:AITR_MIGRATOR_PASSWORD = New-StrongPassword
    $env:AITR_APP_PASSWORD = New-StrongPassword

    Log '1/4 Creating roles aitr_migrator, aitr_app and database aitr_dev ...'
    Write-Host '    psql will now ask for the password of the PostgreSQL superuser "postgres".' -ForegroundColor Yellow
    & $psql -h 127.0.0.1 -p 5432 -U postgres -d postgres -f (Join-Path $repo 'scripts\db\create-app-role.sql')
    if ($LASTEXITCODE -ne 0) { throw 'role/database creation failed (wrong password, or roles already exist?)' }
    Log '    OK'

    Log '2/4 Storing connection strings in .NET user secrets (outside the repo) ...'
    $app = "Host=127.0.0.1;Port=5432;Database=aitr_dev;Username=aitr_app;Password=$($env:AITR_APP_PASSWORD)"
    $mig = "Host=127.0.0.1;Port=5432;Database=aitr_dev;Username=aitr_migrator;Password=$($env:AITR_MIGRATOR_PASSWORD)"
    dotnet user-secrets set 'ConnectionStrings:Aitr' $app --project $apiProject | Out-Null
    dotnet user-secrets set 'ConnectionStrings:AitrMigrator' $mig --project $apiProject | Out-Null
    Log '    OK'

    Log '3/4 Applying migrations as aitr_migrator ...'
    $env:AITR_DESIGN_PG = $mig
    Push-Location (Join-Path $repo 'src\backend')
    dotnet tool restore | Out-Null
    dotnet ef database update --project src/Aitr.Api --startup-project src/Aitr.Api
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { throw 'migration failed' }
    Log '    OK'

    Log '4/4 Verifying least privilege as aitr_app ...'
    $env:PGPASSWORD = $env:AITR_APP_PASSWORD
    $tables = & $psql -w -h 127.0.0.1 -p 5432 -U aitr_app -d aitr_dev -tAc "SELECT string_agg(table_name, ',' ORDER BY table_name) FROM information_schema.tables WHERE table_schema='app'"
    Log "    app tables visible: $tables"
    # Expected to fail: psql writes the refusal to stderr, which must not abort the script.
    $previous = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & $psql -w -h 127.0.0.1 -p 5432 -U aitr_app -d aitr_dev -q -c 'CREATE TABLE app.should_fail (id int);' 2>&1 | Out-Null
    $createExit = $LASTEXITCODE
    $ErrorActionPreference = $previous
    if ($createExit -eq 0) { throw 'aitr_app was able to create a table (privileges too broad)' }
    Log '    aitr_app cannot create tables: OK'
    Log 'SETUP COMPLETE'
}
catch {
    Log "SETUP FAILED: $($_.Exception.Message)"
}
finally {
    Remove-Item Env:AITR_MIGRATOR_PASSWORD, Env:AITR_APP_PASSWORD, Env:AITR_DESIGN_PG, Env:PGPASSWORD -ErrorAction SilentlyContinue
}
