import type { ApprovalStepRecord } from './core';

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
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
  note?: string;
}

export interface BatchLotRecord {
  id: string;
  batchNumber: string;
  qty: number;
  expiryDate?: string; // YYYY-MM-DD
  receivedDate?: string; // YYYY-MM-DD
  sourcePoNumber?: string;
  unitCost?: number;
  note?: string;
}

export type AssetDisposalMethod =
  | 'Dijual'
  | 'Dihapusbukukan'
  | 'Rusak Total'
  | 'Hilang'
  | 'Hibah';

export interface FixedAssetDisposal {
  date: string; // YYYY-MM-DD
  method: AssetDisposalMethod;
  proceedsAmount?: number;
  bookValueAtDisposal?: number;
  reason: string;
  disposedBy: string;
  recordedAt: string;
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
  // Structured rack/bin location
  rackZone?: string;
  rackCode?: string;
  binCode?: string;
  // Batch / Lot & Expiry tracking
  batches?: BatchLotRecord[];
  // Service & calibration
  lastCalibrationDate?: string; // YYYY-MM-DD
  nextServiceDate?: string; // YYYY-MM-DD
  // Fixed asset accounting
  purchaseDate?: string; // YYYY-MM-DD
  purchasePrice?: number; // Historical acquisition cost per unit
  usefulLifeMonths?: number;
  residualValue?: number; // Salvage value per unit
  assignedEmployeeId?: string;
  disposal?: FixedAssetDisposal;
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

export type PurchaseOrderStatus =
  | 'Draft'
  | 'Dipesan'
  | 'Diterima Sebagian'
  | 'Diterima'
  | 'Dibatalkan';

export interface PurchaseOrderItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  qty: number;
  receivedQty?: number;
  returnedQty?: number;
  unitPrice: number;
  serialNumbers?: string[];
}

export interface GoodsReceiptLine {
  lineIndex: number;
  itemId: string;
  itemName: string;
  qtyReceived: number;
  unitPrice: number;
  serialNumbers?: string[];
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
}

export interface GoodsReceiptRecord {
  id: string;
  grnNumber: string;
  date: string; // YYYY-MM-DD
  receivedBy: string;
  deliveryNoteNo?: string;
  note?: string;
  lines: GoodsReceiptLine[];
  createdAt: string;
}

export interface PurchaseReturnLine {
  lineIndex: number;
  itemId: string;
  itemName: string;
  qtyReturned: number;
  unitPrice: number;
  serialNumbers?: string[];
  reason: string;
}

export interface PurchaseReturnRecord {
  id: string;
  returnNumber: string;
  date: string; // YYYY-MM-DD
  returnedBy: string;
  note?: string;
  totalRefundAmount: number;
  lines: PurchaseReturnLine[];
  createdAt: string;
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
  receipts?: GoodsReceiptRecord[];
  returns?: PurchaseReturnRecord[];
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
  unitCost?: number;
  batchNumber?: string;
  source: string; // e.g., 'Pemakaian Pekerjaan', 'Pengembalian', 'Restock', 'Penyesuaian', 'Stok Awal'
  note: string;
  taskId?: string;
}
