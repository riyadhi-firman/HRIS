import type { AppState } from '../types';

const TOKEN_KEY = 'nk_api_token';

export function getApiToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setApiToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function isApiEnabled(): boolean {
  return Boolean(getApiToken());
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getApiToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || (body && body.ok === false)) {
    throw new Error((body && body.error) || `HTTP ${res.status}`);
  }
  return body as T;
}

export async function apiLogin(
  username: string,
  password: string,
): Promise<{ token: string; user: { id: string; username: string; displayName: string; role: string; roles?: string[] } }> {
  const r = await request<{ token: string; user: { id: string; username: string; displayName: string; role: string; roles?: string[] } }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ username, password }) },
  );
  setApiToken(r.token);
  return r;
}

/** Login/sinkron memakai hash PBKDF2 lokal (tanpa mengirim plaintext password). */
export async function apiSyncLogin(account: {
  username: string;
  displayName: string;
  role: string;
  roles?: string[];
  employeeId?: string;
  status?: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt?: string;
}): Promise<{ token: string; user: { id: string; username: string; displayName: string; role: string; roles?: string[] } }> {
  const r = await request<{ token: string; user: { id: string; username: string; displayName: string; role: string; roles?: string[] } }>(
    '/api/auth/sync-login',
    { method: 'POST', body: JSON.stringify(account) },
  );
  setApiToken(r.token);
  return r;
}

export async function apiSetupAdmin(username: string, password: string, displayName: string) {
  return request<{ user: { id: string; username: string; displayName: string; role: string; roles?: string[] } }>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password, displayName }),
  });
}

export async function apiNeedsSetup(): Promise<boolean> {
  const r = await request<{ needsSetup: boolean }>('/api/auth/needs-setup');
  return r.needsSetup;
}

/** CRUD akun di server (dipakai tab Akun User agar sama dengan yang dipakai APK). */
export async function apiCreateUser(payload: {
  username: string;
  password: string;
  displayName: string;
  role: string;
  roles?: string[];
  employeeId?: string;
}): Promise<void> {
  await request('/api/users', { method: 'POST', body: JSON.stringify(payload) });
}

export async function apiUpdateUser(
  id: string,
  payload: {
    username?: string;
    displayName?: string;
    password?: string;
    role?: string;
    roles?: string[];
    employeeId?: string;
    status?: string;
    passwordHash?: string;
    passwordSalt?: string;
  },
): Promise<void> {
  await request(`/api/users/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function apiDeleteUser(id: string): Promise<void> {
  await request(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function apiLogout(): Promise<void> {
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore
  }
  setApiToken(null);
}

export async function apiFetchState(): Promise<{ state: Partial<AppState>; updatedAt: string | null } | null> {
  if (!isApiEnabled()) return null;
  try {
    return await request<{ state: Partial<AppState>; updatedAt: string | null }>('/api/state');
  } catch {
    return null;
  }
}

let saveTimer: number | null = null;
let lastSavedAt = 0;
let lastSnapshot: AppState | null = null;

function changedKeys(prev: AppState | null, next: AppState): string[] {
  if (!prev) return Object.keys(next);
  const keys: string[] = [];
  for (const k of Object.keys(next) as Array<keyof AppState>) {
    if (JSON.stringify(prev[k]) !== JSON.stringify(next[k])) keys.push(k as string);
  }
  return keys;
}

export function resetApiStateSnapshot(): void {
  lastSnapshot = null;
}

export function apiSaveStateDebounced(state: AppState): void {
  if (!isApiEnabled()) return;
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    if (!isApiEnabled()) return;
    const keys = changedKeys(lastSnapshot, state);
    if (keys.length === 0) return;
    const patch: Record<string, unknown> = {};
    // Field yang jumlah itemnya menyusut (ada penghapusan) dianggap otoritatif,
    // supaya server benar-benar menghapus barisnya, bukan menyisakannya.
    const authoritative: string[] = [];
    for (const k of keys) {
      const nextVal = (state as unknown as Record<string, unknown>)[k];
      const prevVal = lastSnapshot ? (lastSnapshot as unknown as Record<string, unknown>)[k] : undefined;
      patch[k] = nextVal;
      // userAccounts dikelola lewat /api/users; jangan pernah dianggap otoritatif
      // agar login dari browser baru tidak menghapus daftar akun di server.
      if (k !== 'userAccounts' && Array.isArray(nextVal) && Array.isArray(prevVal) && nextVal.length < prevVal.length) {
        authoritative.push(k);
      }
    }
    lastSavedAt = Date.now();
    void request('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ patch, authoritative }),
    })
      .then(() => {
        lastSnapshot = state;
      })
      .catch(() => {
        // offline -> localStorage tetap jadi sumber sementara; snapshot tidak di-update agar dicoba lagi
      });
  }, 1500);
}

export function apiLastSavedAt(): number {
  return lastSavedAt;
}
