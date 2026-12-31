// 1. Armada & BBM (Vehicle Logbook)
export type VehicleStatus = 'Aktif' | 'Servis' | 'Tidak Aktif';
export type VehicleType = 'Motor' | 'Mobil Operasional' | 'Pickup / Box' | 'Truk Tangga';

export interface FleetVehicle {
  id: string;
  plateNumber: string;
  name: string; // e.g., Toyota Avanza / Honda Beat
  type: VehicleType;
  year?: number;
  odometerKm: number;
  status: VehicleStatus;
  assignedEmployeeId?: string;
  divisionId?: string;
  stnkDueDate?: string; // YYYY-MM-DD
  kirDueDate?: string; // YYYY-MM-DD
  nextServiceDate?: string; // YYYY-MM-DD
  nextServiceKm?: number;
  notes?: string;
  createdAt: string;
}

export interface FleetFuelLog {
  id: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  employeeId?: string;
  driverName: string;
  purpose: string;
  odometerStart: number;
  odometerEnd: number;
  fuelLiters: number;
  fuelCost: number;
  notes?: string;
  createdAt: string;
}

// 2. Aset Infrastruktur Jaringan (POP / ODC / ODP / Tower)
export type NetworkNodeType = 'POP' | 'ODC' | 'ODP' | 'Tower' | 'Repeater';
export type NetworkNodeStatus = 'Aktif' | 'Penuh' | 'Pemeliharaan' | 'Nonaktif';

export interface NetworkInfraNode {
  id: string;
  code: string;
  name: string;
  type: NetworkNodeType;
  status: NetworkNodeStatus;
  location: string;
  mapsUrl?: string;
  parentNodeId?: string;
  totalPorts: number;
  usedPorts: number;
  powerSource?: string; // PLN / Genset / Solar
  leaseDueDate?: string; // YYYY-MM-DD
  leaseCostMonthly?: number;
  lastMaintenanceDate?: string;
  notes?: string;
  createdAt: string;
}

// 3. IPAM Ringan (Alokasi IP & VLAN)
export type IpSubnetKind = 'Publik' | 'Privat' | 'Point-to-Point' | 'Manajemen';
export type IpAllocationStatus = 'Terpakai' | 'Reservasi' | 'Nonaktif';

export interface IpSubnet {
  id: string;
  name: string;
  cidr: string; // e.g., 103.x.x.0/24 or 10.20.0.0/24
  kind: IpSubnetKind;
  vlanId?: string;
  gateway?: string;
  nodeName?: string; // POP / Core Router
  notes?: string;
  createdAt: string;
}

export interface IpAllocation {
  id: string;
  subnetId: string;
  ipAddress: string;
  vlanId?: string;
  assignedTo: string; // Customer name / device / POP
  deviceRole?: string; // Router / OLT / CPE / Radio
  status: IpAllocationStatus;
  notes?: string;
  createdAt: string;
}

// 4. RMA & Klaim Garansi Vendor
export type RmaStatus =
  | 'Menunggu Kirim'
  | 'Diproses Vendor'
  | 'Diganti / Selesai'
  | 'Diperbaiki / Selesai'
  | 'Ditolak';

export interface RmaClaim {
  id: string;
  rmaNumber: string;
  deviceName: string;
  serialNumber: string;
  source: 'Pelanggan (CMDB)' | 'Stok Gudang' | 'Infrastruktur POP';
  customerName?: string;
  vendorName: string;
  issueDescription: string;
  loanerSerialNumber?: string;
  submittedDate: string; // YYYY-MM-DD
  sentDate?: string;
  etaReturnDate?: string;
  completedDate?: string;
  replacementSerialNumber?: string;
  status: RmaStatus;
  notes?: string;
  createdAt: string;
}

// 5. Buku Kas Kecil & Arus Kas Operasional
export type CashTxType = 'Masuk' | 'Keluar';

export interface CashTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: CashTxType;
  category: string;
  description: string;
  amount: number;
  paymentMethod: 'Tunai' | 'Transfer Bank' | 'QRIS / E-Wallet' | 'Kartu';
  reference?: string;
  recordedBy: string;
  createdAt: string;
}

// 6. Manajemen Vendor & Sewa Link Upstream
export type UpstreamServiceType = 'IP Transit' | 'IIX / OpenIXP' | 'Metro / Leased Line' | 'Colocation' | 'Backup Link';
export type UpstreamStatus = 'Aktif' | 'Akan Berakhir' | 'Suspend' | 'Nonaktif';

export interface UpstreamVendor {
  id: string;
  name: string;
  serviceType: UpstreamServiceType;
  capacity: string; // e.g., 10 Gbps
  contractNumber?: string;
  contractEndDate?: string; // YYYY-MM-DD
  monthlyCost: number;
  slaTargetPercent: number; // e.g., 99.5
  nocContact?: string;
  nocPhone?: string;
  status: UpstreamStatus;
  notes?: string;
  createdAt: string;
}

export interface UpstreamOutage {
  id: string;
  vendorId: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  vendorTicketNo?: string;
  impact: string;
  resolution?: string;
  createdAt: string;
}

// 7. K3 & Izin Kerja (HSE / Work Permit)
export type HsePermitStatus = 'Diajukan' | 'Disetujui' | 'Selesai' | 'Ditolak';
export type HseRiskLevel = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';

export interface HseWorkPermit {
  id: string;
  permitNumber: string;
  title: string;
  location: string;
  riskLevel: HseRiskLevel;
  workType: string; // Panjat Tower, Kelistrikan AC/DC, Galian FO, Ruang Terbatas, dll.
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  divisionId?: string;
  supervisorName: string;
  workerNames: string;
  requiredPpe: string[]; // Helm, Body Harness, Sarung Tangan, Sepatu Safety, dll.
  precautions: string;
  status: HsePermitStatus;
  createdAt: string;
}

export interface HseIncident {
  id: string;
  date: string; // YYYY-MM-DD
  location: string;
  severity: 'Near-Miss' | 'Ringan' | 'Sedang' | 'Berat';
  reportedBy: string;
  description: string;
  correctiveAction: string;
  status: 'Terbuka' | 'Ditindaklanjuti' | 'Ditutup';
  createdAt: string;
}
