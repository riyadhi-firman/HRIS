// Migrasi data SQLite (data/app.db) -> PostgreSQL (DATABASE_URL).
// Jalankan sekali: node scripts/migrate-sqlite-to-pg.mjs
import 'dotenv/config';
import Database from 'better-sqlite3';
import pg from 'pg';

const sqlitePath = process.env.DATA_DB_PATH || 'data/app.db';
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL belum di-set di .env');
  process.exit(1);
}

const sqlite = new Database(sqlitePath, { readonly: true });
const pool = new pg.Pool({ connectionString: url });

const TABLES = [
  {
    name: 'users',
    cols: ['id', 'username', 'display_name', 'role', 'employee_id', 'password_hash', 'password_salt', 'status', 'created_at', 'last_login_at'],
    conflict: ['id'],
  },
  {
    name: 'collections',
    cols: ['name', 'id', 'doc', 'updated_at', 'server_received_at'],
    conflict: ['name', 'id'],
  },
  {
    name: 'attendance_events',
    cols: ['id', 'employee_id', 'date', 'kind', 'clock', 'lat', 'lng', 'accuracy', 'distance_m', 'label', 'photo', 'client_uuid', 'created_at_device', 'server_received_at'],
    conflict: ['id'],
  },
  { name: 'meta', cols: ['key', 'value'], conflict: ['key'] },
  { name: 'devices', cols: ['token', 'user_id', 'platform', 'version', 'last_seen_at'], conflict: ['token'] },
];

const client = await pool.connect();
try {
  await client.query('BEGIN');
  for (const t of TABLES) {
    let rows = [];
    try {
      rows = sqlite.prepare(`SELECT ${t.cols.join(', ')} FROM ${t.name}`).all();
    } catch (e) {
      console.log(`skip ${t.name}: ${e.message}`);
      continue;
    }
    const placeholders = t.cols.map((_, i) => `$${i + 1}`).join(', ');
    const updates = t.cols.filter((c) => !t.conflict.includes(c)).map((c) => `${c} = EXCLUDED.${c}`).join(', ');
    const sql = `INSERT INTO ${t.name} (${t.cols.join(', ')}) VALUES (${placeholders})
      ON CONFLICT (${t.conflict.join(', ')}) DO ${updates ? `UPDATE SET ${updates}` : 'NOTHING'}`;
    for (const r of rows) {
      await client.query(sql, t.cols.map((c) => r[c] ?? null));
    }
    console.log(`${t.name}: ${rows.length} baris`);
  }
  await client.query('COMMIT');
  console.log('Migrasi selesai.');
} catch (err) {
  await client.query('ROLLBACK');
  console.error('Gagal migrasi:', err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
  sqlite.close();
}
