import {
  AppState,
  Division,
  Employee,
  GeofenceSettings,
  Holiday,
  PayrollSettings,
  PmChecklistTemplate,
  ShiftRosterPreset,
  TaskRoutinePreset,
  Warehouse,
  WorkHourSettings,
} from '../types';
import { cloneDefaultApprovalWorkflows } from '../utils/approval';
import { cloneDefaultInventoryTypes } from '../utils/inventoryTypes';
import { cloneDefaultRolePermissions } from '../utils/rbac';

export const LEGACY_STORAGE_KEY = 'kelolakerja_hr_roster_v1';
export const STORAGE_KEY = 'kelolakerja_hr_roster_clean_v1';
export const ACCESS_PROFILE_KEY = 'kelolakerja_access_profile_v1';
export const CURRENT_DATA_VERSION = 11;

export const DEFAULT_GEOFENCE_SETTINGS: GeofenceSettings = {
  enabled: false,
  label: 'Kantor Pusat',
  lat: -6.2,
  lng: 106.816666,
  radiusMeters: 200,
  locations: [
    {
      id: 'geo-1',
      label: 'Kantor Pusat',
      lat: -6.2,
      lng: 106.816666,
      radiusMeters: 200,
    },
  ],
};

export const DEFAULT_WORK_HOUR_SETTINGS: WorkHourSettings = {
  lateToleranceMinutes: 15,
  reguler: { label: 'Reguler', start: '08:00', end: '17:00' },
  shift1: { label: 'Shift 1', start: '08:00', end: '17:00' },
  shift2: { label: 'Shift 2', start: '14:00', end: '22:00' },
  shift3: { label: 'Shift 3', start: '22:00', end: '06:00' },
  piket: { label: 'Piket', start: '08:00', end: '17:00' },
};

export function cloneDefaultWorkHourSettings(): WorkHourSettings {
  return {
    lateToleranceMinutes: DEFAULT_WORK_HOUR_SETTINGS.lateToleranceMinutes,
    reguler: { ...DEFAULT_WORK_HOUR_SETTINGS.reguler },
    shift1: { ...DEFAULT_WORK_HOUR_SETTINGS.shift1 },
    shift2: { ...DEFAULT_WORK_HOUR_SETTINGS.shift2 },
    shift3: { ...DEFAULT_WORK_HOUR_SETTINGS.shift3 },
    piket: { ...DEFAULT_WORK_HOUR_SETTINGS.piket },
  };
}

export const DEFAULT_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-main',
    code: 'GD-01',
    name: 'Gudang Utama',
    address: '',
    picName: '',
    note: 'Lokasi penyimpanan utama',
  },
];

export function cloneDefaultWarehouses(): Warehouse[] {
  return DEFAULT_WAREHOUSES.map((w) => ({ ...w }));
}

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  defaultBaseSalary: 4500000,
  dailyWorkHours: 8,
  overtimeHourlyRate: 25000,
  holidayDutyBonus: 150000,
  latePenaltyPerDay: 25000,
  alphaPenaltyPerDay: 175000,
};

export const DEFAULT_SHIFT_ROSTER_PRESETS: ShiftRosterPreset[] = [
  {
    id: 'preset-shift-noc-2222',
    name: '24/7 4-Grup (2-2-2-2)',
    divisionGroup: 'NOC',
    description: '2 Pagi, 2 Siang, 2 Malam, 2 Libur — standar NOC ISP/DC',
    mode: 'sequence',
    sequence: ['1', '1', '2', '2', '3', '3', 'L', 'L'],
    staggerStep: 2,
    coverageMode: '3shift',
  },
  {
    id: 'preset-shift-noc-123l',
    name: '24/7 Rotasi Cepat (1-2-3-L)',
    divisionGroup: 'NOC',
    description: '1 Pagi, 1 Siang, 1 Malam, 1 Libur — siklus 4 hari',
    mode: 'sequence',
    sequence: ['1', '2', '3', 'L'],
    staggerStep: 1,
    coverageMode: '3shift',
  },
  {
    id: 'preset-shift-noc-61',
    name: 'Rotasi 6-1 (6 Kerja, 1 Libur)',
    divisionGroup: 'NOC',
    description: '6 hari Shift 1, 1 hari Libur (digeser per karyawan)',
    mode: 'sequence',
    sequence: ['1', '1', '1', '1', '1', '1', 'L'],
    staggerStep: 1,
    coverageMode: 'none',
  },
  {
    id: 'preset-shift-noc-52',
    name: 'Reguler 5-2 (Sen–Jum)',
    divisionGroup: 'NOC',
    description: 'Senin–Jumat Shift 1, Sabtu–Minggu Libur (L)',
    mode: 'weekday-fixed',
    sequence: ['1'],
    staggerStep: 0,
    coverageMode: 'none',
  },
  {
    id: 'preset-shift-mseos-52-piket',
    name: '5-2 + Piket Akhir Pekan',
    divisionGroup: 'MS/EOS',
    description: 'Sen–Jum Shift 1; Sabtu & Minggu bergiliran Piket (M)',
    mode: 'weekday-piket',
    sequence: ['1'],
    staggerStep: 1,
    coverageMode: 'weekend-piket',
  },
  {
    id: 'preset-shift-mseos-52',
    name: 'Reguler 5-2 (Sen–Jum)',
    divisionGroup: 'MS/EOS',
    description: 'Senin–Jumat Shift 1, Sabtu–Minggu Libur (L)',
    mode: 'weekday-fixed',
    sequence: ['1'],
    staggerStep: 0,
    coverageMode: 'none',
  },
  {
    id: 'preset-shift-mseos-61',
    name: 'On-Site 6-1 (6 Kerja, 1 Libur)',
    divisionGroup: 'MS/EOS',
    description: '6 hari kerja di site, 1 hari libur bergiliran antar teknisi',
    mode: 'sequence',
    sequence: ['1', '1', '1', '1', '1', '1', 'L'],
    staggerStep: 1,
    coverageMode: 'none',
  },
  {
    id: 'preset-shift-mseos-2shift',
    name: '2 Shift On-Site (Pagi & Siang)',
    divisionGroup: 'MS/EOS',
    description: '2 Pagi, 2 Siang, 2 Libur — site jam operasional panjang',
    mode: 'sequence',
    sequence: ['1', '1', '2', '2', 'L', 'L'],
    staggerStep: 2,
    coverageMode: '2shift',
  },
];

export const DEFAULT_TASK_ROUTINE_PRESETS: TaskRoutinePreset[] = [
  {
    id: 'preset-task-noc-traffic',
    label: 'Monitoring Trafik (Harian)',
    divisionGroup: 'NOC',
    title: 'Monitoring Trafik & Link Backbone',
    category: 'NOC - Monitoring',
    frequency: 'daily',
    interval: 1,
    occurrences: 7,
    priority: 'Tinggi',
    notes: 'Cek utilisasi bandwidth, latency, packet loss, dan status link upstream/peering.',
  },
  {
    id: 'preset-task-noc-infra',
    label: 'Cek Rack & UPS (Harian)',
    divisionGroup: 'NOC',
    title: 'Pengecekan Suhu, UPS & Rack Server',
    category: 'NOC - Infrastruktur',
    frequency: 'daily',
    interval: 1,
    occurrences: 7,
    priority: 'Tinggi',
    notes: 'Verifikasi suhu ruang server, baterai UPS, indikator alarm perangkat, dan AC presisi.',
  },
  {
    id: 'preset-task-noc-backup',
    label: 'Backup Konfig (Mingguan)',
    divisionGroup: 'NOC',
    title: 'Backup Konfigurasi Router & Switch',
    category: 'NOC - Backup',
    frequency: 'weekly',
    interval: 1,
    occurrences: 4,
    priority: 'Sedang',
    notes: 'Arsipkan backup config perangkat core/distribusi dan verifikasi checksum file.',
  },
  {
    id: 'preset-task-noc-sla',
    label: 'Audit Tiket & SLA (Mingguan)',
    divisionGroup: 'NOC',
    title: 'Audit Alert, Log Gangguan & SLA Jaringan',
    category: 'NOC - Audit SLA',
    frequency: 'weekly',
    interval: 1,
    occurrences: 4,
    priority: 'Sedang',
    notes: 'Rekap incident log, MTTR, eskalasi tiket terbuka, dan laporan uptime mingguan.',
  },
  {
    id: 'preset-task-noc-pm',
    label: 'PM & Uji Failover (Bulanan)',
    divisionGroup: 'NOC',
    title: 'Preventive Maintenance & Uji Failover Link',
    category: 'NOC - PM',
    frequency: 'monthly',
    interval: 1,
    occurrences: 3,
    priority: 'Tinggi',
    notes: 'Uji skenario failover jalur utama/backup, update firmware terjadwal, dan pembersihan rack.',
  },
  {
    id: 'preset-task-mseos-health',
    label: 'Health Check Site (Harian)',
    divisionGroup: 'MS/EOS',
    title: 'Cek Kesehatan Server, Firewall & AP Site',
    category: 'MS/EOS - Health Check',
    frequency: 'daily',
    interval: 1,
    occurrences: 7,
    priority: 'Tinggi',
    notes: 'Periksa status server, firewall, access point, koneksi internet pelanggan, dan alert harian.',
  },
  {
    id: 'preset-task-mseos-inspect',
    label: 'Inspeksi Rack & Kabel (Mingguan)',
    divisionGroup: 'MS/EOS',
    title: 'Inspeksi & Perapihan Rack / Kabel On-Site',
    category: 'MS/EOS - Inspeksi',
    frequency: 'weekly',
    interval: 1,
    occurrences: 4,
    priority: 'Sedang',
    notes: 'Cek kerapihan patch cord, labeling kabel, indikator LED perangkat, dan kondisi kelistrikan.',
  },
  {
    id: 'preset-task-mseos-patch',
    label: 'Audit Patch & Backup (Mingguan)',
    divisionGroup: 'MS/EOS',
    title: 'Audit Lisensi, Patch Keamanan & Backup Site',
    category: 'MS/EOS - Patching',
    frequency: 'weekly',
    interval: 1,
    occurrences: 4,
    priority: 'Sedang',
    notes: 'Validasi backup data, pembaruan patch OS/firmware, serta status lisensi perangkat pelanggan.',
  },
  {
    id: 'preset-task-mseos-pm',
    label: 'PM Perangkat Site (Bulanan)',
    divisionGroup: 'MS/EOS',
    title: 'Preventive Maintenance Perangkat On-Site',
    category: 'MS/EOS - PM',
    frequency: 'monthly',
    interval: 1,
    occurrences: 3,
    priority: 'Tinggi',
    notes: 'Pembersihan perangkat, pengecekan performa hardware/storage, dan uji fungsi backup/failover.',
  },
  {
    id: 'preset-task-mseos-report',
    label: 'Laporan Bulanan Site (Bulanan)',
    divisionGroup: 'MS/EOS',
    title: 'Laporan Operasional & Inventaris Aset Site',
    category: 'MS/EOS - Laporan',
    frequency: 'monthly',
    interval: 1,
    occurrences: 3,
    priority: 'Sedang',
    notes: 'Rekap aktivitas on-site, tiket selesai, status inventaris aset, dan rekomendasi perbaikan.',
  },
];

export function cloneDefaultShiftRosterPresets(): ShiftRosterPreset[] {
  return DEFAULT_SHIFT_ROSTER_PRESETS.map((p) => ({
    ...p,
    sequence: [...p.sequence],
  }));
}

export function cloneDefaultTaskRoutinePresets(): TaskRoutinePreset[] {
  return DEFAULT_TASK_ROUTINE_PRESETS.map((p) => ({ ...p }));
}

export const INITIAL_DIVISIONS: Division[] = [
  // Level 1: Divisi Utama
  {
    id: 'div-ops',
    code: 'OPS',
    name: 'Operasional & Teknik',
    level: 1,
    parentId: null,
    headEmployeeId: '',
    color: '#163A6C',
    order: 1,
    description: 'Divisi utama operasional jaringan, managed service, dan lapangan.',
  },
  {
    id: 'div-mgt',
    code: 'MGT',
    name: 'Manajemen & Pendukung',
    level: 1,
    parentId: null,
    headEmployeeId: '',
    color: '#475569',
    order: 2,
    description: 'Divisi utama SDM, keuangan, administrasi, dan layanan pelanggan.',
  },
  // Level 2 under OPS
  {
    id: 'div-noc',
    code: 'NOC',
    name: 'Network Operation Center',
    level: 2,
    parentId: 'div-ops',
    headEmployeeId: '',
    color: '#1E4E8C',
    order: 1,
    description: 'Pemantauan jaringan 24/7, core routing, dan penanganan eskalasi gangguan.',
  },
  {
    id: 'div-ms',
    code: 'MS',
    name: 'Managed Service & EOS',
    level: 2,
    parentId: 'div-ops',
    headEmployeeId: '',
    color: '#4F8A47',
    order: 2,
    description: 'Layanan engineer on-site (EOS) dan preventive maintenance site pelanggan.',
  },
  {
    id: 'div-fo',
    code: 'FO',
    name: 'Field Operation & Jaringan',
    level: 2,
    parentId: 'div-ops',
    headEmployeeId: '',
    color: '#2B6CB0',
    order: 3,
    description: 'Instalasi, aktivasi, dan pemeliharaan jaringan fiber optik / wireless lapangan.',
  },
  // Level 2 under MGT
  {
    id: 'div-hrd',
    code: 'HRD',
    name: 'HRD & General Affair',
    level: 2,
    parentId: 'div-mgt',
    headEmployeeId: '',
    color: '#475569',
    order: 1,
    description: 'Pengelolaan SDM, absensi, cuti, dan operasional umum kantor.',
  },
  {
    id: 'div-fin',
    code: 'FIN',
    name: 'Keuangan & Administrasi',
    level: 2,
    parentId: 'div-mgt',
    headEmployeeId: '',
    color: '#B45309',
    order: 2,
    description: 'Payroll, reimbursement, akuntansi, dan administrasi dokumen.',
  },
  {
    id: 'div-sls',
    code: 'SLS',
    name: 'Komersial & Pelanggan',
    level: 2,
    parentId: 'div-mgt',
    headEmployeeId: '',
    color: '#2B6CB0',
    order: 3,
    description: 'Layanan pelanggan, account management, dan koordinasi SLA.',
  },
  // Level 3 under NOC
  {
    id: 'div-noc-m',
    code: 'NOC-M',
    name: 'Tim Monitoring & Helpdesk',
    level: 3,
    parentId: 'div-noc',
    headEmployeeId: '',
    color: '#1E4E8C',
    order: 1,
    description: 'Monitoring trafik, tiket gangguan, dan support lini pertama.',
  },
  {
    id: 'div-noc-c',
    code: 'NOC-C',
    name: 'Tim Core & Backbone',
    level: 3,
    parentId: 'div-noc',
    headEmployeeId: '',
    color: '#1E4E8C',
    order: 2,
    description: 'Pengelolaan router core, distribusi, peering, dan backup konfigurasi.',
  },
  // Level 3 under MS
  {
    id: 'div-mseos',
    code: 'MSEOS',
    name: 'Tim MS / EOS On-Site',
    level: 3,
    parentId: 'div-ms',
    headEmployeeId: '',
    color: '#4F8A47',
    order: 1,
    description: 'Teknisi standby dan dukungan perangkat harian di lokasi pelanggan.',
  },
  {
    id: 'div-pm',
    code: 'PM',
    name: 'Tim Preventive Maintenance',
    level: 3,
    parentId: 'div-ms',
    headEmployeeId: '',
    color: '#4F8A47',
    order: 2,
    description: 'Pelaksanaan PM berkala, checklist POP/node, dan BAST digital.',
  },
  // Level 3 under FO
  {
    id: 'div-fo-i',
    code: 'FO-I',
    name: 'Tim Instalasi & Aktivasi',
    level: 3,
    parentId: 'div-fo',
    headEmployeeId: '',
    color: '#2B6CB0',
    order: 1,
    description: 'Penarikan kabel, splicing, dan aktivasi layanan baru.',
  },
  {
    id: 'div-fo-m',
    code: 'FO-M',
    name: 'Tim Maintenance & Gangguan',
    level: 3,
    parentId: 'div-fo',
    headEmployeeId: '',
    color: '#2B6CB0',
    order: 2,
    description: 'Perbaikan kabel putus, gangguan ODP/CPE, dan restorasi SLA.',
  },
  // Level 3 under HRD
  {
    id: 'div-hrga',
    code: 'HRGA',
    name: 'Tim HR & GA',
    level: 3,
    parentId: 'div-hrd',
    headEmployeeId: '',
    color: '#475569',
    order: 1,
    description: 'Rekrutmen, onboarding/offboarding, dan sarana kerja.',
  },
  // Level 3 under FIN
  {
    id: 'div-fna',
    code: 'FNA',
    name: 'Tim Finance & Admin',
    level: 3,
    parentId: 'div-fin',
    headEmployeeId: '',
    color: '#B45309',
    order: 1,
    description: 'Penggajian, klaim operasional, dan pengarsipan keuangan.',
  },
  // Level 3 under SLS
  {
    id: 'div-cs',
    code: 'CS',
    name: 'Tim Customer Service & Sales',
    level: 3,
    parentId: 'div-sls',
    headEmployeeId: '',
    color: '#2B6CB0',
    order: 1,
    description: 'Komunikasi pelanggan, penawaran, dan tindak lanjut keluhan.',
  },
];

export function cloneDefaultDivisions(): Division[] {
  return INITIAL_DIVISIONS.map((d) => ({ ...d }));
}

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_HOLIDAYS: Holiday[] = [];

export const DEFAULT_PM_TEMPLATES: PmChecklistTemplate[] = [
  {
    id: 'pmt-pop',
    name: 'Preventive Maintenance POP / Node',
    assetType: 'POP / Node',
    description: 'Pemeriksaan rutin perangkat core, daya, grounding, dan kebersihan rack di POP/Node.',
    items: [
      'Cek kondisi fisik rack, pintu terkunci, dan kerapian kabel patchcord',
      'Cek tegangan listrik PLN & status UPS / baterai backup',
      'Cek suhu ruang server dan fungsi exhaust / pendingin',
      'Cek lampu indikator OLT / Switch Core / Router tidak ada alarm',
      'Cek grounding panel dan kebersihan filter debu perangkat',
      'Dokumentasi foto sebelum & sesudah pemeriksaan',
    ],
  },
  {
    id: 'pmt-odp',
    name: 'Preventive Maintenance ODP / Kabel FO',
    assetType: 'ODP / FO',
    description: 'Inspeksi redaman optik, kebersihan konektor, dan keamanan box ODP lapangan.',
    items: [
      'Cek kondisi fisik box ODP, segel, dan kekencangan bracket tiang',
      'Ukur redaman optik (dBm) pada port distribusi menggunakan OPM',
      'Bersihkan konektor SC/UPC/APC dan rapikan dropcore pelanggan',
      'Pastikan tidak ada tekukan tajam (macro bending) pada kabel FO',
      'Cek label pelanggan & port masih terbaca jelas',
    ],
  },
  {
    id: 'pmt-cpe',
    name: 'PM Router / Perangkat Pelanggan (CPE)',
    assetType: 'Router Pelanggan',
    description: 'Pengecekan performa koneksi, adaptor, dan konfigurasi backup router di lokasi pelanggan.',
    items: [
      'Cek sinyal optik ONT / status link WAN dan interface LAN',
      'Cek suhu perangkat, adaptor daya, dan kestabilan kelistrikan',
      'Uji kecepatan (speedtest), ping gateway, dan DNS resolusi',
      'Backup konfigurasi terbaru dan verifikasi firmware perangkat',
      'Konfirmasi layanan normal bersama PIC pelanggan',
    ],
  },
  {
    id: 'pmt-ac',
    name: 'PM AC Ruang Server / Shelter',
    assetType: 'AC Ruang Server',
    description: 'Perawatan unit pendingin ruang server untuk menjaga suhu operasional optimal.',
    items: [
      'Cek suhu aktual ruang server (standar 18°C – 24°C)',
      'Bersihkan filter udara unit indoor dan saluran pembuangan air',
      'Cek kondisi unit outdoor, kipas kondensor, dan tekanan freon',
      'Cek fungsi pergantian otomatis AC utama & AC backup (jika ada)',
      'Pastikan tidak ada kebocoran air di dekat rack perangkat',
    ],
  },
];

export function cloneDefaultPmTemplates(): PmChecklistTemplate[] {
  return DEFAULT_PM_TEMPLATES.map((t) => ({ ...t, items: [...t.items] }));
}

export function createInitialState(): AppState {
  return {
    version: CURRENT_DATA_VERSION,
    company: {
      name: 'Nama Perusahaan',
      unit: '',
      address: '',
      directorName: '',
      directorTitle: 'Direktur / Pimpinan',
      defaultAnnualLeaveQuota: 12,
      logoDataUrl: '',
      spkFormat: '{SEQ}/SPK/{ROMAN}/{YEAR}',
      spkSeqStart: 1,
      spkSignatory1Title: 'Koordinator / Pemberi Tugas',
      spkSignatory1Name: '',
      spkSignatory2Title: 'Perwakilan Tim / Teknisi',
      spkSignatory2Name: '',
      spkSignatory3Title: 'PIC Pelanggan',
      spkSignatory3Name: '',
      spkFooterNote: 'Harap membawa Surat Tugas / SPK ini selama pekerjaan berlangsung.',
    },
    divisions: cloneDefaultDivisions(),
    employees: [],
    schedules: {},
    holidays: [],
    leaveRequests: [],
    overtimeRequests: [],
    shiftSwapRequests: [],
    attendance: {},
    workTasks: [],
    toolsMaterialsCatalog: [],
    stockMovements: [],
    toolLoans: [],
    warehouses: cloneDefaultWarehouses(),
    suppliers: [],
    purchaseOrders: [],
    purchaseRequests: [],
    stockOpnames: [],
    inventoryItemTypes: cloneDefaultInventoryTypes(),
    customersCatalog: [],
    shiftRosterPresets: cloneDefaultShiftRosterPresets(),
    taskRoutinePresets: cloneDefaultTaskRoutinePresets(),
    payrollSettings: { ...DEFAULT_PAYROLL_SETTINGS },
    salaryOverrides: {},
    auditLogs: [],
    rolePermissions: cloneDefaultRolePermissions(),
    userAccounts: [],
    geofenceSettings: { ...DEFAULT_GEOFENCE_SETTINGS },
    workHourSettings: cloneDefaultWorkHourSettings(),
    attendanceCorrections: [],
    announcements: [],
    employeeCertifications: [],
    kpiEvaluations: [],
    incidentTickets: [],
    pmTemplates: cloneDefaultPmTemplates(),
    pmRecords: [],
    expenseClaims: [],
    lifecyclePlans: [],
    documents: [],
    approvalWorkflows: cloneDefaultApprovalWorkflows(),
  };
}
