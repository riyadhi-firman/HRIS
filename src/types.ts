export type NavPage =
  | 'ringkasan'
  | 'portal'
  | 'jadwal'
  | 'pekerjaan'
  | 'lembur'
  | 'pelanggan'
  | 'tool'
  | 'preset'
  | 'laporan'
  | 'payroll'
  | 'struktur'
  | 'karyawan'
  | 'cuti'
  | 'absensi'
  | 'tiket'
  | 'kpi'
  | 'pm'
  | 'reimburse'
  | 'onboarding'
  | 'dokumen'
  | 'audit'
  | 'rbac';

export type UserRole = 'Admin' | 'Supervisor' | 'Karyawan';

export interface AccessProfile {
  role: UserRole;
  employeeId: string;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  employeeId: string;
  passwordHash: string;
  passwordSalt: string;
  status: 'Aktif' | 'Nonaktif';
  createdAt: string;
  lastLoginAt?: string;
}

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
  appRole?: UserRole;
  contractType?: 'PKWTT' | 'PKWT' | 'Magang' | 'Freelance';
  contractStartDate?: string; // YYYY-MM-DD
  contractEndDate?: string; // YYYY-MM-DD
}

export interface EmployeeCertification {
  id: string;
  employeeId: string;
  name: string;
  issuer: string;
  certNumber: string;
  issueDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  note?: string;
}

export interface KpiEvaluation {
  id: string;
  employeeId: string;
  monthKey: string; // YYYY-MM
  manualScoreAdjustment: number; // -30 to +20
  note: string;
  recognitionType?: 'Apresiasi' | 'Catatan' | 'SP1' | 'SP2' | 'SP3';
  updatedAt: string;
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
  checkInPhotoDataUrl?: string;
  checkOutPhotoDataUrl?: string;
  checkInLat?: number;
  checkInLng?: number;
  checkInAccuracy?: number;
  checkInDistanceM?: number;
  checkOutLat?: number;
  checkOutLng?: number;
  checkOutAccuracy?: number;
  checkOutDistanceM?: number;
}

export interface GeofenceSettings {
  enabled: boolean;
  label: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface AttendanceCorrectionRequest {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  requestedStatus: AttendanceStatus;
  requestedCheckIn: string; // HH:mm or ''
  requestedCheckOut: string; // HH:mm or ''
  reason: string;
  status: RequestApprovalStatus;
  createdAt: string;
  reviewedAt?: string;
}

export type AnnouncementCategory = 'Umum' | 'Operasional' | 'HR' | 'Penting';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  authorName: string;
  createdAt: string;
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

export type EvidencePhotoLabel = 'Sebelum' | 'Proses' | 'Sesudah';

export interface TaskEvidencePhoto {
  id: string;
  label: EvidencePhotoLabel;
  caption: string;
  dataUrl: string;
  timestamp: string; // ISO string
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
  evidencePhotos?: TaskEvidencePhoto[];
  techSignatureDataUrl?: string;
  customerSignatureDataUrl?: string;
  signedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ToolMaterialType = 'Tool' | 'Material';
export type ToolCondition = 'Baik' | 'Perlu Servis' | 'Rusak';

export interface ToolMaterialItem {
  id: string;
  code: string;
  name: string;
  type: ToolMaterialType;
  unit: string;
  stock: number;
  minStock?: number;
  note: string;
  serialNumber?: string;
  condition?: ToolCondition;
  location?: string;
  lastCalibrationDate?: string; // YYYY-MM-DD
  nextServiceDate?: string; // YYYY-MM-DD
}

export type TicketSeverity = 'P1 - Kritis' | 'P2 - Tinggi' | 'P3 - Sedang' | 'P4 - Rendah';
export type TicketStatus = 'Terbuka' | 'Ditangani' | 'Menunggu' | 'Selesai';

export interface IncidentTicket {
  id: string;
  ticketNumber: string;
  customerName: string;
  divisionId: string;
  assigneeIds: string[];
  severity: TicketSeverity;
  category: string;
  title: string;
  description: string;
  status: TicketStatus;
  reportedAt: string; // ISO datetime-local string YYYY-MM-DDTHH:mm
  respondedAt?: string;
  resolvedAt?: string;
  slaTargetMinutes: number;
  rootCause: string;
  resolutionNote: string;
  createdAt: string;
}

export type ToolLoanStatus = 'Dipinjam' | 'Dikembalikan';

export interface ToolLoan {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  qty: number;
  borrowerEmployeeId: string;
  borrowerName: string;
  taskId?: string;
  taskTitle?: string;
  borrowDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  status: ToolLoanStatus;
  conditionNote: string;
  createdAt: string;
}

export interface PayrollSettings {
  defaultBaseSalary: number;
  dailyWorkHours: number;
  overtimeHourlyRate: number;
  holidayDutyBonus: number;
  latePenaltyPerDay: number;
  alphaPenaltyPerDay: number;
}

export interface EmployeeSalaryOverride {
  baseSalary?: number;
  overtimeHourlyRate?: number;
  holidayDutyBonus?: number;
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

export type RequestApprovalStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';

export interface OvertimeRequest {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  hours: number;
  reason: string;
  status: RequestApprovalStatus;
  createdAt: string;
  reviewedAt?: string;
}

export interface ShiftSwapRequest {
  id: string;
  requesterId: string;
  targetEmployeeId: string;
  date: string; // YYYY-MM-DD
  requesterShift: ShiftCode;
  targetShift: ShiftCode;
  reason: string;
  status: RequestApprovalStatus;
  createdAt: string;
  reviewedAt?: string;
}

export type AuditCategory =
  | 'Jadwal'
  | 'Pekerjaan'
  | 'Cuti'
  | 'Lembur & Shift'
  | 'Absensi'
  | 'Stok & Alat'
  | 'Karyawan'
  | 'Pelanggan'
  | 'Payroll'
  | 'Tiket & SLA'
  | 'KPI & Kontrak'
  | 'PM & BAST'
  | 'Reimbursement'
  | 'Onboarding'
  | 'Dokumen'
  | 'Sistem';

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO
  actorRole: UserRole;
  actorName: string;
  category: AuditCategory;
  action: string;
  detail: string;
}

export type ShiftRosterPresetMode = 'sequence' | 'weekday-fixed' | 'weekday-piket';
export type ShiftRosterCoverageMode = 'none' | '2shift' | '3shift' | 'weekend-piket';

export interface ShiftRosterPreset {
  id: string;
  name: string;
  divisionGroup: string;
  description: string;
  mode: ShiftRosterPresetMode;
  sequence: ShiftCode[];
  staggerStep: number;
  coverageMode: ShiftRosterCoverageMode;
}

export interface TaskRoutinePreset {
  id: string;
  label: string;
  divisionGroup: string;
  title: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  interval: number;
  occurrences: number;
  priority: WorkTaskPriority;
  notes: string;
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';

export interface PagePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
}

export type RolePermissionMatrix = Record<UserRole, Record<NavPage, PagePermission>>;

export type PmCheckResult = 'Baik' | 'Perlu Perhatian' | 'Tidak Ada';

export interface PmChecklistTemplate {
  id: string;
  name: string;
  assetType: string; // e.g., POP / Node, ODP / FO, Router Pelanggan, AC Ruang Server
  description: string;
  items: string[];
}

export interface PmChecklistEntry {
  id: string;
  label: string;
  result: PmCheckResult;
  note: string;
}

export interface PmBastRecord {
  id: string;
  docNumber: string; // BAST-YYYYMM-NNN
  date: string; // YYYY-MM-DD
  templateId?: string;
  templateName: string;
  assetType: string;
  taskId?: string;
  customerName: string;
  customerPic: string;
  location: string;
  divisionId: string;
  technicianIds: string[];
  summary: string;
  checklist: PmChecklistEntry[];
  status: 'Draft' | 'Selesai';
  techSignatureDataUrl?: string;
  customerSignatureDataUrl?: string;
  signedAt?: string;
  createdAt: string;
}

export type ExpenseClaimType =
  | 'BBM'
  | 'Tol & Parkir'
  | 'Makan Lembur'
  | 'Akomodasi'
  | 'Material Darurat'
  | 'Kasbon'
  | 'Lainnya';

export type ExpenseClaimStatus = 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Dibayar';

export interface ExpenseClaim {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  type: ExpenseClaimType;
  amount: number;
  description: string;
  taskId?: string;
  customerName?: string;
  receiptDataUrl?: string;
  status: ExpenseClaimStatus;
  reviewerNote?: string;
  createdAt: string;
  reviewedAt?: string;
  paidAt?: string;
}

export type LifecycleType = 'Onboarding' | 'Offboarding';

export interface LifecycleChecklistItem {
  id: string;
  category: string;
  label: string;
  pic: string;
  done: boolean;
  doneDate?: string;
}

export interface EmployeeLifecyclePlan {
  id: string;
  employeeId: string;
  type: LifecycleType;
  effectiveDate: string; // YYYY-MM-DD
  note: string;
  items: LifecycleChecklistItem[];
  createdAt: string;
  updatedAt?: string;
}

export type DocumentCategory =
  | 'SOP NOC'
  | 'SOP Lapangan'
  | 'Form K3'
  | 'Topologi Jaringan'
  | 'Panduan Perangkat'
  | 'Kontrak & SLA Pelanggan'
  | 'Lainnya';

export interface DocumentRecord {
  id: string;
  code: string;
  title: string;
  category: DocumentCategory;
  version: string;
  customerName?: string;
  summary: string;
  content: string;
  externalUrl?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  updatedBy: string;
  updatedAt: string;
  createdAt: string;
}

export interface AppState {
  version: number;
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  leaveRequests: LeaveRequest[];
  overtimeRequests: OvertimeRequest[];
  shiftSwapRequests: ShiftSwapRequest[];
  attendance: AttendanceMap;
  workTasks: WorkTask[];
  toolsMaterialsCatalog: ToolMaterialItem[];
  stockMovements: StockMovement[];
  toolLoans: ToolLoan[];
  customersCatalog: CustomerItem[];
  shiftRosterPresets: ShiftRosterPreset[];
  taskRoutinePresets: TaskRoutinePreset[];
  payrollSettings: PayrollSettings;
  salaryOverrides: Record<string, EmployeeSalaryOverride>;
  auditLogs: AuditLogEntry[];
  rolePermissions: RolePermissionMatrix;
  userAccounts: UserAccount[];
  geofenceSettings: GeofenceSettings;
  attendanceCorrections: AttendanceCorrectionRequest[];
  announcements: Announcement[];
  employeeCertifications: EmployeeCertification[];
  kpiEvaluations: KpiEvaluation[];
  incidentTickets: IncidentTicket[];
  pmTemplates: PmChecklistTemplate[];
  pmRecords: PmBastRecord[];
  expenseClaims: ExpenseClaim[];
  lifecyclePlans: EmployeeLifecyclePlan[];
  documents: DocumentRecord[];
}
