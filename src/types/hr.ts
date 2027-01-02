import type { ApprovalStepRecord, RequestApprovalStatus, UserRole } from './core';

/**
 * Shift / schedule cell codes matching the spreadsheet matrix:
 * ''  = Masuk Reguler (blank white cell)
 * '1' = Shift 1 (Pagi)
 * '2' = Shift 2 (Siang)
 * '3' = Shift 3 (Malam)
 * 'L' = Libur
 * 'M' = Masuk / Piket Hari Libur
 * 'M1' = Piket Shift 1 (Pagi)
 * 'M2' = Piket Shift 2 (Siang)
 * 'M3' = Piket Shift 3 (Malam)
 * 'C' = Cuti (auto-synced from approved LeaveRequest)
 * 'S' = Sakit
 * 'I' = Izin
 */
export type ShiftCode = '' | '1' | '2' | '3' | 'L' | 'M' | 'M1' | 'M2' | 'M3' | 'C' | 'S' | 'I';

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
  appRoles?: UserRole[];
  contractType?: 'PKWTT' | 'PKWT' | 'Magang' | 'Freelance';
  contractStartDate?: string; // YYYY-MM-DD
  contractEndDate?: string; // YYYY-MM-DD
  // Kelengkapan Profil Karyawan (onboarding & data pribadi)
  photoDataUrl?: string;
  idCardNumber?: string;
  birthPlace?: string;
  birthDate?: string; // YYYY-MM-DD
  gender?: 'Laki-laki' | 'Perempuan';
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  profileCompletedAt?: string;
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
  checkInFaceMatched?: boolean;
  checkInFaceConfidence?: number;
  checkInFaceNote?: string;
  checkOutFaceMatched?: boolean;
  checkOutFaceConfidence?: number;
  checkOutFaceNote?: string;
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
  symbol?: string; // custom badge symbol (e.g., M, P, PKT)
  color?: string; // custom badge hex color (e.g., #4A86E8)
}

export interface WorkHourSettings {
  lateToleranceMinutes: number;
  reguler: WorkHourSlot;
  shift1: WorkHourSlot;
  shift2: WorkHourSlot;
  shift3: WorkHourSlot;
  piket: WorkHourSlot;
  piket1?: WorkHourSlot;
  piket2?: WorkHourSlot;
  piket3?: WorkHourSlot;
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

export type PtkpStatus =
  | 'TK/0'
  | 'TK/1'
  | 'TK/2'
  | 'TK/3'
  | 'K/0'
  | 'K/1'
  | 'K/2'
  | 'K/3';

export type PayrollStatus = 'Draft' | 'Final' | 'Dibayar';

export interface PayrollLineItem {
  id: string;
  label: string;
  amount: number;
}

export interface PayrollSettings {
  defaultBaseSalary: number;
  dailyWorkHours: number;
  overtimeHourlyRate: number;
  holidayDutyBonus: number;
  latePenaltyPerDay: number;
  alphaPenaltyPerDay: number;
  // Tunjangan default
  defaultPositionAllowance?: number;
  defaultMealAllowance?: number;
  defaultTransportAllowance?: number;
  // Jadwal & pengesahan slip
  payDayOfMonth?: number;
  payrollSignatoryName?: string;
  payrollSignatoryTitle?: string;
  // BPJS Kesehatan
  bpjsKesEnabled?: boolean;
  bpjsKesEmployeePct?: number;
  bpjsKesCompanyPct?: number;
  bpjsKesCap?: number;
  // BPJS Ketenagakerjaan
  bpjsTkEnabled?: boolean;
  jhtEmployeePct?: number;
  jhtCompanyPct?: number;
  jpEmployeePct?: number;
  jpCompanyPct?: number;
  jpCap?: number;
  jkkCompanyPct?: number;
  jkmCompanyPct?: number;
  // PPh 21
  pph21Enabled?: boolean;
  pph21Mode?: 'TER' | 'FLAT';
  pph21FlatPct?: number;
}

export interface EmployeeSalaryOverride {
  baseSalary?: number;
  overtimeHourlyRate?: number;
  holidayDutyBonus?: number;
  latePenaltyPerDay?: number;
  alphaPenaltyPerDay?: number;
  // Tunjangan tetap & variabel
  positionAllowance?: number;
  mealAllowance?: number;
  transportAllowance?: number;
  otherAllowance?: number;
  bonusThr?: number;
  reimbursement?: number;
  // Potongan tambahan
  cashAdvanceDeduction?: number;
  otherDeduction?: number;
  extraEarnings?: PayrollLineItem[];
  extraDeductions?: PayrollLineItem[];
  // Pajak & BPJS per karyawan
  bpjsKesEnabled?: boolean;
  bpjsTkEnabled?: boolean;
  pph21Enabled?: boolean;
  ptkpStatus?: PtkpStatus;
  npwp?: string;
  // Info rekening pembayaran
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
}

export interface PayrollRowSnapshot {
  employeeId: string;
  nik: string;
  name: string;
  position: string;
  divisionName: string;
  slipNumber: string;
  payDate: string;
  presentDays: number;
  lateDays: number;
  sickDays: number;
  permitDays: number;
  leaveDays: number;
  alphaDays: number;
  holidayDutyDays: number;
  totalWorkHours: number;
  overtimeHours: number;
  approvedOvertimeHours: number;
  // Pendapatan
  baseSalary: number;
  overtimeRate: number;
  overtimePay: number;
  holidayDutyBonusRate: number;
  holidayDutyPay: number;
  positionAllowance: number;
  mealAllowance: number;
  transportAllowance: number;
  otherAllowance: number;
  bonusThr: number;
  reimbursement: number;
  extraEarnings: PayrollLineItem[];
  grossPay: number;
  // Potongan
  lateDeduction: number;
  alphaDeduction: number;
  bpjsKesEmployee: number;
  jhtEmployee: number;
  jpEmployee: number;
  bpjsEmployeeTotal: number;
  pph21RatePct: number;
  pph21Amount: number;
  cashAdvanceDeduction: number;
  otherDeduction: number;
  extraDeductions: PayrollLineItem[];
  totalDeductions: number;
  netPay: number;
  // Iuran perusahaan (informational)
  bpjsKesCompany: number;
  jhtCompany: number;
  jpCompany: number;
  jkkCompany: number;
  jkmCompany: number;
  bpjsCompanyTotal: number;
  // Identitas pajak & bank
  ptkpStatus: PtkpStatus;
  npwp: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  hasOverride: boolean;
}

export interface PayrollSlipSnapshot {
  employeeId: string;
  slipNumber: string;
  payDate: string;
  status: PayrollStatus;
  paidAt?: string;
  row: PayrollRowSnapshot;
}

export interface PayrollPeriodArchive {
  monthKey: string; // YYYY-MM
  status: PayrollStatus;
  payDate: string;
  finalizedAt?: string;
  paidAt?: string;
  note?: string;
  slips: Record<string, PayrollSlipSnapshot>;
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
