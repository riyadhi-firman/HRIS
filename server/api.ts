import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { PgDb } from './pgdb.ts';
import { readServiceAccount, sendFcmPush } from './fcm.ts';

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve(process.cwd(), 'data', 'uploads');

const PBKDF2_ITERATIONS = 100000;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://netkerja@127.0.0.1:5432/netkerja';

let db: PgDb;

export function getDb() {
  return db;
}

async function initDb() {
  db = new PgDb(DATABASE_URL);
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      roles_json TEXT NOT NULL DEFAULT '[]',
      employee_id TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Aktif',
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS roles_json TEXT NOT NULL DEFAULT '[]';
    CREATE TABLE IF NOT EXISTS collections (
      name TEXT NOT NULL,
      id TEXT NOT NULL,
      doc TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      server_received_at TEXT NOT NULL,
      PRIMARY KEY (name, id)
    );
    CREATE TABLE IF NOT EXISTS attendance_events (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      date TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('in','out')),
      clock TEXT NOT NULL,
      lat DOUBLE PRECISION, lng DOUBLE PRECISION, accuracy DOUBLE PRECISION, distance_m DOUBLE PRECISION, label TEXT,
      photo TEXT,
      client_uuid TEXT UNIQUE,
      created_at_device TEXT,
      server_received_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS devices (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      platform TEXT,
      version TEXT,
      fcm_token TEXT,
      last_seen_at TEXT NOT NULL
    );
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS fcm_token TEXT;
    CREATE INDEX IF NOT EXISTS idx_collections_name ON collections (name);
    CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance_events (employee_id, date DESC);
  `);
}

async function metaGet(key: string): Promise<string | null> {
  const row = (await db.prepare('SELECT value FROM meta WHERE key = ?').get(key)) as { value: string } | undefined;
  return row?.value ?? null;
}

async function tokenSecret(): Promise<string> {
  const env = (process.env.API_TOKEN_SECRET || '').trim();
  if (env) return env;
  let saved = await metaGet('token_secret');
  if (!saved) {
    saved = crypto.randomBytes(48).toString('hex');
    await db
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')
      .run('token_secret', saved);
  }
  return saved;
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url');
}

export async function signToken(payload: Record<string, unknown>): Promise<string> {
  const body = b64url(JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL_MS }));
  const sig = crypto.createHmac('sha256', await tokenSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

async function verifyToken(token: string): Promise<{ sub: string; role: string; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expect = crypto.createHmac('sha256', await tokenSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.pbkdf2Sync(password, Buffer.from(saltHex, 'hex'), PBKDF2_ITERATIONS, 32, 'sha256').toString('hex');
}

function verifyPassword(password: string, saltHex: string, expected: string): boolean {
  const computed = hashPassword(password, saltHex);
  const a = Buffer.from(computed);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

const VALID_ROLES = ['Admin', 'Supervisor', 'Finance', 'Karyawan'] as const;
type ServerRole = (typeof VALID_ROLES)[number];

function normalizeServerRoles(primaryRole?: unknown, rawRoles?: unknown): ServerRole[] {
  const picked = new Set<ServerRole>();
  let list: unknown[] = [];
  if (Array.isArray(rawRoles)) {
    list = rawRoles;
  } else if (typeof rawRoles === 'string' && rawRoles.trim()) {
    try {
      const parsed = JSON.parse(rawRoles);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  for (const r of list) {
    if (typeof r === 'string' && (VALID_ROLES as readonly string[]).includes(r)) {
      picked.add(r as ServerRole);
    }
  }
  if (typeof primaryRole === 'string' && (VALID_ROLES as readonly string[]).includes(primaryRole)) {
    picked.add(primaryRole as ServerRole);
  }
  if (picked.size === 0) return ['Karyawan'];
  return VALID_ROLES.filter((r) => picked.has(r));
}

function primaryServerRole(roles: ServerRole[]): ServerRole {
  return roles[0] ?? 'Karyawan';
}

function isAdminUser(user: { role: string; roles: string[] }): boolean {
  return user.roles.includes('Admin') || user.role === 'Admin';
}

type AuthedReq = Request & { user?: { id: string; username: string; role: string; roles: ServerRole[]; displayName: string; employeeId: string } };

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = bearer ? await verifyToken(bearer) : null;
  if (!payload) {
    res.status(401).json({ ok: false, error: 'Token tidak valid atau kedaluwarsa.' });
    return;
  }
  const row = (await db
    .prepare('SELECT id, username, role, roles_json, display_name, status, employee_id FROM users WHERE id = ?')
    .get(payload.sub)) as
    | { id: string; username: string; role: string; roles_json?: string; display_name: string; status: string; employee_id: string }
    | undefined;
  if (!row || row.status !== 'Aktif') {
    res.status(401).json({ ok: false, error: 'Akun tidak aktif atau tidak ditemukan.' });
    return;
  }
  const roles = normalizeServerRoles(row.role, row.roles_json);
  const role = primaryServerRole(roles);
  (req as AuthedReq).user = { id: row.id, username: row.username, role, roles, displayName: row.display_name, employeeId: row.employee_id || '' };
  next();
}

function nowIso() {
  return new Date().toISOString();
}

// ponytail: satu table JSON generik untuk semua modul. Pecah jadi tabel relasional kalau query/filter berat.
const COLLECTION_NAME_RE = /^[a-zA-Z0-9_]{2,40}$/;

// Alias nama koleksi Android (snake_case) -> field AppState web (camelCase).
// Dipakai di /api/collections/:name agar data APK dan web berbagi dokumen yang sama.
const COLLECTION_ALIAS: Record<string, string> = {
  worktasks: 'workTasks',
  tickets: 'incidentTickets',
  leave_requests: 'leaveRequests',
  overtime_requests: 'overtimeRequests',
  expense_claims: 'expenseClaims',
  kpi_evaluations: 'kpiEvaluations',
  purchase_requests: 'purchaseRequests',
  fleet_vehicles: 'fleetVehicles',
  network_nodes: 'networkNodes',
  ip_allocations: 'ipAllocations',
  rma_claims: 'rmaClaims',
  cash_transactions: 'cashTransactions',
  upstream_vendors: 'upstreamVendors',
  hse_permits: 'hsePermits',
  noc_job_requests: 'nocJobRequests',
  payroll_archives: 'payrollArchives',
  customers: 'customersCatalog',
  inventory_items: 'toolsMaterialsCatalog',
  shift_schedules: 'schedules',
  attendance_corrections: 'attendanceCorrections',
  // ponytail: web memecah penjualan jadi 4 koleksi; Android pakai satu. Map ke BoQ.
  sales_projects: 'boqRecords',
  accounting_accounts: 'accountingAccounts',
  journal_entries: 'journalEntries',
  accounting_closed_periods: 'accountingClosedPeriods',
};

function resolveCollection(name: string): string {
  return COLLECTION_ALIAS[name] ?? name;
}

// Normalisasi nilai enum Android -> enum web agar dokumen terbaca benar di kedua sisi.
const TASK_STATUS_MAP: Record<string, string> = {
  Review: 'Menunggu Review',
  Selesai: 'Selesai',
  Berjalan: 'Berjalan',
  Ditunda: 'Ditunda',
  'Belum Mulai': 'Belum Mulai',
};

const SEVERITY_MAP: Record<string, string> = {
  P1: 'P1 - Kritis',
  P2: 'P2 - Tinggi',
  P3: 'P3 - Sedang',
  P4: 'P4 - Rendah',
};

function normalizeDoc(collection: string, doc: Record<string, unknown>): Record<string, unknown> {
  const out = { ...doc };
  if (collection === 'workTasks') {
    const st = typeof out.status === 'string' ? out.status : '';
    if (st && TASK_STATUS_MAP[st]) out.status = TASK_STATUS_MAP[st];
    if (typeof out.date !== 'string' || !out.date) {
      out.date = new Date().toISOString().slice(0, 10);
    }
    if (!Array.isArray(out.assigneeIds)) out.assigneeIds = [];
    if (!Array.isArray(out.checklist)) out.checklist = [];
    if (!Array.isArray(out.progressLogs)) out.progressLogs = [];
    if (!Array.isArray(out.evidencePhotos)) out.evidencePhotos = [];
    if (typeof out.priority !== 'string' || !out.priority) out.priority = 'Sedang';
    if (typeof out.createdAt !== 'string' || !out.createdAt) out.createdAt = new Date().toISOString();
  }
  if (collection === 'incidentTickets') {
    const sev = typeof out.severity === 'string' ? out.severity : '';
    if (sev && SEVERITY_MAP[sev]) out.severity = SEVERITY_MAP[sev];
    if (typeof out.ticketNumber !== 'string' || !out.ticketNumber) {
      out.ticketNumber = String(out.id ?? '').slice(0, 12).toUpperCase() || 'TKT';
    }
    if (typeof out.reportedAt !== 'string' || !out.reportedAt) {
      out.reportedAt = new Date().toISOString().slice(0, 16);
    }
    if (typeof out.slaTargetMinutes !== 'number') {
      const sevNow = String(out.severity ?? '');
      out.slaTargetMinutes = sevNow.startsWith('P1') ? 60 : sevNow.startsWith('P2') ? 240 : 1440;
    }
    if (typeof out.createdAt !== 'string' || !out.createdAt) out.createdAt = new Date().toISOString();
    if (!Array.isArray(out.assigneeIds)) out.assigneeIds = [];
  }
  return out;
}

export async function registerApi(app: Express) {
  await initDb();

  // Seed admin pertama bila belum ada user (dipanggil user lewat /api/auth/setup).
  app.get('/api/health', async (_req, res) => {
    const users = (await db.prepare('SELECT COUNT(*)::int AS n FROM users').get() as { n: number }).n;
    res.json({ ok: true, users, time: nowIso() });
  });

  app.get('/api/auth/needs-setup', async (_req, res) => {
    const n = (await db.prepare('SELECT COUNT(*)::int AS n FROM users').get() as { n: number }).n;
    res.json({ ok: true, needsSetup: n === 0 });
  });

  app.post('/api/auth/setup', async (req, res) => {
    const n = (await db.prepare('SELECT COUNT(*)::int AS n FROM users').get() as { n: number }).n;
    if (n > 0) {
      res.status(409).json({ ok: false, error: 'Akun admin pertama sudah dibuat.' });
      return;
    }
    const { username, password, displayName } = req.body ?? {};
    const u = normalizeUsername(username);
    if (!/^[a-z0-9._-]{3,32}$/.test(u)) {
      res.status(400).json({ ok: false, error: 'Username 3-32 karakter, huruf kecil/angka/titik/garis.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const id = `usr_${crypto.randomUUID()}`;
    await db.prepare(
      `INSERT INTO users (id, username, display_name, role, roles_json, employee_id, password_hash, password_salt, status, created_at)
       VALUES (?, ?, ?, 'Admin', '["Admin"]', '', ?, ?, 'Aktif', ?)`,
    ).run(id, u, String(displayName || 'Administrator'), hashPassword(password, salt), salt, nowIso());
    res.status(201).json({ ok: true, user: { id, username: u, displayName: String(displayName || 'Administrator'), role: 'Admin', roles: ['Admin'] } });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body ?? {};
    const u = normalizeUsername(username);
    let row = await db.prepare('SELECT * FROM users WHERE username = ?').get(u) as
      | {
          id: string; username: string; display_name: string; role: string; roles_json?: string; status: string;
          password_hash: string; password_salt: string; employee_id: string;
        }
      | undefined;

    // Fallback: akun yang dibuat dari web tersimpan di state.userAccounts (koleksi
    // 'userAccounts') dengan hash PBKDF2 yang sama. Verifikasi di sana lalu migrasikan
    // ke tabel users agar bisa dipakai login aplikasi Android.
    if (!row) {
      const webRows = await db.prepare("SELECT doc FROM collections WHERE name = 'userAccounts'").all() as Array<{ doc: string }>;
      for (const wr of webRows) {
        let acc: Record<string, unknown>;
        try {
          acc = JSON.parse(wr.doc) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (normalizeUsername(String(acc.username ?? '')) !== u) continue;
        const hash = String(acc.passwordHash ?? '');
        const salt = String(acc.passwordSalt ?? '');
        if (hash.length !== 64 || salt.length !== 32) continue;
        if (!verifyPassword(String(password || ''), salt, hash)) continue;
        if (String(acc.status ?? 'Aktif') !== 'Aktif') {
          res.status(401).json({ ok: false, error: 'Akun ini sedang dinonaktifkan. Hubungi Administrator.' });
          return;
        }
        const roles = normalizeServerRoles(acc.role, acc.roles);
        const role = primaryServerRole(roles);
        const newId = `usr_${crypto.randomUUID()}`;
        await db.prepare(
          `INSERT INTO users (id, username, display_name, role, roles_json, employee_id, password_hash, password_salt, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', ?)`,
        ).run(newId, u, String(acc.displayName ?? u), role, JSON.stringify(roles), String(acc.employeeId ?? ''), hash, salt, String(acc.createdAt ?? nowIso()));
        row = await db.prepare('SELECT * FROM users WHERE id = ?').get(newId) as typeof row;
        break;
      }
    }

    if (!row || row.status !== 'Aktif' || !verifyPassword(String(password || ''), row.password_salt, row.password_hash)) {
      res.status(401).json({ ok: false, error: 'Username atau kata sandi salah.' });
      return;
    }
    const roles = normalizeServerRoles(row.role, row.roles_json);
    const primaryRole = primaryServerRole(roles);
    await db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(nowIso(), row.id);
    const token = await signToken({ sub: row.id, role: primaryRole, roles });
    res.json({
      ok: true,
      token,
      user: { id: row.id, username: row.username, displayName: row.display_name, role: primaryRole, roles, employeeId: row.employee_id || '' },
    });
  });

  // Login/sinkron dari web memakai hash PBKDF2 lokal (tanpa plaintext password server).
  // Hash + salt adalah kredensial; dipakai agar akun buatan web bisa masuk ke tabel users.
  app.post('/api/auth/sync-login', async (req, res) => {
    const b = req.body ?? {};
    const u = normalizeUsername(b.username);
    const hash = typeof b.passwordHash === 'string' ? b.passwordHash : '';
    const salt = typeof b.passwordSalt === 'string' ? b.passwordSalt : '';
    if (!/^[a-z0-9._-]{3,32}$/.test(u) || hash.length !== 64 || salt.length !== 32) {
      res.status(400).json({ ok: false, error: 'Data akun tidak valid.' });
      return;
    }
    const roles = normalizeServerRoles(b.role, b.roles);
    const role = primaryServerRole(roles);
    const status = b.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    let row = await db.prepare('SELECT * FROM users WHERE username = ?').get(u) as
      | { id: string; username: string; display_name: string; role: string; roles_json?: string; status: string; password_hash: string; password_salt: string }
      | undefined;
    if (row) {
      if (row.password_hash !== hash || row.password_salt !== salt) {
        res.status(401).json({ ok: false, error: 'Kredensial tidak cocok dengan akun server.' });
        return;
      }
      if (row.status !== 'Aktif') {
        res.status(401).json({ ok: false, error: 'Akun ini sedang dinonaktifkan.' });
        return;
      }
      await db.prepare('UPDATE users SET display_name = ?, role = ?, roles_json = ?, employee_id = ?, last_login_at = ? WHERE id = ?').run(
        String(b.displayName ?? row.display_name), role, JSON.stringify(roles), String(b.employeeId ?? ''), nowIso(), row.id,
      );
      row = { ...row, role, roles_json: JSON.stringify(roles), display_name: String(b.displayName ?? row.display_name) };
    } else {
      const id = `usr_${crypto.randomUUID()}`;
      await db.prepare(
        `INSERT INTO users (id, username, display_name, role, roles_json, employee_id, password_hash, password_salt, status, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, u, String(b.displayName ?? u), role, JSON.stringify(roles), String(b.employeeId ?? ''), hash, salt, status, String(b.createdAt ?? nowIso()), nowIso());
      row = await db.prepare('SELECT * FROM users WHERE id = ?').get(id) as typeof row;
    }
    const finalRoles = normalizeServerRoles(row!.role, row!.roles_json);
    const finalRole = primaryServerRole(finalRoles);
    const token = await signToken({ sub: row!.id, role: finalRole, roles: finalRoles });
    res.json({
      ok: true,
      token,
      user: { id: row!.id, username: row!.username, displayName: row!.display_name, role: finalRole, roles: finalRoles },
    });
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    res.json({ ok: true, user: (req as AuthedReq).user });
  });

  app.post('/api/auth/logout', requireAuth, async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    await db.prepare('DELETE FROM devices WHERE token = ?').run(token);
    res.json({ ok: true });
  });

  app.post('/api/devices', requireAuth, async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const { platform, version, fcmToken } = req.body ?? {};
    const fcm = typeof fcmToken === 'string' ? fcmToken.trim().slice(0, 500) : '';
    await db.prepare(
      `INSERT INTO devices (token, user_id, platform, version, fcm_token, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET platform = excluded.platform, version = excluded.version,
         fcm_token = COALESCE(NULLIF(excluded.fcm_token, ''), devices.fcm_token),
         last_seen_at = excluded.last_seen_at`,
    ).run(token, (req as AuthedReq).user!.id, String(platform || ''), String(version || ''), fcm, nowIso());
    res.json({ ok: true, fcmRegistered: fcm.length > 0 });
  });

  // ---- Kirim push FCM (dipakai web/APK saat tiket P1/P2 baru) ----
  app.post('/api/notify', requireAuth, async (req, res) => {
    const b = req.body ?? {};
    const title = typeof b.title === 'string' ? b.title.trim().slice(0, 120) : '';
    const body = typeof b.body === 'string' ? b.body.trim().slice(0, 500) : '';
    if (!title || !body) {
      res.status(400).json({ ok: false, error: 'title dan body wajib diisi.' });
      return;
    }
    const userIds = Array.isArray(b.userIds) ? b.userIds.map((x: unknown) => String(x)) : [];
    const rows = (userIds.length > 0
      ? await db.prepare('SELECT fcm_token FROM devices WHERE fcm_token IS NOT NULL AND fcm_token <> \'\' AND user_id = ANY(?)').all(userIds)
      : await db.prepare('SELECT fcm_token FROM devices WHERE fcm_token IS NOT NULL AND fcm_token <> \'\'').all()) as Array<{ fcm_token: string }>;
    const tokens = rows.map((r) => r.fcm_token).filter(Boolean);
    const result = await sendFcmPush({
      tokens,
      title,
      body,
      data: b.data && typeof b.data === 'object' ? b.data : undefined,
    });
    res.json({ ok: result.ok, sent: result.sent, failed: result.failed, errors: result.errors, skippedReason: result.skippedReason });
  });

  app.get('/api/devices', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (actor.role !== 'Admin') {
      res.status(403).json({ ok: false, error: 'Hanya Admin.' });
      return;
    }
    const rows = (await db.prepare('SELECT token, user_id, platform, version, fcm_token IS NOT NULL AS has_fcm, last_seen_at FROM devices ORDER BY last_seen_at DESC LIMIT 100').all()) as Array<Record<string, unknown>>;
    res.json({ ok: true, devices: rows, fcmReady: Boolean(readServiceAccount()) });
  });

  // ---- Koleksi generik: /api/collections/:name ----
  app.get('/api/collections/:name', requireAuth, async (req, res) => {
    const rawName = String(req.params.name);
    if (!COLLECTION_NAME_RE.test(rawName)) {
      res.status(400).json({ ok: false, error: 'Nama koleksi tidak valid.' });
      return;
    }
    const name = resolveCollection(rawName);
    if (rawName === 'attendance_records') {
      // Bentuk web: state.attendance[date][employeeId] = AttendanceRecord.
      // Android mengharapkan array datar; konversi di sini agar keduanya sinkron.
      const row = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('attendance', 'main') as
        | { doc: string }
        | undefined;
      const map = row ? (JSON.parse(row.doc) as Record<string, Record<string, Record<string, unknown>>>) : {};
      const items: Array<Record<string, unknown>> = [];
      for (const [date, byEmp] of Object.entries(map)) {
        for (const [employeeId, rec] of Object.entries(byEmp ?? {})) {
          if (!rec || typeof rec !== 'object') continue;
          const r = rec as Record<string, unknown>;
          if (r.checkIn) {
            items.push({
              id: `${date}_${employeeId}_in`,
              employeeId,
              date,
              kind: 'in',
              clock: r.checkIn,
              locationLabel: r.checkInLocationLabel ?? '',
              distanceM: r.checkInDistanceM ?? null,
              lat: r.checkInLat ?? null,
              lng: r.checkInLng ?? null,
              status: r.status ?? 'Hadir',
            });
          }
          if (r.checkOut) {
            items.push({
              id: `${date}_${employeeId}_out`,
              employeeId,
              date,
              kind: 'out',
              clock: r.checkOut,
              locationLabel: r.checkOutLocationLabel ?? '',
              distanceM: r.checkOutDistanceM ?? null,
              lat: r.checkOutLat ?? null,
              lng: r.checkOutLng ?? null,
              status: r.status ?? 'Hadir',
            });
          }
        }
      }
      items.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.clock).localeCompare(String(a.clock)));
      res.json({ ok: true, items });
      return;
    }
    if (rawName === 'accounting_closed_periods') {
      const mainRow = await db.prepare('SELECT doc, updated_at FROM collections WHERE name = ? AND id = ?').get(name, 'main') as
        | { doc: string; updated_at: string }
        | undefined;
      if (mainRow) {
        try {
          const map = JSON.parse(mainRow.doc) as Record<string, Record<string, unknown>>;
          const items = Object.entries(map)
            .filter(([, v]) => v && typeof v === 'object')
            .map(([monthKey, v]) => ({ id: monthKey, monthKey, ...v, updatedAt: mainRow.updated_at }))
            .sort((a, b) => String(b.monthKey).localeCompare(String(a.monthKey)));
          res.json({ ok: true, items });
          return;
        } catch {
          // fall through to generic rows query if malformed
        }
      }
    }
    const since = typeof req.query.since === 'string' ? req.query.since : '';
    const rows = since
      ? await db.prepare('SELECT id, doc, updated_at FROM collections WHERE name = ? AND updated_at > ? ORDER BY updated_at').all(name, since)
      : await db.prepare('SELECT id, doc, updated_at FROM collections WHERE name = ? ORDER BY updated_at').all(name);
    res.json({
      ok: true,
      items: (rows as Array<{ id: string; doc: string; updated_at: string }>).map((r) => ({
        id: r.id,
        ...JSON.parse(r.doc),
        updatedAt: r.updated_at,
      })),
    });
  });

  app.put('/api/collections/:name/:id', requireAuth, async (req, res) => {
    const rawName = String(req.params.name);
    const id = String(req.params.id);
    if (!COLLECTION_NAME_RE.test(rawName) || !id) {
      res.status(400).json({ ok: false, error: 'Nama koleksi atau id tidak valid.' });
      return;
    }
    const name = resolveCollection(rawName);
    const rawDoc = req.body;
    if (!rawDoc || typeof rawDoc !== 'object' || Array.isArray(rawDoc)) {
      res.status(400).json({ ok: false, error: 'Body harus objek JSON.' });
      return;
    }
    const doc = normalizeDoc(name, rawDoc as Record<string, unknown>);
    const ts = nowIso();
    const prev = (await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get(name, id)) as
      | { doc: string }
      | undefined;
    await db.prepare(
      `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
    ).run(name, id, JSON.stringify(doc), ts, ts);

    // Tiket P1/P2 baru (atau severity naik) -> push FCM ke semua device terdaftar.
    if (name === 'incidentTickets') {
      const sev = String(doc.severity ?? '');
      const status = String(doc.status ?? '');
      const isHigh = sev.startsWith('P1') || sev.startsWith('P2');
      const isOpen = status !== 'Selesai';
      let prevSev = '';
      try {
        prevSev = prev ? String((JSON.parse(prev.doc) as Record<string, unknown>).severity ?? '') : '';
      } catch {
        prevSev = '';
      }
      const newlyHigh = isHigh && isOpen && prevSev !== sev;
      if (newlyHigh) {
        const tokens = (await db.prepare(
          "SELECT fcm_token FROM devices WHERE fcm_token IS NOT NULL AND fcm_token <> ''",
        ).all()) as Array<{ fcm_token: string }>;
        void sendFcmPush({
          tokens: tokens.map((t) => t.fcm_token),
          title: `Tiket ${sev} — ${doc.ticketNumber ?? id}`,
          body: String(doc.title ?? 'Tiket baru'),
          data: { ticketId: String(id), severity: sev },
        }).catch(() => {});
      }
    }
    res.json({ ok: true, id, updatedAt: ts });
  });

  app.delete('/api/collections/:name/:id', requireAuth, async (req, res) => {
    const rawName = String(req.params.name);
    const id = String(req.params.id);
    if (!COLLECTION_NAME_RE.test(rawName)) {
      res.status(400).json({ ok: false, error: 'Nama koleksi tidak valid.' });
      return;
    }
    const name = resolveCollection(rawName);
    await db.prepare('DELETE FROM collections WHERE name = ? AND id = ?').run(name, id);
    res.json({ ok: true });
  });

  // ---- Daftar akun di server (dipakai web untuk menampilkan akun Android) ----
  app.get('/api/users', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (!isAdminUser(actor)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin yang dapat melihat daftar akun.' });
      return;
    }
    const rows = await db.prepare('SELECT id, username, display_name, role, roles_json, employee_id, status, created_at, last_login_at FROM users ORDER BY created_at').all() as Array<{
      id: string; username: string; display_name: string; role: string; roles_json?: string; employee_id: string; status: string; created_at: string; last_login_at: string | null;
    }>;
    res.json({
      ok: true,
      users: rows.map((r) => {
        const roles = normalizeServerRoles(r.role, r.roles_json);
        return {
          id: r.id,
          username: r.username,
          displayName: r.display_name,
          role: primaryServerRole(roles),
          roles,
          employeeId: r.employee_id,
          status: r.status,
          createdAt: r.created_at,
          lastLoginAt: r.last_login_at,
        };
      }),
    });
  });

  // ---- Kelola akun (admin) agar akun web bisa dipakai login Android ----
  app.post('/api/users', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (!isAdminUser(actor)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin yang dapat membuat akun.' });
      return;
    }
    const { username, password, displayName, role, roles: rawRoles, employeeId } = req.body ?? {};
    const u = normalizeUsername(username);
    if (!/^[a-z0-9._-]{3,32}$/.test(u)) {
      res.status(400).json({ ok: false, error: 'Username 3-32 karakter, huruf kecil/angka/titik/garis.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (await db.prepare('SELECT 1 FROM users WHERE username = ?').get(u)) {
      res.status(409).json({ ok: false, error: `Username "@${u}" sudah digunakan.` });
      return;
    }
    const roles = normalizeServerRoles(role, rawRoles);
    const primaryRole = primaryServerRole(roles);
    const salt = crypto.randomBytes(16).toString('hex');
    const id = `usr_${crypto.randomUUID()}`;
    await db.prepare(
      `INSERT INTO users (id, username, display_name, role, roles_json, employee_id, password_hash, password_salt, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', ?)`,
    ).run(
      id, u, String(displayName || u), primaryRole, JSON.stringify(roles),
      String(employeeId || ''), hashPassword(password, salt), salt, nowIso(),
    );
    res.status(201).json({ ok: true, user: { id, username: u, displayName: String(displayName || u), role: primaryRole, roles } });
  });

  // ---- Ubah akun (admin) ----
  app.put('/api/users/:id', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (!isAdminUser(actor)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin.' });
      return;
    }
    const id = String(req.params.id);
    const b = req.body ?? {};
    const row = await db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | { id: string; username: string; display_name: string; role: string; roles_json?: string; employee_id: string; status: string; password_hash: string; password_salt: string }
      | undefined;
    if (!row) {
      res.status(404).json({ ok: false, error: 'Akun tidak ditemukan.' });
      return;
    }
    const username = b.username ? normalizeUsername(b.username) : row.username;
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({ ok: false, error: 'Username tidak valid.' });
      return;
    }
    const clash = await db.prepare('SELECT 1 FROM users WHERE username = ? AND id <> ?').get(username, id);
    if (clash) {
      res.status(409).json({ ok: false, error: `Username "@${username}" sudah dipakai.` });
      return;
    }
    const existingRoles = normalizeServerRoles(row.role, row.roles_json);
    const hasRoleUpdate = b.role !== undefined || b.roles !== undefined;
    const roles = hasRoleUpdate ? normalizeServerRoles(b.role, b.roles) : existingRoles;
    const role = primaryServerRole(roles);
    const status = b.status === 'Nonaktif' ? 'Nonaktif' : b.status === 'Aktif' ? 'Aktif' : row.status;
    if (existingRoles.includes('Admin') && row.status === 'Aktif' && (!roles.includes('Admin') || status !== 'Aktif')) {
      const allUsers = await db.prepare('SELECT id, role, roles_json, status FROM users ORDER BY created_at').all() as Array<{
        id: string; role: string; roles_json?: string; status: string;
      }>;
      const otherActiveAdmins = allUsers.filter(
        (u) => u.id !== id && u.status === 'Aktif' && normalizeServerRoles(u.role, u.roles_json).includes('Admin'),
      ).length;
      if (otherActiveAdmins === 0) {
        res.status(400).json({ ok: false, error: 'Minimal harus ada 1 akun Admin aktif.' });
        return;
      }
    }
    let hash = row.password_hash;
    let salt = row.password_salt;
    if (typeof b.password === 'string' && b.password.length >= 6) {
      salt = crypto.randomBytes(16).toString('hex');
      hash = hashPassword(b.password, salt);
    } else if (typeof b.passwordHash === 'string' && b.passwordHash.length === 64 && typeof b.passwordSalt === 'string' && b.passwordSalt.length === 32) {
      hash = b.passwordHash;
      salt = b.passwordSalt;
    }
    await db.prepare(
      `UPDATE users SET username = ?, display_name = ?, role = ?, roles_json = ?, employee_id = ?, status = ?, password_hash = ?, password_salt = ? WHERE id = ?`,
    ).run(
      username, String(b.displayName ?? row.display_name), role, JSON.stringify(roles),
      String(b.employeeId ?? row.employee_id), status, hash, salt, id,
    );
    res.json({ ok: true, id, role, roles });
  });

  // ---- Hapus akun (admin) ----
  app.delete('/api/users/:id', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (!isAdminUser(actor)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin.' });
      return;
    }
    const id = String(req.params.id);
    if (id === actor.id) {
      res.status(400).json({ ok: false, error: 'Tidak dapat menghapus akun yang sedang dipakai.' });
      return;
    }
    const target = await db.prepare('SELECT id, role, roles_json, status FROM users WHERE id = ?').get(id) as
      | { id: string; role: string; roles_json?: string; status: string }
      | undefined;
    if (target && target.status === 'Aktif' && normalizeServerRoles(target.role, target.roles_json).includes('Admin')) {
      const allUsers = await db.prepare('SELECT id, role, roles_json, status FROM users ORDER BY created_at').all() as Array<{
        id: string; role: string; roles_json?: string; status: string;
      }>;
      const otherActiveAdmins = allUsers.filter(
        (u) => u.id !== id && u.status === 'Aktif' && normalizeServerRoles(u.role, u.roles_json).includes('Admin'),
      ).length;
      if (otherActiveAdmins === 0) {
        res.status(400).json({ ok: false, error: 'Minimal harus ada 1 akun Admin aktif.' });
        return;
      }
    }
    await db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ---- Sinkron akun web -> server (hash PBKDF2 web) ----
  app.post('/api/users/sync', requireAuth, async (req, res) => {
    const actor = (req as AuthedReq).user!;
    if (!isAdminUser(actor)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin.' });
      return;
    }
    const list = Array.isArray(req.body?.users) ? req.body.users : [];
    let created = 0;
    let updated = 0;
    for (const item of list) {
      const u = normalizeUsername(item?.username);
      const hash = typeof item?.passwordHash === 'string' ? item.passwordHash : '';
      const salt = typeof item?.passwordSalt === 'string' ? item.passwordSalt : '';
      if (!/^[a-z0-9._-]{3,32}$/.test(u) || hash.length !== 64 || salt.length !== 32) continue;
      const roles = normalizeServerRoles(item.role, item.roles);
      const role = primaryServerRole(roles);
      const rolesJson = JSON.stringify(roles);
      const status = item.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
      const existing = await db.prepare('SELECT id, password_hash, role, roles_json, status, display_name FROM users WHERE username = ?').get(u) as
        | { id: string; password_hash: string; role: string; roles_json?: string; status: string; display_name: string }
        | undefined;
      if (existing) {
        const existingRolesJson = JSON.stringify(normalizeServerRoles(existing.role, existing.roles_json));
        // Upsert: perbarui hash/peran/status bila berubah (reset sandi, ubah peran, nonaktifkan).
        if (
          existing.password_hash !== hash ||
          existing.role !== role ||
          existingRolesJson !== rolesJson ||
          existing.status !== status ||
          existing.display_name !== String(item.displayName || u)
        ) {
          await db.prepare(
            'UPDATE users SET display_name = ?, role = ?, roles_json = ?, employee_id = ?, status = ?, password_hash = ?, password_salt = ? WHERE id = ?',
          ).run(
            String(item.displayName || u), role, rolesJson, String(item.employeeId || ''), status, hash, salt, existing.id,
          );
          updated += 1;
        }
        continue;
      }
      await db.prepare(
        `INSERT INTO users (id, username, display_name, role, roles_json, employee_id, password_hash, password_salt, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        `usr_${crypto.randomUUID()}`, u, String(item.displayName || u), role, rolesJson,
        String(item.employeeId || ''), hash, salt, status, String(item.createdAt || nowIso()),
      );
      created += 1;
    }
    res.json({ ok: true, created, updated });
  });

  // ---- Ganti password (wajib verifikasi password lama) ----
  app.post('/api/auth/password', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ ok: false, error: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    const row = await db.prepare('SELECT password_hash, password_salt FROM users WHERE id = ?').get(user.id) as
      | { password_hash: string; password_salt: string }
      | undefined;
    if (!row || !verifyPassword(String(currentPassword || ''), row.password_salt, row.password_hash)) {
      res.status(400).json({ ok: false, error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    await db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
      hashPassword(newPassword, salt), salt, user.id,
    );
    res.json({ ok: true });
  });

  // ---- State sync penuh (dipakai web) ----
  // Tiap field AppState disimpan sebagai koleksi bernama sama.
  const isStateCollection = (name: string) => COLLECTION_NAME_RE.test(name) && !name.startsWith('set_');

  app.get('/api/state', requireAuth, async (_req, res) => {
    const rows = await db.prepare('SELECT name, id, doc, updated_at FROM collections').all() as Array<{
      name: string; id: string; doc: string; updated_at: string;
    }>;
    const state: Record<string, unknown> = {};
    let latest = '';
    for (const r of rows) {
      if (!isStateCollection(r.name)) continue;
      if (r.id === 'main') {
        state[r.name] = JSON.parse(r.doc);
      } else {
        const arr = (state[r.name] as unknown[] | undefined) ?? [];
        arr.push(JSON.parse(r.doc));
        state[r.name] = arr;
      }
      if (r.updated_at > latest) latest = r.updated_at;
    }
    res.json({ ok: true, state, updatedAt: latest || null });
  });

  app.put('/api/state', requireAuth, async (req, res) => {
    // Terima { state: {...} } (penuh) atau { patch: {...} } (hanya field berubah).
    const patch = (req.body?.patch ?? req.body?.state) as Record<string, unknown> | undefined;
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      res.status(400).json({ ok: false, error: 'Body harus { patch: {...} } atau { state: {...} }.' });
      return;
    }
    const keys = Object.keys(patch).filter(isStateCollection);
    if (keys.length === 0) {
      res.status(400).json({ ok: false, error: 'Tidak ada field state yang valid.' });
      return;
    }
    // Field yang daftarnya dianggap otoritatif (hasil hapus di web): baris yang
    // tidak ada di payload dihapus tanpa membandingkan timestamp.
    const authoritative = new Set<string>(
      Array.isArray(req.body?.authoritative) ? req.body.authoritative.map((k: unknown) => String(k)) : [],
    );
    const ts = nowIso();
    await db.tx(async (client) => {
      for (const key of keys) {
        const val = patch[key];
        if (Array.isArray(val)) {
          const keepIds = new Set<string>();
          let maxItemTs = '';
          for (let idx = 0; idx < val.length; idx += 1) {
            const item = val[idx];
            const id =
              item && typeof item === 'object' && typeof (item as Record<string, unknown>).id === 'string'
                ? String((item as Record<string, unknown>).id)
                : `idx_${idx}`;
            const shortId = id.slice(0, 80);
            keepIds.add(shortId);
            const itemTs =
              item && typeof item === 'object' && typeof (item as Record<string, unknown>).updatedAt === 'string'
                ? String((item as Record<string, unknown>).updatedAt)
                : '';
            if (itemTs > maxItemTs) maxItemTs = itemTs;
            await client.query(
              `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT (name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
              [key, shortId, JSON.stringify(item), ts, ts],
            );
          }
          // Hapus hanya baris yang lebih lama dari item terbaru di payload,
          // supaya data yang dibuat dari perangkat lain (mis. Android) tidak tertimpa.
          const existing = (await client.query('SELECT id, updated_at FROM collections WHERE name = $1', [key])).rows as Array<{
            id: string; updated_at: string;
          }>;
          const isAuthoritative = authoritative.has(key);
          for (const row of existing) {
            if (keepIds.has(row.id)) continue;
            if (!isAuthoritative && maxItemTs && row.updated_at > maxItemTs) continue;
            await client.query('DELETE FROM collections WHERE name = $1 AND id = $2', [key, row.id]);
          }
        } else if (val && typeof val === 'object') {
          await client.query('DELETE FROM collections WHERE name = $1', [key]);
          await client.query(
            `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ($1, 'main', $2, $3, $4)`,
            [key, JSON.stringify(val), ts, ts],
          );
        }
      }
    });
    res.json({ ok: true, updatedAt: ts, keys: keys.length });
  });

  // ---- Absensi idempotent dengan client_uuid ----
  // ---- Upload file (foto bukti / selfie) ----
  app.post('/api/uploads', requireAuth, async (req, res) => {
    const { dataUrl, name } = req.body ?? {};
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ ok: false, error: 'dataUrl wajib string.' });
      return;
    }
    const m = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(dataUrl);
    if (!m) {
      res.status(400).json({ ok: false, error: 'Format data URL tidak didukung (png/jpeg/webp).' });
      return;
    }
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 4 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: 'Ukuran gambar melebihi 4 MB.' });
      return;
    }
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const safeName = `${crypto.randomUUID()}.${ext}`;
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, safeName), buf);
    res.status(201).json({ ok: true, path: `/uploads/${safeName}`, bytes: buf.length, name: String(name || '').slice(0, 120) });
  });

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: true }));

  app.post('/api/attendance', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const b = req.body ?? {};
    const employeeId = String(b.employeeId || user.id);
    const kind = b.kind === 'out' ? 'out' : 'in';
    const date = String(b.date || '').slice(0, 10);
    const clock = String(b.clock || '').slice(0, 8);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(clock)) {
      res.status(400).json({ ok: false, error: 'Tanggal (YYYY-MM-DD) atau jam (HH:mm) tidak valid.' });
      return;
    }
    if (kind === 'out') {
      const checkOutErr = await validateServerCheckOutTime(employeeId, date, clock);
      if (checkOutErr) {
        res.status(400).json({ ok: false, error: checkOutErr });
        return;
      }
    }
    const clientUuid = typeof b.clientUuid === 'string' && b.clientUuid ? b.clientUuid.slice(0, 80) : `srv_${crypto.randomUUID()}`;
    const existing = await db.prepare('SELECT id FROM attendance_events WHERE client_uuid = ?').get(clientUuid);
    if (existing) {
      res.json({ ok: true, duplicate: true, id: (existing as { id: string }).id });
      return;
    }
    const id = `att_${crypto.randomUUID()}`;
    await db.prepare(
      `INSERT INTO attendance_events (id, employee_id, date, kind, clock, lat, lng, accuracy, distance_m, label, photo, client_uuid, created_at_device, server_received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id, employeeId, date, kind, clock,
      typeof b.lat === 'number' ? b.lat : null,
      typeof b.lng === 'number' ? b.lng : null,
      typeof b.accuracy === 'number' ? b.accuracy : null,
      typeof b.distanceM === 'number' ? b.distanceM : null,
      typeof b.locationLabel === 'string' ? b.locationLabel : null,
      typeof b.photo === 'string' ? b.photo.slice(0, 600000) : null,
      clientUuid,
      typeof b.createdAtDevice === 'string' ? b.createdAtDevice : nowIso(),
      nowIso(),
    );
    // Tulis juga ke state.attendance (bentuk web) agar absensi APK terlihat di web.
    try {
      const row = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('attendance', 'main') as
        | { doc: string }
        | undefined;
      const map = row ? (JSON.parse(row.doc) as Record<string, Record<string, Record<string, unknown>>>) : {};
      const day = (map[date] ??= {});
      const rec = (day[employeeId] ??= {
        employeeId,
        date,
        status: 'Hadir',
        checkIn: '',
        checkOut: '',
        note: '',
      }) as Record<string, unknown>;
      if (kind === 'in') {
        rec.checkIn = clock;
        rec.checkInLat = typeof b.lat === 'number' ? b.lat : undefined;
        rec.checkInLng = typeof b.lng === 'number' ? b.lng : undefined;
        rec.checkInAccuracy = typeof b.accuracy === 'number' ? b.accuracy : undefined;
        rec.checkInDistanceM = typeof b.distanceM === 'number' ? b.distanceM : undefined;
        rec.checkInLocationLabel = typeof b.locationLabel === 'string' ? b.locationLabel : undefined;
        if (typeof b.photo === 'string') rec.checkInPhotoDataUrl = b.photo;
      } else {
        rec.checkOut = clock;
        rec.checkOutLat = typeof b.lat === 'number' ? b.lat : undefined;
        rec.checkOutLng = typeof b.lng === 'number' ? b.lng : undefined;
        rec.checkOutAccuracy = typeof b.accuracy === 'number' ? b.accuracy : undefined;
        rec.checkOutDistanceM = typeof b.distanceM === 'number' ? b.distanceM : undefined;
        rec.checkOutLocationLabel = typeof b.locationLabel === 'string' ? b.locationLabel : undefined;
        if (typeof b.photo === 'string') rec.checkOutPhotoDataUrl = b.photo;
      }
      day[employeeId] = rec;
      map[date] = day;
      await db.prepare(
        `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ('attendance', 'main', ?, ?, ?)
         ON CONFLICT(name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
      ).run(JSON.stringify(map), nowIso(), nowIso());
    } catch {
      // gagal menulis state web tidak boleh menggagalkan absensi
    }
    res.status(201).json({ ok: true, id });
  });

  app.get('/api/attendance', requireAuth, async (req, res) => {
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : '';
    const rows = employeeId
      ? await db.prepare('SELECT * FROM attendance_events WHERE employee_id = ? ORDER BY date DESC, clock DESC LIMIT 200').all(employeeId)
      : await db.prepare('SELECT * FROM attendance_events ORDER BY date DESC, clock DESC LIMIT 200').all();
    res.json({ ok: true, items: rows });
  });

  // ---- PM & BAST (dibaca dari state web pmRecords) ----
  app.get('/api/pm', requireAuth, async (_req, res) => {
    const rows = await db.prepare("SELECT id, doc, updated_at FROM collections WHERE name = 'pmRecords' ORDER BY updated_at DESC").all() as Array<{
      id: string; doc: string; updated_at: string;
    }>;
    const items = rows.map((r) => {
      let d: Record<string, unknown> = {};
      try {
        d = JSON.parse(r.doc) as Record<string, unknown>;
      } catch {}
      return {
        id: r.id,
        docNumber: d.docNumber ?? '',
        date: d.date ?? '',
        templateName: d.templateName ?? '',
        assetType: d.assetType ?? '',
        customerName: d.customerName ?? '',
        location: d.location ?? '',
        summary: d.summary ?? '',
        status: d.status ?? 'Draft',
        signedAt: d.signedAt ?? '',
        updatedAt: r.updated_at,
      };
    });
    res.json({ ok: true, items });
  });

  // ---- Shift helper & endpoint (dipakai Android dan validasi absen pulang) ----
  const DEFAULT_SHIFT_HOURS: Record<string, { name: string; start: string; end: string }> = {
    '': { name: 'Reguler', start: '08:00', end: '17:00' },
    '1': { name: 'Shift 1', start: '08:00', end: '17:00' },
    '2': { name: 'Shift 2', start: '14:00', end: '22:00' },
    '3': { name: 'Shift 3', start: '22:00', end: '06:00' },
    M: { name: 'Piket', start: '08:00', end: '17:00' },
    M1: { name: 'Piket Shift 1', start: '08:00', end: '17:00' },
    M2: { name: 'Piket Shift 2', start: '14:00', end: '22:00' },
    M3: { name: 'Piket Shift 3', start: '22:00', end: '06:00' },
  };

  function parseHhmmToMin(hhmm: string): number | null {
    const m = /^(\d{2}):(\d{2})/.exec(hhmm || '');
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function shiftDateIso(dateIso: string, deltaDays: number): string {
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
    return dt.toISOString().slice(0, 10);
  }

  async function resolveEmployeeShift(employeeId: string, dateIso: string): Promise<{
    shiftCode: string;
    label: string;
    start: string;
    end: string;
    overnight: boolean;
    isOff: boolean;
  }> {
    let shiftCode = '';
    const monthKey = dateIso.slice(0, 7);
    const dayKey = String(Number(dateIso.slice(8, 10)));
    try {
      const schedRow = (await db
        .prepare('SELECT doc FROM collections WHERE name = ? AND id = ?')
        .get('schedules', 'main')) as { doc: string } | undefined;
      if (schedRow) {
        const schedules = JSON.parse(schedRow.doc) as Record<string, Record<string, Record<string, string>>>;
        shiftCode = String(schedules[monthKey]?.[employeeId]?.[dayKey] ?? '');
      }
    } catch {
      shiftCode = '';
    }
    if (shiftCode === 'L' || shiftCode === 'C' || shiftCode === 'S' || shiftCode === 'I') {
      return { shiftCode, label: shiftCode, start: '', end: '', overnight: false, isOff: true };
    }
    const slotKeyMap: Record<string, string> = {
      '': 'reguler',
      '1': 'shift1',
      '2': 'shift2',
      '3': 'shift3',
      M: 'piket',
      M1: 'piket1',
      M2: 'piket2',
      M3: 'piket3',
    };
    const fallback = DEFAULT_SHIFT_HOURS[shiftCode] ?? DEFAULT_SHIFT_HOURS[''];
    let start = fallback.start;
    let end = fallback.end;
    let name = fallback.name;
    try {
      const whRow = (await db
        .prepare("SELECT doc FROM collections WHERE name = 'workHourSettings' AND id = 'main'")
        .get()) as { doc: string } | undefined;
      if (whRow) {
        const wh = JSON.parse(whRow.doc) as Record<string, { label?: string; start?: string; end?: string }>;
        const slot = wh[slotKeyMap[shiftCode] ?? 'reguler'];
        if (slot && typeof slot === 'object') {
          if (typeof slot.label === 'string' && slot.label.trim()) name = slot.label.trim();
          if (typeof slot.start === 'string' && /^\d{2}:\d{2}$/.test(slot.start)) start = slot.start;
          if (typeof slot.end === 'string' && /^\d{2}:\d{2}$/.test(slot.end)) end = slot.end;
        }
      }
    } catch {
      // use fallback
    }
    const startMin = parseHhmmToMin(start) ?? 8 * 60;
    const endMin = parseHhmmToMin(end) ?? 17 * 60;
    const overnight = endMin <= startMin;
    return {
      shiftCode,
      label: `${name} (${start}–${end})`,
      start,
      end,
      overnight,
      isOff: false,
    };
  }

  async function validateServerCheckOutTime(
    employeeId: string,
    dateIso: string,
    clock: string,
  ): Promise<string | null> {
    const actualMin = parseHhmmToMin(clock);
    if (actualMin === null) return null;
    // Cek apakah karyawan sedang menyelesaikan shift malam dari kemarin
    const yesterday = shiftDateIso(dateIso, -1);
    const yShift = await resolveEmployeeShift(employeeId, yesterday);
    if (yShift.overnight && !yShift.isOff) {
      const yEndMin = parseHhmmToMin(yShift.end);
      const yRow = (await db
        .prepare('SELECT doc FROM collections WHERE name = ? AND id = ?')
        .get('attendance', 'main')) as { doc: string } | undefined;
      let hasYesterdayIn = false;
      if (yRow) {
        try {
          const map = JSON.parse(yRow.doc) as Record<string, Record<string, Record<string, unknown>>>;
          hasYesterdayIn = Boolean(map[yesterday]?.[employeeId]?.checkIn);
        } catch {
          hasYesterdayIn = false;
        }
      }
      if (hasYesterdayIn && yEndMin !== null && actualMin < 12 * 60) {
        if (actualMin < yEndMin) {
          return `Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul ${yShift.end} · ${yShift.label}).`;
        }
        return null;
      }
    }
    const shift = await resolveEmployeeShift(employeeId, dateIso);
    if (shift.isOff) return null;
    const endMin = parseHhmmToMin(shift.end);
    if (endMin === null) return null;
    if (shift.overnight) {
      return `Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul ${shift.end} hari berikutnya · ${shift.label}).`;
    }
    if (actualMin < endMin) {
      return `Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul ${shift.end} · ${shift.label}).`;
    }
    return null;
  }

  app.get('/api/me/shift', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : nowIso().slice(0, 10);
    const today = await resolveEmployeeShift(user.employeeId || user.id, dateIso);
    const yesterday = await resolveEmployeeShift(user.employeeId || user.id, shiftDateIso(dateIso, -1));
    res.json({
      ok: true,
      date: dateIso,
      ...today,
      yesterdayOvernight: yesterday.overnight && !yesterday.isOff ? yesterday : null,
    });
  });

  // ---- Jam kerja / shift (dibaca dari state web workHourSettings) ----
  app.get('/api/workhours', requireAuth, async (_req, res) => {
    const row = await db.prepare("SELECT doc FROM collections WHERE name = 'workHourSettings' AND id = 'main'").get() as
      | { doc: string }
      | undefined;
    if (!row) {
      res.json({ ok: true, config: null });
      return;
    }
    try {
      res.json({ ok: true, config: JSON.parse(row.doc) });
    } catch {
      res.json({ ok: true, config: null });
    }
  });

  // ---- Profil karyawan milik akun yang login (untuk fitur "lengkapi data") ----
  const PROFILE_FIELDS = [
    'photoDataUrl', 'phone', 'email', 'idCardNumber', 'birthPlace', 'birthDate', 'gender',
    'address', 'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation',
    'bankName', 'bankAccountNumber', 'bankAccountHolder',
  ] as const;

  async function findEmployeeDoc(employeeId: string): Promise<{ id: string; doc: Record<string, unknown> } | null> {
    if (!employeeId) return null;
    const row = (await db.prepare('SELECT id, doc FROM collections WHERE name = ? AND id = ?').get('employees', employeeId)) as
      | { id: string; doc: string }
      | undefined;
    if (!row) return null;
    try {
      return { id: row.id, doc: JSON.parse(row.doc) as Record<string, unknown> };
    } catch {
      return null;
    }
  }

  app.get('/api/me/profile', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const found = await findEmployeeDoc(user.employeeId);
    res.json({
      ok: true,
      employeeId: user.employeeId || '',
      profile: found ? found.doc : null,
      displayName: user.displayName,
      role: user.role,
      roles: user.roles,
    });
  });

  app.put('/api/me/profile', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ts = nowIso();
    let employeeId = user.employeeId;
    let doc: Record<string, unknown> = {};

    const existing = await findEmployeeDoc(employeeId);
    if (existing) {
      doc = { ...existing.doc };
    } else {
      // Akun belum tertaut ke data karyawan -> buat record karyawan baru dan tautkan.
      employeeId = `emp_${crypto.randomUUID()}`;
      doc = {
        id: employeeId,
        nik: '',
        name: user.displayName,
        divisionId: '',
        position: '',
        phone: '',
        email: '',
        joinDate: ts.slice(0, 10),
        shiftPattern: 'Reguler',
        annualLeaveQuota: 12,
        status: 'Aktif',
        highlighted: false,
        order: 0,
        appRole: user.role,
      };
    }

    for (const key of PROFILE_FIELDS) {
      if (key in body) {
        const v = body[key];
        if (v === null || v === undefined || v === '') delete doc[key];
        else doc[key] = typeof v === 'string' ? v.slice(0, 600000) : v;
      }
    }
    if (typeof body.name === 'string' && body.name.trim()) doc.name = body.name.trim();
    doc.profileCompletedAt = ts;
    doc.updatedAt = ts;

    await db.prepare(
      `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ('employees', ?, ?, ?, ?)
       ON CONFLICT(name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
    ).run(employeeId, JSON.stringify(doc), ts, ts);

    if (employeeId !== user.employeeId) {
      await db.prepare('UPDATE users SET employee_id = ? WHERE id = ?').run(employeeId, user.id);
    }
    res.json({ ok: true, employeeId, profile: doc });
  });

  // ---- RBAC: matriks izin per peran (dibaca dari state web, fallback default) ----
  // Halaman yang boleh dilihat per peran (default, sama dengan web DEFAULT_ROLE_PERMISSIONS).
  const DEFAULT_VIEW: Record<string, string[]> = {
    Admin: ['*'],
    Supervisor: [
      'ringkasan', 'portal', 'approval', 'jadwal', 'pekerjaan', 'penjualan', 'tiket', 'pm',
      'lembur', 'reimburse', 'pengajuan_pembelian', 'laporan', 'pelanggan', 'tool', 'preset',
      'dokumen', 'onboarding', 'kpi', 'cuti', 'absensi', 'armada', 'infrastruktur', 'ipam',
      'rma', 'upstream', 'k3',
    ],
    Finance: [
      'ringkasan', 'portal', 'approval', 'jadwal', 'penjualan', 'lembur', 'reimburse',
      'pengajuan_pembelian', 'laporan', 'payroll', 'pelanggan', 'tool', 'dokumen',
      'cuti', 'audit', 'armada', 'kas', 'akuntansi', 'upstream',
    ],
    Karyawan: [
      'portal', 'jadwal', 'tiket', 'pm', 'lembur', 'reimburse', 'dokumen', 'cuti',
      'armada', 'infrastruktur', 'ipam', 'rma', 'k3',
    ],
  };

  app.get('/api/rbac', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    const row = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('rolePermissions', 'main') as
      | { doc: string }
      | undefined;
    let matrix: Record<string, Record<string, { view?: boolean }>> | null = null;
    if (row) {
      try {
        matrix = JSON.parse(row.doc);
      } catch {
        matrix = null;
      }
    }
    const roles = user.roles;
    const role = user.role;
    const pageSet = new Set<string>();
    if (matrix) {
      let matchedAny = false;
      for (const r of roles) {
        const roleMatrix = matrix[r];
        if (!roleMatrix) continue;
        matchedAny = true;
        for (const [page, perm] of Object.entries(roleMatrix)) {
          if (perm && perm.view) pageSet.add(page);
        }
      }
      if (!matchedAny) {
        for (const r of roles) {
          for (const p of DEFAULT_VIEW[r] ?? []) pageSet.add(p);
        }
      }
    } else {
      for (const r of roles) {
        for (const p of DEFAULT_VIEW[r] ?? []) pageSet.add(p);
      }
    }
    const pages = Array.from(pageSet);
    res.json({ ok: true, role, roles, pages, source: matrix ? 'state' : 'default' });
  });

  // ---- Geofence config (satu dokumen) ----
  app.get('/api/geofence', requireAuth, async (_req, res) => {
    // Sumber utama: pengaturan geofence dari web (state.geofenceSettings).
    // Fallback: dokumen set_geofence yang diisi dari aplikasi Android.
    const fromWeb = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('geofenceSettings', 'main') as
      | { doc: string }
      | undefined;
    if (fromWeb) {
      try {
        const cfg = JSON.parse(fromWeb.doc) as Record<string, unknown>;
        if (cfg && cfg.enabled === true && typeof cfg.lat === 'number' && typeof cfg.lng === 'number') {
          res.json({ ok: true, config: cfg, source: 'web' });
          return;
        }
      } catch {
        // lanjut ke fallback
      }
    }
    const row = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('set_geofence', 'default') as
      | { doc: string }
      | undefined;
    res.json({ ok: true, config: row ? JSON.parse(row.doc) : null, source: row ? 'android' : 'none' });
  });

  app.put('/api/geofence', requireAuth, async (req, res) => {
    const doc = req.body ?? {};
    const ts = nowIso();
    await db.prepare(
      `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ('set_geofence', 'default', ?, ?, ?)
       ON CONFLICT(name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
    ).run(JSON.stringify(doc), ts, ts);
    res.json({ ok: true });
  });

  // ---- Versi aplikasi Android (cek update) ----
  app.get('/api/app/version', async (_req, res) => {
    const row = await db.prepare('SELECT doc FROM collections WHERE name = ? AND id = ?').get('set_app', 'android') as
      | { doc: string }
      | undefined;
    const stored = row ? JSON.parse(row.doc) : {};
    res.json({
      ok: true,
      versionCode: stored.versionCode ?? 1,
      versionName: stored.versionName ?? '1.0.0',
      apkUrl: stored.apkUrl ?? '/downloads/netkerja-android-arm64.apk',
      notes: stored.notes ?? '',
      forceUpdate: Boolean(stored.forceUpdate),
      sha256: typeof stored.sha256 === 'string' ? stored.sha256 : '',
    });
  });

  app.put('/api/app/version', requireAuth, async (req, res) => {
    const user = (req as AuthedReq).user!;
    if (!isAdminUser(user)) {
      res.status(403).json({ ok: false, error: 'Hanya Admin yang dapat mengubah versi aplikasi.' });
      return;
    }
    const doc = req.body ?? {};
    const ts = nowIso();
    await db.prepare(
      `INSERT INTO collections (name, id, doc, updated_at, server_received_at) VALUES ('set_app', 'android', ?, ?, ?)
       ON CONFLICT(name, id) DO UPDATE SET doc = excluded.doc, updated_at = excluded.updated_at, server_received_at = excluded.server_received_at`,
    ).run(JSON.stringify(doc), ts, ts);
    res.json({ ok: true });
  });
}
