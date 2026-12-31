import * as XLSX from 'xlsx';
import { CustomerItem, StockMovement, ToolMaterialItem, ToolMaterialType } from '../types';

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cellStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function normalizeHeader(val: unknown): string {
  return cellStr(val)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  for (const alias of aliases) {
    const idx = headers.findIndex((h) => h.includes(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

// ======================= TOOL & MATERIAL EXCEL =======================

export function exportToolsToExcel(items: ToolMaterialItem[]): void {
  const headers = ['No', 'Kode', 'Nama Tool / Material', 'Jenis', 'Satuan', 'Stok', 'Keterangan'];
  const rows = items.map((it, idx) => [
    idx + 1,
    it.code,
    it.name,
    it.type,
    it.unit,
    it.stock,
    it.note,
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 30 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tool & Material');
  XLSX.writeFile(wb, `master-tool-material-${getTodayISO()}.xlsx`);
}

export function downloadToolsTemplate(): void {
  const headers = ['Kode', 'Nama Tool / Material', 'Jenis', 'Satuan', 'Stok', 'Keterangan'];
  const guide = [
    ['Kolom', 'Wajib?', 'Keterangan'],
    ['Kode', 'Tidak', 'Kode unik item, mis. TL-01 atau MT-01'],
    ['Nama Tool / Material', 'Ya', 'Nama lengkap alat atau bahan'],
    ['Jenis', 'Tidak', 'Isi "Tool" atau "Material" (default: Tool)'],
    ['Satuan', 'Tidak', 'Mis. Unit, Pcs, Set, Meter, Roll (default: Unit)'],
    ['Stok', 'Tidak', 'Angka stok awal (default: 0)'],
    ['Keterangan', 'Tidak', 'Spesifikasi, merek, atau lokasi penyimpanan'],
  ];
  const wsData = XLSX.utils.aoa_to_sheet([headers]);
  wsData['!cols'] = [
    { wch: 14 },
    { wch: 30 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 28 },
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guide);
  wsGuide['!cols'] = [{ wch: 22 }, { wch: 10 }, { wch: 48 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan');
  XLSX.writeFile(wb, 'template-master-tool-material.xlsx');
}

export interface ToolsExcelParseResult {
  items: Array<Omit<ToolMaterialItem, 'id'>>;
  skippedCount: number;
  error?: string;
}

export async function parseToolsExcelFile(file: File): Promise<ToolsExcelParseResult> {
  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      return { items: [], skippedCount: 0, error: 'File Excel tidak memiliki sheet.' };
    }
    const ws = wb.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    if (matrix.length < 2) {
      return { items: [], skippedCount: 0, error: 'File tidak berisi baris data.' };
    }

    const headers = matrix[0].map(normalizeHeader);
    const colCode = findColumnIndex(headers, ['kode', 'code']);
    const colName = findColumnIndex(headers, ['nama tool material', 'nama', 'name', 'item', 'tool', 'material']);
    const colType = findColumnIndex(headers, ['jenis', 'tipe', 'type', 'kategori']);
    const colUnit = findColumnIndex(headers, ['satuan', 'unit', 'uom']);
    const colStock = findColumnIndex(headers, ['stok', 'stock', 'qty', 'jumlah']);
    const colNote = findColumnIndex(headers, ['keterangan', 'catatan', 'note', 'deskripsi']);

    if (colName === -1) {
      return {
        items: [],
        skippedCount: 0,
        error: 'Kolom "Nama Tool / Material" tidak ditemukan. Gunakan template Excel yang tersedia.',
      };
    }

    const items: Array<Omit<ToolMaterialItem, 'id'>> = [];
    let skippedCount = 0;

    for (let i = 1; i < matrix.length; i += 1) {
      const row = matrix[i];
      const name = cellStr(row[colName]);
      if (!name) {
        skippedCount += 1;
        continue;
      }
      const rawType = colType !== -1 ? cellStr(row[colType]).toLowerCase() : '';
      const type: ToolMaterialType = rawType.includes('mat') ? 'Material' : 'Tool';
      const stockVal = colStock !== -1 ? Number(String(row[colStock]).replace(',', '.')) : 0;
      const stock = Number.isFinite(stockVal) ? Math.max(0, stockVal) : 0;

      items.push({
        code: colCode !== -1 ? cellStr(row[colCode]).toUpperCase() : '',
        name,
        type,
        unit: colUnit !== -1 && cellStr(row[colUnit]) ? cellStr(row[colUnit]) : 'Unit',
        stock,
        note: colNote !== -1 ? cellStr(row[colNote]) : '',
      });
    }

    if (items.length === 0) {
      return {
        items: [],
        skippedCount,
        error: 'Tidak ada baris valid yang dapat diimpor.',
      };
    }

    return { items, skippedCount };
  } catch {
    return {
      items: [],
      skippedCount: 0,
      error: 'Gagal membaca file Excel. Pastikan format file adalah .xlsx atau .xls.',
    };
  }
}

// ======================= PELANGGAN EXCEL =======================

export function exportCustomersToExcel(items: CustomerItem[]): void {
  const headers = ['No', 'Nama Pelanggan', 'PIC', 'Alamat', 'Layanan'];
  const rows = items.map((c, idx) => [idx + 1, c.name, c.pic, c.address, c.service]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 22 }, { wch: 36 }, { wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Pelanggan');
  XLSX.writeFile(wb, `master-pelanggan-${getTodayISO()}.xlsx`);
}

export function downloadCustomersTemplate(): void {
  const headers = ['Nama Pelanggan', 'PIC', 'Alamat', 'Layanan'];
  const guide = [
    ['Kolom', 'Wajib?', 'Keterangan'],
    ['Nama Pelanggan', 'Ya', 'Nama perusahaan atau pelanggan'],
    ['PIC', 'Tidak', 'Nama atau nomor kontak PIC'],
    ['Alamat', 'Tidak', 'Alamat lokasi pelanggan'],
    ['Layanan', 'Tidak', 'Bisa lebih dari 1 baris (Alt+Enter)'],
  ];
  const wsData = XLSX.utils.aoa_to_sheet([headers]);
  wsData['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 36 }, { wch: 28 }];
  const wsGuide = XLSX.utils.aoa_to_sheet(guide);
  wsGuide['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 44 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan');
  XLSX.writeFile(wb, 'template-master-pelanggan.xlsx');
}

export interface CustomersExcelParseResult {
  items: Array<Omit<CustomerItem, 'id'>>;
  skippedCount: number;
  error?: string;
}

export async function parseCustomersExcelFile(file: File): Promise<CustomersExcelParseResult> {
  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      return { items: [], skippedCount: 0, error: 'File Excel tidak memiliki sheet.' };
    }
    const ws = wb.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    if (matrix.length < 2) {
      return { items: [], skippedCount: 0, error: 'File tidak berisi baris data.' };
    }

    const headers = matrix[0].map(normalizeHeader);
    const colName = findColumnIndex(headers, ['nama pelanggan', 'pelanggan', 'nama', 'customer', 'client']);
    const colPic = findColumnIndex(headers, ['pic', 'kontak', 'contact']);
    const colAddress = findColumnIndex(headers, ['alamat', 'address', 'lokasi']);
    const colService = findColumnIndex(headers, ['layanan', 'service', 'jasa', 'paket']);

    if (colName === -1) {
      return {
        items: [],
        skippedCount: 0,
        error: 'Kolom "Nama Pelanggan" tidak ditemukan. Gunakan template Excel yang tersedia.',
      };
    }

    const items: Array<Omit<CustomerItem, 'id'>> = [];
    let skippedCount = 0;

    for (let i = 1; i < matrix.length; i += 1) {
      const row = matrix[i];
      const name = cellStr(row[colName]);
      if (!name) {
        skippedCount += 1;
        continue;
      }
      items.push({
        name,
        pic: colPic !== -1 ? cellStr(row[colPic]) : '',
        address: colAddress !== -1 ? cellStr(row[colAddress]) : '',
        service: colService !== -1 ? cellStr(row[colService]) : '',
      });
    }

    if (items.length === 0) {
      return {
        items: [],
        skippedCount,
        error: 'Tidak ada baris valid yang dapat diimpor.',
      };
    }

    return { items, skippedCount };
  } catch {
    return {
      items: [],
      skippedCount: 0,
      error: 'Gagal membaca file Excel. Pastikan format file adalah .xlsx atau .xls.',
    };
  }
}

// ======================= KARTU STOK EXCEL =======================

export function exportStockMovementsToExcel(
  movements: StockMovement[],
  label = 'semua-item',
): void {
  const headers = [
    'No',
    'Tanggal',
    'Kode',
    'Nama Item',
    'Tipe',
    'Perubahan',
    'Satuan',
    'Saldo Akhir',
    'Sumber',
    'Keterangan',
  ];
  const rows = movements.map((m, idx) => [
    idx + 1,
    m.date,
    m.itemCode || '-',
    m.itemName,
    m.type === 'in' ? 'Masuk' : m.type === 'out' ? 'Keluar' : 'Penyesuaian',
    m.qtyChange > 0 ? `+${m.qtyChange}` : String(m.qtyChange),
    m.unit || 'Unit',
    m.stockAfter,
    m.source,
    m.note || '-',
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 12 },
    { wch: 28 },
    { wch: 14 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 22 },
    { wch: 36 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kartu Stok');
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'semua';
  XLSX.writeFile(wb, `kartu-stok-${safeLabel}-${getTodayISO()}.xlsx`);
}
