#!/usr/bin/env bash
# Backup SQLite harian + rotasi 7 hari. Jalankan via cron.
set -euo pipefail
DB="${DATA_DB_PATH:-/var/www/OFFICE/data/app.db}"
DEST="${BACKUP_DIR:-/var/www/OFFICE/data/backups}"
KEEP="${BACKUP_KEEP:-7}"
mkdir -p "$DEST"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$DEST/app-$STAMP.db"
node -e "
const D=require('/var/www/OFFICE/node_modules/better-sqlite3');
const db=new D(process.argv[1],{readonly:true});
db.backup(process.argv[2]).then(()=>{db.close();console.log('backup ok',process.argv[2]);}).catch(e=>{console.error(e);process.exit(1);});
" "$DB" "$OUT"
ls -1t "$DEST"/app-*.db 2>/dev/null | tail -n +$((KEEP+1)) | xargs -r rm -f
