import ExcelJS from 'exceljs';
import { PayrollStatus } from '../types';
import { formatDisplayDateID, MONTH_NAMES_TITLE_ID } from './date';
import { PayrollRow } from './payroll';

const NAVY_HEX = 'FF163A6C';
const SUBTITLE_BG_HEX = 'FFEFF6FF';
const ZEBRA_HEX = 'FFF8FAFC';
const TOTAL_BG_HEX = 'FFF1F5F9';
const WHITE_HEX = 'FFFFFFFF';
const BORDER_COLOR = 'FFE2E8F0';
const HEADER_BORDER_COLOR = 'FF0F2A50';
const DARK_TEXT_HEX = 'FF0F172A';
const MUTED_TEXT_HEX = 'FF64748B';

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

const STATUS_STYLE: Record<PayrollStatus, { bg: string; fg: string }> = {
  Draft: { bg: 'FFFFFBEB', fg: 'FFB45309' },
  Final: { bg: 'FFEFF6FF', fg: 'FF1D4ED8' },
  Dibayar: { bg: 'FFECFDF5', fg: 'FF047857' },
};

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

function colLetter(index1Based: number): string {
  let n = index1Based;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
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
  URL.revokeObjectURL(url);
}

export async function exportPayrollRecapExcel(params: {
  companyName: string;
  monthKey: string;
  payDate: string;
  periodStatus: PayrollStatus;
  rows: PayrollRow[];
  getStatus: (employeeId: string) => PayrollStatus;
}): Promise<void> {
  const { companyName, monthKey, payDate, periodStatus, rows, getStatus } = params;
  const monthLabel = formatMonthLabel(monthKey);
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName || 'HRIS';
  wb.created = new Date();

  // ================= SHEET 1: REKAP PAYROLL =================
  const ws = wb.addWorksheet('Rekap Payroll', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  const columns: Array<{ header: string; width: number; type: 'text' | 'int' | 'dec' | 'idr' | 'status' }> = [
    { header: 'No', width: 5, type: 'int' },
    { header: 'No. Slip', width: 16, type: 'text' },
    { header: 'NIK', width: 13, type: 'text' },
    { header: 'Nama Karyawan', width: 24, type: 'text' },
    { header: 'Jabatan', width: 18, type: 'text' },
    { header: 'Divisi', width: 18, type: 'text' },
    { header: 'Status', width: 11, type: 'status' },
    { header: 'Hadir', width: 7, type: 'int' },
    { header: 'Telat', width: 7, type: 'int' },
    { header: 'Alpha', width: 7, type: 'int' },
    { header: 'S/I/C', width: 7, type: 'int' },
    { header: 'Piket', width: 7, type: 'int' },
    { header: 'Jam Kerja', width: 10, type: 'dec' },
    { header: 'Jam Lembur', width: 10, type: 'dec' },
    { header: 'Gaji Pokok', width: 15, type: 'idr' },
    { header: 'Upah Lembur', width: 14, type: 'idr' },
    { header: 'Bonus Piket', width: 14, type: 'idr' },
    { header: 'Tunj. Jabatan', width: 15, type: 'idr' },
    { header: 'Tunj. Makan', width: 14, type: 'idr' },
    { header: 'Tunj. Transport', width: 15, type: 'idr' },
    { header: 'Tunj. Lain', width: 14, type: 'idr' },
    { header: 'Bonus / THR', width: 14, type: 'idr' },
    { header: 'Reimburse', width: 14, type: 'idr' },
    { header: 'Pend. Tambahan', width: 15, type: 'idr' },
    { header: 'Total Bruto', width: 16, type: 'idr' },
    { header: 'Pot. Telat', width: 13, type: 'idr' },
    { header: 'Pot. Alpha', width: 13, type: 'idr' },
    { header: 'BPJS Kes (Kary)', width: 15, type: 'idr' },
    { header: 'JHT (Kary)', width: 14, type: 'idr' },
    { header: 'JP (Kary)', width: 13, type: 'idr' },
    { header: 'PPh 21', width: 14, type: 'idr' },
    { header: 'Kasbon', width: 13, type: 'idr' },
    { header: 'Pot. Lain', width: 13, type: 'idr' },
    { header: 'Pot. Tambahan', width: 14, type: 'idr' },
    { header: 'Total Potongan', width: 16, type: 'idr' },
    { header: 'Take Home Pay', width: 17, type: 'idr' },
    { header: 'BPJS Kes (Persh)', width: 16, type: 'idr' },
    { header: 'JHT (Persh)', width: 14, type: 'idr' },
    { header: 'JP (Persh)', width: 13, type: 'idr' },
    { header: 'JKK (Persh)', width: 13, type: 'idr' },
    { header: 'JKM (Persh)', width: 13, type: 'idr' },
    { header: 'Total BPJS Persh', width: 16, type: 'idr' },
    { header: 'PTKP', width: 8, type: 'text' },
    { header: 'NPWP', width: 20, type: 'text' },
    { header: 'Bank', width: 12, type: 'text' },
    { header: 'No. Rekening', width: 18, type: 'text' },
    { header: 'Atas Nama', width: 22, type: 'text' },
  ];

  const totalCols = columns.length;
  const lastCol = colLetter(totalCols);

  ws.columns = columns.map((c) => ({ width: c.width }));

  // Row 1: Title banner
  ws.mergeCells(`A1:${lastCol}1`);
  const titleCell = ws.getCell('A1');
  titleCell.value = `REKAPITULASI PAYROLL & SLIP GAJI — ${companyName.toUpperCase()}`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: WHITE_HEX } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 28;

  // Row 2: Subtitle
  ws.mergeCells(`A2:${lastCol}2`);
  const subCell = ws.getCell('A2');
  subCell.value = `Periode: ${monthLabel}   |   Tanggal Gajian: ${formatDisplayDateID(payDate)}   |   Status Periode: ${periodStatus.toUpperCase()}   |   Diekspor: ${printedAt}`;
  subCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: NAVY_HEX } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBTITLE_BG_HEX } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;

  // Row 3: Spacer
  ws.getRow(3).height = 6;

  // Row 4: Table headers
  const headerRow = ws.getRow(4);
  headerRow.height = 26;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: WHITE_HEX } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: col.type === 'idr' ? 'right' : col.type === 'text' ? 'left' : 'center',
      wrapText: true,
    };
    cell.border = HEADER_BORDER;
  });

  // Data rows
  const firstDataRow = 5;
  rows.forEach((r, idx) => {
    const rowIdx = firstDataRow + idx;
    const status = getStatus(r.employeeId);
    const extraEarnTotal = r.extraEarnings.reduce((s, it) => s + it.amount, 0);
    const extraDedTotal = r.extraDeductions.reduce((s, it) => s + it.amount, 0);
    const values: Array<string | number> = [
      idx + 1,
      r.slipNumber,
      r.nik,
      r.name,
      r.position,
      r.divisionName,
      status,
      r.presentDays,
      r.lateDays,
      r.alphaDays,
      r.sickDays + r.permitDays + r.leaveDays,
      r.holidayDutyDays,
      r.totalWorkHours,
      r.overtimeHours,
      r.baseSalary,
      r.overtimePay,
      r.holidayDutyPay,
      r.positionAllowance,
      r.mealAllowance,
      r.transportAllowance,
      r.otherAllowance,
      r.bonusThr,
      r.reimbursement,
      extraEarnTotal,
      r.grossPay,
      r.lateDeduction,
      r.alphaDeduction,
      r.bpjsKesEmployee,
      r.jhtEmployee,
      r.jpEmployee,
      r.pph21Amount,
      r.cashAdvanceDeduction,
      r.otherDeduction,
      extraDedTotal,
      r.totalDeductions,
      r.netPay,
      r.bpjsKesCompany,
      r.jhtCompany,
      r.jpCompany,
      r.jkkCompany,
      r.jkmCompany,
      r.bpjsCompanyTotal,
      r.ptkpStatus,
      r.npwp || '-',
      r.bankName || '-',
      r.bankAccountNumber || '-',
      r.bankAccountHolder || r.name,
    ];

    const excelRow = ws.getRow(rowIdx);
    excelRow.height = 20;
    const isEven = idx % 2 === 1;

    values.forEach((val, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);
      const col = columns[colIdx];
      cell.value = val;
      cell.border = THIN_BORDER;

      let bg = isEven ? ZEBRA_HEX : WHITE_HEX;
      let fg = DARK_TEXT_HEX;
      let bold = colIdx === 3 || colIdx === 24 || colIdx === 34 || colIdx === 35;

      if (col.type === 'status') {
        const st = STATUS_STYLE[status];
        bg = st.bg;
        fg = st.fg;
        bold = true;
      } else if (colIdx === 35) {
        bg = 'FFECFDF5';
        fg = 'FF047857';
      } else if (colIdx === 34) {
        fg = 'FFBE123C';
      }

      cell.font = { name: 'Calibri', size: 9.5, bold, color: { argb: fg } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };

      if (col.type === 'idr') {
        cell.numFmt = '"Rp "#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.type === 'dec') {
        cell.numFmt = '0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (col.type === 'int') {
        cell.numFmt = '#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (col.type === 'status') {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  // Totals row with live SUM formulas
  const lastDataRow = firstDataRow + rows.length - 1;
  const totalRowIdx = lastDataRow + 1;
  const totalRow = ws.getRow(totalRowIdx);
  totalRow.height = 22;

  for (let c = 1; c <= totalCols; c++) {
    const cell = totalRow.getCell(c);
    const col = columns[c - 1];
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG_HEX } };
    cell.border = TOTAL_BORDER;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: DARK_TEXT_HEX } };

    if (c === 4) {
      cell.value = `TOTAL (${rows.length} karyawan)`;
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    } else if (rows.length > 0 && (col.type === 'idr' || col.type === 'dec' || (col.type === 'int' && c >= 8))) {
      const letter = colLetter(c);
      cell.value = { formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})` };
      cell.numFmt = col.type === 'idr' ? '"Rp "#,##0' : col.type === 'dec' ? '0.00' : '#,##0';
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.type === 'idr' ? 'right' : 'center',
      };
      if (c === 36) {
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF047857' } };
      }
    }
  }

  // ================= SHEET 2: INFO PEMBAYARAN BANK =================
  const wsBank = wb.addWorksheet('Info Pembayaran Bank', {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const bankCols: Array<{ header: string; width: number; align: 'left' | 'center' | 'right' }> = [
    { header: 'No', width: 5, align: 'center' },
    { header: 'No. Slip', width: 17, align: 'left' },
    { header: 'NIK', width: 14, align: 'left' },
    { header: 'Nama Karyawan', width: 25, align: 'left' },
    { header: 'Divisi', width: 18, align: 'left' },
    { header: 'Nama Bank', width: 16, align: 'left' },
    { header: 'No. Rekening', width: 22, align: 'left' },
    { header: 'Atas Nama Rekening', width: 25, align: 'left' },
    { header: 'Nominal Transfer (THP)', width: 22, align: 'right' },
    { header: 'Status Slip', width: 13, align: 'center' },
    { header: 'Keterangan', width: 26, align: 'left' },
  ];

  wsBank.columns = bankCols.map((c) => ({ width: c.width }));
  const bankLastCol = colLetter(bankCols.length);

  wsBank.mergeCells(`A1:${bankLastCol}1`);
  const btCell = wsBank.getCell('A1');
  btCell.value = `DAFTAR TRANSFER GAJI KARYAWAN — ${companyName.toUpperCase()}`;
  btCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: WHITE_HEX } };
  btCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
  btCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsBank.getRow(1).height = 26;

  wsBank.mergeCells(`A2:${bankLastCol}2`);
  const bsCell = wsBank.getCell('A2');
  bsCell.value = `Periode: ${monthLabel}   |   Tanggal Gajian: ${formatDisplayDateID(payDate)}   |   Status: ${periodStatus.toUpperCase()}`;
  bsCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: NAVY_HEX } };
  bsCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBTITLE_BG_HEX } };
  bsCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsBank.getRow(2).height = 19;

  wsBank.getRow(3).height = 6;

  const bankHeader = wsBank.getRow(4);
  bankHeader.height = 24;
  bankCols.forEach((col, i) => {
    const cell = bankHeader.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: WHITE_HEX } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
    cell.alignment = { vertical: 'middle', horizontal: col.align };
    cell.border = HEADER_BORDER;
  });

  rows.forEach((r, idx) => {
    const rowIdx = 5 + idx;
    const status = getStatus(r.employeeId);
    const excelRow = wsBank.getRow(rowIdx);
    excelRow.height = 20;
    const isEven = idx % 2 === 1;
    const vals: Array<string | number> = [
      idx + 1,
      r.slipNumber,
      r.nik,
      r.name,
      r.divisionName,
      r.bankName || 'Belum diisi',
      r.bankAccountNumber || '-',
      r.bankAccountHolder || r.name,
      r.netPay,
      status,
      `Gaji ${monthLabel}`,
    ];
    vals.forEach((v, cIdx) => {
      const cell = excelRow.getCell(cIdx + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      let bg = isEven ? ZEBRA_HEX : WHITE_HEX;
      let fg = DARK_TEXT_HEX;
      let bold = cIdx === 3 || cIdx === 8;
      if (cIdx === 5 && !r.bankName) fg = MUTED_TEXT_HEX;
      if (cIdx === 9) {
        const st = STATUS_STYLE[status];
        bg = st.bg;
        fg = st.fg;
        bold = true;
      }
      cell.font = { name: 'Calibri', size: 9.5, bold, color: { argb: fg } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.alignment = { vertical: 'middle', horizontal: bankCols[cIdx].align };
      if (cIdx === 8) cell.numFmt = '"Rp "#,##0';
    });
  });

  const bankTotalIdx = 5 + rows.length;
  const bankTotalRow = wsBank.getRow(bankTotalIdx);
  bankTotalRow.height = 22;
  for (let c = 1; c <= bankCols.length; c++) {
    const cell = bankTotalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG_HEX } };
    cell.border = TOTAL_BORDER;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: DARK_TEXT_HEX } };
    if (c === 4) {
      cell.value = `TOTAL TRANSFER (${rows.length} karyawan)`;
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    } else if (c === 9 && rows.length > 0) {
      cell.value = { formula: `SUM(I5:I${bankTotalIdx - 1})` };
      cell.numFmt = '"Rp "#,##0';
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF047857' } };
    }
  }

  await downloadWorkbook(wb, `rekap-payroll-${monthKey}.xlsx`);
}
