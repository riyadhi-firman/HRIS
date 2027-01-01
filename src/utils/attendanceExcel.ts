import ExcelJS from 'exceljs';
import {
  AttendanceMap,
  AttendanceRecord,
  AttendanceStatus,
  Division,
  Employee,
  ShiftCode,
  WorkHourSettings,
} from '../types';
import { DayMeta, formatDisplayDateID, MONTH_NAMES_TITLE_ID } from './date';
import {
  ATTENDANCE_SHORT_CODE,
  computeLateMinutes,
  computeWorkDurationMinutes,
  formatDurationShort,
  hasAttendanceGps,
  hasAttendancePhoto,
  isShiftBadgeCode,
  resolveAllShiftBadges,
} from './attendance';
import { AttendanceMonthlyRecapRow } from './pdfExport';

const NAVY_HEX = 'FF163A6C';
const SUBTITLE_BG_HEX = 'FFEFF6FF';
const ZEBRA_HEX = 'FFF8FAFC';
const TOTAL_BG_HEX = 'FFF1F5F9';
const BORDER_COLOR = 'FFE2E8F0';
const HEADER_BORDER_COLOR = 'FF0F2A50';
const RED_HEADER_HEX = 'FFDC2626';
const WEEKEND_EMPTY_HEX = 'FFFEF2F2';
const WHITE_HEX = 'FFFFFFFF';
const DARK_TEXT_HEX = 'FF0F172A';
const MUTED_TEXT_HEX = 'FF64748B';

const STATUS_SOFT_STYLE: Record<AttendanceStatus, { bg: string; fg: string }> = {
  Hadir: { bg: 'FFECFDF5', fg: 'FF047857' },
  Terlambat: { bg: 'FFFFFBEB', fg: 'FFB45309' },
  Sakit: { bg: 'FFF5F3FF', fg: 'FF6D28D9' },
  Izin: { bg: 'FFF0FDFA', fg: 'FF0F766E' },
  Cuti: { bg: 'FFFFF7ED', fg: 'FFC2410C' },
  Alpha: { bg: 'FFFFF1F2', fg: 'FFBE123C' },
  Libur: { bg: 'FFF1F5F9', fg: 'FF475569' },
};

const MATRIX_PILL_STYLE: Record<AttendanceStatus, { bg: string; fg: string }> = {
  Hadir: { bg: 'FF10B981', fg: WHITE_HEX },
  Terlambat: { bg: 'FFF59E0B', fg: WHITE_HEX },
  Sakit: { bg: 'FF7C3AED', fg: WHITE_HEX },
  Izin: { bg: 'FF0D9488', fg: WHITE_HEX },
  Cuti: { bg: 'FFEA580C', fg: WHITE_HEX },
  Alpha: { bg: 'FFE11D48', fg: WHITE_HEX },
  Libur: { bg: 'FFE2E8F0', fg: 'FF475569' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: HEADER_BORDER_COLOR } },
  left: { style: 'thin', color: { argb: HEADER_BORDER_COLOR } },
  bottom: { style: 'medium', color: { argb: HEADER_BORDER_COLOR } },
  right: { style: 'thin', color: { argb: HEADER_BORDER_COLOR } },
};

const TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: NAVY_HEX } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'double', color: { argb: NAVY_HEX } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function formatTimestamp(): string {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applyTitleBanner(
  sheet: ExcelJS.Worksheet,
  lastColIndex: number,
  title: string,
  subtitle: string,
): void {
  sheet.mergeCells(1, 1, 1, lastColIndex);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: WHITE_HEX } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(2, 1, 2, lastColIndex);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF1E3A5F' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBTITLE_BG_HEX } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.border = { bottom: { style: 'thin', color: { argb: 'FFBFDBFE' } } };
  sheet.getRow(2).height = 19;

  sheet.getRow(3).height = 8;
}

function buildMatrixSheet(
  workbook: ExcelJS.Workbook,
  {
    companyName,
    year,
    monthIndex,
    monthDays,
    divisionLabel,
    attendance,
    holidayMap,
    rows,
  }: {
    companyName: string;
    year: number;
    monthIndex: number;
    monthDays: DayMeta[];
    divisionLabel: string;
    attendance: AttendanceMap;
    holidayMap: Map<string, string>;
    rows: AttendanceMonthlyRecapRow[];
  },
): void {
  const sheet = workbook.addWorksheet('Matriks Harian', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
    },
  });

  const monthLabel = `${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}`;
  const totalCols = 2 + monthDays.length + 8;

  applyTitleBanner(
    sheet,
    totalCols,
    `MATRIKS ABSENSI — ${monthLabel.toUpperCase()}`,
    `${companyName || 'NetKerja'}  ·  Divisi: ${divisionLabel}  ·  ${rows.length} karyawan  ·  Dicetak ${formatTimestamp()}`,
  );

  // Column widths
  const columns: Partial<ExcelJS.Column>[] = [
    { width: 5 },
    { width: 26 },
    ...monthDays.map(() => ({ width: 4.1 })),
    { width: 4.8 },
    { width: 4.8 },
    { width: 4.8 },
    { width: 4.8 },
    { width: 4.8 },
    { width: 4.8 },
    { width: 4.8 },
    { width: 7.5 },
  ];
  sheet.columns = columns;

  // Header row (Row 4)
  const headerValues = [
    'No',
    'Nama Karyawan',
    ...monthDays.map((d) => d.day),
    'H',
    'T',
    'S',
    'I',
    'C',
    'A',
    'L',
    '%',
  ];
  const headerRow = sheet.getRow(4);
  headerRow.height = 22;
  headerValues.forEach((val, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = val;
    const isDayCol = idx >= 2 && idx < 2 + monthDays.length;
    const dayMeta = isDayCol ? monthDays[idx - 2] : null;
    const isOff = dayMeta ? dayMeta.isWeekend || holidayMap.has(dayMeta.dateISO) : false;
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: WHITE_HEX } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isOff ? RED_HEADER_HEX : NAVY_HEX },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: idx === 1 ? 'left' : 'center',
    };
    cell.border = HEADER_BORDER;
  });

  // Data rows
  rows.forEach(({ emp, counts, pct }, rowIdx) => {
    const r = sheet.getRow(5 + rowIdx);
    r.height = 19;
    const rowBg = rowIdx % 2 === 1 ? ZEBRA_HEX : WHITE_HEX;

    const noCell = r.getCell(1);
    noCell.value = rowIdx + 1;
    noCell.font = { name: 'Calibri', size: 9, color: { argb: MUTED_TEXT_HEX } };
    noCell.alignment = { vertical: 'middle', horizontal: 'center' };
    noCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
    noCell.border = THIN_BORDER;

    const nameCell = r.getCell(2);
    nameCell.value = emp.name;
    nameCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: DARK_TEXT_HEX } };
    nameCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 0.5 };
    nameCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
    nameCell.border = THIN_BORDER;

    monthDays.forEach((d, dIdx) => {
      const cell = r.getCell(3 + dIdx);
      const rec = attendance[d.dateISO]?.[emp.id];
      const isOff = d.isWeekend || holidayMap.has(d.dateISO);
      if (rec) {
        const tone = MATRIX_PILL_STYLE[rec.status];
        cell.value = ATTENDANCE_SHORT_CODE[rec.status];
        cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: tone.fg } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tone.bg } };
      } else {
        cell.value = '';
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isOff ? WEEKEND_EMPTY_HEX : rowBg },
        };
      }
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = THIN_BORDER;
    });

    const summaryVals = [
      counts.Hadir,
      counts.Terlambat,
      counts.Sakit,
      counts.Izin,
      counts.Cuti,
      counts.Alpha,
      counts.Libur,
    ];
    summaryVals.forEach((v, sIdx) => {
      const cell = r.getCell(3 + monthDays.length + sIdx);
      cell.value = v;
      cell.font = {
        name: 'Calibri',
        size: 9,
        bold: v > 0 && (sIdx === 0 || sIdx === 5),
        color: { argb: v > 0 ? DARK_TEXT_HEX : MUTED_TEXT_HEX },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = THIN_BORDER;
    });

    const pctCell = r.getCell(3 + monthDays.length + 7);
    if (pct === null) {
      pctCell.value = '-';
      pctCell.font = { name: 'Calibri', size: 9, color: { argb: MUTED_TEXT_HEX } };
    } else {
      pctCell.value = pct / 100;
      pctCell.numFmt = '0%';
      pctCell.font = {
        name: 'Calibri',
        size: 9,
        bold: true,
        color: {
          argb: pct >= 90 ? 'FF047857' : pct >= 75 ? 'FFB45309' : 'FFBE123C',
        },
      };
    }
    pctCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
    pctCell.alignment = { vertical: 'middle', horizontal: 'right' };
    pctCell.border = THIN_BORDER;
  });

  // Compact Legend row
  const legendRowIdx = 6 + rows.length;
  const legendItems: Array<{ code: string; label: string; status: AttendanceStatus }> = [
    { code: 'H', label: 'Hadir', status: 'Hadir' },
    { code: 'T', label: 'Terlambat', status: 'Terlambat' },
    { code: 'S', label: 'Sakit', status: 'Sakit' },
    { code: 'I', label: 'Izin', status: 'Izin' },
    { code: 'C', label: 'Cuti', status: 'Cuti' },
    { code: 'A', label: 'Alpha', status: 'Alpha' },
    { code: 'L', label: 'Libur', status: 'Libur' },
  ];
  const legRow = sheet.getRow(legendRowIdx);
  legRow.height = 18;
  let legCol = 1;
  legendItems.forEach((it) => {
    const tone = MATRIX_PILL_STYLE[it.status];
    const codeCell = legRow.getCell(legCol);
    codeCell.value = it.code;
    codeCell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: tone.fg } };
    codeCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tone.bg } };
    codeCell.alignment = { vertical: 'middle', horizontal: 'center' };
    codeCell.border = THIN_BORDER;

    sheet.mergeCells(legendRowIdx, legCol + 1, legendRowIdx, legCol + 2);
    const labelCell = legRow.getCell(legCol + 1);
    labelCell.value = it.label;
    labelCell.font = { name: 'Calibri', size: 8.5, color: { argb: DARK_TEXT_HEX } };
    labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 0.3 };
    legCol += 3;
  });
}

export interface ExportAttendanceDailyExcelParams {
  companyName: string;
  dateISO: string;
  divisionLabel: string;
  lateTolerance: number;
  employees: Employee[];
  divisionMap: Map<string, Division>;
  dayAttendance: Record<string, AttendanceRecord>;
  monthSchedule: Record<string, Record<string, ShiftCode>>;
  workHourSettings?: WorkHourSettings;
  holidayName?: string;
}

export async function exportAttendanceDailyExcel({
  companyName,
  dateISO,
  divisionLabel,
  lateTolerance,
  employees,
  divisionMap,
  dayAttendance,
  monthSchedule,
  workHourSettings,
  holidayName,
}: ExportAttendanceDailyExcelParams): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || 'NetKerja';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Absensi Harian', {
    views: [{ state: 'frozen', ySplit: 7 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  const dayNum = Number(dateISO.split('-')[2]) || 1;
  const shiftBadges = resolveAllShiftBadges(workHourSettings);

  sheet.columns = [
    { width: 5.5 },
    { width: 14 },
    { width: 26 },
    { width: 20 },
    { width: 14 },
    { width: 13 },
    { width: 9.5 },
    { width: 9.5 },
    { width: 10 },
    { width: 11 },
    { width: 12 },
    { width: 30 },
  ];

  const subtitle = [
    companyName || 'NetKerja',
    `Tanggal: ${formatDisplayDateID(dateISO)}`,
    `Divisi: ${divisionLabel}`,
    holidayName ? `Libur: ${holidayName}` : '',
    `Toleransi Telat: ${lateTolerance} mnt`,
    `Dicetak ${formatTimestamp()}`,
  ]
    .filter(Boolean)
    .join('  ·  ');

  applyTitleBanner(sheet, 12, 'REKAP ABSENSI HARIAN', subtitle);

  // KPI strip (rows 4 & 5)
  const counts: Record<AttendanceStatus | 'Belum', number> = {
    Hadir: 0,
    Terlambat: 0,
    Sakit: 0,
    Izin: 0,
    Cuti: 0,
    Alpha: 0,
    Libur: 0,
    Belum: 0,
  };
  employees.forEach((emp) => {
    const rec = dayAttendance[emp.id];
    if (!rec) counts.Belum += 1;
    else counts[rec.status] += 1;
  });

  const kpis: Array<{ label: string; value: number; color: string }> = [
    { label: 'Total', value: employees.length, color: NAVY_HEX },
    { label: 'Hadir', value: counts.Hadir, color: 'FF047857' },
    { label: 'Terlambat', value: counts.Terlambat, color: 'FFB45309' },
    { label: 'Sakit', value: counts.Sakit, color: 'FF6D28D9' },
    { label: 'Izin', value: counts.Izin, color: 'FF0F766E' },
    { label: 'Cuti', value: counts.Cuti, color: 'FFC2410C' },
    { label: 'Alpha', value: counts.Alpha, color: 'FFBE123C' },
    { label: 'Libur', value: counts.Libur, color: 'FF475569' },
    { label: 'Belum', value: counts.Belum, color: MUTED_TEXT_HEX },
  ];

  sheet.getRow(4).height = 15;
  sheet.getRow(5).height = 22;
  kpis.forEach((kpi, idx) => {
    const col = idx + 1;
    const lblCell = sheet.getCell(4, col);
    lblCell.value = kpi.label;
    lblCell.font = { name: 'Calibri', size: 8, bold: true, color: { argb: MUTED_TEXT_HEX } };
    lblCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_HEX } };
    lblCell.alignment = { vertical: 'middle', horizontal: 'center' };
    lblCell.border = THIN_BORDER;

    const valCell = sheet.getCell(5, col);
    valCell.value = kpi.value;
    valCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: kpi.color } };
    valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE_HEX } };
    valCell.alignment = { vertical: 'middle', horizontal: 'center' };
    valCell.border = THIN_BORDER;
  });
  sheet.getRow(6).height = 8;

  // Table header (row 7)
  const headers = [
    'No',
    'NIK',
    'Nama Karyawan',
    'Divisi',
    'Jadwal',
    'Status',
    'Masuk',
    'Pulang',
    'Durasi',
    'Telat (mnt)',
    'Bukti',
    'Catatan',
  ];
  const hRow = sheet.getRow(7);
  hRow.height = 23;
  headers.forEach((text, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = text;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: WHITE_HEX } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: i === 2 || i === 3 || i === 11 ? 'left' : 'center',
      indent: i === 2 || i === 3 || i === 11 ? 0.5 : 0,
    };
    cell.border = HEADER_BORDER;
  });

  // Data rows
  employees.forEach((emp, idx) => {
    const schedCode = (monthSchedule[emp.id]?.[String(dayNum)] ?? '') as ShiftCode;
    const badge = isShiftBadgeCode(schedCode) ? shiftBadges[schedCode] : null;
    const shiftText = badge
      ? badge.label
      : schedCode === 'L'
        ? 'Libur'
        : schedCode === 'C'
          ? 'Cuti'
          : schedCode === 'S'
            ? 'Sakit'
            : schedCode === 'I'
              ? 'Izin'
              : 'Reguler';
    const rec = dayAttendance[emp.id];
    const isPresence = rec && (rec.status === 'Hadir' || rec.status === 'Terlambat');
    const lateMin = isPresence
      ? computeLateMinutes(rec.checkIn, schedCode, lateTolerance, workHourSettings)
      : 0;
    const workMin = isPresence
      ? computeWorkDurationMinutes(rec.checkIn, rec.checkOut)
      : 0;
    const hasPhoto =
      rec &&
      (hasAttendancePhoto(rec.checkInPhotoDataUrl) ||
        hasAttendancePhoto(rec.checkOutPhotoDataUrl));
    const hasGps =
      rec &&
      (hasAttendanceGps(rec.checkInLat, rec.checkInLng) ||
        hasAttendanceGps(rec.checkOutLat, rec.checkOutLng));
    const proofText =
      hasPhoto && hasGps ? 'Foto + GPS' : hasPhoto ? 'Foto' : hasGps ? 'GPS' : '-';

    const rowBg = idx % 2 === 1 ? ZEBRA_HEX : WHITE_HEX;
    const r = sheet.getRow(8 + idx);
    r.height = 19;

    const values: Array<string | number> = [
      idx + 1,
      emp.nik || '-',
      emp.name,
      divisionMap.get(emp.divisionId)?.name ?? '-',
      shiftText,
      rec ? rec.status : 'Belum',
      rec?.checkIn || '-',
      rec?.checkOut || '-',
      workMin > 0 ? formatDurationShort(workMin) : '-',
      lateMin > 0 ? lateMin : 0,
      proofText,
      rec?.note || '',
    ];

    values.forEach((val, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = val;
      cell.font = {
        name: cIdx === 6 || cIdx === 7 ? 'Consolas' : 'Calibri',
        size: 9,
        bold: cIdx === 2 || (cIdx === 5 && Boolean(rec)),
        color: { argb: cIdx === 0 ? MUTED_TEXT_HEX : DARK_TEXT_HEX },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: cIdx === 2 || cIdx === 3 || cIdx === 11 ? 'left' : 'center',
        wrapText: cIdx === 11,
      };
      cell.border = THIN_BORDER;

      if (cIdx === 5 && rec) {
        const tone = STATUS_SOFT_STYLE[rec.status];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tone.bg } };
        cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: tone.fg } };
      } else if (cIdx === 5 && !rec) {
        cell.font = { name: 'Calibri', size: 9, color: { argb: MUTED_TEXT_HEX } };
      } else if (cIdx === 9) {
        cell.numFmt = '0';
        cell.font = {
          name: 'Calibri',
          size: 9,
          bold: lateMin > 0,
          color: { argb: lateMin > 0 ? 'FFB45309' : MUTED_TEXT_HEX },
        };
      }
    });
  });

  await downloadWorkbook(workbook, `rekap-absensi-harian-${dateISO}.xlsx`);
}

export interface ExportAttendanceMonthlyExcelParams {
  companyName: string;
  year: number;
  monthIndex: number;
  monthDays: DayMeta[];
  divisionLabel: string;
  lateTolerance: number;
  divisionMap: Map<string, Division>;
  attendance: AttendanceMap;
  holidayMap: Map<string, string>;
  rows: AttendanceMonthlyRecapRow[];
}

export async function exportAttendanceMonthlyRecapExcel({
  companyName,
  year,
  monthIndex,
  monthDays,
  divisionLabel,
  lateTolerance,
  divisionMap,
  attendance,
  holidayMap,
  rows,
}: ExportAttendanceMonthlyExcelParams): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || 'NetKerja';
  workbook.created = new Date();

  const monthLabel = `${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}`;
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const sheet = workbook.addWorksheet('Rekap Bulanan', {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  sheet.columns = [
    { width: 5.5 },
    { width: 14 },
    { width: 27 },
    { width: 21 },
    { width: 9 },
    { width: 10 },
    { width: 8.5 },
    { width: 8.5 },
    { width: 8.5 },
    { width: 8.5 },
    { width: 8.5 },
    { width: 12 },
    { width: 13 },
    { width: 10 },
  ];

  applyTitleBanner(
    sheet,
    14,
    `REKAP ABSENSI BULANAN — ${monthLabel.toUpperCase()}`,
    `${companyName || 'NetKerja'}  ·  Divisi: ${divisionLabel}  ·  ${rows.length} karyawan  ·  Toleransi Telat: ${lateTolerance} mnt  ·  Dicetak ${formatTimestamp()}`,
  );

  const headers = [
    'No',
    'NIK',
    'Nama Karyawan',
    'Divisi',
    'Hadir',
    'Terlambat',
    'Sakit',
    'Izin',
    'Cuti',
    'Alpha',
    'Libur',
    'Total Jam',
    'Telat (mnt)',
    '% Hadir',
  ];
  const hRow = sheet.getRow(4);
  hRow.height = 24;
  headers.forEach((text, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = text;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: WHITE_HEX } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: i === 2 || i === 3 ? 'left' : 'center',
      indent: i === 2 || i === 3 ? 0.5 : 0,
    };
    cell.border = HEADER_BORDER;
  });

  const firstDataRow = 5;
  rows.forEach(({ emp, counts, totalWorkMinutes, totalLateMinutes, pct }, idx) => {
    const r = sheet.getRow(firstDataRow + idx);
    r.height = 19;
    const rowBg = idx % 2 === 1 ? ZEBRA_HEX : WHITE_HEX;
    const workHours = Math.round((totalWorkMinutes / 60) * 100) / 100;

    const vals: Array<string | number | null> = [
      idx + 1,
      emp.nik || '-',
      emp.name,
      divisionMap.get(emp.divisionId)?.name ?? '-',
      counts.Hadir,
      counts.Terlambat,
      counts.Sakit,
      counts.Izin,
      counts.Cuti,
      counts.Alpha,
      counts.Libur,
      workHours,
      totalLateMinutes,
      pct === null ? null : pct / 100,
    ];

    vals.forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v === null ? '-' : v;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      cell.border = THIN_BORDER;
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          cIdx === 2 || cIdx === 3 ? 'left' : cIdx >= 11 ? 'right' : 'center',
      };
      cell.font = {
        name: 'Calibri',
        size: 9,
        bold: cIdx === 2 || (cIdx === 4 && counts.Hadir > 0) || (cIdx === 9 && counts.Alpha > 0),
        color: {
          argb:
            cIdx === 0
              ? MUTED_TEXT_HEX
              : cIdx === 4 && counts.Hadir > 0
                ? 'FF047857'
                : cIdx === 5 && counts.Terlambat > 0
                  ? 'FFB45309'
                  : cIdx === 6 && counts.Sakit > 0
                    ? 'FF6D28D9'
                    : cIdx === 7 && counts.Izin > 0
                      ? 'FF0F766E'
                      : cIdx === 8 && counts.Cuti > 0
                        ? 'FFC2410C'
                        : cIdx === 9 && counts.Alpha > 0
                          ? 'FFBE123C'
                          : DARK_TEXT_HEX,
        },
      };

      if (cIdx >= 4 && cIdx <= 10) cell.numFmt = '0';
      if (cIdx === 11) cell.numFmt = '0.00';
      if (cIdx === 12) {
        cell.numFmt = '0';
        cell.font = {
          name: 'Calibri',
          size: 9,
          color: { argb: totalLateMinutes > 0 ? 'FFB45309' : MUTED_TEXT_HEX },
        };
      }
      if (cIdx === 13 && pct !== null) {
        cell.numFmt = '0%';
        cell.font = {
          name: 'Calibri',
          size: 9,
          bold: true,
          color: {
            argb: pct >= 90 ? 'FF047857' : pct >= 75 ? 'FFB45309' : 'FFBE123C',
          },
        };
      }
    });
  });

  if (rows.length > 0) {
    const lastDataRow = firstDataRow + rows.length - 1;
    const totalRow = sheet.getRow(lastDataRow + 1);
    totalRow.height = 22;

    sheet.mergeCells(lastDataRow + 1, 1, lastDataRow + 1, 4);
    const lblCell = totalRow.getCell(1);
    lblCell.value = 'TOTAL KESELURUHAN';
    lblCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 0.5 };
    for (let c = 1; c <= 4; c += 1) {
      totalRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG_HEX } };
      totalRow.getCell(c).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: NAVY_HEX } };
      totalRow.getCell(c).border = TOTAL_BORDER;
    }

    const colLetters = ['E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
    colLetters.forEach((letter, i) => {
      const cell = totalRow.getCell(5 + i);
      cell.value = { formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})` };
      cell.numFmt = letter === 'L' ? '0.00' : '0';
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: NAVY_HEX } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG_HEX } };
      cell.alignment = { vertical: 'middle', horizontal: i >= 7 ? 'right' : 'center' };
      cell.border = TOTAL_BORDER;
    });

    const pctTotalCell = totalRow.getCell(14);
    pctTotalCell.value = {
      formula: `IF((SUM(E${firstDataRow}:E${lastDataRow})+SUM(F${firstDataRow}:F${lastDataRow})+SUM(J${firstDataRow}:J${lastDataRow}))>0,(SUM(E${firstDataRow}:E${lastDataRow})+SUM(F${firstDataRow}:F${lastDataRow}))/(SUM(E${firstDataRow}:E${lastDataRow})+SUM(F${firstDataRow}:F${lastDataRow})+SUM(J${firstDataRow}:J${lastDataRow})),0)`,
    };
    pctTotalCell.numFmt = '0%';
    pctTotalCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: NAVY_HEX } };
    pctTotalCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG_HEX } };
    pctTotalCell.alignment = { vertical: 'middle', horizontal: 'right' };
    pctTotalCell.border = TOTAL_BORDER;

    const noteRow = sheet.getRow(lastDataRow + 3);
    sheet.mergeCells(lastDataRow + 3, 1, lastDataRow + 3, 14);
    noteRow.getCell(1).value =
      'Catatan: % Hadir dihitung dari (Hadir + Terlambat) ÷ (Hadir + Terlambat + Alpha). Lihat sheet "Matriks Harian" untuk rincian tanggal.';
    noteRow.getCell(1).font = {
      name: 'Calibri',
      size: 8.5,
      italic: true,
      color: { argb: MUTED_TEXT_HEX },
    };
  }

  // Include Matriks Harian as Sheet 2 in the monthly Excel workbook
  buildMatrixSheet(workbook, {
    companyName,
    year,
    monthIndex,
    monthDays,
    divisionLabel,
    attendance,
    holidayMap,
    rows,
  });

  await downloadWorkbook(workbook, `rekap-absensi-bulanan-${monthKey}.xlsx`);
}

export async function exportAttendanceMatrixExcel({
  companyName,
  year,
  monthIndex,
  monthDays,
  divisionLabel,
  attendance,
  holidayMap,
  rows,
}: Omit<ExportAttendanceMonthlyExcelParams, 'lateTolerance' | 'divisionMap'>): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || 'NetKerja';
  workbook.created = new Date();
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  buildMatrixSheet(workbook, {
    companyName,
    year,
    monthIndex,
    monthDays,
    divisionLabel,
    attendance,
    holidayMap,
    rows,
  });

  await downloadWorkbook(workbook, `matriks-absensi-${monthKey}.xlsx`);
}
