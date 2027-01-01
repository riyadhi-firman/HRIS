import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanyProfile, PayrollStatus } from '../types';
import { formatDisplayDateID, MONTH_NAMES_TITLE_ID } from './date';
import { isSafeImageDataUrl } from './attendance';
import { formatRupiah, formatTerbilangRupiah, PayrollRow } from './payroll';

const NAVY: [number, number, number] = [22, 58, 108];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_700: [number, number, number] = [51, 65, 85];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_50: [number, number, number] = [248, 250, 252];
const EMERALD_700: [number, number, number] = [4, 120, 87];
const EMERALD_50: [number, number, number] = [236, 253, 245];
const ROSE_700: [number, number, number] = [190, 18, 60];
const AMBER_700: [number, number, number] = [180, 83, 9];
const AMBER_50: [number, number, number] = [255, 251, 235];
const BLUE_700: [number, number, number] = [29, 78, 216];
const BLUE_50: [number, number, number] = [239, 246, 255];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

function getStatusColors(status: PayrollStatus): {
  bg: [number, number, number];
  fg: [number, number, number];
  border: [number, number, number];
} {
  if (status === 'Dibayar') {
    return { bg: EMERALD_50, fg: EMERALD_700, border: [16, 185, 129] };
  }
  if (status === 'Final') {
    return { bg: BLUE_50, fg: BLUE_700, border: [59, 130, 246] };
  }
  return { bg: AMBER_50, fg: AMBER_700, border: [245, 158, 11] };
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  if (dataUrl.startsWith('data:image/webp')) {
    return 'WEBP';
  }
  return 'PNG';
}

function sanitizeFilenamePart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'karyawan';
}

export interface PayslipPdfRenderOptions {
  company?: CompanyProfile;
  monthKey: string;
  status: PayrollStatus;
  signatoryName?: string;
  signatoryTitle?: string;
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const maybe = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof maybe?.finalY === 'number' ? maybe.finalY : fallback;
}

function renderPayslipPage(
  doc: jsPDF,
  row: PayrollRow,
  options: PayslipPdfRenderOptions,
): void {
  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const monthLabel = formatMonthLabel(options.monthKey);
  const companyName = options.company?.name || 'Perusahaan';
  const companyUnit = options.company?.unit || '';
  const companyAddress = options.company?.address || '';
  const signatoryName =
    options.signatoryName || options.company?.directorName || 'HR & Finance';
  const signatoryTitle = options.signatoryTitle || 'HR & Finance';

  // Top navy accent bar
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 4, 'F');

  let y = 13;
  let textStartX = marginX;

  // Company logo (optional)
  if (options.company?.logoDataUrl && isSafeImageDataUrl(options.company.logoDataUrl)) {
    try {
      doc.addImage(
        options.company.logoDataUrl,
        detectImageFormat(options.company.logoDataUrl),
        marginX,
        y - 2,
        16,
        16,
      );
      textStartX = marginX + 20;
    } catch {
      textStartX = marginX;
    }
  }

  // Company identity (left)
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(companyName.toUpperCase(), textStartX, y + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_700);
  if (companyUnit) {
    doc.text(companyUnit, textStartX, y + 7.5);
  }
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(companyAddress, 100) as string[];
    doc.setTextColor(...SLATE_500);
    doc.setFontSize(7.5);
    doc.text(addrLines.slice(0, 2), textStartX, y + (companyUnit ? 11.5 : 8));
  }

  // Slip title + status badge (right)
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SLIP GAJI', pageWidth - marginX, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_700);
  doc.text(`Periode: ${monthLabel}`, pageWidth - marginX, y + 6.5, { align: 'right' });
  doc.text(`No: ${row.slipNumber}`, pageWidth - marginX, y + 10.5, { align: 'right' });

  const st = getStatusColors(options.status);
  const badgeLabel = options.status.toUpperCase();
  const badgeW = 24;
  const badgeH = 5.5;
  doc.setFillColor(...st.bg);
  doc.setDrawColor(...st.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(pageWidth - marginX - badgeW, y + 12.5, badgeW, badgeH, 1.2, 1.2, 'FD');
  doc.setTextColor(...st.fg);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(badgeLabel, pageWidth - marginX - badgeW / 2, y + 16.2, { align: 'center' });

  y += 22;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;

  // Employee & payment info box
  const infoBoxH = 26;
  doc.setFillColor(...SLATE_50);
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, infoBoxH, 1.5, 1.5, 'FD');

  const leftColX = marginX + 3.5;
  const leftValX = marginX + 27;
  const rightColX = marginX + contentWidth / 2 + 4;
  const rightValX = rightColX + 25;

  const drawInfoRow = (
    lx: number,
    vx: number,
    ry: number,
    label: string,
    value: string,
    bold = false,
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_500);
    doc.text(label, lx, ry);
    doc.setTextColor(...SLATE_900);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(`: ${value || '-'}`, vx, ry);
  };

  drawInfoRow(leftColX, leftValX, y + 5.5, 'Nama', row.name, true);
  drawInfoRow(leftColX, leftValX, y + 10.5, 'NIK', row.nik);
  drawInfoRow(leftColX, leftValX, y + 15.5, 'Jabatan', row.position);
  drawInfoRow(leftColX, leftValX, y + 20.5, 'Divisi', row.divisionName);

  const bankDisplay = row.bankName
    ? `${row.bankName}${row.bankAccountNumber ? ` · ${row.bankAccountNumber}` : ''}`
    : '-';
  drawInfoRow(rightColX, rightValX, y + 5.5, 'Tgl. Gajian', formatDisplayDateID(row.payDate));
  drawInfoRow(rightColX, rightValX, y + 10.5, 'Status PTKP', row.ptkpStatus || 'TK/0');
  drawInfoRow(rightColX, rightValX, y + 15.5, 'NPWP', row.npwp || '-');
  drawInfoRow(rightColX, rightValX, y + 20.5, 'Rekening', bankDisplay);

  y += infoBoxH + 4;

  // Attendance summary strip
  const stats = [
    ['Hadir', `${row.presentDays} hr`],
    ['Terlambat', `${row.lateDays} hr`],
    ['Sakit/Izin/Cuti', `${row.sickDays + row.permitDays + row.leaveDays} hr`],
    ['Alpha', `${row.alphaDays} hr`],
    ['Piket Libur', `${row.holidayDutyDays} hr`],
    ['Lembur', `${row.overtimeHours} jam`],
  ];
  const cellW = contentWidth / stats.length;
  doc.setDrawColor(...SLATE_200);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(marginX, y, contentWidth, 12, 1.2, 1.2, 'FD');
  stats.forEach(([label, value], i) => {
    const cx = marginX + cellW * i;
    if (i > 0) {
      doc.setDrawColor(...SLATE_200);
      doc.line(cx, y, cx, y + 12);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...SLATE_500);
    doc.text(label, cx + cellW / 2, y + 4.3, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text(value, cx + cellW / 2, y + 9.2, { align: 'center' });
  });

  y += 16;

  // Build Pendapatan rows
  const earningsBody: Array<[string, string]> = [
    ['Gaji Pokok', formatRupiah(row.baseSalary)],
  ];
  if (row.positionAllowance > 0) {
    earningsBody.push(['Tunjangan Jabatan', formatRupiah(row.positionAllowance)]);
  }
  if (row.mealAllowance > 0) {
    earningsBody.push(['Tunjangan Makan', formatRupiah(row.mealAllowance)]);
  }
  if (row.transportAllowance > 0) {
    earningsBody.push(['Tunjangan Transport', formatRupiah(row.transportAllowance)]);
  }
  if (row.otherAllowance > 0) {
    earningsBody.push(['Tunjangan Lainnya', formatRupiah(row.otherAllowance)]);
  }
  if (row.overtimePay > 0) {
    earningsBody.push([`Upah Lembur (${row.overtimeHours} jam)`, formatRupiah(row.overtimePay)]);
  }
  if (row.holidayDutyPay > 0) {
    earningsBody.push([
      `Bonus Piket Libur (${row.holidayDutyDays} hr)`,
      formatRupiah(row.holidayDutyPay),
    ]);
  }
  if (row.bonusThr > 0) {
    earningsBody.push(['Bonus / THR', formatRupiah(row.bonusThr)]);
  }
  if (row.reimbursement > 0) {
    earningsBody.push(['Reimbursement', formatRupiah(row.reimbursement)]);
  }
  row.extraEarnings.forEach((it) => {
    earningsBody.push([it.label, formatRupiah(it.amount)]);
  });

  // Build Potongan rows
  const deductionsBody: Array<[string, string]> = [];
  if (row.lateDeduction > 0) {
    deductionsBody.push([`Pot. Terlambat (${row.lateDays} hr)`, formatRupiah(row.lateDeduction)]);
  }
  if (row.alphaDeduction > 0) {
    deductionsBody.push([`Pot. Alpha (${row.alphaDays} hr)`, formatRupiah(row.alphaDeduction)]);
  }
  if (row.bpjsKesEmployee > 0) {
    deductionsBody.push(['BPJS Kesehatan (Karyawan)', formatRupiah(row.bpjsKesEmployee)]);
  }
  if (row.jhtEmployee > 0) {
    deductionsBody.push(['BPJS TK — JHT (Karyawan)', formatRupiah(row.jhtEmployee)]);
  }
  if (row.jpEmployee > 0) {
    deductionsBody.push(['BPJS TK — JP (Karyawan)', formatRupiah(row.jpEmployee)]);
  }
  if (row.pph21Amount > 0) {
    deductionsBody.push([`PPh 21 (${row.pph21RatePct}%)`, formatRupiah(row.pph21Amount)]);
  }
  if (row.cashAdvanceDeduction > 0) {
    deductionsBody.push(['Pot. Kasbon / Pinjaman', formatRupiah(row.cashAdvanceDeduction)]);
  }
  if (row.otherDeduction > 0) {
    deductionsBody.push(['Potongan Lainnya', formatRupiah(row.otherDeduction)]);
  }
  row.extraDeductions.forEach((it) => {
    deductionsBody.push([it.label, formatRupiah(it.amount)]);
  });
  if (deductionsBody.length === 0) {
    deductionsBody.push(['Tidak ada potongan', formatRupiah(0)]);
  }

  // Side-by-side earnings and deductions tables
  const tableGap = 5;
  const halfWidth = (contentWidth - tableGap) / 2;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: pageWidth - marginX - halfWidth },
    tableWidth: halfWidth,
    head: [['PENDAPATAN (PENERIMAAN)', 'JUMLAH']],
    body: earningsBody,
    foot: [['TOTAL PENDAPATAN (BRUTO)', formatRupiah(row.grossPay)]],
    theme: 'grid',
    styles: {
      fontSize: 7.7,
      cellPadding: 2.2,
      lineColor: SLATE_200,
      lineWidth: 0.2,
      textColor: SLATE_900,
    },
    headStyles: {
      fillColor: EMERALD_700,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: EMERALD_50,
      textColor: EMERALD_700,
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: halfWidth * 0.64 },
      1: { cellWidth: halfWidth * 0.36, halign: 'right' },
    },
  });
  const earnEndY = getLastAutoTableY(doc, y + 30);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX + halfWidth + tableGap, right: marginX },
    tableWidth: halfWidth,
    head: [['POTONGAN', 'JUMLAH']],
    body: deductionsBody,
    foot: [['TOTAL POTONGAN', formatRupiah(row.totalDeductions)]],
    theme: 'grid',
    styles: {
      fontSize: 7.7,
      cellPadding: 2.2,
      lineColor: SLATE_200,
      lineWidth: 0.2,
      textColor: SLATE_900,
    },
    headStyles: {
      fillColor: ROSE_700,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [255, 241, 242],
      textColor: ROSE_700,
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: halfWidth * 0.64 },
      1: { cellWidth: halfWidth * 0.36, halign: 'right' },
    },
  });
  const dedEndY = getLastAutoTableY(doc, y + 30);

  y = Math.max(earnEndY, dedEndY) + 6;

  // Net Pay (Take Home Pay) highlight box
  const thpBoxH = 22;
  doc.setFillColor(...NAVY);
  doc.roundedRect(marginX, y, contentWidth, thpBoxH, 1.8, 1.8, 'F');

  doc.setTextColor(191, 219, 254);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('GAJI BERSIH (TAKE HOME PAY)', marginX + 5, y + 7);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(formatRupiah(row.netPay), pageWidth - marginX - 5, y + 9.5, { align: 'right' });

  doc.setTextColor(219, 234, 254);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.6);
  const terbilangLines = doc.splitTextToSize(
    `Terbilang: ${formatTerbilangRupiah(row.netPay)}`,
    contentWidth - 10,
  ) as string[];
  doc.text(terbilangLines.slice(0, 2), marginX + 5, y + 14.5);

  y += thpBoxH + 5;

  // Company BPJS contribution (informational)
  if (row.bpjsCompanyTotal > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'IURAN BPJS DITANGGUNG PERUSAHAAN (INFORMASI — TIDAK MEMOTONG GAJI)',
          'JUMLAH',
        ],
      ],
      body: [
        [
          `BPJS Kesehatan: ${formatRupiah(row.bpjsKesCompany)}  ·  JHT: ${formatRupiah(row.jhtCompany)}  ·  JP: ${formatRupiah(row.jpCompany)}  ·  JKK: ${formatRupiah(row.jkkCompany)}  ·  JKM: ${formatRupiah(row.jkmCompany)}`,
          formatRupiah(row.bpjsCompanyTotal),
        ],
      ],
      theme: 'grid',
      styles: {
        fontSize: 7.2,
        cellPadding: 2.3,
        textColor: SLATE_700,
        lineColor: SLATE_200,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: BLUE_50,
        textColor: NAVY,
        fontStyle: 'bold',
        fontSize: 7,
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.78 },
        1: { cellWidth: contentWidth * 0.22, halign: 'right', fontStyle: 'bold' },
      },
    });
    y = getLastAutoTableY(doc, y + 16) + 5;
  }

  // Bank transfer recipient note
  if (row.bankName || row.bankAccountNumber) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_700);
    doc.text(
      `Pembayaran ditransfer ke: ${row.bankName || '-'} · No. Rek: ${row.bankAccountNumber || '-'} · a.n. ${row.bankAccountHolder || row.name}`,
      marginX,
      y + 2,
    );
    y += 9;
  } else {
    y += 4;
  }

  // Signatures
  const sigTopY = Math.max(y + 4, 210);
  const sigWidth = 60;
  const leftSigCenter = marginX + sigWidth / 2;
  const rightSigCenter = pageWidth - marginX - sigWidth / 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_700);
  doc.text(`Dicetak pada: ${formatDisplayDateID(row.payDate)}`, rightSigCenter, sigTopY - 6, {
    align: 'center',
  });
  doc.text('Disetujui oleh,', leftSigCenter, sigTopY, { align: 'center' });
  doc.text('Diterima oleh,', rightSigCenter, sigTopY, { align: 'center' });

  doc.setDrawColor(...SLATE_500);
  doc.setLineWidth(0.3);
  doc.line(marginX + 6, sigTopY + 21, marginX + sigWidth - 6, sigTopY + 21);
  doc.line(
    pageWidth - marginX - sigWidth + 6,
    sigTopY + 21,
    pageWidth - marginX - 6,
    sigTopY + 21,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_900);
  doc.text(signatoryName, leftSigCenter, sigTopY + 25.5, { align: 'center' });
  doc.text(row.name, rightSigCenter, sigTopY + 25.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...SLATE_500);
  doc.text(signatoryTitle, leftSigCenter, sigTopY + 29.5, { align: 'center' });
  doc.text(row.position, rightSigCenter, sigTopY + 29.5, { align: 'center' });

  // Watermark notice if Draft
  if (options.status === 'Draft') {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor(...AMBER_700);
    doc.text(
      'Dokumen ini berstatus DRAFT (estimasi) dan dapat berubah sebelum periode dikunci / difinalkan.',
      pageWidth / 2,
      pageHeight - 14,
      { align: 'center' },
    );
  }

  // Footer
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.2);
  doc.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...SLATE_500);
  doc.text(
    `${companyName} · Slip Gaji ${monthLabel} · ${row.slipNumber} (Dokumen Rahasia Karyawan)`,
    marginX,
    pageHeight - 7,
  );
  doc.text(
    new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    pageWidth - marginX,
    pageHeight - 7,
    { align: 'right' },
  );
}

export function exportSinglePayslipPdf(params: {
  row: PayrollRow;
  company?: CompanyProfile;
  monthKey: string;
  status: PayrollStatus;
  signatoryName?: string;
  signatoryTitle?: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderPayslipPage(doc, params.row, {
    company: params.company,
    monthKey: params.monthKey,
    status: params.status,
    signatoryName: params.signatoryName,
    signatoryTitle: params.signatoryTitle,
  });
  const slug = sanitizeFilenamePart(
    params.row.nik && params.row.nik !== '-' ? `${params.row.nik}-${params.row.name}` : params.row.name,
  );
  doc.save(`slip-gaji-${slug}-${params.monthKey}.pdf`);
}

export function exportBulkPayslipsPdf(params: {
  rows: PayrollRow[];
  company?: CompanyProfile;
  monthKey: string;
  getStatus: (employeeId: string) => PayrollStatus;
  signatoryName?: string;
  signatoryTitle?: string;
}): void {
  if (params.rows.length === 0) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  params.rows.forEach((row, index) => {
    if (index > 0) doc.addPage('a4', 'portrait');
    renderPayslipPage(doc, row, {
      company: params.company,
      monthKey: params.monthKey,
      status: params.getStatus(row.employeeId),
      signatoryName: params.signatoryName,
      signatoryTitle: params.signatoryTitle,
    });
  });
  doc.save(`slip-gaji-massal-${params.monthKey}.pdf`);
}
