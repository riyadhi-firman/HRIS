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
  totalDaysInMonth?: number;
  holidayCount?: number;
  actorName?: string;
}

export function exportAttendanceMonthlyRecapPdf({
  companyName,
  year,
  monthIndex,
  divisionLabel,
  lateTolerance,
  divisionMap,
  rows,
  totalDaysInMonth,
  holidayCount,
  actorName,
}: ExportAttendanceMonthlyRecapPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const usableWidth = pageWidth - marginX * 2;
  const monthLabel = `${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}`;
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const subtitleParts = [
    `Divisi: ${divisionLabel}`,
    `${rows.length} karyawan`,
    totalDaysInMonth ? `${totalDaysInMonth} hari` : '',
    typeof holidayCount === 'number' && holidayCount > 0 ? `${holidayCount} libur nasional` : '',
  ].filter(Boolean);

  let cursorY = drawAttendancePdfHeader(
    doc,
    `REKAPITULASI ABSENSI BULANAN — ${monthLabel.toUpperCase()}`,
    subtitleParts.join('  ·  '),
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

  type DivisionAgg = {
    name: string;
    employees: number;
    Hadir: number;
    Terlambat: number;
    Sakit: number;
    Izin: number;
    Cuti: number;
    Alpha: number;
    Libur: number;
    workMin: number;
    lateMin: number;
  };
  const divisionAggMap = new Map<string, DivisionAgg>();

  const formatWorkDurationPdf = (mins: number): string =>
    mins > 0 ? formatDurationShort(mins) : '-';

  const body: RowInput[] =
    rows.length === 0
      ? [
          [
            {
              content: 'Tidak ada data absensi pada periode ini.',
              colSpan: 14,
              styles: { halign: 'center', textColor: MUTED, cellPadding: 8 },
            },
          ],
        ]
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

          const divName = divisionMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi';
          const divKey = emp.divisionId || '__none__';
          const agg = divisionAggMap.get(divKey) ?? {
            name: divName,
            employees: 0,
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
          agg.employees += 1;
          agg.Hadir += counts.Hadir;
          agg.Terlambat += counts.Terlambat;
          agg.Sakit += counts.Sakit;
          agg.Izin += counts.Izin;
          agg.Cuti += counts.Cuti;
          agg.Alpha += counts.Alpha;
          agg.Libur += counts.Libur;
          agg.workMin += totalWorkMinutes;
          agg.lateMin += totalLateMinutes;
          divisionAggMap.set(divKey, agg);

          const pctBg: [number, number, number] | undefined =
            pct === null
              ? undefined
              : pct >= 90
                ? [236, 253, 245]
                : pct >= 75
                  ? [255, 251, 235]
                  : [255, 241, 242];
          const pctFg: [number, number, number] =
            pct === null
              ? MUTED
              : pct >= 90
                ? [4, 120, 87]
                : pct >= 75
                  ? [180, 83, 9]
                  : [190, 18, 60];

          return [
            { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
            { content: emp.nik || '-', styles: { font: 'courier', fontSize: 7 } },
            { content: emp.name, styles: { fontStyle: 'bold' } },
            divName,
            {
              content: String(counts.Hadir),
              styles: {
                halign: 'center',
                fontStyle: counts.Hadir > 0 ? 'bold' : 'normal',
                textColor: counts.Hadir > 0 ? [4, 120, 87] : MUTED,
              },
            },
            {
              content: String(counts.Terlambat),
              styles: {
                halign: 'center',
                fontStyle: counts.Terlambat > 0 ? 'bold' : 'normal',
                textColor: counts.Terlambat > 0 ? [180, 83, 9] : MUTED,
              },
            },
            {
              content: String(counts.Sakit),
              styles: {
                halign: 'center',
                textColor: counts.Sakit > 0 ? [109, 40, 217] : MUTED,
              },
            },
            {
              content: String(counts.Izin),
              styles: {
                halign: 'center',
                textColor: counts.Izin > 0 ? [15, 118, 110] : MUTED,
              },
            },
            {
              content: String(counts.Cuti),
              styles: {
                halign: 'center',
                textColor: counts.Cuti > 0 ? [194, 65, 12] : MUTED,
              },
            },
            {
              content: String(counts.Alpha),
              styles: {
                halign: 'center',
                fontStyle: counts.Alpha > 0 ? 'bold' : 'normal',
                fillColor: counts.Alpha > 0 ? [255, 241, 242] : undefined,
                textColor: counts.Alpha > 0 ? [190, 18, 60] : MUTED,
              },
            },
            {
              content: String(counts.Libur),
              styles: { halign: 'center', textColor: [71, 85, 105] },
            },
            { content: formatWorkDurationPdf(totalWorkMinutes), styles: { halign: 'right' } },
            {
              content: totalLateMinutes > 0 ? `${totalLateMinutes} mnt` : '-',
              styles: {
                halign: 'right',
                fontStyle: totalLateMinutes > 0 ? 'bold' : 'normal',
                textColor: totalLateMinutes > 0 ? [180, 83, 9] : MUTED,
              },
            },
            {
              content: pct === null ? '-' : `${pct}%`,
              styles: {
                halign: 'right',
                fontStyle: 'bold',
                fillColor: pctBg,
                textColor: pctFg,
              },
            },
          ];
        });

  const totalLogged = totals.Hadir + totals.Terlambat + totals.Alpha;
  const avgPctValue =
    totalLogged > 0 ? Math.round(((totals.Hadir + totals.Terlambat) / totalLogged) * 100) : null;
  const avgPct = avgPctValue === null ? '-' : `${avgPctValue}%`;

  // KPI summary cards strip
  const kpis: Array<{ label: string; value: string; color: [number, number, number] }> = [
    { label: 'Karyawan', value: String(rows.length), color: NAVY },
    { label: 'Total Hadir', value: String(totals.Hadir), color: [4, 120, 87] },
    { label: 'Terlambat', value: String(totals.Terlambat), color: [180, 83, 9] },
    { label: 'Sakit / Izin', value: `${totals.Sakit} / ${totals.Izin}`, color: [109, 40, 217] },
    { label: 'Cuti', value: String(totals.Cuti), color: [194, 65, 12] },
    { label: 'Alpha', value: String(totals.Alpha), color: [190, 18, 60] },
    { label: 'Total Jam Kerja', value: formatWorkDurationPdf(totals.workMin), color: NAVY },
    {
      label: 'Total Telat',
      value: totals.lateMin > 0 ? `${totals.lateMin} mnt` : '-',
      color: totals.lateMin > 0 ? [180, 83, 9] : MUTED,
    },
    {
      label: 'Rata-rata % Hadir',
      value: avgPct,
      color:
        avgPctValue === null
          ? MUTED
          : avgPctValue >= 90
            ? [4, 120, 87]
            : avgPctValue >= 75
              ? [180, 83, 9]
              : [190, 18, 60],
    },
  ];
  const gap = 2;
  const cardW = (usableWidth - gap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (cardW + gap);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, cardW, 12.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text(kpi.label.toUpperCase(), x + cardW / 2, cursorY + 4.3, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, x + cardW / 2, cursorY + 9.9, { align: 'center' });
  });
  cursorY += 16.5;

  // Main monthly recapitulation table
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 12, bottom: 15 },
    showHead: 'everyPage',
    showFoot: 'lastPage',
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
              { content: 'TOTAL KESELURUHAN', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: String(totals.Hadir), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Terlambat), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Sakit), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Izin), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.Cuti), styles: { halign: 'center', fontStyle: 'bold' } },
              {
                content: String(totals.Alpha),
                styles: {
                  halign: 'center',
                  fontStyle: 'bold',
                  textColor: totals.Alpha > 0 ? [190, 18, 60] : NAVY,
                },
              },
              { content: String(totals.Libur), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: formatWorkDurationPdf(totals.workMin), styles: { halign: 'right', fontStyle: 'bold' } },
              {
                content: totals.lateMin > 0 ? `${totals.lateMin} mnt` : '-',
                styles: { halign: 'right', fontStyle: 'bold' },
              },
              { content: avgPct, styles: { halign: 'right', fontStyle: 'bold' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2.1,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: WHITE,
      fontSize: 7.3,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.4,
      lineColor: [15, 42, 80],
      lineWidth: 0.25,
    },
    footStyles: {
      fillColor: [239, 246, 255],
      textColor: NAVY,
      fontSize: 7.5,
      lineColor: [191, 219, 254],
      lineWidth: 0.3,
      cellPadding: 2.3,
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 22 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 38 },
      4: { cellWidth: 13 },
      5: { cellWidth: 13 },
      6: { cellWidth: 12.5 },
      7: { cellWidth: 12.5 },
      8: { cellWidth: 12.5 },
      9: { cellWidth: 12.5 },
      10: { cellWidth: 12.5 },
      11: { cellWidth: 21 },
      12: { cellWidth: 20 },
      13: { cellWidth: 17 },
    },
  });

  let afterY = getDocMeta(doc).finalY + 6;

  // Compact Division Recap Table when more than one division is represented
  const divisionAggList = Array.from(divisionAggMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'id'),
  );
  if (divisionAggList.length > 1) {
    const estHeight = 14 + divisionAggList.length * 6.5;
    if (afterY + estHeight > pageHeight - 18) {
      doc.addPage();
      afterY = 14;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text('Ringkasan per Divisi', marginX, afterY);

    const divBody: RowInput[] = divisionAggList.map((d, i) => {
      const logged = d.Hadir + d.Terlambat + d.Alpha;
      const dPct = logged > 0 ? Math.round(((d.Hadir + d.Terlambat) / logged) * 100) : null;
      return [
        { content: String(i + 1), styles: { halign: 'center', textColor: MUTED } },
        { content: d.name, styles: { fontStyle: 'bold' } },
        { content: String(d.employees), styles: { halign: 'center' } },
        { content: String(d.Hadir), styles: { halign: 'center', textColor: d.Hadir > 0 ? [4, 120, 87] : MUTED } },
        { content: String(d.Terlambat), styles: { halign: 'center', textColor: d.Terlambat > 0 ? [180, 83, 9] : MUTED } },
        { content: String(d.Sakit), styles: { halign: 'center', textColor: d.Sakit > 0 ? [109, 40, 217] : MUTED } },
        { content: String(d.Izin), styles: { halign: 'center', textColor: d.Izin > 0 ? [15, 118, 110] : MUTED } },
        { content: String(d.Cuti), styles: { halign: 'center', textColor: d.Cuti > 0 ? [194, 65, 12] : MUTED } },
        { content: String(d.Alpha), styles: { halign: 'center', fontStyle: d.Alpha > 0 ? 'bold' : 'normal', textColor: d.Alpha > 0 ? [190, 18, 60] : MUTED } },
        { content: String(d.Libur), styles: { halign: 'center', textColor: [71, 85, 105] } },
        { content: formatWorkDurationPdf(d.workMin), styles: { halign: 'right' } },
        { content: d.lateMin > 0 ? `${d.lateMin} mnt` : '-', styles: { halign: 'right', textColor: d.lateMin > 0 ? [180, 83, 9] : MUTED } },
        {
          content: dPct === null ? '-' : `${dPct}%`,
          styles: {
            halign: 'right',
            fontStyle: 'bold',
            textColor: dPct === null ? MUTED : dPct >= 90 ? [4, 120, 87] : dPct >= 75 ? [180, 83, 9] : [190, 18, 60],
          },
        },
      ];
    });

    autoTable(doc, {
      startY: afterY + 2.5,
      margin: { left: marginX, right: marginX, bottom: 15 },
      head: [
        [
          'No',
          'Nama Divisi',
          'Jml',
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
      body: divBody,
      theme: 'grid',
      styles: {
        fontSize: 7.2,
        cellPadding: 1.8,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        textColor: BLACK,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: WHITE,
        fontSize: 7,
        fontStyle: 'bold',
        halign: 'center',
      },
      alternateRowStyles: { fillColor: [250, 251, 253] },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 14 },
        3: { cellWidth: 14 },
        4: { cellWidth: 14 },
        5: { cellWidth: 14 },
        6: { cellWidth: 14 },
        7: { cellWidth: 14 },
        8: { cellWidth: 14 },
        9: { cellWidth: 14 },
        10: { cellWidth: 22 },
        11: { cellWidth: 22 },
        12: { cellWidth: 18 },
      },
    });

    afterY = getDocMeta(doc).finalY + 5;
  }

  // Note line
  if (afterY + 6 > pageHeight - 14) {
    doc.addPage();
    afterY = 14;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.8);
  doc.setTextColor(...MUTED);
  doc.text(
    'Catatan: Persentase kehadiran = (Hadir + Terlambat) ÷ (Hadir + Terlambat + Alpha). Durasi kerja dan keterlambatan dihitung dari log absensi harian berdasarkan toleransi yang berlaku.',
    marginX,
    afterY,
    { maxWidth: usableWidth },
  );
  afterY += 8;

  // Print-ready signature block
  if (rows.length > 0) {
    if (afterY + 28 > pageHeight - 13) {
      doc.addPage();
      afterY = 16;
    }
    const sigCols = [
      { label: 'Dibuat Oleh,', name: actorName || 'Admin / HRD', role: 'HRD & Personalia', x: marginX + 42 },
      { label: 'Diperiksa Oleh,', name: '_______________________', role: 'Manajer Operasional', x: pageWidth / 2 },
      { label: 'Mengetahui,', name: '_______________________', role: companyName || 'Pimpinan Perusahaan', x: pageWidth - marginX - 42 },
    ];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...BLACK);
    sigCols.forEach((col) => {
      doc.text(col.label, col.x, afterY, { align: 'center' });
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.25);
      doc.line(col.x - 24, afterY + 17, col.x + 24, afterY + 17);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...BLACK);
      doc.text(col.name, col.x, afterY + 21, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.7);
      doc.setTextColor(...MUTED);
      doc.text(col.role, col.x, afterY + 24.5, { align: 'center' });
    });
  }

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Rekapitulasi Absensi Bulanan (${monthLabel})`,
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

export interface ExecutiveDivisionSummaryRow {
  divisionName: string;
  activeEmployees: number;
  hadir14d: number;
  terlambat14d: number;
  alpha14d: number;
  lateMinutes14d: number;
  approvedOvertimeHours: number;
  activeTasks: number;
}

export interface ExecutiveTaskRow {
  date: string;
  category?: string;
  title: string;
  customerName?: string;
  teamNames: string;
  toolsText?: string;
  status: WorkTaskStatus;
}

export interface ExecutiveStockAlertRow {
  code?: string;
  name: string;
  type: string;
  stock: number;
  minStock: number;
  unit: string;
  statusLabel: 'Habis' | 'Menipis';
}

export interface ExecutiveLeaveRow {
  employeeName: string;
  divisionName: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
}

export interface ExecutiveConflictRow {
  date: string;
  employeeName: string;
  taskTitle: string;
  reasons: string;
}

export interface ExecutiveOverdueLoanRow {
  itemName: string;
  qty: number;
  unit: string;
  borrowerName: string;
  dueDate: string;
}

export interface ExportExecutiveDashboardPdfParams {
  companyName: string;
  actorName?: string;
  todayISO: string;
  tomorrowISO: string;
  activeEmployeeCount: number;
  totalDivisions: number;
  totalTasks: number;
  taskStatusCounts: Array<{ label: string; count: number; color: [number, number, number] }>;
  opsAlerts: {
    openTickets: number;
    criticalTickets: number;
    expiringContracts: number;
    expiringCerts: number;
    toolServiceDue: number;
  };
  divisionSummaries: ExecutiveDivisionSummaryRow[];
  overdueTasks: ExecutiveTaskRow[];
  todayTasks: ExecutiveTaskRow[];
  tomorrowTasks: ExecutiveTaskRow[];
  alertTools: ExecutiveStockAlertRow[];
  pendingLeaves: ExecutiveLeaveRow[];
  conflicts: ExecutiveConflictRow[];
  overdueLoans: ExecutiveOverdueLoanRow[];
  attendanceAnchorLabel: string;
}

export function exportExecutiveDashboardPdf({
  companyName,
  actorName,
  todayISO,
  tomorrowISO,
  activeEmployeeCount,
  totalDivisions,
  totalTasks,
  taskStatusCounts,
  opsAlerts,
  divisionSummaries,
  overdueTasks,
  todayTasks,
  tomorrowTasks,
  alertTools,
  pendingLeaves,
  conflicts,
  overdueLoans,
  attendanceAnchorLabel,
}: ExportExecutiveDashboardPdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const usableWidth = pageWidth - marginX * 2;

  let cursorY = drawAttendancePdfHeader(
    doc,
    'RINGKASAN EKSEKUTIF DASHBOARD',
    `Tanggal: ${formatDisplayDateID(todayISO)}  ·  ${activeEmployeeCount} karyawan aktif  ·  ${totalDivisions} divisi  ·  ${totalTasks} total SPK/tugas`,
    companyName,
    `Periode: ${formatDisplayDateID(todayISO)}`,
  );

  const ensureSpace = (neededMm: number): void => {
    if (cursorY + neededMm > pageHeight - 15) {
      doc.addPage();
      cursorY = 13;
    }
  };

  const drawSectionHeading = (numLabel: string, title: string, rightMeta?: string): void => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...NAVY);
    doc.text(`${numLabel}. ${title}`, marginX, cursorY);
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(rightMeta, pageWidth - marginX, cursorY, { align: 'right' });
    }
    cursorY += 2.2;
  };

  // KPI strip
  const kpis: Array<{
    label: string;
    value: string;
    sub: string;
    color: [number, number, number];
    border: [number, number, number];
  }> = [
    {
      label: 'Karyawan Aktif',
      value: String(activeEmployeeCount),
      sub: `${totalDivisions} divisi`,
      color: NAVY,
      border: [203, 213, 225],
    },
    {
      label: 'SPK Terlambat',
      value: String(overdueTasks.length),
      sub: 'Lewat batas jadwal',
      color: overdueTasks.length > 0 ? [190, 18, 60] : [4, 120, 87],
      border: overdueTasks.length > 0 ? [253, 164, 175] : [203, 213, 225],
    },
    {
      label: 'Tugas Hari Ini',
      value: String(todayTasks.length),
      sub: formatDisplayDateID(todayISO),
      color: [29, 78, 216],
      border: [191, 219, 254],
    },
    {
      label: 'Tugas Besok',
      value: String(tomorrowTasks.length),
      sub: formatDisplayDateID(tomorrowISO),
      color: [51, 65, 85],
      border: [203, 213, 225],
    },
    {
      label: 'Tiket Terbuka',
      value: String(opsAlerts.openTickets),
      sub: opsAlerts.criticalTickets > 0 ? `${opsAlerts.criticalTickets} P1/P2 kritis` : 'Pantau SLA',
      color: opsAlerts.openTickets > 0 ? [190, 18, 60] : [4, 120, 87],
      border: opsAlerts.openTickets > 0 ? [253, 164, 175] : [203, 213, 225],
    },
    {
      label: 'Stok Perlu Dicek',
      value: String(alertTools.length),
      sub: 'Menipis / habis',
      color: alertTools.length > 0 ? [180, 83, 9] : [4, 120, 87],
      border: alertTools.length > 0 ? [252, 211, 77] : [203, 213, 225],
    },
    {
      label: 'Cuti Menunggu',
      value: String(pendingLeaves.length),
      sub: 'Perlu persetujuan',
      color: pendingLeaves.length > 0 ? [67, 56, 202] : [4, 120, 87],
      border: pendingLeaves.length > 0 ? [199, 210, 254] : [203, 213, 225],
    },
  ];
  const kpiGap = 2.2;
  const kpiW = (usableWidth - kpiGap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((k, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(...k.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cursorY, kpiW, 15.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.7);
    doc.setTextColor(...MUTED);
    doc.text(k.label.toUpperCase(), x + 3, cursorY + 4.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 3, cursorY + 10.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.6);
    doc.setTextColor(...MUTED);
    doc.text(k.sub, x + 3, cursorY + 13.9, { maxWidth: kpiW - 5 });
  });
  cursorY += 20;

  // Section 1 & 2 side by side: Task Completion Status + Operational & Compliance Alerts
  const halfGap = 5;
  const halfW = (usableWidth - halfGap) / 2;
  const blockStartY = cursorY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...NAVY);
  doc.text('1. Status Penyelesaian SPK / Tugas', marginX, blockStartY);
  doc.text('2. Indikator Kepatuhan & Alert Operasional', marginX + halfW + halfGap, blockStartY);

  const taskStatusBody: RowInput[] = taskStatusCounts.map((s) => {
    const pct = totalTasks > 0 ? Math.round((s.count / totalTasks) * 100) : 0;
    return [
      { content: s.label, styles: { fontStyle: 'bold', textColor: s.color } },
      { content: String(s.count), styles: { halign: 'center', fontStyle: 'bold' } },
      { content: `${pct}%`, styles: { halign: 'right' } },
    ];
  });
  autoTable(doc, {
    startY: blockStartY + 2.2,
    margin: { left: marginX, right: pageWidth - marginX - halfW, bottom: 15 },
    head: [['Status Tugas', 'Jumlah', 'Porsi']],
    body: taskStatusBody,
    foot: [
      [
        { content: 'TOTAL SPK / TUGAS', styles: { fontStyle: 'bold' } },
        { content: String(totalTasks), styles: { halign: 'center', fontStyle: 'bold' } },
        { content: totalTasks > 0 ? '100%' : '0%', styles: { halign: 'right', fontStyle: 'bold' } },
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 7.3,
      cellPadding: 1.9,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.2, halign: 'center' },
    footStyles: { fillColor: [239, 246, 255], textColor: NAVY, fontSize: 7.3 },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 24 },
      2: { cellWidth: 24 },
    },
  });
  const leftEndY = getDocMeta(doc).finalY;

  const alertRows: Array<{ label: string; count: number; status: string; critical?: boolean }> = [
    {
      label: 'Tiket Gangguan Terbuka (SLA)',
      count: opsAlerts.openTickets,
      status: opsAlerts.criticalTickets > 0 ? `${opsAlerts.criticalTickets} prioritas P1/P2` : opsAlerts.openTickets > 0 ? 'Perlu dipantau' : 'Aman',
      critical: opsAlerts.criticalTickets > 0,
    },
    {
      label: 'Kontrak Karyawan <= 30 Hari',
      count: opsAlerts.expiringContracts,
      status: opsAlerts.expiringContracts > 0 ? 'Perlu perpanjangan' : 'Aman',
    },
    {
      label: 'Sertifikasi <= 30 Hari',
      count: opsAlerts.expiringCerts,
      status: opsAlerts.expiringCerts > 0 ? 'Perlu pembaruan' : 'Aman',
    },
    {
      label: 'Alat Perlu Servis / Rusak',
      count: opsAlerts.toolServiceDue,
      status: opsAlerts.toolServiceDue > 0 ? 'Cek jadwal kalibrasi' : 'Aman',
    },
    {
      label: 'Peminjaman Alat Lewat Batas',
      count: overdueLoans.length,
      status: overdueLoans.length > 0 ? 'Tindak lanjuti' : 'Aman',
      critical: overdueLoans.length > 0,
    },
    {
      label: 'Bentrok Jadwal & Beban Tim',
      count: conflicts.length,
      status: conflicts.length > 0 ? 'Perlu penyesuaian' : 'Aman',
    },
  ];
  autoTable(doc, {
    startY: blockStartY + 2.2,
    margin: { left: marginX + halfW + halfGap, right: marginX, bottom: 15 },
    head: [['Indikator Operasional', 'Jml', 'Keterangan']],
    body: alertRows.map((a) => [
      a.label,
      {
        content: String(a.count),
        styles: {
          halign: 'center',
          fontStyle: 'bold',
          textColor: a.count === 0 ? [4, 120, 87] : a.critical ? [190, 18, 60] : [180, 83, 9],
        },
      },
      {
        content: a.status,
        styles: {
          textColor: a.count === 0 ? [4, 120, 87] : a.critical ? [190, 18, 60] : [180, 83, 9],
          fontStyle: a.count > 0 ? 'bold' : 'normal',
        },
      },
    ]),
    theme: 'grid',
    styles: {
      fontSize: 7.1,
      cellPadding: 1.75,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
    },
    headStyles: { fillColor: [51, 65, 85], textColor: WHITE, fontSize: 7.1, halign: 'center' },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 16 },
      2: { cellWidth: 42 },
    },
  });
  const rightEndY = getDocMeta(doc).finalY;
  cursorY = Math.max(leftEndY, rightEndY) + 6;

  // Section 3: Division Summary (SDM, Attendance 14d, Overtime, Active Tasks)
  drawSectionHeading(
    '3',
    'Ringkasan SDM, Kehadiran 14 Hari & Lembur per Divisi',
    attendanceAnchorLabel,
  );
  const divTotals = divisionSummaries.reduce(
    (acc, r) => ({
      activeEmployees: acc.activeEmployees + r.activeEmployees,
      hadir14d: acc.hadir14d + r.hadir14d,
      terlambat14d: acc.terlambat14d + r.terlambat14d,
      alpha14d: acc.alpha14d + r.alpha14d,
      lateMinutes14d: acc.lateMinutes14d + r.lateMinutes14d,
      approvedOvertimeHours: acc.approvedOvertimeHours + r.approvedOvertimeHours,
      activeTasks: acc.activeTasks + r.activeTasks,
    }),
    {
      activeEmployees: 0,
      hadir14d: 0,
      terlambat14d: 0,
      alpha14d: 0,
      lateMinutes14d: 0,
      approvedOvertimeHours: 0,
      activeTasks: 0,
    },
  );
  const divLoggedTotal = divTotals.hadir14d + divTotals.terlambat14d + divTotals.alpha14d;
  const divPctTotal =
    divLoggedTotal > 0
      ? `${Math.round(((divTotals.hadir14d + divTotals.terlambat14d) / divLoggedTotal) * 100)}%`
      : '-';

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 15 },
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [
      [
        'No',
        'Divisi',
        'Karyawan Aktif',
        'Hadir (14h)',
        'Telat (14h)',
        'Alpha (14h)',
        'Menit Telat',
        '% Hadir (14h)',
        'Lembur Disetujui',
        'SPK Aktif',
      ],
    ],
    body:
      divisionSummaries.length === 0
        ? [[{ content: 'Belum ada data divisi.', colSpan: 10, styles: { halign: 'center', textColor: MUTED } }]]
        : divisionSummaries.map((d, i) => {
            const logged = d.hadir14d + d.terlambat14d + d.alpha14d;
            const pct = logged > 0 ? Math.round(((d.hadir14d + d.terlambat14d) / logged) * 100) : null;
            return [
              { content: String(i + 1), styles: { halign: 'center', textColor: MUTED } },
              { content: d.divisionName, styles: { fontStyle: 'bold' } },
              { content: String(d.activeEmployees), styles: { halign: 'center' } },
              { content: String(d.hadir14d), styles: { halign: 'center', textColor: d.hadir14d > 0 ? [4, 120, 87] : MUTED } },
              { content: String(d.terlambat14d), styles: { halign: 'center', textColor: d.terlambat14d > 0 ? [180, 83, 9] : MUTED } },
              {
                content: String(d.alpha14d),
                styles: {
                  halign: 'center',
                  fontStyle: d.alpha14d > 0 ? 'bold' : 'normal',
                  textColor: d.alpha14d > 0 ? [190, 18, 60] : MUTED,
                },
              },
              { content: d.lateMinutes14d > 0 ? `${d.lateMinutes14d} mnt` : '-', styles: { halign: 'right', textColor: d.lateMinutes14d > 0 ? [180, 83, 9] : MUTED } },
              {
                content: pct === null ? '-' : `${pct}%`,
                styles: {
                  halign: 'right',
                  fontStyle: 'bold',
                  textColor: pct === null ? MUTED : pct >= 90 ? [4, 120, 87] : pct >= 75 ? [180, 83, 9] : [190, 18, 60],
                },
              },
              { content: d.approvedOvertimeHours > 0 ? `${Math.round(d.approvedOvertimeHours * 10) / 10} jam` : '-', styles: { halign: 'right' } },
              { content: String(d.activeTasks), styles: { halign: 'center', fontStyle: d.activeTasks > 0 ? 'bold' : 'normal' } },
            ];
          }),
    foot:
      divisionSummaries.length > 0
        ? [
            [
              { content: 'TOTAL KESELURUHAN', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: String(divTotals.activeEmployees), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(divTotals.hadir14d), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(divTotals.terlambat14d), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(divTotals.alpha14d), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: divTotals.lateMinutes14d > 0 ? `${divTotals.lateMinutes14d} mnt` : '-', styles: { halign: 'right', fontStyle: 'bold' } },
              { content: divPctTotal, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: divTotals.approvedOvertimeHours > 0 ? `${Math.round(divTotals.approvedOvertimeHours * 10) / 10} jam` : '-', styles: { halign: 'right', fontStyle: 'bold' } },
              { content: String(divTotals.activeTasks), styles: { halign: 'center', fontStyle: 'bold' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 7.3,
      cellPadding: 1.9,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.1, halign: 'center' },
    footStyles: { fillColor: [239, 246, 255], textColor: NAVY, fontSize: 7.3 },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 26 },
      3: { cellWidth: 21 },
      4: { cellWidth: 21 },
      5: { cellWidth: 21 },
      6: { cellWidth: 22 },
      7: { cellWidth: 24 },
      8: { cellWidth: 28 },
      9: { cellWidth: 20 },
    },
  });
  cursorY = getDocMeta(doc).finalY + 6;

  // Helper to render neat task tables
  const renderTaskSection = (
    num: string,
    title: string,
    meta: string,
    tasks: ExecutiveTaskRow[],
    emptyMessage: string,
    headBg: [number, number, number],
  ): void => {
    drawSectionHeading(num, title, meta);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 12, bottom: 15 },
      showHead: 'everyPage',
      head: [['No', 'Tanggal', 'Kategori & Pekerjaan', 'Pelanggan', 'Tim', 'Tool / Material', 'Status']],
      body:
        tasks.length === 0
          ? [[{ content: emptyMessage, colSpan: 7, styles: { halign: 'center', textColor: MUTED, cellPadding: 4 } }]]
          : tasks.map((t, idx) => {
              const tone = MATRIX_STATUS_RGB[t.status];
              return [
                { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
                { content: formatDisplayDateID(t.date), styles: { halign: 'center', fontSize: 6.9 } },
                t.category ? `[${t.category}] ${t.title}` : t.title,
                t.customerName || '-',
                t.teamNames || '-',
                t.toolsText || '-',
                {
                  content: t.status,
                  styles: {
                    halign: 'center',
                    fontStyle: 'bold',
                    fillColor: tone ? tone.bg : undefined,
                    textColor: tone ? tone.fg : BLACK,
                  },
                },
              ];
            }),
      theme: 'grid',
      styles: {
        fontSize: 7.1,
        cellPadding: 1.8,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        textColor: BLACK,
        valign: 'middle',
        overflow: 'linebreak',
      },
      headStyles: { fillColor: headBg, textColor: WHITE, fontSize: 7, halign: 'center' },
      alternateRowStyles: { fillColor: [250, 251, 253] },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 26 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 42 },
        4: { cellWidth: 42 },
        5: { cellWidth: 42 },
        6: { cellWidth: 28 },
      },
    });
    cursorY = getDocMeta(doc).finalY + 5.5;
  };

  renderTaskSection(
    '4',
    'Pekerjaan Terlambat',
    `${overdueTasks.length} tugas`,
    overdueTasks,
    'Bagus! Tidak ada pekerjaan yang terlambat.',
    overdueTasks.length > 0 ? [190, 18, 60] : NAVY,
  );
  renderTaskSection(
    '5',
    'Jadwal Pekerjaan Hari Ini',
    `${formatDisplayDateID(todayISO)} · ${todayTasks.length} tugas`,
    todayTasks,
    'Belum ada pekerjaan dijadwalkan untuk hari ini.',
    NAVY,
  );
  renderTaskSection(
    '6',
    'Persiapan Pekerjaan Besok',
    `${formatDisplayDateID(tomorrowISO)} · ${tomorrowTasks.length} tugas`,
    tomorrowTasks,
    'Belum ada pekerjaan dijadwalkan untuk besok.',
    [51, 65, 85],
  );

  // Section 7: Stock Alerts
  drawSectionHeading('7', 'Peringatan Stok Menipis & Habis', `${alertTools.length} item`);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 15 },
    showHead: 'everyPage',
    head: [['No', 'Kode', 'Nama Item', 'Jenis', 'Stok', 'Min. Stok', 'Satuan', 'Status']],
    body:
      alertTools.length === 0
        ? [[{ content: 'Seluruh stok tool & material dalam kondisi aman.', colSpan: 8, styles: { halign: 'center', textColor: MUTED, cellPadding: 4 } }]]
        : alertTools.map((it, idx) => [
            { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
            { content: it.code || '-', styles: { font: 'courier', fontSize: 6.9, halign: 'center' } },
            { content: it.name, styles: { fontStyle: 'bold' } },
            { content: it.type, styles: { halign: 'center' } },
            { content: String(it.stock), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: String(it.minStock), styles: { halign: 'right' } },
            { content: it.unit, styles: { halign: 'center' } },
            {
              content: it.statusLabel,
              styles: {
                halign: 'center',
                fontStyle: 'bold',
                fillColor: it.statusLabel === 'Habis' ? [255, 241, 242] : [255, 251, 235],
                textColor: it.statusLabel === 'Habis' ? [190, 18, 60] : [180, 83, 9],
              },
            },
          ]),
    theme: 'grid',
    styles: {
      fontSize: 7.1,
      cellPadding: 1.8,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
    },
    headStyles: { fillColor: [180, 83, 9], textColor: WHITE, fontSize: 7, halign: 'center' },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 26 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 32 },
      4: { cellWidth: 18 },
      5: { cellWidth: 20 },
      6: { cellWidth: 18 },
      7: { cellWidth: 24 },
    },
  });
  cursorY = getDocMeta(doc).finalY + 5.5;

  // Section 8: Pending Leaves
  drawSectionHeading('8', 'Pengajuan Cuti Menunggu Persetujuan', `${pendingLeaves.length} pengajuan`);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 15 },
    showHead: 'everyPage',
    head: [['No', 'Nama Karyawan', 'Divisi', 'Jenis Cuti', 'Tanggal Mulai', 'Tanggal Selesai', 'Durasi']],
    body:
      pendingLeaves.length === 0
        ? [[{ content: 'Tidak ada pengajuan cuti yang menunggu persetujuan.', colSpan: 7, styles: { halign: 'center', textColor: MUTED, cellPadding: 4 } }]]
        : pendingLeaves.map((lv, idx) => [
            { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
            { content: lv.employeeName, styles: { fontStyle: 'bold' } },
            lv.divisionName,
            { content: lv.type, styles: { halign: 'center' } },
            { content: formatDisplayDateID(lv.startDate), styles: { halign: 'center' } },
            { content: formatDisplayDateID(lv.endDate), styles: { halign: 'center' } },
            { content: `${lv.days} hari`, styles: { halign: 'center', fontStyle: 'bold' } },
          ]),
    theme: 'grid',
    styles: {
      fontSize: 7.1,
      cellPadding: 1.8,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
    },
    headStyles: { fillColor: [67, 56, 202], textColor: WHITE, fontSize: 7, halign: 'center' },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 46 },
      3: { cellWidth: 34 },
      4: { cellWidth: 32 },
      5: { cellWidth: 32 },
      6: { cellWidth: 20 },
    },
  });
  cursorY = getDocMeta(doc).finalY + 5.5;

  // Optional Section 9: Conflicts & Overdue Loans when present
  if (conflicts.length > 0) {
    drawSectionHeading('9', 'Bentrok Jadwal & Beban Tim', `${conflicts.length} temuan`);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 15 },
      showHead: 'everyPage',
      head: [['No', 'Tanggal', 'Karyawan', 'Pekerjaan', 'Penyebab Bentrok']],
      body: conflicts.map((c, idx) => [
        { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
        { content: formatDisplayDateID(c.date), styles: { halign: 'center' } },
        { content: c.employeeName, styles: { fontStyle: 'bold' } },
        c.taskTitle,
        { content: c.reasons, styles: { textColor: [154, 52, 18] } },
      ]),
      theme: 'grid',
      styles: {
        fontSize: 7.1,
        cellPadding: 1.8,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        textColor: BLACK,
      },
      headStyles: { fillColor: [234, 88, 12], textColor: WHITE, fontSize: 7, halign: 'center' },
      alternateRowStyles: { fillColor: [250, 251, 253] },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 28 },
        2: { cellWidth: 48 },
        3: { cellWidth: 'auto' },
        4: { cellWidth: 74 },
      },
    });
    cursorY = getDocMeta(doc).finalY + 5.5;
  }

  if (overdueLoans.length > 0) {
    drawSectionHeading(
      conflicts.length > 0 ? '10' : '9',
      'Alat Terlambat Dikembalikan',
      `${overdueLoans.length} pinjaman`,
    );
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 15 },
      showHead: 'everyPage',
      head: [['No', 'Nama Alat', 'Jumlah', 'Peminjam', 'Batas Kembali']],
      body: overdueLoans.map((l, idx) => [
        { content: String(idx + 1), styles: { halign: 'center', textColor: MUTED } },
        { content: l.itemName, styles: { fontStyle: 'bold' } },
        { content: `${l.qty} ${l.unit}`, styles: { halign: 'center' } },
        l.borrowerName,
        { content: formatDisplayDateID(l.dueDate), styles: { halign: 'center', textColor: [190, 18, 60], fontStyle: 'bold' } },
      ]),
      theme: 'grid',
      styles: {
        fontSize: 7.1,
        cellPadding: 1.8,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        textColor: BLACK,
      },
      headStyles: { fillColor: [190, 18, 60], textColor: WHITE, fontSize: 7, halign: 'center' },
      alternateRowStyles: { fillColor: [250, 251, 253] },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 28 },
        3: { cellWidth: 64 },
        4: { cellWidth: 34 },
      },
    });
    cursorY = getDocMeta(doc).finalY + 6;
  }

  // Signature block
  ensureSpace(30);
  cursorY += 3;
  const sigCols = [
    { label: 'Disusun Oleh,', name: actorName || 'Operasional / Admin', role: 'Koordinator Operasional', x: marginX + 42 },
    { label: 'Diperiksa Oleh,', name: '_______________________', role: 'Manajer Operasional / HRD', x: pageWidth / 2 },
    { label: 'Mengetahui,', name: '_______________________', role: companyName || 'Pimpinan Perusahaan', x: pageWidth - marginX - 42 },
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...BLACK);
  sigCols.forEach((col) => {
    doc.text(col.label, col.x, cursorY, { align: 'center' });
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.line(col.x - 24, cursorY + 17, col.x + 24, cursorY + 17);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...BLACK);
    doc.text(col.name, col.x, cursorY + 21, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(...MUTED);
    doc.text(col.role, col.x, cursorY + 24.5, { align: 'center' });
  });

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Ringkasan Eksekutif Dashboard (${formatDisplayDateID(todayISO)})`,
    marginX,
  );
  doc.save(`ringkasan-eksekutif-${todayISO}.pdf`);
}

export function exportSlaPmComparisonPdf({
  companyName,
  periodLabel,
  rows,
  totals,
}: {
  companyName: string;
  periodLabel: string;
  rows: Array<{
    divisionName: string;
    divisionCode: string;
    totalTickets: number;
    resolvedTickets: number;
    openTickets: number;
    criticalTickets: number;
    metSlaCount: number;
    breachedSlaCount: number;
    slaCompliancePct: number | null;
    avgMttrMinutes: number | null;
    avgSlaTargetMinutes: number | null;
    totalPm: number;
    completedPm: number;
    pmCompletionPct: number | null;
    goodCheckItems: number;
    attentionCheckItems: number;
    assetHealthPct: number | null;
    compositeScore: number | null;
  }>;
  totals: {
    totalTickets: number;
    resolvedTickets: number;
    openTickets: number;
    criticalTickets: number;
    metSlaCount: number;
    breachedSlaCount: number;
    slaCompliancePct: number | null;
    avgMttrMinutes: number | null;
    avgSlaTargetMinutes: number | null;
    totalPm: number;
    completedPm: number;
    pmCompletionPct: number | null;
    goodCheckItems: number;
    attentionCheckItems: number;
    assetHealthPct: number | null;
    compositeScore: number | null;
  };
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - marginX * 2;

  const fmtMin = (m: number | null): string => {
    if (m === null || !Number.isFinite(m)) return '-';
    if (m < 60) return `${Math.round(m)} mnt`;
    const h = Math.floor(m / 60);
    const rem = Math.round(m % 60);
    return rem === 0 ? `${h} jam` : `${h}j ${rem}m`;
  };

  let cursorY = drawAttendancePdfHeader(
    doc,
    'ANALISIS KOMPARATIF TIKET SLA & PREVENTIVE MAINTENANCE',
    `Per Divisi  ·  Periode: ${periodLabel}  ·  ${rows.length} divisi`,
    companyName,
    `Periode: ${periodLabel}`,
  );

  // KPI strip
  const kpis: Array<{ label: string; value: string; sub: string; color: [number, number, number] }> = [
    {
      label: 'Total Tiket SLA',
      value: String(totals.totalTickets),
      sub: `${totals.resolvedTickets} selesai · ${totals.openTickets} terbuka`,
      color: NAVY,
    },
    {
      label: 'Kepatuhan SLA',
      value: totals.slaCompliancePct === null ? '-' : `${totals.slaCompliancePct}%`,
      sub: `${totals.metSlaCount} hit · ${totals.breachedSlaCount} miss`,
      color: totals.slaCompliancePct !== null && totals.slaCompliancePct >= 90 ? [4, 120, 87] : [180, 83, 9],
    },
    {
      label: 'Rata-rata MTTR',
      value: fmtMin(totals.avgMttrMinutes),
      sub: `Target: ${fmtMin(totals.avgSlaTargetMinutes)}`,
      color: [29, 78, 216],
    },
    {
      label: 'PM / BAST Selesai',
      value: `${totals.completedPm} / ${totals.totalPm}`,
      sub: totals.pmCompletionPct === null ? '-' : `${totals.pmCompletionPct}% selesai`,
      color: [15, 118, 110],
    },
    {
      label: 'Checklist Kondisi Baik',
      value: totals.assetHealthPct === null ? '-' : `${totals.assetHealthPct}%`,
      sub: `${totals.goodCheckItems} / ${totals.goodCheckItems + totals.attentionCheckItems} item`,
      color: [4, 120, 87],
    },
    {
      label: 'Skor Komposit',
      value: totals.compositeScore === null ? '-' : String(totals.compositeScore),
      sub: 'Rata-rata performa',
      color: NAVY,
    },
  ];
  const gap = 2.5;
  const cardW = (usableWidth - gap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((k, idx) => {
    const x = marginX + idx * (cardW + gap);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, cardW, 14.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(...MUTED);
    doc.text(k.label.toUpperCase(), x + 3, cursorY + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 3, cursorY + 9.9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...MUTED);
    doc.text(k.sub, x + 3, cursorY + 13.1);
  });
  cursorY += 19;

  const pctColors = (pct: number | null): { bg?: [number, number, number]; fg: [number, number, number] } => {
    if (pct === null) return { fg: MUTED };
    if (pct >= 90) return { bg: [236, 253, 245], fg: [4, 120, 87] };
    if (pct >= 75) return { bg: [255, 251, 235], fg: [180, 83, 9] };
    return { bg: [255, 241, 242], fg: [190, 18, 60] };
  };

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 12, bottom: 15 },
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [
      [
        'No',
        'Divisi',
        'Tiket (S/T)',
        'P1/P2',
        'SLA Hit / Miss',
        '% SLA',
        'Avg MTTR',
        'Target SLA',
        'PM (S/T)',
        '% PM',
        'Kondisi Baik',
        'Skor',
      ],
    ],
    body:
      rows.length === 0
        ? [[{ content: 'Belum ada data tiket SLA atau PM pada periode ini.', colSpan: 12, styles: { halign: 'center', textColor: MUTED, cellPadding: 8 } }]]
        : rows.map((r, i) => {
            const slaTone = pctColors(r.slaCompliancePct);
            const pmTone = pctColors(r.pmCompletionPct);
            const scoreTone = pctColors(r.compositeScore);
            return [
              { content: String(i + 1), styles: { halign: 'center', textColor: MUTED } },
              {
                content: r.divisionCode !== '-' ? `${r.divisionName} (${r.divisionCode})` : r.divisionName,
                styles: { fontStyle: 'bold' },
              },
              { content: `${r.resolvedTickets} / ${r.totalTickets}`, styles: { halign: 'center' } },
              {
                content: String(r.criticalTickets),
                styles: {
                  halign: 'center',
                  fontStyle: r.criticalTickets > 0 ? 'bold' : 'normal',
                  textColor: r.criticalTickets > 0 ? [190, 18, 60] : MUTED,
                },
              },
              { content: `${r.metSlaCount} / ${r.breachedSlaCount}`, styles: { halign: 'center' } },
              {
                content: r.slaCompliancePct === null ? '-' : `${r.slaCompliancePct}%`,
                styles: { halign: 'center', fontStyle: 'bold', fillColor: slaTone.bg, textColor: slaTone.fg },
              },
              { content: fmtMin(r.avgMttrMinutes), styles: { halign: 'center' } },
              { content: fmtMin(r.avgSlaTargetMinutes), styles: { halign: 'center', textColor: MUTED } },
              { content: `${r.completedPm} / ${r.totalPm}`, styles: { halign: 'center' } },
              {
                content: r.pmCompletionPct === null ? '-' : `${r.pmCompletionPct}%`,
                styles: { halign: 'center', fontStyle: 'bold', fillColor: pmTone.bg, textColor: pmTone.fg },
              },
              {
                content:
                  r.assetHealthPct === null
                    ? '-'
                    : `${r.assetHealthPct}% (${r.goodCheckItems}/${r.goodCheckItems + r.attentionCheckItems})`,
                styles: { halign: 'center' },
              },
              {
                content: r.compositeScore === null ? '-' : String(r.compositeScore),
                styles: { halign: 'center', fontStyle: 'bold', fillColor: scoreTone.bg, textColor: scoreTone.fg },
              },
            ];
          }),
    foot:
      rows.length > 0
        ? [
            [
              { content: 'TOTAL / RATA-RATA', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: `${totals.resolvedTickets} / ${totals.totalTickets}`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.criticalTickets), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: `${totals.metSlaCount} / ${totals.breachedSlaCount}`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.slaCompliancePct === null ? '-' : `${totals.slaCompliancePct}%`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: fmtMin(totals.avgMttrMinutes), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: fmtMin(totals.avgSlaTargetMinutes), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: `${totals.completedPm} / ${totals.totalPm}`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.pmCompletionPct === null ? '-' : `${totals.pmCompletionPct}%`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.assetHealthPct === null ? '-' : `${totals.assetHealthPct}%`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.compositeScore === null ? '-' : String(totals.compositeScore), styles: { halign: 'center', fontStyle: 'bold' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 7.4,
      cellPadding: 2.2,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.2, halign: 'center', cellPadding: 2.5 },
    footStyles: { fillColor: [239, 246, 255], textColor: NAVY, fontSize: 7.4 },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 21 },
      3: { cellWidth: 14 },
      4: { cellWidth: 24 },
      5: { cellWidth: 18 },
      6: { cellWidth: 21 },
      7: { cellWidth: 21 },
      8: { cellWidth: 20 },
      9: { cellWidth: 18 },
      10: { cellWidth: 28 },
      11: { cellWidth: 16 },
    },
  });

  const noteY = getDocMeta(doc).finalY + 5;
  if (noteY < doc.internal.pageSize.getHeight() - 16) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.8);
    doc.setTextColor(...MUTED);
    doc.text(
      'Catatan: S/T = Selesai / Total. Skor Komposit = rata-rata persentase yang tersedia dari Kepatuhan SLA, Penyelesaian PM, dan Checklist Kondisi Baik.',
      marginX,
      noteY,
    );
  }

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Analisis Komparatif SLA & PM per Divisi (${periodLabel})`,
    marginX,
  );
  doc.save(`analisis-sla-pm-divisi-${sanitizeFilenamePart(periodLabel)}.pdf`);
}

export function exportAttendanceDivisionAnalyticsPdf({
  companyName,
  periodLabel,
  rows,
  totals,
}: {
  companyName: string;
  periodLabel: string;
  rows: Array<{
    divisionName: string;
    divisionCode: string;
    employeeCount: number;
    activeDays: number;
    attendedDays: number;
    hadir: number;
    terlambat: number;
    sakit: number;
    izin: number;
    cuti: number;
    alpha: number;
    avgLateMinutes: number | null;
    attendanceRatePct: number | null;
    punctualityPct: number | null;
    disciplineScore: number | null;
  }>;
  totals: {
    employeeCount: number;
    activeDays: number;
    attendedDays: number;
    hadir: number;
    terlambat: number;
    sakit: number;
    izin: number;
    cuti: number;
    alpha: number;
    avgLateMinutes: number | null;
    attendanceRatePct: number | null;
    punctualityPct: number | null;
    disciplineScore: number | null;
  };
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - marginX * 2;

  let cursorY = drawAttendancePdfHeader(
    doc,
    'ANALISIS ABSENSI & TINGKAT KEDISIPLINAN PER DIVISI',
    `Periode: ${periodLabel}  ·  ${rows.length} divisi`,
    companyName,
    `Periode: ${periodLabel}`,
  );

  const kpis: Array<{ label: string; value: string; sub: string; color: [number, number, number] }> = [
    {
      label: 'Hari Kerja Tercatat',
      value: String(totals.activeDays),
      sub: `${totals.employeeCount} karyawan`,
      color: NAVY,
    },
    {
      label: 'Tingkat Kehadiran',
      value: totals.attendanceRatePct === null ? '-' : `${totals.attendanceRatePct}%`,
      sub: `${totals.attendedDays} / ${totals.activeDays} hari aktif`,
      color: totals.attendanceRatePct !== null && totals.attendanceRatePct >= 90 ? [4, 120, 87] : [180, 83, 9],
    },
    {
      label: 'Ketepatan Waktu',
      value: totals.punctualityPct === null ? '-' : `${totals.punctualityPct}%`,
      sub: `${totals.hadir} tepat · ${totals.terlambat} telat`,
      color: [180, 83, 9],
    },
    {
      label: 'Rata-rata Telat',
      value: totals.avgLateMinutes === null ? '-' : `${totals.avgLateMinutes} mnt`,
      sub: `${totals.terlambat} kejadian terlambat`,
      color: [29, 78, 216],
    },
    {
      label: 'Tidak Hadir',
      value: `${totals.alpha} A`,
      sub: `S:${totals.sakit} · I:${totals.izin} · C:${totals.cuti}`,
      color: totals.alpha > 0 ? [190, 18, 60] : [15, 118, 110],
    },
    {
      label: 'Skor Kedisiplinan',
      value: totals.disciplineScore === null ? '-' : String(totals.disciplineScore),
      sub: 'Skala 0 – 100',
      color: NAVY,
    },
  ];
  const gap = 2.5;
  const cardW = (usableWidth - gap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((k, idx) => {
    const x = marginX + idx * (cardW + gap);
    doc.setFillColor(...SLATE_BG);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, cardW, 14.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(...MUTED);
    doc.text(k.label.toUpperCase(), x + 3, cursorY + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 3, cursorY + 9.9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...MUTED);
    doc.text(k.sub, x + 3, cursorY + 13.1);
  });
  cursorY += 19;

  const pctColors = (pct: number | null): { bg?: [number, number, number]; fg: [number, number, number] } => {
    if (pct === null) return { fg: MUTED };
    if (pct >= 90) return { bg: [236, 253, 245], fg: [4, 120, 87] };
    if (pct >= 75) return { bg: [255, 251, 235], fg: [180, 83, 9] };
    return { bg: [255, 241, 242], fg: [190, 18, 60] };
  };

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 12, bottom: 15 },
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [
      [
        'No',
        'Divisi',
        'Karyawan',
        'Hadir',
        'Terlambat',
        'Avg Telat',
        'S / I / C',
        'Alpha',
        '% Hadir',
        '% Tepat',
        'Skor Disiplin',
      ],
    ],
    body:
      rows.length === 0
        ? [[{ content: 'Belum ada data absensi pada periode ini.', colSpan: 11, styles: { halign: 'center', textColor: MUTED, cellPadding: 8 } }]]
        : rows.map((r, i) => {
            const attTone = pctColors(r.attendanceRatePct);
            const puncTone = pctColors(r.punctualityPct);
            const discTone = pctColors(r.disciplineScore);
            return [
              { content: String(i + 1), styles: { halign: 'center', textColor: MUTED } },
              {
                content: r.divisionCode !== '-' ? `${r.divisionName} (${r.divisionCode})` : r.divisionName,
                styles: { fontStyle: 'bold' },
              },
              { content: String(r.employeeCount), styles: { halign: 'center' } },
              { content: String(r.hadir), styles: { halign: 'center', fontStyle: 'bold', textColor: [4, 120, 87] } },
              {
                content: String(r.terlambat),
                styles: { halign: 'center', textColor: r.terlambat > 0 ? [180, 83, 9] : MUTED },
              },
              { content: r.avgLateMinutes === null ? '-' : `${r.avgLateMinutes} mnt`, styles: { halign: 'center' } },
              { content: `${r.sakit} / ${r.izin} / ${r.cuti}`, styles: { halign: 'center' } },
              {
                content: String(r.alpha),
                styles: {
                  halign: 'center',
                  fontStyle: r.alpha > 0 ? 'bold' : 'normal',
                  textColor: r.alpha > 0 ? [190, 18, 60] : MUTED,
                },
              },
              {
                content: r.attendanceRatePct === null ? '-' : `${r.attendanceRatePct}%`,
                styles: { halign: 'center', fontStyle: 'bold', fillColor: attTone.bg, textColor: attTone.fg },
              },
              {
                content: r.punctualityPct === null ? '-' : `${r.punctualityPct}%`,
                styles: { halign: 'center', fontStyle: 'bold', fillColor: puncTone.bg, textColor: puncTone.fg },
              },
              {
                content: r.disciplineScore === null ? '-' : String(r.disciplineScore),
                styles: { halign: 'center', fontStyle: 'bold', fillColor: discTone.bg, textColor: discTone.fg },
              },
            ];
          }),
    foot:
      rows.length > 0
        ? [
            [
              { content: 'TOTAL / RATA-RATA', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } },
              { content: String(totals.employeeCount), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.hadir), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.terlambat), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.avgLateMinutes === null ? '-' : `${totals.avgLateMinutes} mnt`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: `${totals.sakit} / ${totals.izin} / ${totals.cuti}`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: String(totals.alpha), styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.attendanceRatePct === null ? '-' : `${totals.attendanceRatePct}%`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.punctualityPct === null ? '-' : `${totals.punctualityPct}%`, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: totals.disciplineScore === null ? '-' : String(totals.disciplineScore), styles: { halign: 'center', fontStyle: 'bold' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2.3,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: BLACK,
      valign: 'middle',
    },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontSize: 7.3, halign: 'center', cellPadding: 2.5 },
    footStyles: { fillColor: [239, 246, 255], textColor: NAVY, fontSize: 7.5 },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 20 },
      3: { cellWidth: 18 },
      4: { cellWidth: 20 },
      5: { cellWidth: 21 },
      6: { cellWidth: 25 },
      7: { cellWidth: 16 },
      8: { cellWidth: 20 },
      9: { cellWidth: 20 },
      10: { cellWidth: 24 },
    },
  });

  const noteY = getDocMeta(doc).finalY + 5;
  if (noteY < doc.internal.pageSize.getHeight() - 16) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.8);
    doc.setTextColor(...MUTED);
    doc.text(
      'Catatan: Skor Disiplin (0–100) dari hari kerja wajib: Hadir tepat waktu = 100, Terlambat = 70, Alpha = 0 (Sakit/Izin/Cuti/Libur dikecualikan).',
      marginX,
      noteY,
    );
  }

  drawPdfPageFooters(
    doc,
    `${companyName || 'NetKerja'} · Analisis Absensi & Kedisiplinan per Divisi (${periodLabel})`,
    marginX,
  );
  doc.save(`analisis-absensi-disiplin-divisi-${sanitizeFilenamePart(periodLabel)}.pdf`);
}


