import type { ApprovalStepRecord } from './core';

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
