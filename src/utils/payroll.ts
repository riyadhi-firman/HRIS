import {
  AttendanceMap,
  Division,
  Employee,
  EmployeeSalaryOverride,
  OvertimeRequest,
  PayrollLineItem,
  PayrollPeriodArchive,
  PayrollRowSnapshot,
  PayrollSettings,
  PayrollStatus,
  PtkpStatus,
  ScheduleMap,
} from '../types';
import { getDaysInMonth } from './date';
import { isPiketCode } from './attendance';

export type PayrollRow = PayrollRowSnapshot;

export const PTKP_OPTIONS: PtkpStatus[] = [
  'TK/0',
  'TK/1',
  'TK/2',
  'TK/3',
  'K/0',
  'K/1',
  'K/2',
  'K/3',
];

// Official PPh 21 TER brackets per PP 58/2023 (monthly gross ceiling in IDR -> rate %)
const TER_CATEGORY_A: Array<[number, number]> = [
  [5400000, 0],
  [5650000, 0.25],
  [5950000, 0.5],
  [6300000, 0.75],
  [6750000, 1],
  [7500000, 1.25],
  [8550000, 1.5],
  [9650000, 1.75],
  [10050000, 2],
  [10350000, 2.25],
  [10700000, 2.5],
  [11050000, 3],
  [11600000, 3.5],
  [12500000, 4],
  [13750000, 5],
  [15100000, 6],
  [16950000, 7],
  [19750000, 8],
  [24150000, 9],
  [26450000, 10],
  [28000000, 11],
  [30050000, 12],
  [32400000, 13],
  [35400000, 14],
  [39100000, 15],
  [43850000, 16],
  [47800000, 17],
  [51400000, 18],
  [56300000, 19],
  [62200000, 20],
  [68600000, 21],
  [77500000, 22],
  [89000000, 23],
  [103000000, 24],
  [125000000, 25],
  [157000000, 26],
  [206000000, 27],
  [337000000, 28],
  [454000000, 29],
  [550000000, 30],
  [695000000, 31],
  [910000000, 32],
  [1400000000, 33],
  [Infinity, 34],
];

const TER_CATEGORY_B: Array<[number, number]> = [
  [6200000, 0],
  [6500000, 0.25],
  [6850000, 0.5],
  [7300000, 0.75],
  [9200000, 1],
  [10750000, 1.5],
  [11250000, 2],
  [11600000, 2.5],
  [12600000, 3],
  [13600000, 4],
  [14950000, 5],
  [16400000, 6],
  [18450000, 7],
  [21850000, 8],
  [26000000, 9],
  [27700000, 10],
  [29350000, 11],
  [31450000, 12],
  [33950000, 13],
  [37100000, 14],
  [41100000, 15],
  [45800000, 16],
  [49500000, 17],
  [53800000, 18],
  [58500000, 19],
  [64000000, 20],
  [71000000, 21],
  [80000000, 22],
  [93000000, 23],
  [109000000, 24],
  [129000000, 25],
  [163000000, 26],
  [211000000, 27],
  [374000000, 28],
  [459000000, 29],
  [555000000, 30],
  [704000000, 31],
  [957000000, 32],
  [1405000000, 33],
  [Infinity, 34],
];

const TER_CATEGORY_C: Array<[number, number]> = [
  [6600000, 0],
  [6950000, 0.25],
  [7350000, 0.5],
  [7800000, 0.75],
  [8850000, 1],
  [9800000, 1.25],
  [10950000, 1.5],
  [11200000, 1.75],
  [12050000, 2],
  [12950000, 3],
  [14150000, 4],
  [15550000, 5],
  [17050000, 6],
  [19500000, 7],
  [22700000, 8],
  [26600000, 9],
  [28100000, 10],
  [30100000, 11],
  [32600000, 12],
  [35400000, 13],
  [38900000, 14],
  [43000000, 15],
  [47400000, 16],
  [51200000, 17],
  [55800000, 18],
  [60400000, 19],
  [66700000, 20],
  [74500000, 21],
  [83200000, 22],
  [95600000, 23],
  [110000000, 24],
  [134000000, 25],
  [169000000, 26],
  [221000000, 27],
  [390000000, 28],
  [463000000, 29],
  [561000000, 30],
  [709000000, 31],
  [965000000, 32],
  [1419000000, 33],
  [Infinity, 34],
];

export function getPph21TerRatePct(grossTaxableMonthly: number, ptkp: PtkpStatus = 'TK/0'): number {
  const safeGross = Math.max(0, grossTaxableMonthly);
  const table =
    ptkp === 'K/3'
      ? TER_CATEGORY_C
      : ptkp === 'TK/2' || ptkp === 'TK/3' || ptkp === 'K/1' || ptkp === 'K/2'
        ? TER_CATEGORY_B
        : TER_CATEGORY_A;
  for (const [maxGross, rate] of table) {
    if (safeGross <= maxGross) return rate;
  }
  return 0;
}

function terbilangWords(n: number): string {
  const units = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];
  const val = Math.floor(Math.abs(n));
  if (val < 12) return units[val];
  if (val < 20) return `${terbilangWords(val - 10)} Belas`;
  if (val < 100) {
    const rest = val % 10;
    return `${units[Math.floor(val / 10)]} Puluh${rest ? ` ${terbilangWords(rest)}` : ''}`;
  }
  if (val < 200) return `Seratus${val - 100 ? ` ${terbilangWords(val - 100)}` : ''}`;
  if (val < 1000) {
    const rest = val % 100;
    return `${units[Math.floor(val / 100)]} Ratus${rest ? ` ${terbilangWords(rest)}` : ''}`;
  }
  if (val < 2000) return `Seribu${val - 1000 ? ` ${terbilangWords(val - 1000)}` : ''}`;
  if (val < 1_000_000) {
    const rest = val % 1000;
    return `${terbilangWords(Math.floor(val / 1000))} Ribu${rest ? ` ${terbilangWords(rest)}` : ''}`;
  }
  if (val < 1_000_000_000) {
    const rest = val % 1_000_000;
    return `${terbilangWords(Math.floor(val / 1_000_000))} Juta${rest ? ` ${terbilangWords(rest)}` : ''}`;
  }
  const rest = val % 1_000_000_000;
  return `${terbilangWords(Math.floor(val / 1_000_000_000))} Miliar${rest ? ` ${terbilangWords(rest)}` : ''}`;
}

export function formatTerbilangRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  if (rounded === 0) return 'Nol Rupiah';
  return `${rounded < 0 ? 'Minus ' : ''}${terbilangWords(rounded)} Rupiah`;
}

export function buildDefaultPayDate(monthKey: string, payDayOfMonth = 25): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return `${monthKey}-25`;
  const maxDay = getDaysInMonth(y, m - 1);
  const clamped = Math.max(1, Math.min(maxDay, Math.round(payDayOfMonth || 25)));
  return `${y}-${String(m).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function buildSlipNumber(monthKey: string, sequence: number): string {
  const compact = monthKey.replace(/[^0-9]/g, '').slice(0, 6) || '000000';
  return `PAY/${compact}/${String(sequence).padStart(3, '0')}`;
}

function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function computeWorkHours(checkIn: string, checkOut: string): number {
  const start = parseTimeToMinutes(checkIn);
  const end = parseTimeToMinutes(checkOut);
  if (start === null || end === null) return 0;
  let diff = end - start;
  if (diff < 0) diff += 24 * 60;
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

function sumLineItems(items?: PayrollLineItem[]): number {
  if (!Array.isArray(items)) return 0;
  return Math.round(items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0));
}

function cleanLineItems(items?: PayrollLineItem[]): PayrollLineItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it && it.label.trim() && Number(it.amount) > 0)
    .map((it) => ({
      id: it.id,
      label: it.label.trim(),
      amount: Math.round(Number(it.amount) || 0),
    }));
}

export function computeMonthlyPayroll(
  monthKey: string,
  employees: Employee[],
  divisions: Division[],
  attendance: AttendanceMap,
  schedules: ScheduleMap,
  settings: PayrollSettings,
  overrides: Record<string, EmployeeSalaryOverride>,
  overtimeRequests: OvertimeRequest[] = [],
  archive?: PayrollPeriodArchive,
): PayrollRow[] {
  const parts = monthKey.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const monthIdx = (parts[1] || 1) - 1;
  const totalDays = getDaysInMonth(year, monthIdx);

  const divMap = new Map<string, Division>();
  divisions.forEach((d) => divMap.set(d.id, d));

  const monthSched = schedules[monthKey] ?? {};
  const standardHours = Math.max(1, settings.dailyWorkHours || 8);
  const defaultPayDate = buildDefaultPayDate(monthKey, settings.payDayOfMonth ?? 25);

  const bpjsKesCap = Math.max(0, settings.bpjsKesCap ?? 12000000);
  const bpjsKesEmpPct = Math.max(0, settings.bpjsKesEmployeePct ?? 1);
  const bpjsKesCompPct = Math.max(0, settings.bpjsKesCompanyPct ?? 4);

  const jhtEmpPct = Math.max(0, settings.jhtEmployeePct ?? 2);
  const jhtCompPct = Math.max(0, settings.jhtCompanyPct ?? 3.7);
  const jpEmpPct = Math.max(0, settings.jpEmployeePct ?? 1);
  const jpCompPct = Math.max(0, settings.jpCompanyPct ?? 2);
  const jpCap = Math.max(0, settings.jpCap ?? 10547400);
  const jkkCompPct = Math.max(0, settings.jkkCompanyPct ?? 0.24);
  const jkmCompPct = Math.max(0, settings.jkmCompanyPct ?? 0.3);

  const sortedActive = employees
    .filter((e) => e.status === 'Aktif')
    .sort((a, b) => a.name.localeCompare(b.name));

  // If caller asked for a whole locked archive with archived employees no longer active, keep them too
  const activeIds = new Set(sortedActive.map((e) => e.id));
  const extraArchivedRows: PayrollRow[] = archive
    ? Object.values(archive.slips)
        .filter(
          (s) =>
            (s.status === 'Final' || s.status === 'Dibayar') &&
            !activeIds.has(s.employeeId) &&
            employees.length > 1,
        )
        .map((s) => s.row)
    : [];

  const computedRows = sortedActive.map((emp, idx) => {
    // Return immutable locked snapshot for this specific employee if finalized/paid
    const lockedSlip = archive?.slips?.[emp.id];
    if (lockedSlip && (lockedSlip.status === 'Final' || lockedSlip.status === 'Dibayar')) {
      return lockedSlip.row;
    }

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

    const approvedOvertimeHours =
      Math.round(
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
    const hasOverride = Boolean(ov && Object.keys(ov).length > 0);

    const baseSalary = Math.round(ov?.baseSalary ?? settings.defaultBaseSalary);
    const overtimeRate = Math.round(ov?.overtimeHourlyRate ?? settings.overtimeHourlyRate);
    const holidayDutyBonusRate = Math.round(ov?.holidayDutyBonus ?? settings.holidayDutyBonus);

    const overtimePay = Math.round(overtimeHours * overtimeRate);
    const holidayDutyPay = Math.round(holidayDutyDays * holidayDutyBonusRate);

    const positionAllowance = Math.round(
      ov?.positionAllowance ?? settings.defaultPositionAllowance ?? 0,
    );
    const mealAllowance = Math.round(
      ov?.mealAllowance ?? settings.defaultMealAllowance ?? 0,
    );
    const transportAllowance = Math.round(
      ov?.transportAllowance ?? settings.defaultTransportAllowance ?? 0,
    );
    const otherAllowance = Math.round(ov?.otherAllowance ?? 0);
    const bonusThr = Math.round(ov?.bonusThr ?? 0);
    const reimbursement = Math.round(ov?.reimbursement ?? 0);
    const extraEarnings = cleanLineItems(ov?.extraEarnings);
    const extraEarningsTotal = sumLineItems(extraEarnings);

    const grossPay =
      baseSalary +
      overtimePay +
      holidayDutyPay +
      positionAllowance +
      mealAllowance +
      transportAllowance +
      otherAllowance +
      bonusThr +
      reimbursement +
      extraEarningsTotal;

    // BPJS calculation base: Gaji Pokok + Tunjangan Tetap (Jabatan)
    const bpjsBase = baseSalary + positionAllowance;
    const useBpjsKes = ov?.bpjsKesEnabled ?? settings.bpjsKesEnabled ?? false;
    const useBpjsTk = ov?.bpjsTkEnabled ?? settings.bpjsTkEnabled ?? false;
    const kesWageBase = bpjsKesCap > 0 ? Math.min(bpjsBase, bpjsKesCap) : bpjsBase;
    const jpWageBase = jpCap > 0 ? Math.min(bpjsBase, jpCap) : bpjsBase;

    const bpjsKesEmployee = useBpjsKes ? Math.round((kesWageBase * bpjsKesEmpPct) / 100) : 0;
    const bpjsKesCompany = useBpjsKes ? Math.round((kesWageBase * bpjsKesCompPct) / 100) : 0;

    const jhtEmployee = useBpjsTk ? Math.round((bpjsBase * jhtEmpPct) / 100) : 0;
    const jhtCompany = useBpjsTk ? Math.round((bpjsBase * jhtCompPct) / 100) : 0;
    const jpEmployee = useBpjsTk ? Math.round((jpWageBase * jpEmpPct) / 100) : 0;
    const jpCompany = useBpjsTk ? Math.round((jpWageBase * jpCompPct) / 100) : 0;
    const jkkCompany = useBpjsTk ? Math.round((bpjsBase * jkkCompPct) / 100) : 0;
    const jkmCompany = useBpjsTk ? Math.round((bpjsBase * jkmCompPct) / 100) : 0;

    const bpjsEmployeeTotal = bpjsKesEmployee + jhtEmployee + jpEmployee;
    const bpjsCompanyTotal = bpjsKesCompany + jhtCompany + jpCompany + jkkCompany + jkmCompany;

    // PPh 21 (exclude non-taxable reimbursement)
    const usePph21 = ov?.pph21Enabled ?? settings.pph21Enabled ?? false;
    const ptkpStatus: PtkpStatus = ov?.ptkpStatus ?? 'TK/0';
    const taxableGross = Math.max(
      0,
      grossPay - reimbursement + bpjsKesCompany + jkkCompany + jkmCompany,
    );
    const pph21RatePct = usePph21
      ? settings.pph21Mode === 'FLAT'
        ? Math.max(0, settings.pph21FlatPct ?? 0)
        : getPph21TerRatePct(taxableGross, ptkpStatus)
      : 0;
    const pph21Amount = usePph21 ? Math.round((taxableGross * pph21RatePct) / 100) : 0;

    const latePenaltyRate = Math.max(
      0,
      Math.round(ov?.latePenaltyPerDay ?? settings.latePenaltyPerDay),
    );
    const alphaPenaltyRate = Math.max(
      0,
      Math.round(ov?.alphaPenaltyPerDay ?? settings.alphaPenaltyPerDay),
    );
    const lateDeduction = Math.round(lateDays * latePenaltyRate);
    const alphaDeduction = Math.round(alphaDays * alphaPenaltyRate);
    const cashAdvanceDeduction = Math.round(ov?.cashAdvanceDeduction ?? 0);
    const otherDeduction = Math.round(ov?.otherDeduction ?? 0);
    const extraDeductions = cleanLineItems(ov?.extraDeductions);
    const extraDeductionsTotal = sumLineItems(extraDeductions);

    const totalDeductions =
      lateDeduction +
      alphaDeduction +
      bpjsEmployeeTotal +
      pph21Amount +
      cashAdvanceDeduction +
      otherDeduction +
      extraDeductionsTotal;

    const netPay = Math.max(0, grossPay - totalDeductions);

    return {
      employeeId: emp.id,
      nik: emp.nik || '-',
      name: emp.name,
      position: emp.position,
      divisionName: divMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi',
      slipNumber: buildSlipNumber(monthKey, idx + 1),
      payDate: archive?.payDate || defaultPayDate,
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
      positionAllowance,
      mealAllowance,
      transportAllowance,
      otherAllowance,
      bonusThr,
      reimbursement,
      extraEarnings,
      grossPay,
      lateDeduction,
      alphaDeduction,
      bpjsKesEmployee,
      jhtEmployee,
      jpEmployee,
      bpjsEmployeeTotal,
      pph21RatePct,
      pph21Amount,
      cashAdvanceDeduction,
      otherDeduction,
      extraDeductions,
      totalDeductions,
      netPay,
      bpjsKesCompany,
      jhtCompany,
      jpCompany,
      jkkCompany,
      jkmCompany,
      bpjsCompanyTotal,
      ptkpStatus,
      npwp: ov?.npwp ?? '',
      bankName: ov?.bankName ?? '',
      bankAccountNumber: ov?.bankAccountNumber ?? '',
      bankAccountHolder: ov?.bankAccountHolder || emp.name,
      hasOverride,
    };
  });

  if (extraArchivedRows.length > 0) {
    return [...computedRows, ...extraArchivedRows].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }
  return computedRows;
}

export function getSlipStatus(
  employeeId: string,
  archive?: PayrollPeriodArchive,
): PayrollStatus {
  if (!archive) return 'Draft';
  return archive.slips[employeeId]?.status ?? 'Draft';
}
