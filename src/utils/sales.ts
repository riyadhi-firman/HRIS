import * as XLSX from 'xlsx';
import {
  BoqLineCategory,
  BoqLineItem,
  BoqRecord,
  BoqStatus,
  CustomerPoRecord,
  CustomerPoStatus,
  Employee,
  EmployeeSalaryOverride,
  ExpenseClaim,
  OvertimeRequest,
  PayrollSettings,
  ProjectInvoiceRecord,
  ProjectInvoiceStatus,
  QuotationRecord,
  QuotationStatus,
  TaskToolRequest,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { formatDisplayDateID } from './date';
import { formatRupiah } from './payroll';

export const BOQ_CATEGORIES: BoqLineCategory[] = [
  'Perangkat Aktif',
  'Kabel & Fiber',
  'Aksesori & Pasif',
  'Jasa Instalasi',
  'Lainnya',
];

export const BOQ_STATUS_STYLE: Record<BoqStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  'Siap Ditawarkan': 'bg-sky-50 text-sky-800 border-sky-200',
  Dikonversi: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export const QUOTATION_STATUS_STYLE: Record<QuotationStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Terkirim: 'bg-sky-50 text-sky-800 border-sky-200',
  Negosiasi: 'bg-amber-50 text-amber-800 border-amber-200',
  Deal: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Ditolak: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const CUSTOMER_PO_STATUS_STYLE: Record<CustomerPoStatus, string> = {
  Aktif: 'bg-sky-50 text-sky-800 border-sky-200',
  Berjalan: 'bg-amber-50 text-amber-800 border-amber-200',
  Selesai: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Dibatalkan: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const INVOICE_STATUS_STYLE: Record<ProjectInvoiceStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Terbit: 'bg-sky-50 text-sky-800 border-sky-200',
  Lunas: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Jatuh Tempo': 'bg-rose-50 text-rose-700 border-rose-200',
};

function monthPrefixFromDate(dateISO?: string): string {
  const clean = (dateISO || new Date().toISOString().slice(0, 10)).replace(/[^0-9]/g, '');
  return clean.slice(0, 6) || new Date().toISOString().slice(0, 7).replace('-', '');
}

function nextSequenceNumber(existingNumbers: string[], prefix: string): string {
  const regex = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`);
  let max = 0;
  for (const num of existingNumbers) {
    const m = num.match(regex);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

export function generateBoqNumber(existing: BoqRecord[], dateISO?: string): string {
  const prefix = `BOQ-${monthPrefixFromDate(dateISO)}`;
  return nextSequenceNumber(
    existing.map((r) => r.boqNumber),
    prefix,
  );
}

export function generateQuotationNumber(existing: QuotationRecord[], dateISO?: string): string {
  const prefix = `QUO-${monthPrefixFromDate(dateISO)}`;
  return nextSequenceNumber(
    existing.map((r) => r.quotationNumber),
    prefix,
  );
}

export function generateCustomerPoInternalRef(
  existing: CustomerPoRecord[],
  dateISO?: string,
): string {
  const prefix = `PO-CL-${monthPrefixFromDate(dateISO)}`;
  return nextSequenceNumber(
    existing.map((r) => r.internalRef),
    prefix,
  );
}

export function generateInvoiceNumber(
  existing: ProjectInvoiceRecord[],
  dateISO?: string,
): string {
  const prefix = `INV-${monthPrefixFromDate(dateISO)}`;
  return nextSequenceNumber(
    existing.map((r) => r.invoiceNumber),
    prefix,
  );
}

export function guessBoqCategoryFromType(itemType: string, itemName = ''): BoqLineCategory {
  const combined = `${itemType} ${itemName}`.toLowerCase();
  if (/(jasa|instalasi|tarik|splicing|konfigurasi|survey|terminasi)/.test(combined)) {
    return 'Jasa Instalasi';
  }
  if (/(kabel|fiber|dropcore|utp|patch|core|fo|hdpe|conduit|duct)/.test(combined)) {
    return 'Kabel & Fiber';
  }
  if (/(router|mikrotik|switch|olt|ont|onu|ap|access point|server|radio|media converter|sfp|modem)/.test(combined)) {
    return 'Perangkat Aktif';
  }
  if (/(odp|odc|ros|klem|tiang|konektor|connector|pigtail|splitter|baut|tray|rak|rack|seal|label|adaptor)/.test(combined)) {
    return 'Aksesori & Pasif';
  }
  return 'Lainnya';
}

export function computeLineUnitPrice(unitCost: number, marginPercent: number): number {
  const safeCost = Math.max(0, Number.isFinite(unitCost) ? unitCost : 0);
  const safeMargin = Number.isFinite(marginPercent) ? marginPercent : 0;
  return Math.round(safeCost * (1 + safeMargin / 100));
}

export interface SalesTotals {
  costSubtotal: number;
  sellSubtotal: number;
  discountAmount: number;
  dpp: number;
  ppnPercent: number;
  ppnAmount: number;
  grandTotal: number;
  estimatedGrossProfit: number;
  estimatedMarginPercent: number;
}

export function computeBoqTotals(
  lines: BoqLineItem[],
  discountAmount = 0,
  ppnPercent = 11,
): SalesTotals {
  let costSubtotal = 0;
  let sellSubtotal = 0;
  for (const line of lines) {
    const qty = Math.max(0, Number(line.qty) || 0);
    const unitCost = Math.max(0, Number(line.unitCost) || 0);
    const unitPrice = Math.max(0, Number(line.unitPrice) || 0);
    costSubtotal += qty * unitCost;
    sellSubtotal += qty * unitPrice;
  }
  const safeDiscount = Math.min(sellSubtotal, Math.max(0, Number(discountAmount) || 0));
  const dpp = Math.max(0, sellSubtotal - safeDiscount);
  const safePpn = Math.min(100, Math.max(0, Number(ppnPercent) || 0));
  const ppnAmount = Math.round((dpp * safePpn) / 100);
  const grandTotal = dpp + ppnAmount;
  const estimatedGrossProfit = dpp - costSubtotal;
  const estimatedMarginPercent = dpp > 0 ? (estimatedGrossProfit / dpp) * 100 : 0;
  return {
    costSubtotal: Math.round(costSubtotal),
    sellSubtotal: Math.round(sellSubtotal),
    discountAmount: Math.round(safeDiscount),
    dpp: Math.round(dpp),
    ppnPercent: safePpn,
    ppnAmount,
    grandTotal: Math.round(grandTotal),
    estimatedGrossProfit: Math.round(estimatedGrossProfit),
    estimatedMarginPercent,
  };
}

export function computeEffectiveInvoiceStatus(
  inv: ProjectInvoiceRecord,
  todayISO = new Date().toISOString().slice(0, 10),
): ProjectInvoiceStatus {
  if (inv.status === 'Terbit' && inv.dueDate && inv.dueDate < todayISO) {
    return 'Jatuh Tempo';
  }
  return inv.status;
}

export function formatBoqLinesToToolsText(lines: BoqLineItem[]): string {
  return lines
    .filter((l) => l.category !== 'Jasa Instalasi' && l.qty > 0 && l.name.trim())
    .map((l) => `${l.qty}x ${l.name.trim()}`)
    .join('\n');
}

export interface ProjectActualHppResult {
  actualCost: number;
  requestCount: number;
  lineCount: number;
  details: Array<{
    requestNumber: string;
    itemName: string;
    unit: string;
    netQty: number;
    unitPrice: number;
    total: number;
  }>;
}

export function computeProjectActualHpp(
  po: CustomerPoRecord,
  taskToolRequests: TaskToolRequest[],
  catalog: ToolMaterialItem[],
): ProjectActualHppResult {
  const byId = new Map<string, ToolMaterialItem>();
  const byCode = new Map<string, ToolMaterialItem>();
  const byName = new Map<string, ToolMaterialItem>();
  for (const item of catalog) {
    byId.set(item.id, item);
    if (item.code) byCode.set(item.code.trim().toLowerCase(), item);
    byName.set(item.name.trim().toLowerCase(), item);
  }

  const linkedSet = new Set(po.linkedTaskIds || []);
  const matchedRequests = taskToolRequests.filter((req) => {
    if (linkedSet.has(req.taskId)) return true;
    // Fallback matching only if the PO has no explicitly linked tasks yet and customer name matches exactly
    if (linkedSet.size === 0 && po.customerName.trim()) {
      return (
        req.customerName.trim().toLowerCase() === po.customerName.trim().toLowerCase() &&
        req.taskDate >= po.poDate
      );
    }
    return false;
  });

  const details: ProjectActualHppResult['details'] = [];
  let actualCost = 0;

  for (const req of matchedRequests) {
    for (const line of req.items) {
      const issued = Math.max(0, Number(line.qtyIssued) || 0);
      const returned = Math.max(0, Number(line.qtyReturned) || 0);
      const netQty = Math.max(0, issued - returned);
      if (netQty <= 0) continue;
      // Only count habis_pakai or unreturned assets when calculating HPP consumption
      if (line.returnType !== 'habis_pakai' && req.status === 'Selesai') continue;
      const cat =
        (line.itemId ? byId.get(line.itemId) : undefined) ||
        (line.itemCode ? byCode.get(line.itemCode.trim().toLowerCase()) : undefined) ||
        byName.get(line.itemName.trim().toLowerCase());
      const unitPrice = Math.max(0, Number(cat?.unitPrice) || 0);
      const total = netQty * unitPrice;
      actualCost += total;
      details.push({
        requestNumber: req.requestNumber,
        itemName: line.itemName,
        unit: line.unit,
        netQty,
        unitPrice,
        total,
      });
    }
  }

  return {
    actualCost: Math.round(actualCost),
    requestCount: matchedRequests.length,
    lineCount: details.length,
    details,
  };
}

export function exportBoqToExcel(boq: BoqRecord): void {
  const totals = computeBoqTotals(boq.lines, boq.discountAmount, boq.ppnPercent);
  const rows: Array<Record<string, string | number>> = [
    {
      No: '',
      Kategori: 'BILL OF QUANTITY (BoQ)',
      Kode: boq.boqNumber,
      'Nama Item / Uraian': boq.title,
      Spesifikasi: boq.customerName,
      Qty: '',
      Satuan: '',
      'HPP Satuan': '',
      'Total HPP': '',
      'Harga Jual Satuan': '',
      'Total Harga Jual': '',
    },
    {
      No: '',
      Kategori: 'Tanggal',
      Kode: formatDisplayDateID(boq.createdDate),
      'Nama Item / Uraian': `PIC: ${boq.customerPic || '-'}`,
      Spesifikasi: boq.customerAddress || '-',
      Qty: '',
      Satuan: '',
      'HPP Satuan': '',
      'Total HPP': '',
      'Harga Jual Satuan': '',
      'Total Harga Jual': '',
    },
    {},
  ];

  boq.lines.forEach((line, idx) => {
    rows.push({
      No: idx + 1,
      Kategori: line.category,
      Kode: line.itemCode || '-',
      'Nama Item / Uraian': line.name,
      Spesifikasi: line.spec || '',
      Qty: line.qty,
      Satuan: line.unit,
      'HPP Satuan': line.unitCost,
      'Total HPP': line.qty * line.unitCost,
      'Harga Jual Satuan': line.unitPrice,
      'Total Harga Jual': line.qty * line.unitPrice,
    });
  });

  rows.push({});
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': 'Subtotal',
    'Total HPP': totals.costSubtotal,
    'Total Harga Jual': totals.sellSubtotal,
  });
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': 'Diskon',
    'Total Harga Jual': -totals.discountAmount,
  });
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': 'DPP (Setelah Diskon)',
    'Total Harga Jual': totals.dpp,
  });
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': `PPN (${totals.ppnPercent}%)`,
    'Total Harga Jual': totals.ppnAmount,
  });
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': 'GRAND TOTAL',
    'Total Harga Jual': totals.grandTotal,
  });
  rows.push({
    No: '',
    Kategori: '',
    Kode: '',
    'Nama Item / Uraian': 'Estimasi Laba Kotor (DPP - HPP)',
    'Total Harga Jual': totals.estimatedGrossProfit,
    Spesifikasi: `${totals.estimatedMarginPercent.toFixed(1)}%`,
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 18 },
    { wch: 14 },
    { wch: 34 },
    { wch: 24 },
    { wch: 8 },
    { wch: 10 },
    { wch: 15 },
    { wch: 16 },
    { wch: 17 },
    { wch: 18 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BoQ');
  const safeNo = boq.boqNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `${safeNo}.xlsx`);
}

export function formatShortRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return formatRupiah(value);
}

export function addDaysISO(dateISO: string, days: number): string {
  const dt = new Date(`${dateISO}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateISO;
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`);
  const b = new Date(`${toISO}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export interface ProjectFullHppResult {
  materialCost: number;
  materialRequestCount: number;
  materialDetails: ProjectActualHppResult['details'];
  expenseCost: number;
  pendingExpenseCost: number;
  expenseDetails: Array<{
    id: string;
    date: string;
    employeeName: string;
    type: string;
    description: string;
    status: string;
    amount: number;
  }>;
  overtimeCost: number;
  overtimeHours: number;
  overtimeDetails: Array<{
    id: string;
    date: string;
    employeeName: string;
    hours: number;
    rate: number;
    reason: string;
    amount: number;
  }>;
  totalActualCost: number;
}

export function computeProjectFullHpp(params: {
  po: CustomerPoRecord;
  taskToolRequests: TaskToolRequest[];
  catalog: ToolMaterialItem[];
  workTasks: WorkTask[];
  expenseClaims: ExpenseClaim[];
  overtimeRequests: OvertimeRequest[];
  employees: Employee[];
  payrollSettings: PayrollSettings;
  salaryOverrides: Record<string, EmployeeSalaryOverride>;
}): ProjectFullHppResult {
  const {
    po,
    taskToolRequests,
    catalog,
    workTasks,
    expenseClaims,
    overtimeRequests,
    employees,
    payrollSettings,
    salaryOverrides,
  } = params;

  const mat = computeProjectActualHpp(po, taskToolRequests, catalog);
  const empById = new Map(employees.map((e) => [e.id, e]));
  const linkedTaskSet = new Set(po.linkedTaskIds || []);
  const linkedTasks = workTasks.filter(
    (t) => linkedTaskSet.has(t.id) || t.customerPoId === po.id,
  );
  const poCustLower = po.customerName.trim().toLowerCase();

  // Map (employeeId + date) -> matched for automatic overtime linking when not explicitly tagged
  const taskEmpDateKeys = new Set<string>();
  for (const t of linkedTasks) {
    for (const empId of t.assigneeIds || []) {
      taskEmpDateKeys.add(`${empId}::${t.date}`);
    }
  }

  let expenseCost = 0;
  let pendingExpenseCost = 0;
  const expenseDetails: ProjectFullHppResult['expenseDetails'] = [];
  for (const claim of expenseClaims) {
    if (claim.status === 'Ditolak') continue;
    const matchByPo = claim.customerPoId === po.id;
    const matchByTask = Boolean(claim.taskId && linkedTaskSet.has(claim.taskId));
    const matchByCustomer =
      !claim.customerPoId &&
      !claim.taskId &&
      Boolean(poCustLower && claim.customerName?.trim().toLowerCase() === poCustLower) &&
      claim.date >= po.poDate;
    if (!matchByPo && !matchByTask && !matchByCustomer) continue;

    const amount = Math.max(0, Number(claim.amount) || 0);
    if (claim.status === 'Disetujui' || claim.status === 'Dibayar') {
      expenseCost += amount;
    } else {
      pendingExpenseCost += amount;
    }
    expenseDetails.push({
      id: claim.id,
      date: claim.date,
      employeeName: empById.get(claim.employeeId)?.name ?? claim.employeeId,
      type: claim.type,
      description: claim.description || '-',
      status: claim.status,
      amount,
    });
  }

  let overtimeCost = 0;
  let overtimeHours = 0;
  const overtimeDetails: ProjectFullHppResult['overtimeDetails'] = [];
  for (const ot of overtimeRequests) {
    if (ot.status !== 'Disetujui') continue;
    const matchByPo = ot.customerPoId === po.id;
    const matchByTaskDate =
      !ot.customerPoId && taskEmpDateKeys.has(`${ot.employeeId}::${ot.date}`);
    if (!matchByPo && !matchByTaskDate) continue;

    const hours = Math.max(0, Number(ot.hours) || 0);
    const rate = Math.max(
      0,
      Number(
        salaryOverrides[ot.employeeId]?.overtimeHourlyRate ??
          payrollSettings.overtimeHourlyRate,
      ) || 0,
    );
    const amount = Math.round(hours * rate);
    overtimeHours += hours;
    overtimeCost += amount;
    overtimeDetails.push({
      id: ot.id,
      date: ot.date,
      employeeName: empById.get(ot.employeeId)?.name ?? ot.employeeId,
      hours,
      rate,
      reason: ot.reason || '-',
      amount,
    });
  }

  return {
    materialCost: mat.actualCost,
    materialRequestCount: mat.requestCount,
    materialDetails: mat.details,
    expenseCost: Math.round(expenseCost),
    pendingExpenseCost: Math.round(pendingExpenseCost),
    expenseDetails,
    overtimeCost: Math.round(overtimeCost),
    overtimeHours,
    overtimeDetails,
    totalActualCost: Math.round(mat.actualCost + expenseCost + overtimeCost),
  };
}

export interface ArAgingBuckets {
  current: number; // Belum jatuh tempo
  d1_30: number; // Lewat 1–30 hari
  d31_60: number; // Lewat 31–60 hari
  d61_90: number; // Lewat 61–90 hari
  d90_plus: number; // Lewat > 90 hari
  total: number;
  count: number;
}

export interface CustomerArAgingRow extends ArAgingBuckets {
  customerName: string;
  customerPic: string;
  customerPhone?: string;
  oldestDueDate: string;
  maxDaysOverdue: number;
  invoices: ProjectInvoiceRecord[];
}

export interface ArAgingSummary {
  totals: ArAgingBuckets;
  byCustomer: CustomerArAgingRow[];
}

export function computeArAging(
  invoices: ProjectInvoiceRecord[],
  todayISO = new Date().toISOString().slice(0, 10),
): ArAgingSummary {
  const totals: ArAgingBuckets = {
    current: 0,
    d1_30: 0,
    d31_60: 0,
    d61_90: 0,
    d90_plus: 0,
    total: 0,
    count: 0,
  };
  const map = new Map<string, CustomerArAgingRow>();

  for (const inv of invoices) {
    if (inv.status === 'Draft' || inv.status === 'Lunas') continue;
    const daysOverdue = inv.dueDate ? diffDaysISO(inv.dueDate, todayISO) : 0;
    const amt = Math.max(0, Number(inv.totalAmount) || 0);
    const key = inv.customerName.trim().toLowerCase() || inv.customerName;

    let row = map.get(key);
    if (!row) {
      row = {
        customerName: inv.customerName,
        customerPic: inv.customerPic || '',
        customerPhone: inv.customerPhone,
        current: 0,
        d1_30: 0,
        d31_60: 0,
        d61_90: 0,
        d90_plus: 0,
        total: 0,
        count: 0,
        oldestDueDate: inv.dueDate,
        maxDaysOverdue: Math.max(0, daysOverdue),
        invoices: [],
      };
      map.set(key, row);
    }

    const bucket: keyof Pick<ArAgingBuckets, 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus'> =
      daysOverdue <= 0
        ? 'current'
        : daysOverdue <= 30
          ? 'd1_30'
          : daysOverdue <= 60
            ? 'd31_60'
            : daysOverdue <= 90
              ? 'd61_90'
              : 'd90_plus';

    totals[bucket] += amt;
    totals.total += amt;
    totals.count += 1;

    row[bucket] += amt;
    row.total += amt;
    row.count += 1;
    row.maxDaysOverdue = Math.max(row.maxDaysOverdue, Math.max(0, daysOverdue));
    if (inv.dueDate && (!row.oldestDueDate || inv.dueDate < row.oldestDueDate)) {
      row.oldestDueDate = inv.dueDate;
    }
    row.invoices.push(inv);
  }

  const byCustomer = Array.from(map.values()).sort(
    (a, b) => b.maxDaysOverdue - a.maxDaysOverdue || b.total - a.total,
  );

  return { totals, byCustomer };
}

export function getInvoicesNeedingReminder(
  invoices: ProjectInvoiceRecord[],
  daysBefore = 7,
  todayISO = new Date().toISOString().slice(0, 10),
): Array<{ invoice: ProjectInvoiceRecord; daysUntilDue: number }> {
  const result: Array<{ invoice: ProjectInvoiceRecord; daysUntilDue: number }> = [];
  for (const inv of invoices) {
    if (inv.status === 'Draft' || inv.status === 'Lunas' || !inv.dueDate) continue;
    const daysUntilDue = diffDaysISO(todayISO, inv.dueDate);
    if (daysUntilDue <= daysBefore) {
      result.push({ invoice: inv, daysUntilDue });
    }
  }
  return result.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export function buildInvoiceReminderDigestMessage(
  companyName: string,
  items: Array<{ invoice: ProjectInvoiceRecord; daysUntilDue: number }>,
): string {
  const overdue = items.filter((i) => i.daysUntilDue < 0);
  const dueSoon = items.filter((i) => i.daysUntilDue >= 0);
  const totalOutstanding = items.reduce((s, i) => s + i.invoice.totalAmount, 0);
  const lines: string[] = [
    `[${companyName}] Pengingat Tagihan & Jatuh Tempo Invoice`,
    `Total ${items.length} invoice (${formatRupiah(totalOutstanding)})`,
    '',
  ];
  if (overdue.length > 0) {
    lines.push(`⚠️ Sudah Jatuh Tempo (${overdue.length}):`);
    for (const { invoice, daysUntilDue } of overdue.slice(0, 12)) {
      lines.push(
        `• ${invoice.invoiceNumber} — ${invoice.customerName}: ${formatRupiah(invoice.totalAmount)} (lewat ${Math.abs(daysUntilDue)} hr, jt ${formatDisplayDateID(invoice.dueDate)})`,
      );
    }
    lines.push('');
  }
  if (dueSoon.length > 0) {
    lines.push(`⏰ Mendekati Jatuh Tempo (${dueSoon.length}):`);
    for (const { invoice, daysUntilDue } of dueSoon.slice(0, 12)) {
      const label = daysUntilDue === 0 ? 'hari ini' : `H-${daysUntilDue}`;
      lines.push(
        `• ${invoice.invoiceNumber} — ${invoice.customerName}: ${formatRupiah(invoice.totalAmount)} (${label}, jt ${formatDisplayDateID(invoice.dueDate)})`,
      );
    }
    lines.push('');
  }
  lines.push('Mohon tindak lanjut penagihan melalui menu Penjualan & BoQ → Invoice / Umur Piutang.');
  return lines.join('\n').trim();
}

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

export function sanitizeAttachmentFilename(name: string): string {
  return name.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'lampiran';
}

export function readSafeAttachmentFile(
  file: File,
): Promise<
  | { ok: true; name: string; dataUrl: string; type: string }
  | { ok: false; error: string }
> {
  return new Promise((resolve) => {
    if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
      resolve({
        ok: false,
        error: 'Format file tidak didukung. Gunakan PDF, PNG, JPG, atau WEBP.',
      });
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      resolve({
        ok: false,
        error: 'Ukuran file maksimal 2 MB agar penyimpanan lokal tetap aman.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:')) {
        resolve({ ok: false, error: 'Gagal membaca isi file.' });
        return;
      }
      resolve({
        ok: true,
        name: sanitizeAttachmentFilename(file.name),
        dataUrl,
        type: file.type,
      });
    };
    reader.onerror = () => resolve({ ok: false, error: 'Gagal membaca file lampiran.' });
    reader.readAsDataURL(file);
  });
}

