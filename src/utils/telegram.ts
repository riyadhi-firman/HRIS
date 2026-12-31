import {
  Division,
  TelegramDivisionRoute,
  TelegramEventToggles,
  TelegramSettings,
} from '../types';

export const DEFAULT_TELEGRAM_SETTINGS: TelegramSettings = {
  enabled: false,
  defaultChatId: '',
  events: {
    warehouseRequest: true,
    warehouseReturnRequest: true,
    warehouseIssueReturn: true,
    ticketCreated: true,
    leaveCreated: true,
    overtimeCreated: false,
    invoiceReminder: true,
    nocJobRequest: true,
    nocJobScheduled: true,
    slaWarning: true,
  },
  savedTargets: [],
  divisionRoutes: [],
  invoiceReminderDaysBefore: 7,
};

export interface TelegramBotStatus {
  configured: boolean;
  bot?: {
    id: number;
    username: string;
    firstName: string;
  };
  defaultChatIdSet: boolean;
  defaultChatId?: string;
  error?: string;
}

export interface TelegramRecentChat {
  id: string;
  label: string;
  type: string;
  username?: string;
}

export function resolveTelegramSettings(
  raw?: Partial<TelegramSettings>,
): TelegramSettings {
  const rawDays = Number(raw?.invoiceReminderDaysBefore);
  const invoiceReminderDaysBefore =
    Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 60 ? Math.round(rawDays) : 7;
  return {
    enabled: Boolean(raw?.enabled),
    defaultChatId: typeof raw?.defaultChatId === 'string' ? raw.defaultChatId : '',
    events: {
      ...DEFAULT_TELEGRAM_SETTINGS.events,
      ...(raw?.events ?? {}),
    },
    savedTargets: Array.isArray(raw?.savedTargets) ? raw.savedTargets : [],
    divisionRoutes: Array.isArray(raw?.divisionRoutes)
      ? raw.divisionRoutes.filter(
          (r): r is TelegramDivisionRoute =>
            Boolean(r && typeof r === 'object' && typeof r.divisionId === 'string'),
        )
      : [],
    invoiceReminderDaysBefore,
    lastInvoiceReminderDate:
      typeof raw?.lastInvoiceReminderDate === 'string'
        ? raw.lastInvoiceReminderDate
        : undefined,
    lastSlaWarningDate:
      typeof raw?.lastSlaWarningDate === 'string'
        ? raw.lastSlaWarningDate
        : undefined,
  };
}

export function buildTelegramShareUrl(message: string): string {
  const params = new URLSearchParams();
  params.set('url', ' ');
  params.set('text', message);
  return `https://t.me/share/url?${params.toString()}`;
}

export async function fetchTelegramStatus(): Promise<TelegramBotStatus> {
  try {
    const res = await fetch('/api/telegram/status');
    if (!res.ok) {
      return {
        configured: false,
        defaultChatIdSet: false,
        error: 'Layanan server Telegram tidak merespons.',
      };
    }
    return (await res.json()) as TelegramBotStatus;
  } catch {
    return {
      configured: false,
      defaultChatIdSet: false,
      error: 'Tidak dapat menghubungi endpoint /api/telegram/status.',
    };
  }
}

export async function fetchRecentTelegramChats(): Promise<{
  ok: boolean;
  chats: TelegramRecentChat[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/telegram/recent-chats');
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; chats?: TelegramRecentChat[]; error?: string }
      | null;
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        chats: [],
        error: data?.error ?? 'Gagal mengambil daftar chat terbaru.',
      };
    }
    return { ok: true, chats: data.chats ?? [] };
  } catch {
    return { ok: false, chats: [], error: 'Gagal menghubungi server.' };
  }
}

export async function sendTelegramMessage(payload: {
  chatId?: string;
  message: string;
}): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  try {
    const res = await fetch('/api/telegram/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: payload.chatId?.trim() || undefined,
        message: payload.message,
      }),
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; messageId?: number; error?: string }
      | null;
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error ?? 'Gagal mengirim pesan ke Telegram.',
      };
    }
    return { ok: true, messageId: data.messageId };
  } catch {
    return {
      ok: false,
      error: 'Gagal menghubungi server untuk mengirim Telegram.',
    };
  }
}

export interface TelegramNotifyOptions {
  divisionId?: string;
  divisions?: Division[];
}

function findDivisionRoute(
  routes: TelegramDivisionRoute[],
  divisionId: string,
  divisions?: Division[],
): TelegramDivisionRoute | null {
  const byId = new Map(routes.map((r) => [r.divisionId, r]));
  const divMap = divisions ? new Map(divisions.map((d) => [d.id, d])) : null;
  let currentId: string | undefined = divisionId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const route = byId.get(currentId);
    if (route && route.enabled && route.chatId.trim()) {
      return route;
    }
    currentId = divMap?.get(currentId)?.parentId ?? undefined;
  }
  return null;
}

/**
 * Resolves deduplicated Telegram chat IDs for a given event and optional division.
 * Empty string ("") represents using server-side TELEGRAM_DEFAULT_CHAT_ID.
 */
export function resolveTelegramTargets(
  settings: TelegramSettings | undefined,
  eventKey: keyof TelegramEventToggles,
  options?: TelegramNotifyOptions,
): string[] {
  const resolved = resolveTelegramSettings(settings);
  if (!resolved.enabled) return [];

  const defaultTarget = resolved.defaultChatId.trim();
  const routes = resolved.divisionRoutes ?? [];
  const matchedRoute =
    options?.divisionId && eventKey !== 'invoiceReminder'
      ? findDivisionRoute(routes, options.divisionId, options.divisions)
      : null;

  if (matchedRoute) {
    const targets: string[] = [];
    const routeEventEnabled =
      typeof matchedRoute.events?.[eventKey] === 'boolean'
        ? matchedRoute.events[eventKey]
        : resolved.events[eventKey];
    if (routeEventEnabled) {
      targets.push(matchedRoute.chatId.trim());
    }
    if (matchedRoute.sendAlsoToDefault && resolved.events[eventKey]) {
      if (!targets.includes(defaultTarget)) {
        targets.push(defaultTarget);
      }
    }
    return targets;
  }

  if (!resolved.events[eventKey]) return [];
  return [defaultTarget];
}

/**
 * Best-effort silent notification sender triggered by app events.
 * Routes automatically to division-specific Telegram groups when configured.
 * Never throws or blocks UI state updates.
 */
export function notifyTelegramEvent(
  settings: TelegramSettings | undefined,
  eventKey: keyof TelegramEventToggles,
  message: string,
  options?: TelegramNotifyOptions,
): void {
  const targets = resolveTelegramTargets(settings, eventKey, options);
  for (const chatId of targets) {
    void sendTelegramMessage({
      chatId: chatId || undefined,
      message,
    });
  }
}
