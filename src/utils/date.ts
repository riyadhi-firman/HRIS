export const MONTH_NAMES_ID = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
] as const;

export const MONTH_NAMES_TITLE_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const DAY_ABBR_ID = [
  'MING',
  'SEN',
  'SEL',
  'RAB',
  'KAM',
  'JUM',
  'SAB',
] as const;

export function formatMonthKey(year: number, monthIndex: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${m}`;
}

export function formatDateISO(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export interface DayMeta {
  day: number;
  dateISO: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  abbr: string;
  isWeekend: boolean;
  isSunday: boolean;
  isSaturday: boolean;
}

export function getMonthDays(year: number, monthIndex: number): DayMeta[] {
  const total = getDaysInMonth(year, monthIndex);
  const days: DayMeta[] = [];
  for (let d = 1; d <= total; d++) {
    const dt = new Date(year, monthIndex, d);
    const dow = dt.getDay();
    days.push({
      day: d,
      dateISO: formatDateISO(year, monthIndex, d),
      dayOfWeek: dow,
      abbr: DAY_ABBR_ID[dow],
      isWeekend: dow === 0 || dow === 6,
      isSunday: dow === 0,
      isSaturday: dow === 6,
    });
  }
  return days;
}

export function formatDisplayDateID(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${String(d).padStart(2, '0')} ${MONTH_NAMES_TITLE_ID[m - 1] ?? ''} ${y}`;
}

export function formatHolidayFooterLabel(iso: string, name: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return `${iso} : ${name}`;
  const [, m, d] = parts;
  return `${String(d).padStart(2, '0')} ${MONTH_NAMES_ID[m - 1] ?? ''} : ${name.toUpperCase()}`;
}

export function enumerateDates(startISO: string, endISO: string): string[] {
  const result: string[] = [];
  const start = new Date(`${startISO}T00:00:00`);
  const end = new Date(`${endISO}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return result;
  }
  const cur = new Date(start);
  let safety = 0;
  while (cur <= end && safety < 366) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    result.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    safety++;
  }
  return result;
}

export function countDaysInclusive(startISO: string, endISO: string): number {
  return enumerateDates(startISO, endISO).length;
}

export function downloadCSV(filename: string, rows: string[][]): void {
  const escape = (val: string) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = '\uFEFF' + rows.map((row) => row.map(escape).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
