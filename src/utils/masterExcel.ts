import * as XLSX from 'xlsx';
import {
  CustomerItem,
  PurchaseOrder,
  StockMovement,
  StockOpnameRecord,
  ToolMaterialItem,
  ToolMaterialType,
  Warehouse,
} from '../types';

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

// ======================= INVENTORY & ASET EXCEL =======================

export function exportToolsToExcel(items: ToolMaterialItem[], warehouses: Warehouse[] = []): void {
  const whMap = new Map(warehouses.map((w) => [w.id, w.name]));
  const headers = [
    'No',
    'Kode',
    'Barcode',
    'Serial Number',
    'Nama Item',
    'Jenis',
    'Gudang',
    'Satuan',
    'Stok',
    'Batas Min',
    'Harga Satuan',
    'Nilai Stok',
    'Keterangan',
  ];
  const rows = items.map((it, idx) => {
    const price = Number(it.unitPrice) || 0;
    const whName = it.warehouseId ? (whMap.get(it.warehouseId) ?? '-') : '-';
    return [
      idx + 1,
      it.code,
      it.barcode || '-',
      it.serialNumber || '-',
      it.name,
      it.type,
      whName,
      it.unit,
      it.stock,
      it.minStock ?? (it.type === 'Tool' ? 1 : 2),
      price,
      Math.round(price * it.stock),
      it.note,
    ];
  });
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 30 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 8 },
    { wch: 10 },
    { wch: 14 },
    { wch: 15 },
    { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Inventory & Aset');
  XLSX.writeFile(wb, `inventory-aset-${getTodayISO()}.xlsx`);
}

export function downloadToolsTemplate(): void {
  const headers = [
    'Kode',
    'Barcode',
    'Serial Number',
    'Nama Item',
    'Jenis',
    'Gudang',
    'Satuan',
    'Stok',
    'Batas Min',
    'Harga Satuan',
    'Keterangan',
  ];
  const guide = [
    ['Kolom', 'Wajib?', 'Keterangan'],
    ['Kode', 'Tidak', 'Kode unik item, mis. TL-01 atau MT-01'],
    ['Barcode', 'Tidak', 'Kode barcode / QR khusus item (opsional)'],
    ['Serial Number', 'Tidak', 'Nomor seri pabrikan jika ada'],
    ['Nama Item', 'Ya', 'Nama lengkap alat, aset, atau material'],
    ['Jenis', 'Tidak', 'Contoh: Tool, Material, Perangkat Aktif, CPE / ONT, Perangkat Pasif FO, Kabel, Sparepart & SFP, K3 / APD, atau jenis custom'],
    ['Gudang', 'Tidak', 'Nama atau kode gudang yang sudah terdaftar'],
    ['Satuan', 'Tidak', 'Mis. Unit, Pcs, Set, Meter, Roll (default: Unit)'],
    ['Stok', 'Tidak', 'Angka stok awal (default: 0)'],
    ['Batas Min', 'Tidak', 'Batas peringatan stok menipis (opsional)'],
    ['Harga Satuan', 'Tidak', 'Harga satuan dalam Rupiah tanpa titik/koma'],
    ['Keterangan', 'Tidak', 'Spesifikasi, merek, atau lokasi rak'],
  ];
  const wsData = XLSX.utils.aoa_to_sheet([headers]);
  wsData['!cols'] = [
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 30 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 8 },
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guide);
  wsGuide['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 50 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan');
  XLSX.writeFile(wb, 'template-inventory-aset.xlsx');
}

export interface ToolsExcelParseResult {
  items: Array<Omit<ToolMaterialItem, 'id'>>;
  skippedCount: number;
  error?: string;
}

export async function parseToolsExcelFile(
  file: File,
  warehouses: Warehouse[] = [],
): Promise<ToolsExcelParseResult> {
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
    const colCode = findColumnIndex(headers, ['kode', 'code', 'sku']);
    const colBarcode = findColumnIndex(headers, ['barcode', 'qr', 'kode qr']);
    const colSn = findColumnIndex(headers, ['serial number', 'nomor seri', 'sn']);
    const colName = findColumnIndex(headers, [
      'nama item',
      'nama tool material',
      'nama',
      'name',
      'item',
      'tool',
      'material',
    ]);
    const colType = findColumnIndex(headers, ['jenis', 'tipe', 'type', 'kategori']);
    const colWarehouse = findColumnIndex(headers, ['gudang', 'warehouse', 'lokasi gudang']);
    const colUnit = findColumnIndex(headers, ['satuan', 'unit', 'uom']);
    const colStock = findColumnIndex(headers, ['stok', 'stock', 'qty', 'jumlah']);
    const colMinStock = findColumnIndex(headers, ['batas min', 'min stock', 'stok min', 'minimum']);
    const colPrice = findColumnIndex(headers, ['harga satuan', 'harga', 'unit price', 'price']);
    const colNote = findColumnIndex(headers, ['keterangan', 'catatan', 'note', 'deskripsi']);

    if (colName === -1) {
      return {
        items: [],
        skippedCount: 0,
        error: 'Kolom "Nama Item" tidak ditemukan. Gunakan template Excel yang tersedia.',
      };
    }

    const resolveWhId = (raw: string): string | undefined => {
      const needle = raw.trim().toLowerCase();
      if (!needle || needle === '-') return undefined;
      const found = warehouses.find(
        (w) => w.name.toLowerCase() === needle || w.code.toLowerCase() === needle,
      );
      return found?.id;
    };

    const items: Array<Omit<ToolMaterialItem, 'id'>> = [];
    let skippedCount = 0;

    for (let i = 1; i < matrix.length; i += 1) {
      const row = matrix[i];
      const name = cellStr(row[colName]);
      if (!name) {
        skippedCount += 1;
        continue;
      }
      const rawType = colType !== -1 ? cellStr(row[colType]) : '';
      const type: ToolMaterialType = rawType ? rawType : 'Tool';
      const stockVal = colStock !== -1 ? Number(String(row[colStock]).replace(',', '.')) : 0;
      const stock = Number.isFinite(stockVal) ? Math.max(0, stockVal) : 0;

      const minRaw =
        colMinStock !== -1 && cellStr(row[colMinStock]) !== ''
          ? Number(String(row[colMinStock]).replace(',', '.'))
          : NaN;
      const priceRaw =
        colPrice !== -1 && cellStr(row[colPrice]) !== ''
          ? Number(String(row[colPrice]).replace(/[^0-9.,-]/g, '').replace(',', '.'))
          : NaN;

      const barcode = colBarcode !== -1 ? cellStr(row[colBarcode]) : '';
      const serialNumber = colSn !== -1 ? cellStr(row[colSn]) : '';
      const whId = colWarehouse !== -1 ? resolveWhId(cellStr(row[colWarehouse])) : undefined;

      items.push({
        code: colCode !== -1 ? cellStr(row[colCode]).toUpperCase() : '',
        barcode: barcode && barcode !== '-' ? barcode : undefined,
        serialNumber: serialNumber && serialNumber !== '-' ? serialNumber : undefined,
        warehouseId: whId,
        name,
        type,
        unit: colUnit !== -1 && cellStr(row[colUnit]) ? cellStr(row[colUnit]) : 'Unit',
        stock,
        minStock: Number.isFinite(minRaw) ? Math.max(0, Math.round(minRaw)) : undefined,
        unitPrice: Number.isFinite(priceRaw) ? Math.max(0, priceRaw) : undefined,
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

// ======================= PURCHASE ORDER EXCEL =======================

export function exportPurchaseOrdersToExcel(
  purchaseOrders: PurchaseOrder[],
  warehouses: Warehouse[] = [],
): void {
  const whMap = new Map(warehouses.map((w) => [w.id, w.name]));
  const headers = [
    'No. PO',
    'Tanggal',
    'Estimasi Tiba',
    'Supplier',
    'Gudang Tujuan',
    'Status',
    'Jumlah Baris',
    'Rincian Barang',
    'Total (Rp)',
    'Catatan',
  ];
  const rows = purchaseOrders.map((po) => [
    po.poNumber,
    po.date,
    po.expectedDate || '-',
    po.supplierName,
    po.warehouseId ? (whMap.get(po.warehouseId) ?? '-') : '-',
    po.status,
    po.items.length,
    po.items.map((l) => `${l.itemName} (${l.qty} ${l.unit})`).join('; '),
    po.totalAmount,
    po.note || '-',
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 12 },
    { wch: 13 },
    { wch: 24 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 42 },
    { wch: 16 },
    { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Purchase Order');
  XLSX.writeFile(wb, `purchase-order-${getTodayISO()}.xlsx`);
}

// ======================= STOCK OPNAME EXCEL =======================

export function exportStockOpnameToExcel(record: StockOpnameRecord): void {
  const headers = [
    'No',
    'Kode',
    'Nama Item',
    'Satuan',
    'Stok Sistem',
    'Stok Fisik',
    'Selisih',
    'Harga Satuan (Rp)',
    'Nilai Selisih (Rp)',
    'Catatan',
  ];
  const rows = record.entries.map((e, idx) => [
    idx + 1,
    e.itemCode || '-',
    e.itemName,
    e.unit,
    e.systemStock,
    e.physicalStock,
    e.diff,
    e.unitPrice,
    Math.round(e.diff * e.unitPrice),
    e.note || '-',
  ]);
  const meta = [
    ['Nomor Opname', record.opnameNumber],
    ['Tanggal', record.date],
    ['Lokasi Gudang', record.warehouseName],
    ['Petugas Pemeriksa', record.conductedBy],
    ['Total Item Selisih', record.totalDiffItems],
    ['Total Nilai Selisih (Rp)', record.totalDiffValue],
    ['Catatan', record.note || '-'],
    [],
  ];
  const ws = XLSX.utils.aoa_to_sheet([...meta, headers, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 28 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 16 },
    { wch: 16 },
    { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Stock Opname');
  const safeNo = record.opnameNumber.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  XLSX.writeFile(wb, `stock-opname-${safeNo}.xlsx`);
}

