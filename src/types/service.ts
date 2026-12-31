import type { ApprovalStepRecord } from './core';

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
