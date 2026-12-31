export type NavPage =
  | 'ringkasan'
  | 'portal'
  | 'approval'
  | 'jadwal'
  | 'pekerjaan'
  | 'lembur'
  | 'pelanggan'
  | 'penjualan'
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
  | 'pengajuan_pembelian'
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
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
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
  checkInLocationLabel?: string;
  checkOutLocationLabel?: string;
}

export interface GeofenceLocation {
  id: string;
  label: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  /** Empty or undefined means all employees are allowed to check in here. */
  allowedEmployeeIds?: string[];
}

export interface GeofenceSettings {
  enabled: boolean;
  label: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  locations?: GeofenceLocation[];
}

export interface WorkHourSlot {
  label?: string; // custom display name
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface WorkHourSettings {
  lateToleranceMinutes: number;
  reguler: WorkHourSlot;
  shift1: WorkHourSlot;
  shift2: WorkHourSlot;
  shift3: WorkHourSlot;
  piket: WorkHourSlot;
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
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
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
  customerMapsUrl?: string;
  customerService: string;
  divisionId: string;
  assigneeIds: string[]; // Tim (bisa lebih dari 1 karyawan)
  toolsMaterials: string;
  priority: WorkTaskPriority;
  status: WorkTaskStatus;
  notes: string;
  stockDeducted?: Record<string, number>;
  customerPoId?: string;
  usedSerialNumbers?: Array<{
    itemId: string;
    itemCode: string;
    itemName: string;
    serialNumber: string;
  }>;
  checklist?: TaskChecklistItem[];
  progressLogs?: TaskProgressLog[];
  evidencePhotos?: TaskEvidencePhoto[];
  techSignatureDataUrl?: string;
  customerSignatureDataUrl?: string;
  signedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ToolMaterialType = string;
export type ToolCondition = 'Baik' | 'Perlu Servis' | 'Rusak';

export type SerializedUnitStatus = 'Tersedia' | 'Terpakai' | 'Dipinjam' | 'Servis' | 'Rusak';

export interface SerializedUnit {
  id: string;
  serialNumber: string;
  status: SerializedUnitStatus;
  warehouseId?: string;
  location?: string;
  sourcePoNumber?: string;
  receivedAt?: string;
  note?: string;
}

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
  serialUnits?: SerializedUnit[];
  barcode?: string;
  unitPrice?: number;
  warehouseId?: string;
  condition?: ToolCondition;
  location?: string;
  lastCalibrationDate?: string; // YYYY-MM-DD
  nextServiceDate?: string; // YYYY-MM-DD
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
  picName: string;
  note: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  note: string;
}

export type PurchaseOrderStatus = 'Draft' | 'Dipesan' | 'Diterima' | 'Dibatalkan';

export interface PurchaseOrderItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  qty: number;
  unitPrice: number;
  serialNumbers?: string[];
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId?: string;
  date: string; // YYYY-MM-DD
  expectedDate?: string; // YYYY-MM-DD
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  totalAmount: number;
  note: string;
  receivedAt?: string;
  createdAt: string;
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
}

export type PurchaseRequestStatus = 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Dikonversi PO';

export type PurchaseRequestUrgency = 'Normal' | 'Mendesak' | 'Darurat';

export interface PurchaseRequestItem {
  id: string;
  catalogItemId?: string;
  name: string;
  spec: string;
  qty: number;
  unit: string;
  estimatedUnitPrice: number;
  subtotal: number;
}

export interface PurchaseRequest {
  id: string;
  prNumber: string;
  date: string; // YYYY-MM-DD
  neededDate?: string; // YYYY-MM-DD
  requesterEmployeeId: string;
  requesterName: string;
  divisionId: string;
  divisionName: string;
  urgency: PurchaseRequestUrgency;
  purpose: string;
  items: PurchaseRequestItem[];
  totalEstimatedAmount: number;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  status: PurchaseRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  convertedPoId?: string;
  convertedPoNumber?: string;
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
}

export interface StockOpnameEntry {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  systemStock: number;
  physicalStock: number;
  diff: number;
  unitPrice: number;
  note: string;
  verifiedSerials?: string[];
  missingSerials?: string[];
}

export interface StockOpnameRecord {
  id: string;
  opnameNumber: string;
  date: string; // YYYY-MM-DD
  warehouseId?: string;
  warehouseName: string;
  conductedBy: string;
  entries: StockOpnameEntry[];
  totalDiffItems: number;
  totalDiffValue: number;
  note: string;
  createdAt: string;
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
  serialNumbers?: string[];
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

export type TaskToolRequestStatus =
  | 'Diminta'
  | 'Disiapkan'
  | 'Keluar'
  | 'Sebagian Kembali'
  | 'Selesai';

export type TaskToolReturnType = 'kembali' | 'habis_pakai';

export interface TaskToolRequestLine {
  id: string;
  itemId?: string;
  itemCode: string;
  itemName: string;
  itemType: string;
  unit: string;
  returnType: TaskToolReturnType;
  qtyRequested: number;
  qtyIssued: number;
  qtyReturned: number;
  serialNumbers?: string[];
  conditionNote?: string;
}

export interface TaskToolHandoverPhoto {
  id: string;
  caption: string;
  dataUrl: string;
  timestamp: string;
}

export interface TaskToolReturnRequestItem {
  lineId: string;
  qtyToReturn: number;
}

export interface TaskToolRequest {
  id: string;
  requestNumber: string;
  taskId: string;
  taskTitle: string;
  taskDate: string; // YYYY-MM-DD
  customerName: string;
  divisionId: string;
  assigneeIds: string[];
  requestedBy: string;
  status: TaskToolRequestStatus;
  items: TaskToolRequestLine[];
  issuedAt?: string;
  issuedDate?: string; // YYYY-MM-DD
  issuedBy?: string;
  receivedByName?: string;
  issueAdminSignatureDataUrl?: string;
  issueReceiverSignatureDataUrl?: string;
  issuePhotos?: TaskToolHandoverPhoto[];
  returnedAt?: string;
  returnedDate?: string; // YYYY-MM-DD
  returnedBy?: string;
  returnAdminSignatureDataUrl?: string;
  returnTechSignatureDataUrl?: string;
  returnPhotos?: TaskToolHandoverPhoto[];
  returnRequestedAt?: string;
  returnRequestedBy?: string;
  returnRequestNote?: string;
  returnRequestItems?: TaskToolReturnRequestItem[];
  note: string;
  createdAt: string;
  updatedAt?: string;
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

export type CustomerSegment =
  | 'Corporate'
  | 'ISP / Reseller'
  | 'Pemerintahan'
  | 'Pendidikan'
  | 'UMKM'
  | 'Residensial';

export type CustomerStatus = 'Aktif' | 'Prospek' | 'Suspend' | 'Nonaktif';

export interface CustomerItem {
  id: string;
  code?: string;
  name: string;
  segment?: CustomerSegment;
  status?: CustomerStatus;
  pic: string;
  phone?: string;
  email?: string;
  picFinance?: string;
  address: string;
  city?: string;
  mapsUrl?: string;
  service: string;
  bandwidth?: string;
  contractNumber?: string;
  contractEndDate?: string;
  monthlyFee?: number;
  paymentTerms?: string;
  npwp?: string;
  billingAddress?: string;
  notes?: string;
}

export type RequestApprovalStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';

export type ApprovalModule =
  | 'cuti'
  | 'lembur'
  | 'tukar_shift'
  | 'koreksi_absensi'
  | 'reimburse'
  | 'purchase_request'
  | 'po'
  | 'quotation';

export interface ApprovalLevelRule {
  level: number;
  label: string;
  role: UserRole;
  approverEmployeeId?: string;
  approverEmployeeName?: string;
}

export interface ApprovalWorkflowOverride {
  enabled: boolean;
  levels: ApprovalLevelRule[];
}

export interface ApprovalWorkflowConfig {
  module: ApprovalModule;
  label: string;
  enabled: boolean;
  levels: ApprovalLevelRule[];
  divisionOverrides?: Record<string, ApprovalWorkflowOverride>;
  minAmount?: number; // Ambang nominal minimal (digunakan oleh approval Penawaran)
}

export interface ApprovalStepRecord {
  level: number;
  label: string;
  requiredRole: UserRole;
  requiredEmployeeId?: string;
  requiredEmployeeName?: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  actorName?: string;
  actorRole?: UserRole;
  timestamp?: string;
  note?: string;
}

export interface OvertimeRequest {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  hours: number;
  reason: string;
  customerPoId?: string;
  status: RequestApprovalStatus;
  createdAt: string;
  reviewedAt?: string;
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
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
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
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
  | 'Penjualan'
  | 'Payroll'
  | 'Tiket & SLA'
  | 'KPI & Kontrak'
  | 'PM & BAST'
  | 'Reimbursement'
  | 'Persetujuan'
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

export type PmCounterpartySignerType = 'customer' | 'leader';

export interface PmBastRecord {
  id: string;
  docNumber: string; // BAST-YYYYMM-NNN
  date: string; // YYYY-MM-DD
  templateId?: string;
  templateName: string;
  assetType: string;
  deviceSerials?: string[];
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
  counterpartySignerType?: PmCounterpartySignerType;
  counterpartySignerEmployeeId?: string;
  counterpartySignerName?: string;
  counterpartySignerTitle?: string;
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
  customerPoId?: string;
  receiptDataUrl?: string;
  status: ExpenseClaimStatus;
  reviewerNote?: string;
  createdAt: string;
  reviewedAt?: string;
  paidAt?: string;
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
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

export interface TelegramEventToggles {
  warehouseRequest: boolean;
  warehouseReturnRequest: boolean;
  warehouseIssueReturn: boolean;
  ticketCreated: boolean;
  leaveCreated: boolean;
  overtimeCreated: boolean;
  invoiceReminder: boolean;
}

export interface TelegramSavedTarget {
  id: string;
  label: string;
  chatId: string;
}

export interface TelegramDivisionRoute {
  divisionId: string;
  enabled: boolean;
  chatId: string;
  sendAlsoToDefault?: boolean;
  events?: Partial<TelegramEventToggles>;
}

export interface TelegramSettings {
  enabled: boolean;
  defaultChatId: string;
  events: TelegramEventToggles;
  savedTargets: TelegramSavedTarget[];
  divisionRoutes?: TelegramDivisionRoute[];
  invoiceReminderDaysBefore?: number;
  lastInvoiceReminderDate?: string;
}

export type BoqLineCategory =
  | 'Perangkat Aktif'
  | 'Kabel & Fiber'
  | 'Aksesori & Pasif'
  | 'Jasa Instalasi'
  | 'Lainnya';

export interface BoqLineItem {
  id: string;
  category: BoqLineCategory;
  catalogItemId?: string;
  itemCode?: string;
  name: string;
  spec?: string;
  unit: string;
  qty: number;
  unitCost: number; // HPP satuan
  unitPrice: number; // Harga jual satuan (bisa otomatis dari margin atau manual)
  manualPriceOverride?: boolean;
}

export type BoqStatus = 'Draft' | 'Siap Ditawarkan' | 'Dikonversi';

export interface BoqRecord {
  id: string;
  boqNumber: string; // BOQ-YYYYMM-NNN
  title: string;
  customerId?: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerPhone?: string;
  customerMapsUrl?: string;
  createdDate: string; // YYYY-MM-DD
  status: BoqStatus;
  lines: BoqLineItem[];
  marginPercent: number;
  discountAmount: number;
  ppnPercent: number;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export type QuotationStatus = 'Draft' | 'Terkirim' | 'Negosiasi' | 'Deal' | 'Ditolak';

export interface QuotationRecord {
  id: string;
  quotationNumber: string; // QUO-YYYYMM-NNN
  boqId: string;
  boqNumber: string;
  title: string;
  customerId?: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerPhone?: string;
  customerMapsUrl?: string;
  issueDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  status: QuotationStatus;
  lines: BoqLineItem[];
  marginPercent: number;
  discountAmount: number;
  ppnPercent: number;
  paymentTerms: string;
  notes: string;
  signatureDataUrl?: string;
  signerName?: string;
  signerTitle?: string;
  approvalStatus?: 'Tidak Perlu' | 'Menunggu' | 'Disetujui' | 'Ditolak';
  approvalSteps?: ApprovalStepRecord[];
  currentApprovalLevel?: number;
  rejectionReason?: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export type CustomerPoStatus = 'Aktif' | 'Berjalan' | 'Selesai' | 'Dibatalkan';

export interface CustomerPoRecord {
  id: string;
  poNumber: string; // Nomor PO / Kontrak dari pelanggan
  internalRef: string; // PO-CL-YYYYMM-NNN
  quotationId?: string;
  quotationNumber?: string;
  boqId?: string;
  boqNumber?: string;
  title: string;
  customerId?: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerPhone?: string;
  customerMapsUrl?: string;
  poDate: string; // YYYY-MM-DD
  targetDate?: string; // YYYY-MM-DD
  status: CustomerPoStatus;
  subtotal: number;
  discountAmount: number;
  ppnPercent: number;
  ppnAmount: number;
  grandTotal: number;
  estimatedCost: number; // HPP estimasi dari BoQ
  paymentTerms: string;
  referenceDocNote?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  attachmentType?: string;
  lines: BoqLineItem[];
  linkedTaskIds: string[];
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export type ProjectInvoiceType = 'DP' | 'Termin' | 'Pelunasan';
export type ProjectInvoiceStatus = 'Draft' | 'Terbit' | 'Lunas' | 'Jatuh Tempo';

export interface ProjectInvoiceRecord {
  id: string;
  invoiceNumber: string; // INV-YYYYMM-NNN
  customerPoId: string;
  poNumber: string;
  title: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerPhone?: string;
  type: ProjectInvoiceType;
  percentOfContract: number; // e.g., 30% DP
  amount: number; // DPP termin
  ppnPercent: number;
  ppnAmount: number;
  totalAmount: number;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  paidDate?: string; // YYYY-MM-DD
  status: ProjectInvoiceStatus;
  bankInfo: string;
  notes: string;
  signatureDataUrl?: string;
  signerName?: string;
  paymentProofName?: string;
  paymentProofDataUrl?: string;
  paymentProofType?: string;
  lastReminderSentAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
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
  taskToolRequests?: TaskToolRequest[];
  warehouses?: Warehouse[];
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrder[];
  purchaseRequests?: PurchaseRequest[];
  stockOpnames?: StockOpnameRecord[];
  inventoryItemTypes?: string[];
  customersCatalog: CustomerItem[];
  boqRecords?: BoqRecord[];
  quotations?: QuotationRecord[];
  customerPos?: CustomerPoRecord[];
  projectInvoices?: ProjectInvoiceRecord[];
  shiftRosterPresets: ShiftRosterPreset[];
  taskRoutinePresets: TaskRoutinePreset[];
  payrollSettings: PayrollSettings;
  salaryOverrides: Record<string, EmployeeSalaryOverride>;
  auditLogs: AuditLogEntry[];
  rolePermissions: RolePermissionMatrix;
  userAccounts: UserAccount[];
  geofenceSettings: GeofenceSettings;
  workHourSettings?: WorkHourSettings;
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
  approvalWorkflows?: ApprovalWorkflowConfig[];
  telegramSettings?: TelegramSettings;
}
