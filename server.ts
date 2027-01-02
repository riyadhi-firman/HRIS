import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { registerApi } from './server/api.ts';
import { registerFaceVerifyRoutes } from './server/faceVerify.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TELEGRAM_API_ORIGIN = 'https://api.telegram.org';
const CHAT_ID_PATTERN = /^(?:-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/;
const PORT = Number(process.env.PORT) || 3000;

function getTelegramToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
}

function getDefaultChatId(): string {
  const raw = (process.env.TELEGRAM_DEFAULT_CHAT_ID ?? '').trim();
  return CHAT_ID_PATTERN.test(raw) ? raw : '';
}

function sanitizeTelegramError(status: number, description?: string): string {
  const clean = typeof description === 'string' ? description.trim().slice(0, 180) : '';
  if (clean && !clean.includes('/bot')) {
    return clean;
  }
  if (status === 401) return 'Token Bot Telegram tidak valid di environment server.';
  if (status === 403) return 'Bot tidak memiliki izin mengirim pesan ke chat tujuan.';
  if (status === 400) return 'Chat ID tidak ditemukan atau bot belum diundang ke grup/chat.';
  return 'Gagal menghubungi layanan Telegram. Coba beberapa saat lagi.';
}

async function callTelegramApi<T>(
  method: 'getMe' | 'sendMessage' | 'getUpdates',
  body?: Record<string, unknown>,
  timeoutMs = 8000,
): Promise<{ ok: true; result: T } | { ok: false; status: number; error: string }> {
  const token = getTelegramToken();
  if (!token) {
    return {
      ok: false,
      status: 503,
      error: 'TELEGRAM_BOT_TOKEN belum dikonfigurasi di environment server.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const endpoint = `${TELEGRAM_API_ORIGIN}/bot${token}/${method}`;
    const res = await fetch(endpoint, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; result?: T; description?: string }
      | null;
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: res.ok ? 400 : res.status,
        error: sanitizeTelegramError(res.status, data?.description),
      };
    }
    return { ok: true, result: data.result as T };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: 502,
      error: isTimeout
        ? 'Koneksi ke Telegram kehabisan waktu (timeout).'
        : 'Tidak dapat terhubung ke server Telegram.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  await registerApi(app);
  registerFaceVerifyRoutes(app);

  // Serve Android APK update packages from /downloads
  const downloadsDir = path.resolve(process.cwd(), 'downloads');
  app.use(
    '/downloads',
    express.static(downloadsDir, {
      fallthrough: true,
      setHeaders: (res, filePath) => {
        if (filePath.toLowerCase().endsWith('.apk')) {
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );

  // Check Telegram bot configuration status (never returns token)
  app.get('/api/telegram/status', async (_req, res) => {
    const token = getTelegramToken();
    const defaultChatId = getDefaultChatId();
    if (!token) {
      res.json({
        configured: false,
        defaultChatIdSet: Boolean(defaultChatId),
        defaultChatId: defaultChatId || undefined,
      });
      return;
    }

    const me = await callTelegramApi<{ id: number; username?: string; first_name?: string }>(
      'getMe',
      undefined,
      6000,
    );
    if (!me.ok) {
      res.json({
        configured: false,
        error: me.error,
        defaultChatIdSet: Boolean(defaultChatId),
        defaultChatId: defaultChatId || undefined,
      });
      return;
    }

    res.json({
      configured: true,
      bot: {
        id: me.result.id,
        username: me.result.username ?? '',
        firstName: me.result.first_name ?? 'Telegram Bot',
      },
      defaultChatIdSet: Boolean(defaultChatId),
      defaultChatId: defaultChatId || undefined,
    });
  });

  // Discover recent chats where the user sent a message to the bot
  app.get('/api/telegram/recent-chats', async (_req, res) => {
    type TgChat = { id: number; type?: string; title?: string; username?: string; first_name?: string };
    const updates = await callTelegramApi<
      Array<{
        update_id: number;
        message?: { chat?: TgChat };
        channel_post?: { chat?: TgChat };
        my_chat_member?: { chat?: TgChat };
      }>
    >('getUpdates', { limit: 30, timeout: 0 }, 7000);

    if (!updates.ok) {
      res.status(updates.status).json({ ok: false, error: updates.error });
      return;
    }

    const seen = new Map<string, { id: string; label: string; type: string; username?: string }>();
    for (const u of updates.result ?? []) {
      const chat =
        u.message?.chat ?? u.channel_post?.chat ?? u.my_chat_member?.chat;
      if (!chat || typeof chat.id !== 'number') continue;
      const idStr = String(chat.id);
      if (seen.has(idStr)) continue;
      const label =
        chat.title ||
        chat.first_name ||
        (chat.username ? `@${chat.username}` : `Chat ${idStr}`);
      seen.set(idStr, {
        id: idStr,
        label,
        type: chat.type ?? 'private',
        username: chat.username,
      });
    }

    res.json({ ok: true, chats: Array.from(seen.values()) });
  });

  // Send a Telegram message via server-side bot proxy
  app.post('/api/telegram/send', async (req, res) => {
    const rawMessage = req.body?.message;
    const rawChatId = req.body?.chatId;

    if (typeof rawMessage !== 'string') {
      res.status(400).json({ ok: false, error: 'Pesan harus berupa teks.' });
      return;
    }
    const message = rawMessage.trim();
    if (!message) {
      res.status(400).json({ ok: false, error: 'Isi pesan tidak boleh kosong.' });
      return;
    }
    if (message.length > 4096) {
      res.status(400).json({ ok: false, error: 'Pesan melebihi batas 4.096 karakter Telegram.' });
      return;
    }

    let chatId = '';
    if (typeof rawChatId === 'string' && rawChatId.trim()) {
      const trimmed = rawChatId.trim();
      if (!CHAT_ID_PATTERN.test(trimmed)) {
        res.status(400).json({
          ok: false,
          error: 'Format Chat ID tidak valid. Gunakan angka ID (mis. -1001234567890) atau @username_channel.',
        });
        return;
      }
      chatId = trimmed;
    } else {
      chatId = getDefaultChatId();
    }

    if (!chatId) {
      res.status(400).json({
        ok: false,
        error: 'Chat ID tujuan belum diisi dan TELEGRAM_DEFAULT_CHAT_ID belum diatur.',
      });
      return;
    }

    const result = await callTelegramApi<{ message_id: number }>('sendMessage', {
      chat_id: chatId,
      text: message,
      disable_web_page_preview: true,
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }

    res.json({ ok: true, messageId: result.result.message_id });
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = process.env.DISABLE_HMR || 'true';
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });',
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
