<#
 One-time copy of the local LS_Finance database (all schemas, users, data) into an EMPTY Neon database.
 It uses pg_dump and pg_restore from the local PostgreSQL install. It refuses a target that already has tables.

     $env:NEON_URL = Read-Host "Neon connection string"
     .\deploy\copy-local-to-neon.ps1

 The local database is only read. Source settings come from backend\.env (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME).
#>
param(
  [string]$NeonUrl = $env:NEON_URL,                                  # postgresql://user:pass@ep-xxx.neon.tech/LS_Finance?sslmode=require
  [string]$PgBin = "C:\Program Files\PostgreSQL\18\bin"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not $NeonUrl) { $NeonUrl = Read-Host "Paste the Neon connection string" }
if ($NeonUrl -notmatch '^postgres(ql)?://') { throw "That is not a Postgres address (postgresql://...)." }
foreach ($t in "pg_dump.exe", "pg_restore.exe", "psql.exe") { if (-not (Test-Path (Join-Path $PgBin $t))) { throw "$t not found in $PgBin. Pass -PgBin <folder>." } }

# source settings from backend\.env
$cfg = @{}
Get-Content (Join-Path $root "backend\.env") | Where-Object { $_ -match '^DB_[A-Z]+=' } | ForEach-Object {
  $k, $v = $_.Split('=', 2); $cfg[$k] = $v.Trim().Trim("'").Replace("\\", "\")
}
if (-not $cfg.DB_HOST) { $cfg.DB_HOST = "localhost" }
if (-not $cfg.DB_PORT) { $cfg.DB_PORT = "5432" }
$env:PGPASSWORD = $cfg.DB_PASSWORD
$dump = Join-Path $env:TEMP "ls_finance_$(Get-Date -Format yyyyMMddHHmm).dump"
& (Join-Path $PgBin "pg_dump.exe") -h $cfg.DB_HOST -p $cfg.DB_PORT -U $cfg.DB_USER -d $cfg.DB_NAME -Fc --no-owner --no-privileges -f $dump
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
Remove-Item Env:PGPASSWORD

$tables = & (Join-Path $PgBin "psql.exe") $NeonUrl -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema IN ('core','personal','farm','rent')"
if ($LASTEXITCODE -ne 0) { throw "Could not connect to Neon." }
if ([int]$tables -gt 0) { throw "The Neon database already has tables. Use an empty database." }

& (Join-Path $PgBin "pg_restore.exe") --no-owner --no-privileges -d $NeonUrl $dump
if ($LASTEXITCODE -ne 0) { throw "pg_restore reported errors (see above)." }
$users = & (Join-Path $PgBin "psql.exe") $NeonUrl -t -A -c "SELECT count(*) FROM core.users"
Write-Host "Done. Neon now has $users user(s). The dump file is $dump (delete it when you are sure; it holds all your data)."
