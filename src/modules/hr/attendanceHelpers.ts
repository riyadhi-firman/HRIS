import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  GeofenceSettings,
  WorkHourSettings,
} from '../../types';
import { cloneDefaultWorkHourSettings } from '../../data/seed';

export const ATTENDANCE_STATUS_OPTIONS: AttendanceStatus[] = [
  'Hadir',
  'Terlambat',
  'Sakit',
  'Izin',
  'Cuti',
  'Alpha',
  'Libur',
];

export type AttendanceSubTab = 'harian' | 'matriks' | 'rekap' | 'koreksi';

export type DailyStatusFilter =
  | 'all'
  | 'belum'
  | 'Hadir'
  | 'Terlambat'
  | 'CSI'
  | 'Alpha'
  | 'Libur';

export const TOLERANCE_STORAGE_KEY = 'kelolakerja_att_tolerance_v1';

export const DEFAULT_GEO: GeofenceSettings = {
  enabled: false,
  label: '',
  lat: 0,
  lng: 0,
  radiusMeters: 200,
  locations: [],
};

export const DEFAULT_WORK_HOURS: WorkHourSettings = cloneDefaultWorkHourSettings();

export const WORK_HOUR_ROWS: Array<{
  key: Exclude<keyof WorkHourSettings, 'lateToleranceMinutes'>;
  label: string;
  hint: string;
}> = [
  { key: 'reguler', label: 'Reguler', hint: 'Jadwal default / tanpa kode shift' },
  { key: 'shift1', label: 'Shift 1 (Pagi)', hint: 'Kode jadwal: 1' },
  { key: 'shift2', label: 'Shift 2 (Siang)', hint: 'Kode jadwal: 2' },
  { key: 'shift3', label: 'Shift 3 (Malam)', hint: 'Kode jadwal: 3' },
  { key: 'piket', label: 'Piket (M)', hint: 'Kode jadwal: M' },
  { key: 'piket1', label: 'Piket Shift 1 (M1)', hint: 'Kode jadwal: M1' },
  { key: 'piket2', label: 'Piket Shift 2 (M2)', hint: 'Kode jadwal: M2' },
  { key: 'piket3', label: 'Piket Shift 3 (M3)', hint: 'Kode jadwal: M3' },
];

export function normalizeStatusInput(raw: string): AttendanceStatus | null {
  const s = raw.trim().toLowerCase();
  if (s === 'hadir' || s === 'h') return 'Hadir';
  if (s === 'terlambat' || s === 'telat' || s === 't') return 'Terlambat';
  if (s === 'sakit' || s === 's') return 'Sakit';
  if (s === 'izin' || s === 'i') return 'Izin';
  if (s === 'cuti' || s === 'c') return 'Cuti';
  if (s === 'alpha' || s === 'alpa' || s === 'a') return 'Alpha';
  if (s === 'libur' || s === 'l') return 'Libur';
  return null;
}

export function normalizeDateInput(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return null;
}

export function normalizeTimeInput(raw: unknown): string {
  if (typeof raw === 'number' && raw >= 0 && raw < 1) {
    const totalMin = Math.round(raw * 24 * 60);
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const s = String(raw ?? '').trim();
  const match = s.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return '';
}
