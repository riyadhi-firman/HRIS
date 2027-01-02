#!/usr/bin/env bash
# Backup PostgreSQL harian (pg_dump) + rotasi 7 hari. Jalankan via cron.
set -euo pipefail
DEST="${BACKUP_DIR:-/var/www/OFFICE/data/backups}"
KEEP="${BACKUP_KEEP:-7}"
mkdir -p "$DEST"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$DEST/netkerja-$STAMP.sql.gz"

if [ -z "${DATABASE_URL:-}" ] && [ -f /var/www/OFFICE/.env ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' /var/www/OFFICE/.env | tail -1 | cut -d= -f2-)"
fi
if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL belum di-set" >&2
  exit 1
fi

pg_dump --no-owner --no-privileges "$DATABASE_URL" | gzip -9 > "$OUT"
echo "backup ok $OUT"
ls -1t "$DEST"/netkerja-*.sql.gz 2>/dev/null | tail -n +$((KEEP+1)) | xargs -r rm -f
