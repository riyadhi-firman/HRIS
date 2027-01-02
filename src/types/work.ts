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
  /** Path relatif /uploads/... untuk foto yang diunggah dari aplikasi Android. */
  path?: string;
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
  nocRequestId?: string;
  nocRequestNumber?: string;
  createdAt: string;
  updatedAt?: string;
}

export type NocJobRequestStatus =
  | 'Menunggu Jadwal'
  | 'Dijadwalkan'
  | 'Selesai'
  | 'Ditolak';

export interface NocJobRequest {
  id: string;
  requestNumber: string; // NOC-YYYYMM-NNN
  title: string;
  category: string;
  description: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerMapsUrl?: string;
  customerService: string;
  targetDivisionId: string;
  sourceTicketId?: string;
  sourceTicketNumber?: string;
  requestedByEmployeeId?: string;
  requestedByName: string;
  requestedDate: string; // YYYY-MM-DD (tanggal target/usulan)
  preferredWindow?: string; // mis. "08:00 - 12:00", "Pagi", "Siang", "Segera"
  priority: WorkTaskPriority;
  toolsHint?: string;
  notes: string;
  status: NocJobRequestStatus;
  scheduledTaskId?: string;
  scheduledDate?: string; // YYYY-MM-DD
  scheduledAssigneeIds?: string[];
  scheduledBy?: string;
  scheduledAt?: string;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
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
