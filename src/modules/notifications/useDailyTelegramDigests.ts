import React, { useEffect, useRef } from 'react';
import { AppState, UserAccount } from '../../types';
import {
  buildInvoiceReminderDigestMessage,
  getInvoicesNeedingReminder,
} from '../../utils/sales';
import {
  resolveTelegramSettings,
  sendTelegramMessage,
} from '../../utils/telegram';
import { AppendAuditFn } from '../shared/types';

interface UseDailyTelegramDigestsParams {
  currentUser: UserAccount | null;
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  appendAudit: AppendAuditFn;
}

/**
 * Runs best-effort daily Telegram digests (max 1x/day each) for:
 * - Invoices approaching/past due date
 * - Open incident tickets at >=80% SLA threshold or breached
 */
export function useDailyTelegramDigests({
  currentUser,
  state,
  setState,
  appendAudit,
}: UseDailyTelegramDigestsParams): void {
  const autoInvoiceReminderRef = useRef<string | null>(null);
  const autoSlaWarningRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const todayISO = new Date().toISOString().slice(0, 10);
    const tg = resolveTelegramSettings(state.telegramSettings);
    if (!tg.enabled || !tg.events.invoiceReminder) return;
    if (tg.lastInvoiceReminderDate === todayISO) return;
    if (autoInvoiceReminderRef.current === todayISO) return;
    const daysBefore = tg.invoiceReminderDaysBefore ?? 7;
    const items = getInvoicesNeedingReminder(state.projectInvoices ?? [], daysBefore, todayISO);
    if (items.length === 0) return;
    autoInvoiceReminderRef.current = todayISO;
    const message = buildInvoiceReminderDigestMessage(state.company.name, items);
    void sendTelegramMessage({
      chatId: tg.defaultChatId || undefined,
      message,
    }).then((res) => {
      if (!res.ok) return;
      const sentAt = new Date().toISOString();
      const matchedIds = new Set(items.map((i) => i.invoice.id));
      setState((prev) => ({
        ...prev,
        telegramSettings: {
          ...resolveTelegramSettings(prev.telegramSettings),
          lastInvoiceReminderDate: todayISO,
        },
        projectInvoices: (prev.projectInvoices ?? []).map((inv) =>
          matchedIds.has(inv.id) ? { ...inv, lastReminderSentAt: sentAt } : inv,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Pengingat Invoice Otomatis (Telegram)',
          `${items.length} invoice mendekati/melewati jatuh tempo`,
        ),
      }));
    });
  }, [
    currentUser,
    state.telegramSettings,
    state.projectInvoices,
    state.company.name,
  ]);

  useEffect(() => {
    if (!currentUser) return;
    const todayISO = new Date().toISOString().slice(0, 10);
    const tg = resolveTelegramSettings(state.telegramSettings);
    if (!tg.enabled || !tg.events.slaWarning) return;
    if (tg.lastSlaWarningDate === todayISO) return;
    if (autoSlaWarningRef.current === todayISO) return;
    const nowMs = Date.now();
    const urgentTickets = (state.incidentTickets ?? []).filter((t) => {
      if (t.status === 'Selesai') return false;
      const reportedMs = new Date(t.reportedAt).getTime();
      if (!Number.isFinite(reportedMs) || t.slaTargetMinutes <= 0) return false;
      const elapsedMin = (nowMs - reportedMs) / 60000;
      return elapsedMin >= t.slaTargetMinutes * 0.8;
    });
    if (urgentTickets.length === 0) return;
    autoSlaWarningRef.current = todayISO;
    const lines = urgentTickets.slice(0, 10).map((t) => {
      const elapsedMin = Math.round((nowMs - new Date(t.reportedAt).getTime()) / 60000);
      const breached = elapsedMin >= t.slaTargetMinutes;
      return `• [${breached ? 'LEWAT SLA' : 'HAMPIR SLA'}] ${t.ticketNumber} — ${t.customerName} (${t.title}, ${elapsedMin}/${t.slaTargetMinutes} mnt)`;
    });
    const extra =
      urgentTickets.length > 10 ? `\n...dan ${urgentTickets.length - 10} tiket lainnya.` : '';
    const message = `⚠️ Peringatan SLA Harian (${state.company.name})\n${urgentTickets.length} tiket perlu segera ditangani:\n${lines.join('\n')}${extra}`;
    void sendTelegramMessage({
      chatId: tg.defaultChatId || undefined,
      message,
    }).then((res) => {
      if (!res.ok) return;
      setState((prev) => ({
        ...prev,
        telegramSettings: {
          ...resolveTelegramSettings(prev.telegramSettings),
          lastSlaWarningDate: todayISO,
        },
        auditLogs: appendAudit(
          prev,
          'Tiket & SLA',
          'Peringatan SLA Otomatis (Telegram)',
          `${urgentTickets.length} tiket mendekati/melewati batas SLA`,
        ),
      }));
    });
  }, [
    currentUser,
    state.telegramSettings,
    state.incidentTickets,
    state.company.name,
  ]);
}
