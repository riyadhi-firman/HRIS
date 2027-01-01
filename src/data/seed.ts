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
export const CURRENT_DATA_VERSION = 12;

export const DEFAULT_GEOFENCE_SETTINGS: GeofenceSettings = {
  enabled: false,
  label: '',
  lat: 0,
  lng: 0,
  radiusMeters: 200,
  locations: [],
};

export const DEFAULT_WORK_HOUR_SETTINGS: WorkHourSettings = {
  lateToleranceMinutes: 15,
  reguler: { label: 'Reguler', start: '08:00', end: '17:00' },
  shift1: { label: 'Shift 1', start: '08:00', end: '17:00', symbol: '1', color: '#BAE6FD' },
  shift2: { label: 'Shift 2', start: '14:00', end: '22:00', symbol: '2', color: '#FED7AA' },
  shift3: { label: 'Shift 3', start: '22:00', end: '06:00', symbol: '3', color: '#C7D2FE' },
  piket: { label: 'Piket', start: '08:00', end: '17:00', symbol: 'M', color: '#4A86E8' },
  piket1: { label: 'Piket Shift 1', start: '08:00', end: '17:00', symbol: 'M1', color: '#0284C7' },
  piket2: { label: 'Piket Shift 2', start: '14:00', end: '22:00', symbol: 'M2', color: '#EA580C' },
  piket3: { label: 'Piket Shift 3', start: '22:00', end: '06:00', symbol: 'M3', color: '#4338CA' },
};

export function cloneDefaultWorkHourSettings(): WorkHourSettings {
  return {
    lateToleranceMinutes: DEFAULT_WORK_HOUR_SETTINGS.lateToleranceMinutes,
    reguler: { ...DEFAULT_WORK_HOUR_SETTINGS.reguler },
    shift1: { ...DEFAULT_WORK_HOUR_SETTINGS.shift1 },
    shift2: { ...DEFAULT_WORK_HOUR_SETTINGS.shift2 },
    shift3: { ...DEFAULT_WORK_HOUR_SETTINGS.shift3 },
    piket: { ...DEFAULT_WORK_HOUR_SETTINGS.piket },
    piket1: { ...DEFAULT_WORK_HOUR_SETTINGS.piket1! },
    piket2: { ...DEFAULT_WORK_HOUR_SETTINGS.piket2! },
    piket3: { ...DEFAULT_WORK_HOUR_SETTINGS.piket3! },
  };
}

export const DEFAULT_WAREHOUSES: Warehouse[] = [];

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
  defaultPositionAllowance: 0,
  defaultMealAllowance: 0,
  defaultTransportAllowance: 0,
  payDayOfMonth: 25,
  payrollSignatoryName: '',
  payrollSignatoryTitle: 'HR & Finance',
  bpjsKesEnabled: true,
  bpjsKesEmployeePct: 1,
  bpjsKesCompanyPct: 4,
  bpjsKesCap: 12000000,
  bpjsTkEnabled: true,
  jhtEmployeePct: 2,
  jhtCompanyPct: 3.7,
  jpEmployeePct: 1,
  jpCompanyPct: 2,
  jpCap: 10547400,
  jkkCompanyPct: 0.24,
  jkmCompanyPct: 0.3,
  pph21Enabled: true,
  pph21Mode: 'TER',
  pph21FlatPct: 0,
};

export const DEFAULT_SHIFT_ROSTER_PRESETS: ShiftRosterPreset[] = [];

export const DEFAULT_TASK_ROUTINE_PRESETS: TaskRoutinePreset[] = [];

export function cloneDefaultShiftRosterPresets(): ShiftRosterPreset[] {
  return DEFAULT_SHIFT_ROSTER_PRESETS.map((p) => ({
    ...p,
    sequence: [...p.sequence],
  }));
}

export function cloneDefaultTaskRoutinePresets(): TaskRoutinePreset[] {
  return DEFAULT_TASK_ROUTINE_PRESETS.map((p) => ({ ...p }));
}

export const INITIAL_DIVISIONS: Division[] = [];

export function cloneDefaultDivisions(): Division[] {
  return INITIAL_DIVISIONS.map((d) => ({ ...d }));
}

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_HOLIDAYS: Holiday[] = [];

export const DEFAULT_PM_TEMPLATES: PmChecklistTemplate[] = [];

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
    divisions: [],
    employees: [],
    schedules: {},
    holidays: [],
    leaveRequests: [],
    overtimeRequests: [],
    shiftSwapRequests: [],
    attendance: {},
    workTasks: [],
    nocJobRequests: [],
    toolsMaterialsCatalog: [],
    stockMovements: [],
    toolLoans: [],
    warehouses: [],
    suppliers: [],
    purchaseOrders: [],
    purchaseRequests: [],
    stockOpnames: [],
    inventoryItemTypes: cloneDefaultInventoryTypes(),
    customersCatalog: [],
    customerAssets: [],
    shiftRosterPresets: [],
    taskRoutinePresets: [],
    payrollSettings: { ...DEFAULT_PAYROLL_SETTINGS },
    salaryOverrides: {},
    payrollArchives: {},
    auditLogs: [],
    rolePermissions: cloneDefaultRolePermissions(),
    userAccounts: [],
    geofenceSettings: { ...DEFAULT_GEOFENCE_SETTINGS, locations: [] },
    workHourSettings: cloneDefaultWorkHourSettings(),
    attendanceCorrections: [],
    announcements: [],
    employeeCertifications: [],
    kpiEvaluations: [],
    incidentTickets: [],
    pmTemplates: [],
    pmRecords: [],
    expenseClaims: [],
    lifecyclePlans: [],
    documents: [],
    approvalWorkflows: cloneDefaultApprovalWorkflows(),
    fleetVehicles: [],
    fleetLogs: [],
    networkNodes: [],
    ipSubnets: [],
    ipAllocations: [],
    rmaClaims: [],
    cashTransactions: [],
    upstreamVendors: [],
    upstreamOutages: [],
    hsePermits: [],
    hseIncidents: [],
  };
}
