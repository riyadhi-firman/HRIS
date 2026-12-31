import * as XLSX from 'xlsx';
import {
  Division,
  Employee,
  WorkTask,
  WorkTaskPriority,
  WorkTaskStatus,
} from '../types';

const VALID_PRIORITIES: WorkTaskPriority[] = [
  'Rendah',
  'Sedang',
  'Tinggi',
  'Mendesak',
];

const VALID_STATUSES: WorkTaskStatus[] = [
  'Belum Mulai',
  'Berjalan',
  'Menunggu Review',
  'Selesai',
  'Ditunda',
];

const EXPORT_HEADERS = [
  'No',
  'Tanggal',
  'Kategori',
  'Pekerjaan',
  'Pelanggan (Nama)',
  'PIC',
  'Alamat',
  'Layanan',
  'Divisi',
  'Tim',
  'Tool / Material',
  'Catatan',
  'Prioritas',
  'Status',
];

const COLUMN_WIDTHS = [
  { wch: 5 },  // No
  { wch: 13 }, // Tanggal
  { wch: 20 }, // Kategori
  { wch: 30 }, // Pekerjaan
  { wch: 24 }, // Pelanggan (Nama)
  { wch: 18 }, // PIC
  { wch: 28 }, // Alamat
  { wch: 22 }, // Layanan
  { wch: 18 }, // Divisi
  { wch: 24 }, // Tim
  { wch: 26 }, // Tool / Material
  { wch: 26 }, // Catatan
  { wch: 12 }, // Prioritas
  { wch: 18 }, // Status
];

function splitLines(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportWorkTasksToExcel(
  tasks: WorkTask[],
  divisions: Division[],
  employees: Employee[],
  filename?: string,
): void {
  const divMap = new Map<string, Division>();
  divisions.forEach((d) => divMap.set(d.id, d));

  const empMap = new Map<string, Employee>();
  employees.forEach((e) => empMap.set(e.id, e));

  const rows = tasks.map((t, idx) => {
    const div = divMap.get(t.divisionId);
    const teamText = t.assigneeIds
      .map((id) => empMap.get(id)?.name ?? '')
      .filter(Boolean)
      .join('\n');
    const toolsText = splitLines(t.toolsMaterials).join('\n');

    return [
      idx + 1,
      t.date,
      t.category,
      t.title,
      t.customerName,
      t.customerPic,
      t.customerAddress,
      t.customerService,
      div ? `${div.code} - ${div.name}` : '',
      teamText,
      toolsText,
      t.notes,
      t.priority,
      t.status,
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, ...rows]);
  ws['!cols'] = COLUMN_WIDTHS;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal Pekerjaan');

  const outName = filename ?? `jadwal-pekerjaan-${getTodayISO()}.xlsx`;
  XLSX.writeFile(wb, outName);
}

export function downloadWorkTasksTemplate(): void {
  const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS]);
  ws['!cols'] = COLUMN_WIDTHS;

  const guideRows = [
    ['Kolom', 'Keterangan & Format'],
    ['Tanggal', 'Format YYYY-MM-DD (contoh: 2027-01-15) atau DD/MM/YYYY'],
    ['Kategori', 'Kategori pekerjaan (teks bebas)'],
    ['Pekerjaan', 'Wajib diisi — nama pekerjaan'],
    ['Pelanggan (Nama)', 'Nama pelanggan (otomatis masuk ke menu Data Pelanggan)'],
    ['PIC', 'Nama/kontak PIC pelanggan'],
    ['Alamat', 'Alamat pelanggan'],
    ['Layanan', 'Jenis layanan (boleh 1 per baris atau dipisah koma)'],
    ['Divisi', 'Isi kode divisi atau nama divisi yang ada di Struktur & Divisi'],
    ['Tim', 'Nama karyawan sesuai Data Karyawan (1 nama per baris atau dipisah koma)'],
    ['Tool / Material', 'Daftar alat/material (1 item per baris atau dipisah koma)'],
    ['Catatan', 'Catatan tambahan (opsional)'],
    ['Prioritas', 'Rendah | Sedang | Tinggi | Mendesak (default: Sedang)'],
    ['Status', 'Belum Mulai | Berjalan | Menunggu Review | Selesai | Ditunda (default: Belum Mulai)'],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 22 }, { wch: 68 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal Pekerjaan');
  XLSX.utils.book_append_sheet(wb, guideWs, 'Panduan Pengisian');

  XLSX.writeFile(wb, 'template-jadwal-pekerjaan.xlsx');
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseExcelDate(val: unknown, fallbackISO: string): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(val ?? '').trim();
  if (!str) return fallbackISO;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  m = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return fallbackISO;
}

function matchPriority(raw: string): WorkTaskPriority {
  const lower = raw.trim().toLowerCase();
  const found = VALID_PRIORITIES.find((p) => p.toLowerCase() === lower);
  return found ?? 'Sedang';
}

function matchStatus(raw: string): WorkTaskStatus {
  const lower = raw.trim().toLowerCase();
  const found = VALID_STATUSES.find((s) => s.toLowerCase() === lower);
  return found ?? 'Belum Mulai';
}

export interface ParsedExcelRow {
  task: Omit<WorkTask, 'id' | 'createdAt'>;
  unmatchedTeamNames: string[];
  unmatchedDivisionText: string;
}

export interface ParseWorkTasksExcelResult {
  rows: ParsedExcelRow[];
  skippedCount: number;
  error?: string;
}

export async function parseWorkTasksExcelFile(
  file: File,
  divisions: Division[],
  employees: Employee[],
): Promise<ParseWorkTasksExcelResult> {
  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], skippedCount: 0, error: 'File Excel tidak memiliki sheet.' };
    }
    const ws = wb.Sheets[firstSheetName];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      raw: true,
    });

    if (aoa.length < 2) {
      return {
        rows: [],
        skippedCount: 0,
        error: 'File tidak berisi baris data (hanya header atau kosong).',
      };
    }

    // Find header row (first non-empty row within first 5 rows)
    let headerIdx = -1;
    for (let i = 0; i < Math.min(5, aoa.length); i++) {
      const row = aoa[i];
      if (Array.isArray(row) && row.some((c) => String(c ?? '').trim() !== '')) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx === -1) {
      return { rows: [], skippedCount: 0, error: 'Baris header tidak ditemukan.' };
    }

    const headers = (aoa[headerIdx] as unknown[]).map((h) =>
      normalizeHeader(String(h ?? '')),
    );

    const findCol = (candidates: string[]): number =>
      headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

    const colDate = findCol(['tanggal', 'tgl', 'date']);
    const colCombined = findCol(['kategori pekerjaan', 'kategori dan pekerjaan']);
    const colCategory = findCol(['kategori', 'category']);
    const colTitle = findCol(['pekerjaan', 'judul pekerjaan', 'judul', 'tugas', 'title']);
    const colCustName = findCol(['pelanggan nama', 'nama pelanggan', 'pelanggan', 'customer']);
    const colCustPic = findCol(['pic pelanggan', 'pic']);
    const colCustAddr = findCol(['alamat pelanggan', 'alamat', 'address']);
    const colCustSvc = findCol(['layanan', 'service']);
    const colDivision = findCol(['divisi', 'unit', 'departemen', 'division']);
    const colTeam = findCol(['tim', 'team', 'penanggung jawab', 'pelaksana']);
    const colTools = findCol(['tool material', 'tool', 'material', 'alat']);
    const colNotes = findCol(['catatan', 'keterangan', 'note']);
    const colPriority = findCol(['prioritas', 'priority']);
    const colStatus = findCol(['status']);

    const todayISO = getTodayISO();

    const findDivisionId = (rawText: string): string => {
      const trimmed = rawText.trim();
      if (!trimmed) return '';
      const lower = trimmed.toLowerCase();
      // Exact code or exact name
      const exact = divisions.find(
        (d) => d.code.toLowerCase() === lower || d.name.toLowerCase() === lower,
      );
      if (exact) return exact.id;
      // Format "CODE - Name"
      const parts = trimmed.split(/\s*[-–—]\s*/);
      if (parts.length >= 2) {
        const codePart = parts[0].trim().toLowerCase();
        const namePart = parts.slice(1).join(' - ').trim().toLowerCase();
        const byPart = divisions.find(
          (d) => d.code.toLowerCase() === codePart || d.name.toLowerCase() === namePart,
        );
        if (byPart) return byPart.id;
      }
      return '';
    };

    const empByLowerName = new Map<string, Employee>();
    employees.forEach((e) => empByLowerName.set(e.name.trim().toLowerCase(), e));

    const parsedRows: ParsedExcelRow[] = [];
    let skippedCount = 0;

    for (let r = headerIdx + 1; r < aoa.length; r++) {
      const row = aoa[r];
      if (!Array.isArray(row)) continue;

      const cellStr = (idx: number) =>
        idx >= 0 ? String(row[idx] ?? '').trim() : '';

      let category = colCategory >= 0 && colCategory !== colCombined ? cellStr(colCategory) : '';
      let title = '';

      if (colCombined >= 0 && (colTitle < 0 || colTitle === colCombined)) {
        const combinedVal = cellStr(colCombined);
        const splitMatch = combinedVal.split(/\s*[—–]\s*/);
        if (splitMatch.length >= 2) {
          category = splitMatch[0].trim();
          title = splitMatch.slice(1).join(' — ').trim();
        } else {
          title = combinedVal;
        }
      } else {
        title = cellStr(colTitle);
      }

      if (!title) {
        // Count as skipped only if the row isn't completely blank
        if (row.some((c) => String(c ?? '').trim() !== '')) {
          skippedCount++;
        }
        continue;
      }

      const dateVal = colDate >= 0 ? parseExcelDate(row[colDate], todayISO) : todayISO;
      const divText = cellStr(colDivision);
      const matchedDivId = findDivisionId(divText);
      const unmatchedDivisionText = divText && !matchedDivId ? divText : '';

      const teamNames = splitLines(cellStr(colTeam));
      const matchedEmpIds: string[] = [];
      const unmatchedTeamNames: string[] = [];
      for (const name of teamNames) {
        const emp = empByLowerName.get(name.toLowerCase());
        if (emp) {
          if (!matchedEmpIds.includes(emp.id)) matchedEmpIds.push(emp.id);
        } else {
          unmatchedTeamNames.push(name);
        }
      }

      parsedRows.push({
        task: {
          date: dateVal,
          category,
          title,
          description: '',
          customerName: cellStr(colCustName),
          customerPic: cellStr(colCustPic),
          customerAddress: cellStr(colCustAddr),
          customerService: cellStr(colCustSvc),
          divisionId: matchedDivId,
          assigneeIds: matchedEmpIds,
          toolsMaterials: splitLines(cellStr(colTools)).join('\n'),
          priority: matchPriority(cellStr(colPriority)),
          status: matchStatus(cellStr(colStatus)),
          notes: cellStr(colNotes),
        },
        unmatchedTeamNames,
        unmatchedDivisionText,
      });
    }

    if (parsedRows.length === 0) {
      return {
        rows: [],
        skippedCount,
        error:
          'Tidak ditemukan baris pekerjaan yang valid. Pastikan terdapat kolom "Pekerjaan" yang terisi.',
      };
    }

    return { rows: parsedRows, skippedCount };
  } catch {
    return {
      rows: [],
      skippedCount: 0,
      error: 'Gagal membaca file. Pastikan formatnya .xlsx, .xls, atau .csv yang valid.',
    };
  }
}
