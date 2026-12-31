import { formatDateISO } from '../../utils/date';

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalTodayISO(): string {
  const d = new Date();
  return formatDateISO(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Returns local date-time formatted as YYYY-MM-DDTHH:mm (for datetime-local fields).
 */
export function getLocalDateTimeMinute(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
