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

export type InstalledAssetStatus = 'Terpasang' | 'Perlu Servis' | 'Ditarik' | 'Rusak';

export interface CustomerInstalledAsset {
  id: string;
  customerId?: string;
  customerName: string;
  siteLocation: string;
  deviceType: string; // e.g., Router, ONT, Switch, OLT, UPS, AP, Converter
  brandModel: string;
  serialNumber: string;
  catalogItemId?: string;
  installedDate: string; // YYYY-MM-DD
  warrantyEndDate?: string; // YYYY-MM-DD
  ipAddress?: string;
  status: InstalledAssetStatus;
  notes: string;
  history?: Array<{
    id: string;
    date: string;
    action: string;
    note: string;
  }>;
  createdAt: string;
  updatedAt?: string;
}
