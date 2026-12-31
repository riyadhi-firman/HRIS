import { WorkTaskPriority, WorkTaskStatus } from '../../types';
import { formatDateISO } from '../../utils/date';

export type WorkViewMode =
  | 'table'
  | 'matrix'
  | 'board'
  | 'calendar'
  | 'noc_requests'
  | 'ops_map'
  | 'workload';

export const PRIORITIES: WorkTaskPriority[] = ['Rendah', 'Sedang', 'Tinggi', 'Mendesak'];

export const STATUSES: WorkTaskStatus[] = [
  'Belum Mulai',
  'Berjalan',
  'Menunggu Review',
  'Selesai',
  'Ditunda',
];

export const BOARD_COLUMNS: WorkTaskStatus[] = [
  'Belum Mulai',
  'Berjalan',
  'Menunggu Review',
  'Selesai',
];

export const PRIORITY_STYLE: Record<WorkTaskPriority, string> = {
  Rendah: 'text-slate-700 bg-slate-100 border-slate-300',
  Sedang: 'text-blue-800 bg-blue-50 border-blue-300',
  Tinggi: 'text-amber-900 bg-amber-50 border-amber-300',
  Mendesak: 'text-red-800 bg-red-50 border-red-300',
};

export const STATUS_STYLE: Record<WorkTaskStatus, string> = {
  'Belum Mulai': 'text-slate-800 bg-slate-100 border-slate-300',
  Berjalan: 'text-blue-800 bg-blue-50 border-blue-300',
  'Menunggu Review': 'text-amber-900 bg-amber-50 border-amber-300',
  Selesai: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  Ditunda: 'text-rose-800 bg-rose-50 border-rose-300',
};

export const MATRIX_STATUS_CELL: Record<WorkTaskStatus, { code: string; className: string }> = {
  'Belum Mulai': { code: 'B', className: 'bg-slate-200 text-slate-900 font-bold' },
  Berjalan: { code: 'P', className: 'bg-[#2563EB] text-white font-bold' },
  'Menunggu Review': { code: 'R', className: 'bg-[#F59E0B] text-white font-bold' },
  Selesai: { code: 'S', className: 'bg-[#78B159] text-slate-950 font-bold' },
  Ditunda: { code: 'T', className: 'bg-[#DC2626] text-white font-bold' },
};

export const CALENDAR_DAY_HEADERS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MING'];

export const SHIFT_CONFLICT_LABEL: Record<string, string> = {
  L: 'Libur',
  C: 'Cuti',
  S: 'Sakit',
  I: 'Izin',
};

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d + days);
  return formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}
