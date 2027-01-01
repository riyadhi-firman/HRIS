import {
  AttendanceMap,
  Division,
  Employee,
  ScheduleMap,
  WorkHourSettings,
} from '../types';
import { computeLateMinutes } from './attendance';
import { MONTH_NAMES_TITLE_ID } from './date';

export interface DivisionAttendanceMetrics {
  key: string;
  divisionName: string;
  divisionCode: string;
  employeeCount: number;
  totalLogs: number;
  activeDays: number; // Hadir + Terlambat + Sakit + Izin + Cuti + Alpha
  attendedDays: number; // Hadir + Terlambat
  workRequiredDays: number; // Hadir + Terlambat + Alpha
  hadir: number;
  terlambat: number;
  sakit: number;
  izin: number;
  cuti: number;
  alpha: number;
  libur: number;
  totalLateMinutes: number;
  lateMeasuredCount: number;
  avgLateMinutes: number | null;
  attendanceRatePct: number | null;
  punctualityPct: number | null;
  disciplineScore: number | null;
}

export interface AttendanceAggregateTotals {
  employeeCount: number;
  totalLogs: number;
  activeDays: number;
  attendedDays: number;
  workRequiredDays: number;
  hadir: number;
  terlambat: number;
  sakit: number;
  izin: number;
  cuti: number;
  alpha: number;
  libur: number;
  totalLateMinutes: number;
  lateMeasuredCount: number;
  avgLateMinutes: number | null;
  attendanceRatePct: number | null;
  punctualityPct: number | null;
  disciplineScore: number | null;
}

export interface AttendanceTrendPoint {
  key: string; // YYYY-MM-DD or YYYY-MM
  label: string; // e.g. "05 Jan" or "Jan 2027"
  fullLabel: string; // e.g. "5 Januari 2027" or "Januari 2027"
  activeDays: number;
  hadir: number;
  terlambat: number;
  excused: number; // Sakit + Izin + Cuti
  sakit: number;
  izin: number;
  cuti: number;
  alpha: number;
  attendanceRatePct: number;
  punctualityPct: number;
  disciplineScore: number;
}

export interface AttendanceAnalyticsResult {
  divisionRows: DivisionAttendanceMetrics[];
  totals: AttendanceAggregateTotals;
  trendSeries: AttendanceTrendPoint[];
  trendGranularity: 'daily' | 'monthly';
}

interface RawBucket {
  key: string;
  divisionName: string;
  divisionCode: string;
  employeeIds: Set<string>;
  totalLogs: number;
  hadir: number;
  terlambat: number;
  sakit: number;
  izin: number;
  cuti: number;
  alpha: number;
  libur: number;
  totalLateMinutes: number;
  lateMeasuredCount: number;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function createEmptyBucket(key: string, divisionName: string, divisionCode: string): RawBucket {
  return {
    key,
    divisionName,
    divisionCode,
    employeeIds: new Set<string>(),
    totalLogs: 0,
    hadir: 0,
    terlambat: 0,
    sakit: 0,
    izin: 0,
    cuti: 0,
    alpha: 0,
    libur: 0,
    totalLateMinutes: 0,
    lateMeasuredCount: 0,
  };
}

function finalizeBucket(b: RawBucket): AttendanceAggregateTotals {
  const attendedDays = b.hadir + b.terlambat;
  const activeDays = attendedDays + b.sakit + b.izin + b.cuti + b.alpha;
  const workRequiredDays = attendedDays + b.alpha;
  const attendanceRatePct = activeDays > 0 ? Math.round((attendedDays / activeDays) * 100) : null;
  const punctualityPct = attendedDays > 0 ? Math.round((b.hadir / attendedDays) * 100) : null;
  // Transparent discipline score: Hadir = 100, Terlambat = 70, Alpha = 0 (S/I/C/L excluded)
  const disciplineScore =
    workRequiredDays > 0
      ? Math.round((b.hadir * 100 + b.terlambat * 70) / workRequiredDays)
      : null;
  const avgLateMinutes =
    b.lateMeasuredCount > 0 ? Math.round(b.totalLateMinutes / b.lateMeasuredCount) : null;

  return {
    employeeCount: b.employeeIds.size,
    totalLogs: b.totalLogs,
    activeDays,
    attendedDays,
    workRequiredDays,
    hadir: b.hadir,
    terlambat: b.terlambat,
    sakit: b.sakit,
    izin: b.izin,
    cuti: b.cuti,
    alpha: b.alpha,
    libur: b.libur,
    totalLateMinutes: b.totalLateMinutes,
    lateMeasuredCount: b.lateMeasuredCount,
    avgLateMinutes,
    attendanceRatePct,
    punctualityPct,
    disciplineScore,
  };
}

function formatTrendLabels(
  key: string,
  granularity: 'daily' | 'monthly',
): { label: string; fullLabel: string } {
  if (granularity === 'daily') {
    const [y, m, d] = key.split('-').map(Number);
    if (!y || !m || !d) return { label: key, fullLabel: key };
    return {
      label: `${String(d).padStart(2, '0')} ${MONTH_SHORT_ID[m - 1] ?? m}`,
      fullLabel: `${d} ${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`,
    };
  }
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return { label: key, fullLabel: key };
  return {
    label: `${MONTH_SHORT_ID[m - 1] ?? m} ${String(y).slice(2)}`,
    fullLabel: `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`,
  };
}

export function extractAttendanceMonths(attendance: AttendanceMap): string[] {
  const set = new Set<string>();
  Object.keys(attendance || {}).forEach((dateISO) => {
    const mk = dateISO.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk)) {
      const dayMap = attendance[dateISO];
      if (dayMap && Object.keys(dayMap).length > 0) {
        set.add(mk);
      }
    }
  });
  return Array.from(set).sort();
}

export function computeAttendanceAnalytics({
  divisions,
  employees,
  attendance,
  schedules,
  workHourSettings,
  periodMode,
  selectedMonth,
}: {
  divisions: Division[];
  employees: Employee[];
  attendance: AttendanceMap;
  schedules: ScheduleMap;
  workHourSettings?: WorkHourSettings;
  periodMode: 'month' | 'all';
  selectedMonth: string;
}): AttendanceAnalyticsResult {
  const divMap = new Map<string, Division>();
  divisions.forEach((d) => divMap.set(d.id, d));

  const empMap = new Map<string, Employee>();
  employees.forEach((e) => empMap.set(e.id, e));

  const divisionBuckets = new Map<string, RawBucket>();
  const ensureDivisionBucket = (divisionId?: string): RawBucket => {
    const matched = divisionId ? divMap.get(divisionId) : undefined;
    const key = matched ? matched.id : '__none__';
    const existing = divisionBuckets.get(key);
    if (existing) return existing;
    const created = createEmptyBucket(
      key,
      matched ? matched.name : 'Tanpa Divisi',
      matched ? matched.code : '-',
    );
    divisionBuckets.set(key, created);
    return created;
  };

  const grand = createEmptyBucket('__total__', 'Total', '-');
  const trendGranularity: 'daily' | 'monthly' = periodMode === 'month' ? 'daily' : 'monthly';
  const trendBuckets = new Map<string, RawBucket>();
  const ensureTrendBucket = (trendKey: string): RawBucket => {
    const existing = trendBuckets.get(trendKey);
    if (existing) return existing;
    const created = createEmptyBucket(trendKey, trendKey, '-');
    trendBuckets.set(trendKey, created);
    return created;
  };

  const sortedDates = Object.keys(attendance || {})
    .filter((dateISO) => /^\d{4}-\d{2}-\d{2}$/.test(dateISO))
    .filter((dateISO) => (periodMode === 'all' ? true : dateISO.slice(0, 7) === selectedMonth))
    .sort();

  sortedDates.forEach((dateISO) => {
    const dayMap = attendance[dateISO];
    if (!dayMap) return;
    const monthKey = dateISO.slice(0, 7);
    const dayStr = String(Number(dateISO.slice(8, 10)));
    const trendKey = trendGranularity === 'daily' ? dateISO : monthKey;

    Object.entries(dayMap).forEach(([empId, record]) => {
      if (!record || !record.status) return;
      const emp = empMap.get(empId);
      const divBucket = ensureDivisionBucket(emp?.divisionId);
      const trendBucket = ensureTrendBucket(trendKey);

      let lateMins = 0;
      if (record.status === 'Terlambat' && record.checkIn) {
        const schedCode = schedules?.[monthKey]?.[empId]?.[dayStr] ?? '';
        lateMins = computeLateMinutes(record.checkIn, schedCode, 15, workHourSettings);
        if (lateMins === 0) {
          lateMins = computeLateMinutes(record.checkIn, schedCode, 0, workHourSettings);
        }
      }

      [divBucket, grand, trendBucket].forEach((acc) => {
        acc.totalLogs += 1;
        acc.employeeIds.add(empId);
        switch (record.status) {
          case 'Hadir':
            acc.hadir += 1;
            break;
          case 'Terlambat':
            acc.terlambat += 1;
            if (lateMins > 0) {
              acc.totalLateMinutes += lateMins;
              acc.lateMeasuredCount += 1;
            }
            break;
          case 'Sakit':
            acc.sakit += 1;
            break;
          case 'Izin':
            acc.izin += 1;
            break;
          case 'Cuti':
            acc.cuti += 1;
            break;
          case 'Alpha':
            acc.alpha += 1;
            break;
          case 'Libur':
            acc.libur += 1;
            break;
          default:
            break;
        }
      });
    });
  });

  const divisionRows: DivisionAttendanceMetrics[] = Array.from(divisionBuckets.values())
    .map((b) => ({
      key: b.key,
      divisionName: b.divisionName,
      divisionCode: b.divisionCode,
      ...finalizeBucket(b),
    }))
    .sort(
      (a, b) =>
        (b.disciplineScore ?? -1) - (a.disciplineScore ?? -1) ||
        (b.attendanceRatePct ?? -1) - (a.attendanceRatePct ?? -1) ||
        b.totalLogs - a.totalLogs ||
        a.divisionName.localeCompare(b.divisionName, 'id'),
    );

  const trendSeries: AttendanceTrendPoint[] = Array.from(trendBuckets.keys())
    .sort()
    .map((k) => {
      const b = trendBuckets.get(k)!;
      const fin = finalizeBucket(b);
      const labels = formatTrendLabels(k, trendGranularity);
      return {
        key: k,
        label: labels.label,
        fullLabel: labels.fullLabel,
        activeDays: fin.activeDays,
        hadir: fin.hadir,
        terlambat: fin.terlambat,
        excused: fin.sakit + fin.izin + fin.cuti,
        sakit: fin.sakit,
        izin: fin.izin,
        cuti: fin.cuti,
        alpha: fin.alpha,
        attendanceRatePct: fin.attendanceRatePct ?? 0,
        punctualityPct: fin.punctualityPct ?? 0,
        disciplineScore: fin.disciplineScore ?? 0,
      };
    })
    .filter((pt) => pt.activeDays > 0);

  return {
    divisionRows,
    totals: finalizeBucket(grand),
    trendSeries,
    trendGranularity,
  };
}
