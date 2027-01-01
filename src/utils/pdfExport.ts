import { jsPDF } from 'jspdf';
import autoTable, { CellInput, RowInput } from 'jspdf-autotable';
import {
  AttendanceMap,
  AttendanceRecord,
  AttendanceStatus,
  Division,
  Employee,
  Holiday,
  IncidentTicket,
  PmBastRecord,
  PurchaseOrder,
  ShiftCode,
  StockOpnameRecord,
  Supplier,
  Warehouse,
  WorkHourSettings,
  WorkTask,
  WorkTaskStatus,
} from '../types';
import {
  DayMeta,
  formatDisplayDateID,
  MONTH_NAMES_ID,
  MONTH_NAMES_TITLE_ID,
} from './date';
import {
  ATTENDANCE_SHORT_CODE,
  ShiftBadgeCode,
  ShiftBadgeMeta,
  computeLateMinutes,
  computeWorkDurationMinutes,
  formatDurationShort,
  getShiftDisplayName,
  hasAttendanceGps,
  hasAttendancePhoto,
  isPiketCode,
  isShiftBadgeCode,
  resolveAllShiftBadges,
  resolveShiftHours,
} from './attendance';
import { formatRupiah } from './payroll';

const NAVY: [number, number, number] = [22, 58, 108];
const BLACK: [number, number, number] = [15, 23, 42];
const WHITE: [number, number, number] = [255, 255, 255];
const RED_HEADER: [number, number, number] = [235, 38, 38];
const RED_CELL: [number, number, number] = [240, 62, 62];
const BLUE_CELL: [number, number, number] = [74, 134, 232];
const AMBER_CELL: [number, number, number] = [245, 158, 11];
const VIOLET_CELL: [number, number, number] = [124, 58, 237];
const TEAL_CELL: [number, number, number] = [13, 148, 136];
const GREEN_HIGHLIGHT: [number, number, number] = [120, 177, 89];
const SLATE_BG: [number, number, number] = [248, 250, 252];
const MUTED: [number, number, number] = [100, 116, 139];

const MATRIX_STATUS_RGB: Record<
  WorkTaskStatus,
  { code: string; bg: [number, number, number]; fg: [number, number, number] }
> = {
  'Belum Mulai': { code: 'B', bg: [226, 232, 240], fg: [30, 41, 59] },
  Berjalan: { code: 'J', bg: [74, 134, 232], fg: WHITE },
  'Menunggu Review': { code: 'R', bg: [245, 158, 11], fg: WHITE },
  Selesai: { code: 'S', bg: [16, 185, 129], fg: WHITE },
  Ditunda: { code: 'T', bg: [240, 62, 62], fg: WHITE },
};

function sanitizeFilenamePart(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'dokumen';
}

function getShiftColors(
  code: ShiftCode,
  isHoliday: boolean,
  shiftBadges?: Record<ShiftBadgeCode, ShiftBadgeMeta>,
): { bg: [number, number, number]; fg: [number, number, number]; bold?: boolean } {
  if (code === 'L') return { bg: RED_CELL, fg: WHITE, bold: true };
  if (isShiftBadgeCode(code)) {
    const badge = shiftBadges?.[code];
    if (badge) {
      return { bg: badge.rgb, fg: badge.textRgb, bold: true };
    }
    if (code === 'M') return { bg: BLUE_CELL, fg: WHITE, bold: true };
    return { bg: WHITE, fg: BLACK, bold: true };
  }
  if (code === 'C') return { bg: AMBER_CELL, fg: WHITE, bold: true };
  if (code === 'S') return { bg: VIOLET_CELL, fg: WHITE, bold: true };
  if (code === 'I') return { bg: TEAL_CELL, fg: WHITE, bold: true };
  if (isHoliday) return { bg: [225, 234, 248], fg: NAVY, bold: Boolean(code) };
  return { bg: WHITE, fg: BLACK };
}

function getDocMeta(doc: jsPDF): { finalY: number } {
  const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  return { finalY: last?.finalY ?? 24 };
}

function formatPrintTimestamp(): string {
  const now = new Date();
  return now.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface ExportSchedulePdfParams {
  companyName: string;
  year: number;
  monthIndex: number;
  monthDays: DayMeta[];
  employees: Employee[];
  divisionMap: Map<string, Division>;
  monthSchedule: Record<string, Record<string, ShiftCode>>;
  holidayMap: Map<string, Holiday>;
  showSummary: boolean;
  showDivisionCode: boolean;
  workHourSettings?: WorkHourSettings;
}

export function exportScheduleMatrixPdf({
  companyName,
  year,
  monthIndex,
  monthDays,
  employees,
  divisionMap,
  monthSchedule,
  holidayMap,
  showSummary,
  showDivisionCode,
  workHourSettings,
}: ExportSchedulePdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 8;

  // Title header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...BLACK);
  doc.text(
    `JADWAL KERJA ${MONTH_NAMES_ID[monthIndex]} ${year}`,
    pageWidth / 2,
    12,
    { align: 'center' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(
    `${companyName || 'Perusahaan'} · Dicetak ${formatPrintTimestamp()}`,
    pageWidth / 2,
    16.5,
    { align: 'center' },
  );

  // Build 2-row header matching spreadsheet
  const headRow1: CellInput[] = [
    { content: 'NO', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
    { content: 'NAMA', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
    { content: 'DIV', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
  ];
  const headRow2: CellInput[] = [];

  for (const d of monthDays) {
    const isHoliday = holidayMap.has(d.dateISO);
    const fillColor = isHoliday ? NAVY : d.isWeekend ? RED_HEADER : WHITE;
    const textColor = isHoliday || d.isWeekend ? WHITE : BLACK;
    headRow1.push({
      content: d.abbr,
      styles: { halign: 'center', valign: 'middle', fillColor, textColor, fontSize: 6.2 },
    });
    headRow2.push({
      content: String(d.day),
      styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK, fontSize: 6.5 },
    });
  }

  const shiftBadges = resolveAllShiftBadges(workHourSettings);
  const piketBadge = shiftBadges.M;

  if (showSummary) {
    headRow1.push(
      { content: 'L', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [254, 242, 242], textColor: [185, 28, 28] } },
      { content: piketBadge.symbol, rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: piketBadge.tintRgb, textColor: piketBadge.rgb } },
      { content: '1/2/3', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: SLATE_BG, textColor: BLACK, fontSize: 5.5 } },
      { content: 'CSI', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [255, 251, 235], textColor: [146, 64, 14] } },
      { content: 'KRJ', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [236, 253, 245], textColor: [6, 95, 70] } },
    );
  }

  const body: RowInput[] = employees.map((emp, idx) => {
    const empMap = monthSchedule[emp.id] ?? {};
    const div = divisionMap.get(emp.divisionId);
    const row: CellInput[] = [
      { content: String(idx + 1), styles: { halign: 'center', fillColor: WHITE, textColor: BLACK } },
      {
        content: emp.name,
        styles: {
          halign: 'left',
          fillColor: emp.highlighted ? GREEN_HIGHLIGHT : WHITE,
          textColor: BLACK,
          fontStyle: emp.highlighted ? 'bold' : 'normal',
        },
      },
      {
        content: showDivisionCode ? (div?.code ?? '') : '',
        styles: { halign: 'center', fillColor: WHITE, textColor: [51, 65, 85], fontSize: 5.8 },
      },
    ];

    let countL = 0;
    let countM = 0;
    let countShift = 0;
    let countCSI = 0;

    for (const d of monthDays) {
      const code: ShiftCode = empMap[String(d.day)] ?? '';
      if (code === 'L') countL++;
      else if (isPiketCode(code)) countM++;
      else if (code === '1' || code === '2' || code === '3') countShift++;
      else if (code === 'C' || code === 'S' || code === 'I') countCSI++;
      const colors = getShiftColors(code, holidayMap.has(d.dateISO), shiftBadges);
      row.push({
        content: isShiftBadgeCode(code) ? shiftBadges[code].symbol : code,
        styles: {
          halign: 'center',
          fillColor: colors.bg,
          textColor: colors.fg,
          fontStyle: colors.bold ? 'bold' : 'normal',
        },
      });
    }

    if (showSummary) {
      const countWork = monthDays.length - countL - countCSI;
      row.push(
        { content: String(countL), styles: { halign: 'center', fillColor: [254, 242, 242], textColor: [185, 28, 28], fontStyle: 'bold' } },
        { content: String(countM), styles: { halign: 'center', fillColor: piketBadge.tintRgb, textColor: piketBadge.rgb, fontStyle: 'bold' } },
        { content: String(countShift), styles: { halign: 'center', fillColor: SLATE_BG, textColor: BLACK } },
        { content: String(countCSI), styles: { halign: 'center', fillColor: [255, 251, 235], textColor: [146, 64, 14] } },
        { content: String(countWork), styles: { halign: 'center', fillColor: [236, 253, 245], textColor: [6, 95, 70], fontStyle: 'bold' } },
      );
    }

    return row;
  });

  if (body.length === 0) {
    body.push([
      {
        content: 'Belum ada data karyawan untuk ditampilkan.',
        colSpan: 3 + monthDays.length + (showSummary ? 5 : 0),
        styles: { halign: 'center', textColor: MUTED, cellPadding: 6 },
      },
    ]);
  }

  // Exact column widths summing to usable width (281mm on A4 landscape)
  const usableWidth = pageWidth - marginX * 2;
  const noW = 7;
  const nameW = showSummary ? 36 : 42;
  const divW = 10;
  const summaryTotalW = showSummary ? 34 : 0;
  const dayW = (usableWidth - noW - nameW - divW - summaryTotalW) / monthDays.length;

  const columnStyles: Record<number, { cellWidth: number }> = {
    0: { cellWidth: noW },
    1: { cellWidth: nameW },
    2: { cellWidth: divW },
  };
  for (let i = 0; i < monthDays.length; i++) {
    columnStyles[3 + i] = { cellWidth: dayW };
  }
  if (showSummary) {
    const base = 3 + monthDays.length;
    columnStyles[base] = { cellWidth: 6.5 };
    columnStyles[base + 1] = { cellWidth: 6.5 };
    columnStyles[base + 2] = { cellWidth: 7.5 };
    columnStyles[base + 3] = { cellWidth: 6.5 };
    columnStyles[base + 4] = { cellWidth: 7 };
  }

  autoTable(doc, {
    startY: 20,
    head: [headRow1, headRow2],
    body,
    margin: { left: marginX, right: marginX, top: 10, bottom: 10 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.2,
      cellPadding: 0.9,
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      overflow: 'ellipsize',
      valign: 'middle',
      minCellHeight: 5.5,
    },
    headStyles: {
      fontStyle: 'bold',
      lineColor: [15, 23, 42],
      lineWidth: 0.25,
    },
    columnStyles,
  });

  // Legend & holidays footer below table
  let y = getDocMeta(doc).finalY + 5;
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 16) {
    doc.addPage();
    y = 14;
  }

  const s1 = resolveShiftHours('1', workHourSettings)?.label ?? 'Shift 1';
  const s2 = resolveShiftHours('2', workHourSettings)?.label ?? 'Shift 2';
  const s3 = resolveShiftHours('3', workHourSettings)?.label ?? 'Shift 3';
  const reg = resolveShiftHours('', workHourSettings)?.label ?? 'Reguler';
  const pkt = resolveShiftHours('M', workHourSettings)?.label ?? 'Piket';

  const pkt1 = resolveShiftHours('M1', workHourSettings)?.label ?? 'Piket Shift 1';
  const pkt2 = resolveShiftHours('M2', workHourSettings)?.label ?? 'Piket Shift 2';
  const pkt3 = resolveShiftHours('M3', workHourSettings)?.label ?? 'Piket Shift 3';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...BLACK);
  const legendText = `Keterangan:  Kosong = ${reg}   |   ${shiftBadges['1'].symbol} = ${s1}   |   ${shiftBadges['2'].symbol} = ${s2}   |   ${shiftBadges['3'].symbol} = ${s3}   |   ${piketBadge.symbol} = ${pkt}   |   ${shiftBadges.M1.symbol} = ${pkt1}   |   ${shiftBadges.M2.symbol} = ${pkt2}   |   ${shiftBadges.M3.symbol} = ${pkt3}   |   L = Libur   |   C = Cuti   |   S = Sakit   |   I = Izin`;
  doc.text(legendText, marginX, y, { maxWidth: usableWidth });

  const monthHolidays = monthDays
    .filter((d) => holidayMap.has(d.dateISO))
    .map((d) => `${d.day} ${MONTH_NAMES_TITLE_ID[monthIndex]}: ${holidayMap.get(d.dateISO)?.name ?? ''}`);
  if (monthHolidays.length > 0) {
    y += 4.2;
    doc.setTextColor(...NAVY);
    doc.text(`Hari Libur: ${monthHolidays.join(' · ')}`, marginX, y, {
      maxWidth: usableWidth,
    });
  }

  const fileName = `jadwal-kerja-${sanitizeFilenamePart(MONTH_NAMES_TITLE_ID[monthIndex])}-${year}.pdf`;
  doc.save(fileName);
}

export interface ExportWorkTasksTablePdfParams {
  companyName: string;
  tasks: WorkTask[];
  divisionMap: Map<string, Division>;
  employeeMap: Map<string, Employee>;
  filterSubtitle?: string;
}

export function exportWorkTasksTablePdf({
  companyName,
  tasks,
  divisionMap,
  employeeMap,
  filterSubtitle,
}: ExportWorkTasksTablePdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...BLACK);
  doc.text('TABEL JADWAL PEKERJAAN', pageWidth / 2, 12, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  const subParts = [
    companyName || 'Perusahaan',
    `${tasks.length} pekerjaan`,
    filterSubtitle || '',
    `Dicetak ${formatPrintTimestamp()}`,
  ].filter(Boolean);
  doc.text(subParts.join(' · '), pageWidth / 2, 16.5, { align: 'center' });

  const body: RowInput[] = tasks.map((task, idx) => {
    const div = divisionMap.get(task.divisionId);
    const team = task.assigneeIds
      .map((id) => employeeMap.get(id)?.name ?? '')
      .filter(Boolean)
      .join(', ');
    const customer = [task.customerName, task.customerService].filter(Boolean).join(' · ');
    const titleBlock = [task.category ? `[${task.category}]` : '', task.title]
      .filter(Boolean)
      .join('\n');
    const divText = div ? `${div.code} - ${div.name}` : '-';
    return [
      String(idx + 1),
      formatDisplayDateID(task.date),
      titleBlock,
      customer || '-',
      divText,
      team || '-',
      task.toolsMaterials || '-',
      task.notes || '-',
      task.priority,
      task.status,
    ];
  });

  if (body.length === 0) {
    body.push([
      {
        content: 'Tidak ada data jadwal pekerjaan sesuai filter.',
        colSpan: 10,
        styles: { halign: 'center', textColor: MUTED, cellPadding: 8 },
      },
    ]);
  }

  autoTable(doc, {
    startY: 21,
    head: [[
      'NO',
      'TANGGAL',
      'KATEGORI & PEKERJAAN',
      'PELANGGAN',
      'DIVISI',
      'TIM',
      'TOOL / MATERIAL',
      'CATATAN',
      'PRIORITAS',
      'STATUS',
    ]],
    body,
    margin: { left: marginX, right: marginX, top: 10, bottom: 10 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7,
      cellPadding: 1.8,
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
      textColor: BLACK,
    },
    headStyles: {
      fillColor: NAVY,
      textColor: WHITE,
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center',
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 44 },
      3: { cellWidth: 34 },
      4: { cellWidth: 24 },
      5: { cellWidth: 30 },
      6: { cellWidth: 34 },
      7: { cellWidth: 35 },
      8: { cellWidth: 20, halign: 'center' },
      9: { cellWidth: 28, halign: 'center' },
    },
    didParseCell(hook) {
      if (hook.section !== 'body') return;
      if (hook.column.index === 8) {
        const val = String(hook.cell.raw ?? '');
        if (val === 'Mendesak') {
          hook.cell.styles.fillColor = [254, 226, 226];
          hook.cell.styles.textColor = [153, 27, 27];
          hook.cell.styles.fontStyle = 'bold';
        } else if (val === 'Tinggi') {
          hook.cell.styles.fillColor = [255, 237, 213];
          hook.cell.styles.textColor = [154, 52, 18];
          hook.cell.styles.fontStyle = 'bold';
        }
      }
      if (hook.column.index === 9) {
        const val = String(hook.cell.raw ?? '') as WorkTaskStatus;
        const style = MATRIX_STATUS_RGB[val];
        if (style) {
          hook.cell.styles.fillColor = style.bg;
          hook.cell.styles.textColor = style.fg;
          hook.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const today = new Date().toISOString().slice(0, 10);
  doc.save(`jadwal-pekerjaan-${today}.pdf`);
}

export interface ExportWorkTasksMatrixPdfParams {
  companyName: string;
  year: number;
  monthIndex: number;
  monthDays: DayMeta[];
  tasks: WorkTask[];
  divisionMap: Map<string, Division>;
  employeeMap: Map<string, Employee>;
  holidayMap: Map<string, Holiday>;
}

export function exportWorkTasksMatrixPdf({
  companyName,
  year,
  monthIndex,
  monthDays,
  tasks,
  divisionMap,
  employeeMap,
  holidayMap,
}: ExportWorkTasksMatrixPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...BLACK);
  doc.text(
    `MATRIKS JADWAL PEKERJAAN ${MONTH_NAMES_ID[monthIndex]} ${year}`,
    pageWidth / 2,
    12,
    { align: 'center' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(
    `${companyName || 'Perusahaan'} · ${tasks.length} pekerjaan · Dicetak ${formatPrintTimestamp()}`,
    pageWidth / 2,
    16.5,
    { align: 'center' },
  );

  const headRow1: CellInput[] = [
    { content: 'NO', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
    { content: 'PEKERJAAN', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
    { content: 'DIV', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
    { content: 'TIM', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK } },
  ];
  const headRow2: CellInput[] = [];

  for (const d of monthDays) {
    const isHoliday = holidayMap.has(d.dateISO);
    const fillColor = isHoliday ? NAVY : d.isWeekend ? RED_HEADER : WHITE;
    const textColor = isHoliday || d.isWeekend ? WHITE : BLACK;
    headRow1.push({
      content: d.abbr,
      styles: { halign: 'center', valign: 'middle', fillColor, textColor, fontSize: 6 },
    });
    headRow2.push({
      content: String(d.day),
      styles: { halign: 'center', valign: 'middle', fillColor: WHITE, textColor: BLACK, fontSize: 6.2 },
    });
  }

  const body: RowInput[] = tasks.map((task, idx) => {
    const div = divisionMap.get(task.divisionId);
    const team = task.assigneeIds
      .map((id) => employeeMap.get(id)?.name ?? '')
      .filter(Boolean)
      .join(', ');
    const statusStyle = MATRIX_STATUS_RGB[task.status];
    const desc = [task.title, task.customerName].filter(Boolean).join(' — ');
    const row: CellInput[] = [
      { content: String(idx + 1), styles: { halign: 'center', fillColor: WHITE } },
      { content: desc, styles: { halign: 'left', fillColor: WHITE, fontSize: 6 } },
      { content: div?.code ?? '', styles: { halign: 'center', fillColor: WHITE, fontSize: 5.8 } },
      { content: team || '-', styles: { halign: 'left', fillColor: WHITE, fontSize: 5.8 } },
    ];

    for (const d of monthDays) {
      const isActive = task.date === d.dateISO;
      const isHoliday = holidayMap.has(d.dateISO);
      row.push({
        content: isActive ? statusStyle.code : '',
        styles: {
          halign: 'center',
          fontStyle: isActive ? 'bold' : 'normal',
          fillColor: isActive
            ? statusStyle.bg
            : isHoliday
              ? [225, 234, 248]
              : d.isWeekend
                ? [254, 242, 242]
                : WHITE,
          textColor: isActive ? statusStyle.fg : BLACK,
        },
      });
    }
    return row;
  });

  if (body.length === 0) {
    body.push([
      {
        content: `Belum ada pekerjaan terjadwal pada bulan ${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}.`,
        colSpan: 4 + monthDays.length,
        styles: { halign: 'center', textColor: MUTED, cellPadding: 6 },
      },
    ]);
  }

  const usableWidth = pageWidth - marginX * 2;
  const noW = 7;
  const taskW = 46;
  const divW = 10;
  const teamW = 28;
  const dayW = (usableWidth - noW - taskW - divW - teamW) / monthDays.length;

  const columnStyles: Record<number, { cellWidth: number }> = {
    0: { cellWidth: noW },
    1: { cellWidth: taskW },
    2: { cellWidth: divW },
    3: { cellWidth: teamW },
  };
  for (let i = 0; i < monthDays.length; i++) {
    columnStyles[4 + i] = { cellWidth: dayW };
  }

  autoTable(doc, {
    startY: 20,
    head: [headRow1, headRow2],
    body,
    margin: { left: marginX, right: marginX, top: 10, bottom: 10 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6,
      cellPadding: 0.9,
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
      minCellHeight: 6,
    },
    headStyles: { fontStyle: 'bold', lineColor: [15, 23, 42], lineWidth: 0.25 },
    columnStyles,
  });

  let y = getDocMeta(doc).finalY + 5;
  if (y > doc.internal.pageSize.getHeight() - 14) {
    doc.addPage();
    y = 14;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...BLACK);
  doc.text(
    'Keterangan Status:   B = Belum Mulai   |   J = Berjalan   |   R = Menunggu Review   |   S = Selesai   |   T = Ditunda',
    marginX,
    y,
    { maxWidth: usableWidth },
  );

  const fileName = `matriks-jadwal-pekerjaan-${sanitizeFilenamePart(MONTH_NAMES_TITLE_ID[monthIndex])}-${year}.pdf`;
  doc.save(fileName);
}

export function describeShiftCodeForExport(
  code: ShiftCode,
  settings?: WorkHourSettings,
): string {
  return getShiftDisplayName(code, settings);
}

export function exportPurchaseOrderPdf(params: {
  companyName: string;
  po: PurchaseOrder;
  supplier?: Supplier;
  warehouse?: Warehouse;
}): void {
  const { companyName, po, supplier, warehouse } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Header band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...WHITE);
  doc.text('PURCHASE ORDER', marginX, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(companyName || 'Inventory & Aset', marginX, 19.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(po.poNumber, pageWidth - marginX, 13, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Status: ${po.status.toUpperCase()}`, pageWidth - marginX, 19.5, { align: 'right' });

  // Meta boxes
  let y = 36;
  doc.setTextColor(...BLACK);
  doc.setFontSize(8.5);

  doc.setFont('helvetica', 'bold');
  doc.text('KEPADA SUPPLIER:', marginX, y);
  doc.text('DETAIL PENGIRIMAN:', pageWidth / 2 + 4, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.text(po.supplierName, marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tanggal PO: ${formatDisplayDateID(po.date)}`, pageWidth / 2 + 4, y);
  y += 4.5;

  const supLines = [
    supplier?.contactPerson ? `PIC: ${supplier.contactPerson}` : '',
    supplier?.phone ? `Telp: ${supplier.phone}` : '',
    supplier?.email || '',
    supplier?.address || '',
  ].filter(Boolean);
  const shipLines = [
    po.expectedDate ? `Estimasi Tiba: ${formatDisplayDateID(po.expectedDate)}` : '',
    `Gudang Tujuan: ${warehouse ? `${warehouse.code} - ${warehouse.name}` : 'Default item'}`,
    warehouse?.address ? `Alamat: ${warehouse.address}` : '',
    warehouse?.picName ? `PIC Gudang: ${warehouse.picName}` : '',
  ].filter(Boolean);

  const maxLines = Math.max(supLines.length, shipLines.length, 1);
  for (let i = 0; i < maxLines; i++) {
    if (supLines[i]) doc.text(supLines[i], marginX, y, { maxWidth: 82 });
    if (shipLines[i]) doc.text(shipLines[i], pageWidth / 2 + 4, y, { maxWidth: 82 });
    y += 4.3;
  }

  // Items table
  const body: RowInput[] = po.items.map((line, idx) => [
    String(idx + 1),
    line.itemCode || '-',
    line.itemName,
    `${line.qty} ${line.unit}`,
    formatRupiah(line.unitPrice),
    formatRupiah(line.qty * line.unitPrice),
  ]);

  autoTable(doc, {
    startY: y + 4,
    head: [['NO', 'KODE', 'NAMA BARANG', 'QTY', 'HARGA SATUAN', 'SUBTOTAL']],
    body,
    foot: [[
      { content: 'TOTAL ESTIMASI PO', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: formatRupiah(po.totalAmount), styles: { halign: 'right', fontStyle: 'bold', textColor: NAVY } },
    ]],
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: BLACK,
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: 'bold', halign: 'center' },
    footStyles: { fillColor: SLATE_BG, textColor: BLACK, lineWidth: 0.25 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 70 },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 28, halign: 'right' },
    },
  });

  let fy = getDocMeta(doc).finalY + 8;
  if (po.note) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Catatan:', marginX, fy);
    doc.setFont('helvetica', 'normal');
    doc.text(po.note, marginX, fy + 4.5, { maxWidth: pageWidth - marginX * 2 });
    fy += 14;
  }

  if (fy > 235) {
    doc.addPage();
    fy = 24;
  }

  // Signature area
  doc.setFontSize(8.5);
  doc.setTextColor(...BLACK);
  const col1 = marginX + 28;
  const col2 = pageWidth / 2;
  const col3 = pageWidth - marginX - 28;
  doc.text('Dibuat Oleh,', col1, fy, { align: 'center' });
  doc.text('Disetujui Oleh,', col2, fy, { align: 'center' });
  doc.text('Penerima / Supplier,', col3, fy, { align: 'center' });
  fy += 22;
  doc.line(col1 - 22, fy, col1 + 22, fy);
  doc.line(col2 - 22, fy, col2 + 22, fy);
  doc.line(col3 - 22, fy, col3 + 22, fy);
  fy += 4;
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('Staff Inventory', col1, fy, { align: 'center' });
  doc.text('Manajemen / Pimpinan', col2, fy, { align: 'center' });
  doc.text(po.supplierName, col3, fy, { align: 'center' });

  doc.save(`${sanitizeFilenamePart(po.poNumber)}.pdf`);
}

export function exportStockOpnamePdf(params: {
  companyName: string;
  record: StockOpnameRecord;
}): void {
  const { companyName, record } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...WHITE);
  doc.text('BERITA ACARA STOCK OPNAME', marginX, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(companyName || 'Inventory & Aset', marginX, 18.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(record.opnameNumber, pageWidth - marginX, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(formatDisplayDateID(record.date), pageWidth - marginX, 18.5, { align: 'right' });

  let y = 34;
  doc.setTextColor(...BLACK);
  doc.setFontSize(8.5);
  doc.text(`Lokasi Gudang: ${record.warehouseName}`, marginX, y);
  doc.text(`Petugas Pemeriksa: ${record.conductedBy}`, pageWidth / 2, y);
  y += 5;
  doc.text(`Jumlah Item Diperiksa: ${record.entries.length} item`, marginX, y);
  doc.text(
    `Selisih: ${record.totalDiffItems} item (${formatRupiah(record.totalDiffValue)})`,
    pageWidth / 2,
    y,
  );
  if (record.note) {
    y += 5;
    doc.text(`Catatan: ${record.note}`, marginX, y, { maxWidth: pageWidth - marginX * 2 });
  }

  const body: RowInput[] = record.entries.map((e, idx) => [
    String(idx + 1),
    e.itemCode || '-',
    `${e.itemName} (${e.unit})`,
    String(e.systemStock),
    String(e.physicalStock),
    e.diff > 0 ? `+${e.diff}` : String(e.diff),
    e.diff !== 0 ? formatRupiah(e.diff * e.unitPrice) : '-',
    e.note || '-',
  ]);

  autoTable(doc, {
    startY: y + 6,
    head: [['NO', 'KODE', 'NAMA ITEM', 'SISTEM', 'FISIK', 'SELISIH', 'NILAI SELISIH', 'CATATAN']],
    body,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 46 },
      3: { cellWidth: 14, halign: 'center' },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 16, halign: 'center' },
      6: { cellWidth: 28, halign: 'right' },
      7: { cellWidth: 38 },
    },
    didParseCell(hook) {
      if (hook.section !== 'body' || hook.column.index !== 5) return;
      const val = Number(hook.cell.raw);
      if (val < 0) {
        hook.cell.styles.textColor = [185, 28, 28];
        hook.cell.styles.fontStyle = 'bold';
      } else if (val > 0) {
        hook.cell.styles.textColor = [4, 120, 87];
        hook.cell.styles.fontStyle = 'bold';
      }
    },
  });

  let fy = getDocMeta(doc).finalY + 12;
  if (fy > 240) {
    doc.addPage();
    fy = 24;
  }
  const col1 = marginX + 35;
  const col2 = pageWidth - marginX - 35;
  doc.setFontSize(8.5);
  doc.setTextColor(...BLACK);
  doc.text('Petugas Stock Opname,', col1, fy, { align: 'center' });
  doc.text('Mengetahui / Pimpinan,', col2, fy, { align: 'center' });
  fy += 22;
  doc.line(col1 - 24, fy, col1 + 24, fy);
  doc.line(col2 - 24, fy, col2 + 24, fy);
  fy += 4;
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(record.conductedBy, col1, fy, { align: 'center' });
  doc.text('Kepala Gudang / Admin', col2, fy, { align: 'center' });

  doc.save(`${sanitizeFilenamePart(record.opnameNumber)}.pdf`);
}

export function exportCustomerMonthlySlaPmPdf(params: {
  companyName: string;
  customerName: string;
  monthKey: string; // YYYY-MM or 'all'
  tickets: IncidentTicket[];
  pmRecords: PmBastRecord[];
}): void {
  const { companyName, customerName, monthKey, tickets, pmRecords } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  const targetKey = customerName.trim().toLowerCase();
  const custTickets = tickets.filter(
    (t) =>
      t.customerName.trim().toLowerCase() === targetKey &&
      (monthKey === 'all' || t.reportedAt.startsWith(monthKey)),
  );
  const custPm = pmRecords.filter(
    (p) =>
      p.customerName.trim().toLowerCase() === targetKey &&
      (monthKey === 'all' || p.date.startsWith(monthKey)),
  );

  // Header
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(...WHITE);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN SLA & PREVENTIVE MAINTENANCE', marginX, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const periodLabel =
    monthKey === 'all'
      ? 'Seluruh Periode'
      : (() => {
          const [y, m] = monthKey.split('-').map(Number);
          return `${MONTH_NAMES_TITLE_ID[(m || 1) - 1] ?? ''} ${y}`;
        })();
  doc.text(`${companyName}  |  Periode: ${periodLabel}`, marginX, 19);
  doc.text(`Pelanggan: ${customerName}`, marginX, 24);

  // KPI Calculation
  let totalDowntimeMin = 0;
  let resolvedCount = 0;
  let metSlaCount = 0;
  custTickets.forEach((t) => {
    if (t.resolvedAt && t.reportedAt) {
      const s = new Date(t.reportedAt).getTime();
      const e = new Date(t.resolvedAt).getTime();
      if (Number.isFinite(s) && Number.isFinite(e) && e >= s) {
        const diff = Math.round((e - s) / 60000);
        totalDowntimeMin += diff;
        resolvedCount++;
        if (diff <= t.slaTargetMinutes) metSlaCount++;
      }
    }
  });
  const avgMttr = resolvedCount > 0 ? Math.round(totalDowntimeMin / resolvedCount) : null;
  const slaPct = resolvedCount > 0 ? Math.round((metSlaCount / resolvedCount) * 100) : null;
  const uptimePct = Math.max(0, Math.min(100, ((43200 - totalDowntimeMin) / 43200) * 100)).toFixed(2);
  const fmtDur = (m: number | null) => {
    if (m === null) return '-';
    if (m < 60) return `${m} mnt`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} jam` : `${h}j ${rem}m`;
  };

  // Summary boxes
  const yStart = 35;
  const boxW = (pageWidth - marginX * 2 - 9) / 4;
  const cards = [
    { label: 'TOTAL INSIDEN', value: String(custTickets.length) },
    { label: 'EST. UPTIME (30 HARI)', value: `${uptimePct}%` },
    { label: 'RATA-RATA MTTR', value: fmtDur(avgMttr) },
    { label: 'KEPATUHAN SLA', value: slaPct === null ? '-' : `${slaPct}%` },
  ];
  cards.forEach((c, idx) => {
    const x = marginX + idx * (boxW + 3);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, yStart, boxW, 18, 2, 2, 'FD');
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text(c.label, x + 3.5, yStart + 6);
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(c.value, x + 3.5, yStart + 14);
  });

  // Ticket table
  let currentY = yStart + 26;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  doc.text(`1. Riwayat Insiden & Tiket Gangguan (${custTickets.length})`, marginX, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    margin: { left: marginX, right: marginX },
    head: [['No. Tiket', 'Waktu Lapor', 'Severity', 'Judul Gangguan', 'Status', 'MTTR']],
    body:
      custTickets.length === 0
        ? [['-', '-', '-', 'Tidak ada tiket gangguan pada periode ini.', '-', '-']]
        : custTickets.map((t) => {
            const mttr =
              t.resolvedAt && t.reportedAt
                ? Math.max(
                    0,
                    Math.round(
                      (new Date(t.resolvedAt).getTime() - new Date(t.reportedAt).getTime()) /
                        60000,
                    ),
                  )
                : null;
            return [
              t.ticketNumber,
              t.reportedAt.replace('T', ' ').slice(0, 16),
              t.severity,
              t.title,
              t.status,
              fmtDur(mttr),
            ];
          }),
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5, textColor: BLACK },
    alternateRowStyles: { fillColor: SLATE_BG },
  });

  currentY = getDocMeta(doc).finalY + 10;
  if (currentY > 235) {
    doc.addPage();
    currentY = 20;
  }

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  doc.text(`2. Riwayat Preventive Maintenance & BAST (${custPm.length})`, marginX, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    margin: { left: marginX, right: marginX },
    head: [['No. BAST', 'Tanggal', 'Tipe Aset / Lokasi', 'Ringkasan', 'Status']],
    body:
      custPm.length === 0
        ? [['-', '-', '-', 'Belum ada catatan PM / BAST pada periode ini.', '-']]
        : custPm.map((p) => [
            p.docNumber,
            formatDisplayDateID(p.date),
            `${p.assetType}${p.location ? ` · ${p.location}` : ''}`,
            p.summary || p.templateName,
            p.status,
          ]),
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5, textColor: BLACK },
    alternateRowStyles: { fillColor: SLATE_BG },
  });

  const footerY = doc.internal.pageSize.getHeight() - 10;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(...MUTED);
  doc.text(
    `Dicetak oleh ${companyName} pada ${new Date().toLocaleDateString('id-ID')} · Laporan SLA & PM Pelanggan`,
    marginX,
    footerY,
  );

  doc.save(
    `laporan-sla-pm-${sanitizeFilenamePart(customerName)}-${monthKey}.pdf`,
  );
}

const ATTENDANCE_STATUS_RGB: Record<
  AttendanceStatus,
  { bg: [number, number, number]; fg: [number, number, number] }
> = {
  Hadir: { bg: [236, 253, 245], fg: [4, 120, 87] },
  Terlambat: { bg: [255, 251, 235], fg: [180, 83, 9] },
  Sakit: { bg: [245, 243, 255], fg: [109, 40, 217] },
  Izin: { bg: [240, 253, 250], fg: [15, 118, 110] },
  Cuti: { bg: [255, 247, 237], fg: [194, 65, 12] },
  Alpha: { bg: [255, 241, 242], fg: [190, 18, 60] },
  Libur: { bg: [241, 245, 249], fg: [71, 85, 105] },
};

const ATTENDANCE_MATRIX_RGB: Record<
  AttendanceStatus,
  { bg: [number, number, number]; fg: [number, number, number] }
> = {
  Hadir: { bg: [16, 185, 129], fg: WHITE },
  Terlambat: { bg: [245, 158, 11], fg: WHITE },
  Sakit: { bg: [124, 58, 237], fg: WHITE },
  Izin: { bg: [13, 148, 136], fg: WHITE },
  Cuti: { bg: [234, 88, 12], fg: WHITE },
  Alpha: { bg: [225, 29, 72], fg: WHITE },
  Libur: { bg: [226, 232, 240], fg: [71, 85, 105] },
};

function drawAttendancePdfHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  companyName: string,
  metaRight?: string,
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 21, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...WHITE);
  doc.text(title, marginX, 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(219, 234, 254);
  doc.text(`${companyName || 'NetKerja'}  ·  ${subtitle}`, marginX, 15.5);

  doc.setFontSize(7.5);
  doc.text(
    metaRight || `Dicetak ${formatPrintTimestamp()}`,
    pageWidth - marginX,
    9.5,
    { align: 'right' },
  );
  doc.text(`Dicetak ${formatPrintTimestamp()}`, pageWidth - marginX, 15.5, {
    align: 'right',
  });

  return 26;
}

function drawPdfPageFooters(doc: jsPDF, label: string, marginX = 10): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 10.5, pageWidth - marginX, pageHeight - 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label, marginX, pageHeight - 6.5);
    doc.text(`Halaman ${i} / ${pageCount}`, pageWidth - marginX, pageHeight - 6.5, {
      align: 'right',
    });
  }
}

export interface ExportAttendanceDailyPdfParams {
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

export function exportAttendanceDailyPdf({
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
}: ExportAttendanceDailyPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const dayNum = Number(dateISO.split('-')[2]) || 1;
  const shiftBadges = resolveAllShiftBadges(workHourSettings);

  const subtitle = [
    `Tanggal: ${formatDisplayDateID(dateISO)}`,
    `Divisi: ${divisionLabel}`,
    holidayName ? `Libur: ${holidayName}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');

  let cursorY = drawAttendancePdfHeader(
    doc,
    'REKAP ABSENSI HARIAN',
    subtitle,
    companyName,
    `Toleransi Telat: ${lateTolerance} menit`,
  );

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

  const kpis: Array<{ label: string; value: number; color: [number, number, number] }> = [
    { label: 'Total', value: employees.length, color: NAVY },
    { label: 'Hadir', value: counts.Hadir, color: [4, 120, 87] },
    { label: 'Terlambat', value: counts.Terlambat, color: [180, 83, 9] },
    { label: 'Sakit', value: counts.Sakit, color: [109, 40, 217] },
    { label: 'Izin', value: counts.Izin, color: [15, 118, 110] },
    { label: 'Cuti', value: counts.Cuti, color: [194, 65, 12] },
    { label: 'Alpha', value: counts.Alpha, color: [190, 18, 60] },
    { label: 'Libur', value: counts.Libur, color: [71, 85, 105] },
    { label: 'Belum', value: counts.Belum, color: MUTED },
  ];
  const gap = 2;
  const cardW = (pageWidth - marginX * 2 - gap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (cardW + gap);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, cardW, 12, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(kpi.label.toUpperCase(), x + cardW / 2, cursorY + 4.3, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...kpi.color);
    doc.text(String(kpi.value), x + cardW / 2, cursorY + 9.6, { align: 'center' });
  });
  cursorY += 16;

  const body: RowInput[] =
    employees.length === 0
      ? [[{ content: 'Tidak ada data karyawan sesuai filter.', colSpan: 12, styles: { halign: 'center', textColor: MUTED } }]]
      : employees.map((emp, idx) => {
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
            hasPhoto && hasGps
              ? 'Foto+GPS'
              : hasPhoto
                ? 'Foto'
                : hasGps
                  ? 'GPS'
                  : '-';
          const statusStyle = rec ? ATTENDANCE_STATUS_RGB[rec.status] : null;

          return [
            { content: String(idx + 1), styles: { halign: 'center' } },
            emp.nik || '-',
            emp.name,
            divisionMap.get(emp.divisionId)?.name ?? '-',
            { content: shiftText, styles: { halign: 'center' } },
            {
              content: rec ? rec.status : 'Belum',
              styles: {
                halign: 'center',
                fontStyle: rec ? 'bold' : 'normal',
                fillColor: statusStyle ? statusStyle.bg : undefined,
                textColor: statusStyle ? statusStyle.fg : MUTED,
              },
            },
            { content: rec?.checkIn || '-', styles: { halign: 'center', font: 'courier' } },
            { content: rec?.checkOut || '-', styles: { halign: 'center', font: 'courier' } },
            { content: workMin > 0 ? formatDurationShort(workMin) : '-', styles: { halign: 'center' } },
            {
              content: lateMin > 0 ? `+${lateMin} mnt` : '-',
              styles: {
                halign: 'center',
                textColor: lateMin > 0 ? [180, 83, 9] : MUTED,
                fontStyle: lateMin > 0 ? 'bold' : 'normal',
              },
            },
            { content: proofText, styles: { halign: 'center' } },
            rec?.note || '-',
          ];
        });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [
      [
        'No',
        'NIK',
        'Nama Karyawan',
        'Divisi',
        'Jadwal',
        'Status',
        'Masuk',
        'Pulang',
        'Durasi',
        'Telat',
        'Bukti',
        'Catatan',
      ],
    ],
    body,
    theme: 'grid',
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: WHITE,
      fontSize: 7.2,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.3,
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 20 },
      2: { cellWidth: 42 },
      3: { cellWidth: 32 },
      4: { cellWidth: 20 },
      5: { cellWidth: 21 },
      6: { cellWidth: 16 },
      7: { cellWidth: 16 },
      8: { cellWidth: 16 },
      9: { cellWidth: 17 },
      10: { cellWidth: 18 },
      11: { cellWidth: 'auto' },
    },
  });

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Rekap Absensi Harian (${formatDisplayDateID(dateISO)})`,
    marginX,
  );
  doc.save(`rekap-absensi-harian-${dateISO}.pdf`);
}

export interface AttendanceMonthlyRecapRow {
  emp: Employee;
  counts: Record<AttendanceStatus, number>;
  totalWorkMinutes: number;
  totalLateMinutes: number;
  pct: number | null;
}

export interface ExportAttendanceMonthlyRecapPdfParams {
  companyName: string;
  year: number;
  monthIndex: number;
  divisionLabel: string;
  lateTolerance: number;
  divisionMap: Map<string, Division>;
  rows: AttendanceMonthlyRecapRow[];
}

export function exportAttendanceMonthlyRecapPdf({
  companyName,
  year,
  monthIndex,
  divisionLabel,
  lateTolerance,
  divisionMap,
  rows,
}: ExportAttendanceMonthlyRecapPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const monthLabel = `${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}`;
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const startY = drawAttendancePdfHeader(
    doc,
    `REKAP ABSENSI BULANAN — ${monthLabel.toUpperCase()}`,
    `Divisi: ${divisionLabel}  ·  ${rows.length} karyawan`,
    companyName,
    `Toleransi Telat: ${lateTolerance} menit`,
  );

  const totals = {
    Hadir: 0,
    Terlambat: 0,
    Sakit: 0,
    Izin: 0,
    Cuti: 0,
    Alpha: 0,
    Libur: 0,
    workMin: 0,
    lateMin: 0,
  };

  const body: RowInput[] =
    rows.length === 0
      ? [[{ content: 'Tidak ada data absensi pada periode ini.', colSpan: 14, styles: { halign: 'center', textColor: MUTED } }]]
      : rows.map(({ emp, counts, totalWorkMinutes, totalLateMinutes, pct }, idx) => {
          totals.Hadir += counts.Hadir;
          totals.Terlambat += counts.Terlambat;
          totals.Sakit += counts.Sakit;
          totals.Izin += counts.Izin;
          totals.Cuti += counts.Cuti;
          totals.Alpha += counts.Alpha;
          totals.Libur += counts.Libur;
          totals.workMin += totalWorkMinutes;
          totals.lateMin += totalLateMinutes;

          return [
            { content: String(idx + 1), styles: { halign: 'center' } },
            emp.nik || '-',
            emp.name,
            divisionMap.get(emp.divisionId)?.name ?? '-',
            { content: String(counts.Hadir), styles: { halign: 'center', fontStyle: counts.Hadir > 0 ? 'bold' : 'normal', textColor: counts.Hadir > 0 ? [4, 120, 87] : MUTED } },
            { content: String(counts.Terlambat), styles: { halign: 'center', textColor: counts.Terlambat > 0 ? [180, 83, 9] : MUTED } },
            { content: String(counts.Sakit), styles: { halign: 'center', textColor: counts.Sakit > 0 ? [109, 40, 217] : MUTED } },
            { content: String(counts.Izin), styles: { halign: 'center', textColor: counts.Izin > 0 ? [15, 118, 110] : MUTED } },
            { content: String(counts.Cuti), styles: { halign: 'center', textColor: counts.Cuti > 0 ? [194, 65, 12] : MUTED } },
            { content: String(counts.Alpha), styles: { halign: 'center', fontStyle: counts.Alpha > 0 ? 'bold' : 'normal', textColor: counts.Alpha > 0 ? [190, 18, 60] : MUTED } },
            { content: String(counts.Libur), styles: { halign: 'center', textColor: [71, 85, 105] } },
            { content: formatDurationShort(totalWorkMinutes), styles: { halign: 'right' } },
            { content: totalLateMinutes > 0 ? `${totalLateMinutes} mnt` : '-', styles: { halign: 'right', textColor: totalLateMinutes > 0 ? [180, 83, 9] : MUTED } },
            {
              content: pct === null ? '-' : `${pct}%`,
              styles: {
                halign: 'right',
                fontStyle: 'bold',
                textColor: pct === null ? MUTED : pct >= 90 ? [4, 120, 87] : pct >= 75 ? [180, 83, 9] : [190, 18, 60],
              },
            },
          ];
        });

  const totalLogged = totals.Hadir + totals.Terlambat + totals.Alpha;
  const avgPct =
    totalLogged > 0
      ? `${Math.round(((totals.Hadir + totals.Terlambat) / totalLogged) * 100)}%`
      : '-';

  autoTable(doc, {
    startY,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [
      [
        'No',
        'NIK',
        'Nama Karyawan',
        'Divisi',
        'Hadir',
        'Telat',
        'Sakit',
        'Izin',
        'Cuti',
        'Alpha',
        'Libur',
        'Total Jam',
        'Total Telat',
        '% Hadir',
      ],
    ],
    body,
    foot:
      rows.length > 0
        ? [
            [
              { content: 'TOTAL', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: String(totals.Hadir), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Terlambat), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Sakit), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Izin), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Cuti), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Alpha), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Libur), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: formatDurationShort(totals.workMin), styles: { halign: 'right', fontStyle: 'bold' } },
              { content: totals.lateMin > 0 ? `${totals.lateMin} mnt` : '-', styles: { halign: 'right', fontStyle: 'bold' } },
              { content: avgPct, styles: { halign: 'right', fontStyle: 'bold' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 7.6,
      cellPadding: 2.3,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: WHITE,
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: NAVY,
      fontSize: 7.6,
      lineColor: [203, 213, 225],
      lineWidth: 0.3,
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 24 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 42 },
      4: { cellWidth: 14 },
      5: { cellWidth: 14 },
      6: { cellWidth: 14 },
      7: { cellWidth: 14 },
      8: { cellWidth: 14 },
      9: { cellWidth: 14 },
      10: { cellWidth: 14 },
      11: { cellWidth: 22 },
      12: { cellWidth: 22 },
      13: { cellWidth: 18 },
    },
  });

  const afterY = getDocMeta(doc).finalY + 5;
  if (afterY < doc.internal.pageSize.getHeight() - 16) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(
      'Catatan: Persentase kehadiran dihitung dari (Hadir + Terlambat) ÷ (Hadir + Terlambat + Alpha).',
      marginX,
      afterY,
    );
  }

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Rekap Absensi Bulanan (${monthLabel})`,
    marginX,
  );
  doc.save(`rekap-absensi-bulanan-${monthKey}.pdf`);
}

export interface ExportAttendanceMatrixPdfParams {
  companyName: string;
  year: number;
  monthIndex: number;
  monthDays: DayMeta[];
  divisionLabel: string;
  attendance: AttendanceMap;
  holidayMap: Map<string, string>;
  rows: AttendanceMonthlyRecapRow[];
}

export function exportAttendanceMatrixPdf({
  companyName,
  year,
  monthIndex,
  monthDays,
  divisionLabel,
  attendance,
  holidayMap,
  rows,
}: ExportAttendanceMatrixPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 8;
  const pageWidth = doc.internal.pageSize.getWidth();
  const monthLabel = `${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}`;
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const startY = drawAttendancePdfHeader(
    doc,
    `MATRIKS ABSENSI — ${monthLabel.toUpperCase()}`,
    `Divisi: ${divisionLabel}  ·  ${rows.length} karyawan`,
    companyName,
    `${monthDays.length} hari`,
  );

  const headRow: CellInput[] = [
    { content: 'No', styles: { halign: 'center' } },
    { content: 'Nama', styles: { halign: 'left' } },
    ...monthDays.map((d) => {
      const isOff = d.isWeekend || holidayMap.has(d.dateISO);
      return {
        content: String(d.day),
        styles: {
          halign: 'center' as const,
          fillColor: isOff ? RED_HEADER : NAVY,
          textColor: WHITE,
          cellPadding: { top: 2, right: 0.4, bottom: 2, left: 0.4 },
        },
      };
    }),
    'H',
    'T',
    'S',
    'I',
    'C',
    'A',
    'L',
    '%',
  ];

  const body: RowInput[] =
    rows.length === 0
      ? [[{ content: 'Tidak ada data karyawan sesuai filter.', colSpan: monthDays.length + 10, styles: { halign: 'center', textColor: MUTED } }]]
      : rows.map(({ emp, counts, pct }, idx) => {
          const dayCells: CellInput[] = monthDays.map((d) => {
            const rec = attendance[d.dateISO]?.[emp.id];
            if (!rec) {
              const isOff = d.isWeekend || holidayMap.has(d.dateISO);
              return {
                content: '',
                styles: {
                  halign: 'center' as const,
                  fillColor: isOff ? ([254, 242, 242] as [number, number, number]) : WHITE,
                },
              };
            }
            const tone = ATTENDANCE_MATRIX_RGB[rec.status];
            return {
              content: ATTENDANCE_SHORT_CODE[rec.status],
              styles: {
                halign: 'center' as const,
                fontStyle: 'bold' as const,
                fillColor: tone.bg,
                textColor: tone.fg,
              },
            };
          });
          return [
            { content: String(idx + 1), styles: { halign: 'center' } },
            emp.name,
            ...dayCells,
            { content: String(counts.Hadir), styles: { halign: 'center' } },
            { content: String(counts.Terlambat), styles: { halign: 'center' } },
            { content: String(counts.Sakit), styles: { halign: 'center' } },
            { content: String(counts.Izin), styles: { halign: 'center' } },
            { content: String(counts.Cuti), styles: { halign: 'center' } },
            { content: String(counts.Alpha), styles: { halign: 'center' } },
            { content: String(counts.Libur), styles: { halign: 'center' } },
            { content: pct === null ? '-' : `${pct}%`, styles: { halign: 'right', fontStyle: 'bold' } },
          ];
        });

  const fixedCols = 7 + 36 + 7 * 5.8 + 9;
  const dayColW = Math.max(4.6, (pageWidth - marginX * 2 - fixedCols) / monthDays.length);
  const columnStyles: Record<number, { cellWidth: number }> = {
    0: { cellWidth: 7 },
    1: { cellWidth: 36 },
  };
  monthDays.forEach((_, i) => {
    columnStyles[i + 2] = { cellWidth: dayColW };
  });
  for (let i = 0; i < 7; i += 1) {
    columnStyles[monthDays.length + 2 + i] = { cellWidth: 5.8 };
  }
  columnStyles[monthDays.length + 9] = { cellWidth: 9 };

  autoTable(doc, {
    startY,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [headRow],
    body,
    theme: 'grid',
    styles: {
      fontSize: 6.2,
      cellPadding: { top: 1.5, right: 0.4, bottom: 1.5, left: 0.4 },
      lineColor: [226, 232, 240],
      lineWidth: 0.18,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: WHITE,
      fontSize: 6.2,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles,
  });

  const legendY = getDocMeta(doc).finalY + 5;
  if (legendY < doc.internal.pageSize.getHeight() - 15) {
    const items: Array<{ label: string; status: AttendanceStatus }> = [
      { label: 'H = Hadir', status: 'Hadir' },
      { label: 'T = Terlambat', status: 'Terlambat' },
      { label: 'S = Sakit', status: 'Sakit' },
      { label: 'I = Izin', status: 'Izin' },
      { label: 'C = Cuti', status: 'Cuti' },
      { label: 'A = Alpha', status: 'Alpha' },
      { label: 'L = Libur', status: 'Libur' },
    ];
    let lx = marginX;
    items.forEach((it) => {
      const tone = ATTENDANCE_MATRIX_RGB[it.status];
      doc.setFillColor(...tone.bg);
      doc.rect(lx, legendY - 2.6, 3.2, 3.2, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...BLACK);
      doc.text(it.label, lx + 4.3, legendY);
      lx += 24;
    });
  }

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Matriks Absensi (${monthLabel})`,
    marginX,
  );
  doc.save(`matriks-absensi-${monthKey}.pdf`);
}


