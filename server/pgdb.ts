import { Pool, type PoolClient } from 'pg';

/**
 * Shim kecil di atas `pg` agar kode lama bergaya better-sqlite3
 * (`db.prepare(sql).get/all/run`) tetap jalan dengan PostgreSQL.
 * Placeholder `?` dikonversi ke `$1..$n`.
 *
 * Jika PostgreSQL tidak dapat dijangkau saat startup (mis. lingkungan preview
 * tanpa daemon PostgreSQL), otomatis beralih ke penyimpanan in-memory agar
 * server tetap dapat berjalan.
 */
export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

type Row = Record<string, unknown>;

function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function normSql(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim();
}

function isConnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code ?? '');
  const msg = String((err as { message?: unknown }).message ?? '').toLowerCase();
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EHOSTUNREACH' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    msg.includes('connection terminated') ||
    msg.includes('connect econnrefused') ||
    msg.includes('timeout exceeded when trying to connect')
  );
}

class MemoryStore {
  users = new Map<string, Row>();
  collections = new Map<string, Row>(); // key = `${name}\0${id}`
  attendanceEvents = new Map<string, Row>();
  meta = new Map<string, string>();
  devices = new Map<string, Row>();

  private colKey(name: string, id: string): string {
    return `${name}\0${id}`;
  }

  query(rawSql: string, params: unknown[] = []): QueryResult<Row> {
    const sql = normSql(rawSql);
    const upper = sql.toUpperCase();

    // Schema DDL is a no-op in memory
    if (upper.startsWith('CREATE TABLE') || upper.startsWith('CREATE INDEX') || upper.startsWith('ALTER TABLE')) {
      return { rows: [], rowCount: 0 };
    }

    // ---- meta ----
    if (upper.startsWith('SELECT VALUE FROM META WHERE KEY =')) {
      const key = String(params[0] ?? '');
      const val = this.meta.get(key);
      return val === undefined ? { rows: [], rowCount: 0 } : { rows: [{ value: val }], rowCount: 1 };
    }
    if (upper.startsWith('INSERT INTO META')) {
      const key = String(params[0] ?? '');
      const val = String(params[1] ?? '');
      this.meta.set(key, val);
      return { rows: [], rowCount: 1 };
    }

    // ---- users ----
    if (upper.startsWith('SELECT COUNT(*)::INT AS N FROM USERS')) {
      return { rows: [{ n: this.users.size }], rowCount: 1 };
    }
    if (upper.startsWith('SELECT 1 FROM USERS WHERE USERNAME = $1 AND ID <> $2')) {
      const username = String(params[0] ?? '');
      const excludeId = String(params[1] ?? '');
      const hit = Array.from(this.users.values()).find(
        (u) => u.username === username && u.id !== excludeId,
      );
      return hit ? { rows: [{ '?column?': 1 }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.startsWith('SELECT 1 FROM USERS WHERE USERNAME =')) {
      const username = String(params[0] ?? '');
      const hit = Array.from(this.users.values()).find((u) => u.username === username);
      return hit ? { rows: [{ '?column?': 1 }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.includes('FROM USERS WHERE USERNAME =')) {
      const username = String(params[0] ?? '');
      const hit = Array.from(this.users.values()).find((u) => u.username === username);
      return hit ? { rows: [{ ...hit }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.includes('FROM USERS WHERE ID =')) {
      const id = String(params[0] ?? '');
      const hit = this.users.get(id);
      return hit ? { rows: [{ ...hit }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.includes('FROM USERS ORDER BY CREATED_AT')) {
      const rows = Array.from(this.users.values())
        .map((u) => ({ ...u }))
        .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
      return { rows, rowCount: rows.length };
    }
    if (upper.startsWith('INSERT INTO USERS')) {
      const row: Row = {
        id: String(params[0] ?? ''),
        username: String(params[1] ?? ''),
        display_name: String(params[2] ?? ''),
        role: 'Admin',
        roles_json: '["Admin"]',
        employee_id: '',
        password_hash: '',
        password_salt: '',
        status: 'Aktif',
        created_at: '',
        last_login_at: null,
      };
      if (upper.includes("VALUES ($1, $2, $3, 'ADMIN', '[\"ADMIN\"]', '', $4, $5, 'AKTIF', $6)")) {
        row.password_hash = String(params[3] ?? '');
        row.password_salt = String(params[4] ?? '');
        row.created_at = String(params[5] ?? '');
      } else if (upper.includes("VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'AKTIF', $9)")) {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = String(params[4] ?? JSON.stringify([row.role]));
        row.employee_id = String(params[5] ?? '');
        row.password_hash = String(params[6] ?? '');
        row.password_salt = String(params[7] ?? '');
        row.created_at = String(params[8] ?? '');
      } else if (upper.includes('VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)')) {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = String(params[4] ?? JSON.stringify([row.role]));
        row.employee_id = String(params[5] ?? '');
        row.password_hash = String(params[6] ?? '');
        row.password_salt = String(params[7] ?? '');
        row.status = String(params[8] ?? 'Aktif');
        row.created_at = String(params[9] ?? '');
        row.last_login_at = params[10] ?? null;
      } else if (upper.includes('ROLES_JSON') && params.length === 10) {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = String(params[4] ?? JSON.stringify([row.role]));
        row.employee_id = String(params[5] ?? '');
        row.password_hash = String(params[6] ?? '');
        row.password_salt = String(params[7] ?? '');
        row.status = String(params[8] ?? 'Aktif');
        row.created_at = String(params[9] ?? '');
      } else if (upper.includes("VALUES ($1, $2, $3, 'ADMIN', '', $4, $5, 'AKTIF', $6)")) {
        row.password_hash = String(params[3] ?? '');
        row.password_salt = String(params[4] ?? '');
        row.created_at = String(params[5] ?? '');
      } else if (upper.includes("VALUES ($1, $2, $3, $4, $5, $6, $7, 'AKTIF', $8)")) {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = JSON.stringify([row.role]);
        row.employee_id = String(params[4] ?? '');
        row.password_hash = String(params[5] ?? '');
        row.password_salt = String(params[6] ?? '');
        row.created_at = String(params[7] ?? '');
      } else if (upper.includes('VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)')) {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = JSON.stringify([row.role]);
        row.employee_id = String(params[4] ?? '');
        row.password_hash = String(params[5] ?? '');
        row.password_salt = String(params[6] ?? '');
        row.status = String(params[7] ?? 'Aktif');
        row.created_at = String(params[8] ?? '');
        row.last_login_at = params[9] ?? null;
      } else {
        row.role = String(params[3] ?? 'Karyawan');
        row.roles_json = JSON.stringify([row.role]);
        row.employee_id = String(params[4] ?? '');
        row.password_hash = String(params[5] ?? '');
        row.password_salt = String(params[6] ?? '');
        row.status = String(params[7] ?? 'Aktif');
        row.created_at = String(params[8] ?? '');
      }
      this.users.set(String(row.id), row);
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET LAST_LOGIN_AT = $1 WHERE ID = $2')) {
      const row = this.users.get(String(params[1] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.last_login_at = params[0] ?? null;
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET EMPLOYEE_ID = $1 WHERE ID = $2')) {
      const row = this.users.get(String(params[1] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.employee_id = String(params[0] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET PASSWORD_HASH = $1, PASSWORD_SALT = $2 WHERE ID = $3')) {
      const row = this.users.get(String(params[2] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.password_hash = String(params[0] ?? '');
      row.password_salt = String(params[1] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET DISPLAY_NAME = $1, ROLE = $2, ROLES_JSON = $3, EMPLOYEE_ID = $4, LAST_LOGIN_AT = $5 WHERE ID = $6')) {
      const row = this.users.get(String(params[5] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.display_name = String(params[0] ?? '');
      row.role = String(params[1] ?? '');
      row.roles_json = String(params[2] ?? JSON.stringify([row.role]));
      row.employee_id = String(params[3] ?? '');
      row.last_login_at = params[4] ?? null;
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET DISPLAY_NAME = $1, ROLE = $2, ROLES_JSON = $3, EMPLOYEE_ID = $4, STATUS = $5, PASSWORD_HASH = $6, PASSWORD_SALT = $7 WHERE ID = $8')) {
      const row = this.users.get(String(params[7] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.display_name = String(params[0] ?? '');
      row.role = String(params[1] ?? '');
      row.roles_json = String(params[2] ?? JSON.stringify([row.role]));
      row.employee_id = String(params[3] ?? '');
      row.status = String(params[4] ?? '');
      row.password_hash = String(params[5] ?? '');
      row.password_salt = String(params[6] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET USERNAME = $1, DISPLAY_NAME = $2, ROLE = $3, ROLES_JSON = $4, EMPLOYEE_ID = $5, STATUS = $6, PASSWORD_HASH = $7, PASSWORD_SALT = $8 WHERE ID = $9')) {
      const row = this.users.get(String(params[8] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.username = String(params[0] ?? '');
      row.display_name = String(params[1] ?? '');
      row.role = String(params[2] ?? '');
      row.roles_json = String(params[3] ?? JSON.stringify([row.role]));
      row.employee_id = String(params[4] ?? '');
      row.status = String(params[5] ?? '');
      row.password_hash = String(params[6] ?? '');
      row.password_salt = String(params[7] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET DISPLAY_NAME = $1, ROLE = $2, EMPLOYEE_ID = $3, LAST_LOGIN_AT = $4 WHERE ID = $5')) {
      const row = this.users.get(String(params[4] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.display_name = String(params[0] ?? '');
      row.role = String(params[1] ?? '');
      row.roles_json = JSON.stringify([row.role]);
      row.employee_id = String(params[2] ?? '');
      row.last_login_at = params[3] ?? null;
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET DISPLAY_NAME = $1, ROLE = $2, EMPLOYEE_ID = $3, STATUS = $4, PASSWORD_HASH = $5, PASSWORD_SALT = $6 WHERE ID = $7')) {
      const row = this.users.get(String(params[6] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.display_name = String(params[0] ?? '');
      row.role = String(params[1] ?? '');
      row.roles_json = JSON.stringify([row.role]);
      row.employee_id = String(params[2] ?? '');
      row.status = String(params[3] ?? '');
      row.password_hash = String(params[4] ?? '');
      row.password_salt = String(params[5] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('UPDATE USERS SET USERNAME = $1, DISPLAY_NAME = $2, ROLE = $3, EMPLOYEE_ID = $4, STATUS = $5, PASSWORD_HASH = $6, PASSWORD_SALT = $7 WHERE ID = $8')) {
      const row = this.users.get(String(params[7] ?? ''));
      if (!row) return { rows: [], rowCount: 0 };
      row.username = String(params[0] ?? '');
      row.display_name = String(params[1] ?? '');
      row.role = String(params[2] ?? '');
      row.roles_json = JSON.stringify([row.role]);
      row.employee_id = String(params[3] ?? '');
      row.status = String(params[4] ?? '');
      row.password_hash = String(params[5] ?? '');
      row.password_salt = String(params[6] ?? '');
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('DELETE FROM USERS WHERE ID =')) {
      const ok = this.users.delete(String(params[0] ?? ''));
      return { rows: [], rowCount: ok ? 1 : 0 };
    }

    // ---- devices ----
    if (upper.startsWith('INSERT INTO DEVICES')) {
      const token = String(params[0] ?? '');
      this.devices.set(token, {
        token,
        user_id: String(params[1] ?? ''),
        platform: String(params[2] ?? ''),
        version: String(params[3] ?? ''),
        last_seen_at: String(params[4] ?? ''),
      });
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('DELETE FROM DEVICES WHERE TOKEN =')) {
      const ok = this.devices.delete(String(params[0] ?? ''));
      return { rows: [], rowCount: ok ? 1 : 0 };
    }

    // ---- collections ----
    if (upper.startsWith('SELECT NAME, ID, DOC, UPDATED_AT FROM COLLECTIONS')) {
      const rows = Array.from(this.collections.values()).map((r) => ({ ...r }));
      return { rows, rowCount: rows.length };
    }
    if (upper.includes("FROM COLLECTIONS WHERE NAME = 'USERACCOUNTS'")) {
      const rows = Array.from(this.collections.values())
        .filter((r) => r.name === 'userAccounts')
        .map((r) => ({ ...r }));
      return { rows, rowCount: rows.length };
    }
    if (upper.includes("FROM COLLECTIONS WHERE NAME = 'PMRECORDS'")) {
      const rows = Array.from(this.collections.values())
        .filter((r) => r.name === 'pmRecords')
        .map((r) => ({ ...r }))
        .sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')));
      return { rows, rowCount: rows.length };
    }
    if (upper.includes("FROM COLLECTIONS WHERE NAME = 'WORKHOURSETTINGS' AND ID = 'MAIN'")) {
      const hit = this.collections.get(this.colKey('workHourSettings', 'main'));
      return hit ? { rows: [{ ...hit }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.includes('FROM COLLECTIONS WHERE NAME = $1 AND ID = $2')) {
      const hit = this.collections.get(this.colKey(String(params[0] ?? ''), String(params[1] ?? '')));
      return hit ? { rows: [{ ...hit }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.includes('FROM COLLECTIONS WHERE NAME = $1 AND UPDATED_AT > $2')) {
      const name = String(params[0] ?? '');
      const since = String(params[1] ?? '');
      const rows = Array.from(this.collections.values())
        .filter((r) => r.name === name && String(r.updated_at ?? '') > since)
        .map((r) => ({ ...r }))
        .sort((a, b) => String(a.updated_at ?? '').localeCompare(String(b.updated_at ?? '')));
      return { rows, rowCount: rows.length };
    }
    if (upper.includes('FROM COLLECTIONS WHERE NAME = $1')) {
      const name = String(params[0] ?? '');
      const rows = Array.from(this.collections.values())
        .filter((r) => r.name === name)
        .map((r) => ({ ...r }))
        .sort((a, b) => String(a.updated_at ?? '').localeCompare(String(b.updated_at ?? '')));
      return { rows, rowCount: rows.length };
    }
    if (upper.startsWith('INSERT INTO COLLECTIONS')) {
      let name = '';
      let id = '';
      let doc = '';
      let updatedAt = '';
      let receivedAt = '';
      const literalMatch = sql.match(/VALUES\s*\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*\$1\s*,\s*\$2\s*,\s*\$3\s*\)/i);
      const literalNameMatch = sql.match(/VALUES\s*\(\s*'([^']+)'\s*,\s*\$1\s*,\s*\$2\s*,\s*\$3\s*,\s*\$4\s*\)/i);
      const literalMainMatch = sql.match(/VALUES\s*\(\s*\$1\s*,\s*'main'\s*,\s*\$2\s*,\s*\$3\s*,\s*\$4\s*\)/i);
      if (literalMatch) {
        name = literalMatch[1];
        id = literalMatch[2];
        doc = String(params[0] ?? '');
        updatedAt = String(params[1] ?? '');
        receivedAt = String(params[2] ?? '');
      } else if (literalNameMatch) {
        name = literalNameMatch[1];
        id = String(params[0] ?? '');
        doc = String(params[1] ?? '');
        updatedAt = String(params[2] ?? '');
        receivedAt = String(params[3] ?? '');
      } else if (literalMainMatch) {
        name = String(params[0] ?? '');
        id = 'main';
        doc = String(params[1] ?? '');
        updatedAt = String(params[2] ?? '');
        receivedAt = String(params[3] ?? '');
      } else {
        name = String(params[0] ?? '');
        id = String(params[1] ?? '');
        doc = String(params[2] ?? '');
        updatedAt = String(params[3] ?? '');
        receivedAt = String(params[4] ?? '');
      }
      this.collections.set(this.colKey(name, id), {
        name,
        id,
        doc,
        updated_at: updatedAt,
        server_received_at: receivedAt,
      });
      return { rows: [], rowCount: 1 };
    }
    if (upper.startsWith('DELETE FROM COLLECTIONS WHERE NAME = $1 AND ID = $2')) {
      const ok = this.collections.delete(this.colKey(String(params[0] ?? ''), String(params[1] ?? '')));
      return { rows: [], rowCount: ok ? 1 : 0 };
    }
    if (upper.startsWith('DELETE FROM COLLECTIONS WHERE NAME = $1')) {
      const name = String(params[0] ?? '');
      let count = 0;
      for (const [k, v] of this.collections.entries()) {
        if (v.name === name) {
          this.collections.delete(k);
          count += 1;
        }
      }
      return { rows: [], rowCount: count };
    }

    // ---- attendance_events ----
    if (upper.startsWith('SELECT ID FROM ATTENDANCE_EVENTS WHERE CLIENT_UUID =')) {
      const clientUuid = String(params[0] ?? '');
      const hit = Array.from(this.attendanceEvents.values()).find((r) => r.client_uuid === clientUuid);
      return hit ? { rows: [{ id: hit.id }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (upper.startsWith('INSERT INTO ATTENDANCE_EVENTS')) {
      const id = String(params[0] ?? '');
      this.attendanceEvents.set(id, {
        id,
        employee_id: String(params[1] ?? ''),
        date: String(params[2] ?? ''),
        kind: String(params[3] ?? 'in'),
        clock: String(params[4] ?? ''),
        lat: params[5] ?? null,
        lng: params[6] ?? null,
        accuracy: params[7] ?? null,
        distance_m: params[8] ?? null,
        label: params[9] ?? null,
        photo: params[10] ?? null,
        client_uuid: String(params[11] ?? ''),
        created_at_device: params[12] ?? null,
        server_received_at: String(params[13] ?? ''),
      });
      return { rows: [], rowCount: 1 };
    }
    if (upper.includes('FROM ATTENDANCE_EVENTS WHERE EMPLOYEE_ID =')) {
      const employeeId = String(params[0] ?? '');
      const rows = Array.from(this.attendanceEvents.values())
        .filter((r) => r.employee_id === employeeId)
        .map((r) => ({ ...r }))
        .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) || String(b.clock ?? '').localeCompare(String(a.clock ?? '')))
        .slice(0, 200);
      return { rows, rowCount: rows.length };
    }
    if (upper.includes('FROM ATTENDANCE_EVENTS')) {
      const rows = Array.from(this.attendanceEvents.values())
        .map((r) => ({ ...r }))
        .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) || String(b.clock ?? '').localeCompare(String(a.clock ?? '')))
        .slice(0, 200);
      return { rows, rowCount: rows.length };
    }

    return { rows: [], rowCount: 0 };
  }
}

export class PgDb {
  private pool: Pool;
  private memory: MemoryStore | null = null;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      connectionTimeoutMillis: 2500,
    });
  }

  private enableMemoryFallback(err: unknown): void {
    if (this.memory) return;
    const msg = err instanceof Error ? err.message : String(err ?? 'unknown error');
    console.warn(`[PgDb] PostgreSQL tidak tersedia (${msg}). Menggunakan penyimpanan in-memory sementara.`);
    this.memory = new MemoryStore();
  }

  prepare(sql: string) {
    const text = toPg(sql);
    return {
      get: async <T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> => {
        if (this.memory) {
          return this.memory.query(text, params).rows[0] as T | undefined;
        }
        const r = await this.pool.query(text, params as never[]);
        return r.rows[0] as T | undefined;
      },
      all: async <T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> => {
        if (this.memory) {
          return this.memory.query(text, params).rows as T[];
        }
        const r = await this.pool.query(text, params as never[]);
        return r.rows as T[];
      },
      run: async (...params: unknown[]): Promise<{ changes: number }> => {
        if (this.memory) {
          return { changes: this.memory.query(text, params).rowCount };
        }
        const r = await this.pool.query(text, params as never[]);
        return { changes: r.rowCount ?? 0 };
      },
    };
  }

  async exec(sql: string): Promise<void> {
    if (this.memory) {
      this.memory.query(sql, []);
      return;
    }
    try {
      await this.pool.query(sql);
    } catch (err) {
      if (isConnError(err)) {
        this.enableMemoryFallback(err);
        return;
      }
      throw err;
    }
  }

  /** Jalankan beberapa query dalam satu transaksi. */
  async tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    if (this.memory) {
      const mem = this.memory;
      const fakeClient = {
        query: async (sql: string, params?: unknown[]) => mem.query(sql, params ?? []),
      } as unknown as PoolClient;
      return fn(fakeClient);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end().catch(() => {});
  }
}
