param(
    [string]$BackupDir = ".\backups"
)

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

if ($env:DATABASE_URL) {
    $OutFile = Join-Path $BackupDir "farel_postgres_$Timestamp.sql"
    pg_dump $env:DATABASE_URL -f $OutFile
    Write-Host "PostgreSQL backup saved: $OutFile"
} elseif (Test-Path ".\db.sqlite3") {
    $OutFile = Join-Path $BackupDir "farel_sqlite_$Timestamp.sqlite3"
    Copy-Item ".\db.sqlite3" $OutFile
    Write-Host "SQLite backup saved: $OutFile"
} else {
    Write-Error "No DATABASE_URL or db.sqlite3 found."
    exit 1
}
