import crypto from 'node:crypto';
import fs from 'node:fs';

/**
 * FCM HTTP v1 minimal — tanpa dependency tambahan (pakai fetch + crypto).
 * Butuh service account Firebase:
 *   FIREBASE_SERVICE_ACCOUNT = path file JSON, atau isi JSON-nya langsung (env).
 * Alternatif: GOOGLE_APPLICATION_CREDENTIALS (path file JSON).
 */

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id: string;
  token_uri?: string;
}

let cachedToken: { value: string; exp: number } | null = null;

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

export function readServiceAccount(): ServiceAccount | null {
  const sources = [
    process.env.FIREBASE_SERVICE_ACCOUNT,
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
  ].filter((v): v is string => Boolean(v && v.trim()));

  for (const raw of sources) {
    let text = raw.trim();
    try {
      if (!text.startsWith('{')) text = fs.readFileSync(text, 'utf8');
      const obj = JSON.parse(text) as ServiceAccount;
      if (obj.client_email && obj.private_key && obj.project_id) return obj;
    } catch {
      // coba sumber berikutnya
    }
  }
  return null;
}

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.value;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(sa.private_key, 'base64url');
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error_description?: string }
    | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || `Gagal ambil token FCM (HTTP ${res.status})`);
  }
  cachedToken = { value: data.access_token, exp: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

export interface FcmSendResult {
  ok: boolean;
  sent: number;
  failed: number;
  errors: string[];
  skippedReason?: string;
}

/** Kirim satu notifikasi ke banyak FCM token. */
export async function sendFcmPush(params: {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<FcmSendResult> {
  const tokens = Array.from(new Set(params.tokens.map((t) => t.trim()).filter(Boolean)));
  if (tokens.length === 0) {
    return { ok: true, sent: 0, failed: 0, errors: [], skippedReason: 'tidak ada device dengan fcm_token' };
  }
  const sa = readServiceAccount();
  if (!sa) {
    return {
      ok: false,
      sent: 0,
      failed: tokens.length,
      errors: ['FIREBASE_SERVICE_ACCOUNT belum di-set'],
      skippedReason: 'service account Firebase tidak tersedia',
    };
  }

  let accessToken: string;
  try {
    accessToken = await getAccessToken(sa);
  } catch (err) {
    return { ok: false, sent: 0, failed: tokens.length, errors: [String((err as Error).message)] };
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const token of tokens) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: params.title, body: params.body },
            data: params.data ?? {},
            android: { priority: 'high', notification: { sound: 'default' } },
          },
        }),
      });
      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        errors.push(body?.error?.message || `HTTP ${res.status}`);
      }
    } catch (err) {
      failed += 1;
      errors.push(String((err as Error).message));
    }
  }
  return { ok: failed === 0, sent, failed, errors: errors.slice(0, 5) };
}
