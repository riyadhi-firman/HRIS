import {
  AttendanceMap,
  Division,
  Employee,
  EmployeeSalaryOverride,
  OvertimeRequest,
  PayrollSettings,
  ScheduleMap,
} from '../types';
import { getDaysInMonth } from './date';
import { isPiketCode } from './attendance';

export interface PayrollRow {
  employeeId: string;
  nik: string;
  name: string;
  position: string;
  divisionName: string;
  presentDays: number;
  lateDays: number;
  sickDays: number;
  permitDays: number;
  leaveDays: number;
  alphaDays: number;
  holidayDutyDays: number; // Schedule code 'M'
  totalWorkHours: number;
  overtimeHours: number;
  approvedOvertimeHours: number;
  baseSalary: number;
  overtimeRate: number;
  overtimePay: number;
  holidayDutyBonusRate: number;
  holidayDutyPay: number;
  lateDeduction: number;
  alphaDeduction: number;
  netPay: number;
  hasOverride: boolean;
}

function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Computes shift duration in hours from checkIn and checkOut (supports overnight shifts).
 */
export function computeWorkHours(checkIn: string, checkOut: string): number {
  const start = parseTimeToMinutes(checkIn);
  const end = parseTimeToMinutes(checkOut);
  if (start === null || end === null) return 0;
  let diff = end - start;
  if (diff < 0) diff += 24 * 60; // overnight shift e.g. 22:00 -> 06:00
  return Math.round((diff / 60) * 100) / 100;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function computeMonthlyPayroll(
  monthKey: string, // YYYY-MM
  employees: Employee[],
  divisions: Division[],
  attendance: AttendanceMap,
  schedules: ScheduleMap,
  settings: PayrollSettings,
  overrides: Record<string, EmployeeSalaryOverride>,
  overtimeRequests: OvertimeRequest[] = [],
): PayrollRow[] {
  const parts = monthKey.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const monthIdx = (parts[1] || 1) - 1;
  const totalDays = getDaysInMonth(year, monthIdx);

  const divMap = new Map<string, Division>();
  divisions.forEach((d) => divMap.set(d.id, d));

  const monthSched = schedules[monthKey] ?? {};
  const standardHours = Math.max(1, settings.dailyWorkHours || 8);

  return employees
    .filter((e) => e.status === 'Aktif')
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((emp) => {
      let presentDays = 0;
      let lateDays = 0;
      let sickDays = 0;
      let permitDays = 0;
      let leaveDays = 0;
      let alphaDays = 0;
      let holidayDutyDays = 0;
      let totalWorkHours = 0;
      let overtimeHours = 0;

      for (let d = 1; d <= totalDays; d++) {
        const dayStr = String(d);
        const iso = `${monthKey}-${dayStr.padStart(2, '0')}`;
        const schedCode = monthSched[emp.id]?.[dayStr] ?? '';
        if (isPiketCode(schedCode)) {
          holidayDutyDays += 1;
        }

        const rec = attendance[iso]?.[emp.id];
        if (!rec) continue;

        if (rec.status === 'Hadir') {
          presentDays += 1;
        } else if (rec.status === 'Terlambat') {
          presentDays += 1;
          lateDays += 1;
        } else if (rec.status === 'Sakit') {
          sickDays += 1;
        } else if (rec.status === 'Izin') {
          permitDays += 1;
        } else if (rec.status === 'Cuti') {
          leaveDays += 1;
        } else if (rec.status === 'Alpha') {
          alphaDays += 1;
        }

        if (rec.status === 'Hadir' || rec.status === 'Terlambat') {
          const hrs = computeWorkHours(rec.checkIn, rec.checkOut);
          totalWorkHours += hrs;
          if (hrs > standardHours) {
            overtimeHours += hrs - standardHours;
          }
        }
      }

      const approvedOvertimeHours = Math.round(
        overtimeRequests
          .filter(
            (r) =>
              r.employeeId === emp.id &&
              r.status === 'Disetujui' &&
              r.date.startsWith(monthKey),
          )
          .reduce((sum, r) => sum + (Number(r.hours) || 0), 0) * 100,
      ) / 100;

      totalWorkHours = Math.round(totalWorkHours * 100) / 100;
      overtimeHours = Math.round((overtimeHours + approvedOvertimeHours) * 100) / 100;

      const ov = overrides[emp.id];
      const hasOverride = Boolean(
        ov &&
          (ov.baseSalary !== undefined ||
            ov.overtimeHourlyRate !== undefined ||
            ov.holidayDutyBonus !== undefined),
      );
      const baseSalary = ov?.baseSalary ?? settings.defaultBaseSalary;
      const overtimeRate = ov?.overtimeHourlyRate ?? settings.overtimeHourlyRate;
      const holidayDutyBonusRate = ov?.holidayDutyBonus ?? settings.holidayDutyBonus;

      const overtimePay = Math.round(overtimeHours * overtimeRate);
      const holidayDutyPay = Math.round(holidayDutyDays * holidayDutyBonusRate);
      const lateDeduction = Math.round(lateDays * settings.latePenaltyPerDay);
      const alphaDeduction = Math.round(alphaDays * settings.alphaPenaltyPerDay);
      const netPay = Math.max(
        0,
        baseSalary + overtimePay + holidayDutyPay - lateDeduction - alphaDeduction,
      );

      return {
        employeeId: emp.id,
        nik: emp.nik || '-',
        name: emp.name,
        position: emp.position,
        divisionName: divMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi',
        presentDays,
        lateDays,
        sickDays,
        permitDays,
        leaveDays,
        alphaDays,
        holidayDutyDays,
        totalWorkHours,
        overtimeHours,
        approvedOvertimeHours,
        baseSalary,
        overtimeRate,
        overtimePay,
        holidayDutyBonusRate,
        holidayDutyPay,
        lateDeduction,
        alphaDeduction,
        netPay,
        hasOverride,
      };
    });
}
