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
  | 'rbac'
  | 'armada'
  | 'infrastruktur'
  | 'ipam'
  | 'rma'
  | 'kas'
  | 'akuntansi'
  | 'upstream'
  | 'k3';

export type UserRole = 'Admin' | 'Supervisor' | 'Finance' | 'Karyawan';

export interface AccessProfile {
  role: UserRole;
  employeeId: string;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  roles?: UserRole[];
  employeeId: string;
  passwordHash: string;
  passwordSalt: string;
  status: 'Aktif' | 'Nonaktif';
  createdAt: string;
  lastLoginAt?: string;
}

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

export interface AppPreferences {
  defaultPpnPercent: number;
  defaultBankInfo: string;
  defaultInvoiceDueDays: number;
  toastDurationMs: number;
  backupReminderDays: number;
  compactDensity: boolean;
  showBackupReminder: boolean;
  lastBackupAt?: string;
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
  | 'Armada & BBM'
  | 'Infrastruktur'
  | 'IPAM'
  | 'RMA & Garansi'
  | 'Kas Operasional'
  | 'Akuntansi'
  | 'Vendor Upstream'
  | 'K3 & HSE'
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
