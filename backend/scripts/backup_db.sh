#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -n "${DATABASE_URL:-}" ]; then
  BACKUP_FILE="$BACKUP_DIR/farel_postgres_${TIMESTAMP}.sql.gz"
  pg_dump "$DATABASE_URL" | gzip > "$BACKUP_FILE"
  echo "PostgreSQL backup saved: $BACKUP_FILE"
else
  BACKUP_FILE="$BACKUP_DIR/farel_sqlite_${TIMESTAMP}.sqlite3"
  sqlite3 db.sqlite3 ".backup '$BACKUP_FILE'"
  echo "SQLite backup saved: $BACKUP_FILE"
fi

# Retain last 14 backups
ls -tp "$BACKUP_DIR"/farel_* | grep -v '/$' | tail -n +15 | xargs -r rm --
