import { AppPreferences } from '../../../types';

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  defaultPpnPercent: 11,
  defaultBankInfo: 'Bank BCA / Mandiri — No. Rek & Atas Nama Perusahaan',
  defaultInvoiceDueDays: 14,
  toastDurationMs: 3000,
  backupReminderDays: 7,
  compactDensity: false,
  showBackupReminder: true,
};

export function resolveAppPreferences(raw?: Partial<AppPreferences>): AppPreferences {
  if (!raw) return { ...DEFAULT_APP_PREFERENCES };
  return {
    defaultPpnPercent:
      typeof raw.defaultPpnPercent === 'number' && Number.isFinite(raw.defaultPpnPercent)
        ? Math.max(0, Math.min(100, raw.defaultPpnPercent))
        : DEFAULT_APP_PREFERENCES.defaultPpnPercent,
    defaultBankInfo:
      typeof raw.defaultBankInfo === 'string' && raw.defaultBankInfo.trim()
        ? raw.defaultBankInfo
        : DEFAULT_APP_PREFERENCES.defaultBankInfo,
    defaultInvoiceDueDays:
      typeof raw.defaultInvoiceDueDays === 'number' && Number.isFinite(raw.defaultInvoiceDueDays)
        ? Math.max(1, Math.min(365, Math.round(raw.defaultInvoiceDueDays)))
        : DEFAULT_APP_PREFERENCES.defaultInvoiceDueDays,
    toastDurationMs:
      typeof raw.toastDurationMs === 'number' && Number.isFinite(raw.toastDurationMs)
        ? Math.max(1500, Math.min(10000, Math.round(raw.toastDurationMs)))
        : DEFAULT_APP_PREFERENCES.toastDurationMs,
    backupReminderDays:
      typeof raw.backupReminderDays === 'number' && Number.isFinite(raw.backupReminderDays)
        ? Math.max(1, Math.min(90, Math.round(raw.backupReminderDays)))
        : DEFAULT_APP_PREFERENCES.backupReminderDays,
    compactDensity: Boolean(raw.compactDensity),
    showBackupReminder:
      typeof raw.showBackupReminder === 'boolean'
        ? raw.showBackupReminder
        : DEFAULT_APP_PREFERENCES.showBackupReminder,
    lastBackupAt: raw.lastBackupAt,
  };
}

export function getLocalStorageUsageBytes(): number {
  try {
    let total = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const val = window.localStorage.getItem(key) ?? '';
      total += (key.length + val.length) * 2;
    }
    return total;
  } catch {
    return 0;
  }
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function isBackupOverdue(prefs: AppPreferences): boolean {
  if (!prefs.showBackupReminder) return false;
  if (!prefs.lastBackupAt) return true;
  const lastMs = Date.parse(prefs.lastBackupAt);
  if (!Number.isFinite(lastMs)) return true;
  const diffDays = (Date.now() - lastMs) / (1000 * 60 * 60 * 24);
  return diffDays >= prefs.backupReminderDays;
}
