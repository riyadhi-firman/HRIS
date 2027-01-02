import { Pool, type PoolClient } from 'pg';

/**
 * Shim kecil di atas `pg` agar kode lama bergaya better-sqlite3
 * (`db.prepare(sql).get/all/run`) tetap jalan dengan PostgreSQL.
 * Placeholder `?` dikonversi ke `$1..$n`.
 */
export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export class PgDb {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 10 });
  }

  prepare(sql: string) {
    const text = toPg(sql);
    return {
      get: async <T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> => {
        const r = await this.pool.query(text, params as never[]);
        return r.rows[0] as T | undefined;
      },
      all: async <T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> => {
        const r = await this.pool.query(text, params as never[]);
        return r.rows as T[];
      },
      run: async (...params: unknown[]): Promise<{ changes: number }> => {
        const r = await this.pool.query(text, params as never[]);
        return { changes: r.rowCount ?? 0 };
      },
    };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  /** Jalankan beberapa query dalam satu transaksi. */
  async tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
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
    await this.pool.end();
  }
}
