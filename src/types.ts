export type NavPage =
  | 'ringkasan'
  | 'jadwal'
  | 'pekerjaan'
  | 'pelanggan'
  | 'tool'
  | 'laporan'
  | 'struktur'
  | 'karyawan'
  | 'cuti'
  | 'absensi';

/**
 * Shift / schedule cell codes matching the spreadsheet matrix:
 * ''  = Masuk Reguler (blank white cell)
 * '1' = Shift 1 (Pagi)
 * '2' = Shift 2 (Siang)
 * '3' = Shift 3 (Malam)
 * 'L' = Libur
 * 'M' = Masuk / Piket Hari Libur
 * 'C' = Cuti (auto-synced from approved LeaveRequest)
 * 'S' = Sakit
 * 'I' = Izin
 */
export type ShiftCode = '' | '1' | '2' | '3' | 'L' | 'M' | 'C' | 'S' | 'I';

export type LeaveType = 'Cuti Tahunan' | 'Sakit' | 'Izin Khusus' | 'Cuti Penting';
export type LeaveStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';

export type AttendanceStatus =
  | 'Hadir'
  | 'Terlambat'
  | 'Sakit'
  | 'Izin'
  | 'Cuti'
  | 'Alpha'
  | 'Libur';

export interface CompanyProfile {
  name: string;
  unit: string;
  address: string;
  directorName: string;
  directorTitle: string;
  defaultAnnualLeaveQuota: number;
  logoDataUrl?: string;
  spkFormat?: string;
  spkSeqStart?: number;
  spkSignatory1Title?: string;
  spkSignatory1Name?: string;
  spkSignatory2Title?: string;
  spkSignatory2Name?: string;
  spkSignatory3Title?: string;
  spkSignatory3Name?: string;
  spkFooterNote?: string;
}

export interface Division {
  id: string;
  code: string;
  name: string;
  level: 1 | 2 | 3; // 1 = Divisi Utama, 2 = Sub-Divisi / Departemen, 3 = Tim / Seksi / Unit
  parentId: string | null; // null untuk Level 1
  headEmployeeId: string;
  color: string;
  order: number;
  description: string;
}

export interface Employee {
  id: string;
  nik: string;
  name: string;
  divisionId: string;
  position: string;
  phone: string;
  email: string;
  joinDate: string;
  shiftPattern: 'Reguler' | 'Shift 1-2-3' | 'Shift 2 Tetap';
  annualLeaveQuota: number;
  status: 'Aktif' | 'Nonaktif';
  highlighted: boolean; // Green cell highlight matching screenshot rows 7, 8, 12
  order: number;
}

export interface Holiday {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  reason: string;
  status: LeaveStatus;
  createdAt: string;
  reviewedAt?: string;
}

export interface AttendanceRecord {
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkIn: string; // HH:mm or ''
  checkOut: string; // HH:mm or ''
  note: string;
}

/**
 * Schedules stored as:
 * schedules["YYYY-MM"][employeeId][dayNumberString] = ShiftCode
 */
export type ScheduleMap = Record<string, Record<string, Record<string, ShiftCode>>>;

/**
 * Attendance stored as:
 * attendance["YYYY-MM-DD"][employeeId] = AttendanceRecord
 */
export type AttendanceMap = Record<string, Record<string, AttendanceRecord>>;

export type WorkTaskPriority = 'Rendah' | 'Sedang' | 'Tinggi' | 'Mendesak';

export type WorkTaskStatus =
  | 'Belum Mulai'
  | 'Berjalan'
  | 'Menunggu Review'
  | 'Selesai'
  | 'Ditunda';

export interface TaskChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskProgressLog {
  id: string;
  timestamp: string; // ISO string
  note: string;
}

export interface WorkTask {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  title: string;
  description: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerService: string;
  divisionId: string;
  assigneeIds: string[]; // Tim (bisa lebih dari 1 karyawan)
  toolsMaterials: string;
  priority: WorkTaskPriority;
  status: WorkTaskStatus;
  notes: string;
  stockDeducted?: Record<string, number>;
  checklist?: TaskChecklistItem[];
  progressLogs?: TaskProgressLog[];
  createdAt: string;
  updatedAt?: string;
}

export type ToolMaterialType = 'Tool' | 'Material';

export interface ToolMaterialItem {
  id: string;
  code: string;
  name: string;
  type: ToolMaterialType;
  unit: string;
  stock: number;
  note: string;
}

export type StockMovementType = 'in' | 'out' | 'adjust';

export interface StockMovement {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO string
  type: StockMovementType;
  qtyChange: number; // positive = masuk, negative = keluar
  stockAfter: number;
  source: string; // e.g., 'Pemakaian Pekerjaan', 'Pengembalian', 'Restock', 'Penyesuaian', 'Stok Awal'
  note: string;
  taskId?: string;
}

export interface CustomerItem {
  id: string;
  name: string;
  pic: string;
  address: string;
  service: string;
}

export interface AppState {
  version: number;
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  leaveRequests: LeaveRequest[];
  attendance: AttendanceMap;
  workTasks: WorkTask[];
  toolsMaterialsCatalog: ToolMaterialItem[];
  stockMovements: StockMovement[];
  customersCatalog: CustomerItem[];
}
