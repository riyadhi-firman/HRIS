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
): Promise<{ token: string; user: { id: string; username: string; displayName: string; role: string } }> {
  const r = await request<{ token: string; user: { id: string; username: string; displayName: string; role: string } }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ username, password }) },
  );
  setApiToken(r.token);
  return r;
}

export async function apiSetupAdmin(username: string, password: string, displayName: string) {
  return request<{ user: { id: string; username: string; displayName: string; role: string } }>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password, displayName }),
  });
}

export async function apiNeedsSetup(): Promise<boolean> {
  const r = await request<{ needsSetup: boolean }>('/api/auth/needs-setup');
  return r.needsSetup;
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

export function apiSaveStateDebounced(state: AppState): void {
  if (!isApiEnabled()) return;
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    if (!isApiEnabled()) return;
    lastSavedAt = Date.now();
    void request('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    }).catch(() => {
      // offline -> localStorage tetap jadi sumber sementara
    });
  }, 1500);
}

export function apiLastSavedAt(): number {
  return lastSavedAt;
}
