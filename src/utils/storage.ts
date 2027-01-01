import {
  AccessProfile,
  AppState,
  Division,
  GeofenceLocation,
  GeofenceSettings,
  WorkHourSettings,
  WorkHourSlot,
  WorkTask,
} from '../types';
import {
  ACCESS_PROFILE_KEY,
  cloneDefaultWorkHourSettings,
  createInitialState,
  CURRENT_DATA_VERSION,
  DEFAULT_GEOFENCE_SETTINGS,
  DEFAULT_PAYROLL_SETTINGS,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
} from '../data/seed';
import { resolveApprovalWorkflows } from './approval';
import { resolveInventoryTypes } from './inventoryTypes';
import { mergeRolePermissions } from './rbac';

function normalizeDivisions(divisions: Division[]): Division[] {
  return divisions.map((d) => ({
    ...d,
    level: d.level === 1 || d.level === 2 || d.level === 3 ? d.level : 3,
    parentId: d.level === 1 ? null : (d.parentId ?? null),
  }));
}

function normalizeGeofenceSettings(raw: unknown): GeofenceSettings {
  const fallback = DEFAULT_GEOFENCE_SETTINGS;
  const obj =
    raw && typeof raw === 'object' ? (raw as Partial<GeofenceSettings>) : {};
  const label = typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : fallback.label;
  const lat = typeof obj.lat === 'number' && Number.isFinite(obj.lat) ? obj.lat : fallback.lat;
  const lng = typeof obj.lng === 'number' && Number.isFinite(obj.lng) ? obj.lng : fallback.lng;
  const radiusMeters = Math.max(
    20,
    typeof obj.radiusMeters === 'number' && Number.isFinite(obj.radiusMeters)
      ? obj.radiusMeters
      : fallback.radiusMeters,
  );
  const rawLocations = Array.isArray(obj.locations) ? obj.locations : [];
  const locations: GeofenceLocation[] = rawLocations
    .filter((loc) => loc && typeof loc === 'object')
    .map((loc, idx) => {
      const l = loc as Partial<GeofenceLocation>;
      const allowedIds = Array.isArray(l.allowedEmployeeIds)
        ? Array.from(
            new Set(
              l.allowedEmployeeIds
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map((id) => id.trim()),
            ),
          )
        : undefined;
      return {
        id: typeof l.id === 'string' && l.id.trim() ? l.id.trim() : `geo-${idx + 1}`,
        label:
          typeof l.label === 'string' && l.label.trim()
            ? l.label.trim()
            : `Kantor ${idx + 1}`,
        lat: typeof l.lat === 'number' && Number.isFinite(l.lat) ? l.lat : lat,
        lng: typeof l.lng === 'number' && Number.isFinite(l.lng) ? l.lng : lng,
        radiusMeters: Math.max(
          20,
          typeof l.radiusMeters === 'number' && Number.isFinite(l.radiusMeters)
            ? l.radiusMeters
            : radiusMeters,
        ),
        allowedEmployeeIds: allowedIds && allowedIds.length > 0 ? allowedIds : undefined,
      };
    });

  const primary = locations[0];
  return {
    enabled: Boolean(obj.enabled),
    label: primary?.label ?? label,
    lat: primary?.lat ?? lat,
    lng: primary?.lng ?? lng,
    radiusMeters: primary?.radiusMeters ?? radiusMeters,
    locations,
  };
}

function normalizeWorkHourSlot(raw: unknown, fallback: WorkHourSlot): WorkHourSlot {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<WorkHourSlot>) : {};
  const isHHMM = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);
  const label =
    typeof obj.label === 'string' && obj.label.trim()
      ? obj.label.trim().slice(0, 40)
      : fallback.label;
  const symbol =
    typeof obj.symbol === 'string' && obj.symbol.trim()
      ? obj.symbol.trim().slice(0, 4)
      : fallback.symbol;
  const color =
    typeof obj.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.color.trim())
      ? obj.color.trim().toUpperCase()
      : fallback.color;
  return {
    label,
    start: isHHMM(obj.start) ? obj.start : fallback.start,
    end: isHHMM(obj.end) ? obj.end : fallback.end,
    ...(symbol !== undefined ? { symbol } : {}),
    ...(color !== undefined ? { color } : {}),
  };
}

function normalizeWorkHourSettings(raw: unknown): WorkHourSettings {
  const def = cloneDefaultWorkHourSettings();
  const obj = raw && typeof raw === 'object' ? (raw as Partial<WorkHourSettings>) : {};
  const tol = Number(obj.lateToleranceMinutes);
  return {
    lateToleranceMinutes: Number.isFinite(tol) ? Math.min(120, Math.max(0, Math.round(tol))) : def.lateToleranceMinutes,
    reguler: normalizeWorkHourSlot(obj.reguler, def.reguler),
    shift1: normalizeWorkHourSlot(obj.shift1, def.shift1),
    shift2: normalizeWorkHourSlot(obj.shift2, def.shift2),
    shift3: normalizeWorkHourSlot(obj.shift3, def.shift3),
    piket: normalizeWorkHourSlot(obj.piket, def.piket),
    piket1: normalizeWorkHourSlot(obj.piket1, def.piket1!),
    piket2: normalizeWorkHourSlot(obj.piket2, def.piket2!),
    piket3: normalizeWorkHourSlot(obj.piket3, def.piket3!),
  };
}

function normalizeWorkTasks(tasks: unknown): WorkTask[] {
  if (!Array.isArray(tasks)) return [];
  const todayISO = new Date().toISOString().slice(0, 10);
  return tasks.map((raw) => {
    const t = raw as Partial<WorkTask> & { startDate?: string };
    return {
      id: String(t.id ?? `task-${Date.now()}`),
      date: typeof t.date === 'string' && t.date ? t.date : (t.startDate ?? todayISO),
      category: typeof t.category === 'string' ? t.category : '',
      title: typeof t.title === 'string' ? t.title : '',
      description: typeof t.description === 'string' ? t.description : '',
      customerName: typeof t.customerName === 'string' ? t.customerName : '',
      customerPic: typeof t.customerPic === 'string' ? t.customerPic : '',
      customerAddress: typeof t.customerAddress === 'string' ? t.customerAddress : '',
      customerMapsUrl: typeof t.customerMapsUrl === 'string' ? t.customerMapsUrl : undefined,
      customerService: typeof t.customerService === 'string' ? t.customerService : '',
      divisionId: typeof t.divisionId === 'string' ? t.divisionId : '',
      assigneeIds: Array.isArray(t.assigneeIds) ? t.assigneeIds : [],
      toolsMaterials: typeof t.toolsMaterials === 'string' ? t.toolsMaterials : '',
      priority: t.priority ?? 'Sedang',
      status: t.status ?? 'Belum Mulai',
      notes: typeof t.notes === 'string' ? t.notes : '',
      stockDeducted:
        t.stockDeducted && typeof t.stockDeducted === 'object'
          ? (t.stockDeducted as Record<string, number>)
          : undefined,
      customerPoId: typeof t.customerPoId === 'string' ? t.customerPoId : undefined,
      usedSerialNumbers: Array.isArray(t.usedSerialNumbers) ? t.usedSerialNumbers : undefined,
      checklist: Array.isArray(t.checklist) ? t.checklist : [],
      progressLogs: Array.isArray(t.progressLogs) ? t.progressLogs : [],
      evidencePhotos: Array.isArray(t.evidencePhotos) ? t.evidencePhotos : [],
      techSignatureDataUrl:
        typeof t.techSignatureDataUrl === 'string' ? t.techSignatureDataUrl : undefined,
      customerSignatureDataUrl:
        typeof t.customerSignatureDataUrl === 'string' ? t.customerSignatureDataUrl : undefined,
      signedAt: typeof t.signedAt === 'string' ? t.signedAt : undefined,
      nocRequestId: typeof t.nocRequestId === 'string' ? t.nocRequestId : undefined,
      nocRequestNumber: typeof t.nocRequestNumber === 'string' ? t.nocRequestNumber : undefined,
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : undefined,
    };
  });
}

export function loadAppState(): AppState {
  try {
    // Clear legacy cached simulation data if present
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.employees) ||
      !Array.isArray(parsed.divisions) ||
      !parsed.schedules
    ) {
      return createInitialState();
    }
    const base = createInitialState();
    return {
      version: CURRENT_DATA_VERSION,
      company: { ...base.company, ...(parsed.company ?? {}) },
      divisions: normalizeDivisions(parsed.divisions as Division[]),
      employees: parsed.employees,
      schedules: parsed.schedules,
      holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
      overtimeRequests: Array.isArray(parsed.overtimeRequests) ? parsed.overtimeRequests : [],
      shiftSwapRequests: Array.isArray(parsed.shiftSwapRequests) ? parsed.shiftSwapRequests : [],
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      workTasks: normalizeWorkTasks(parsed.workTasks),
      nocJobRequests: Array.isArray(parsed.nocJobRequests) ? parsed.nocJobRequests : [],
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      toolLoans: Array.isArray(parsed.toolLoans) ? parsed.toolLoans : [],
      taskToolRequests: Array.isArray(parsed.taskToolRequests) ? parsed.taskToolRequests : [],
      warehouses: Array.isArray(parsed.warehouses) ? parsed.warehouses : [],
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders : [],
      purchaseRequests: Array.isArray(parsed.purchaseRequests) ? parsed.purchaseRequests : [],
      stockOpnames: Array.isArray(parsed.stockOpnames) ? parsed.stockOpnames : [],
      inventoryItemTypes: resolveInventoryTypes(
        Array.isArray(parsed.inventoryItemTypes) ? parsed.inventoryItemTypes : undefined,
        Array.isArray(parsed.toolsMaterialsCatalog) ? parsed.toolsMaterialsCatalog : undefined,
      ),
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
      customerAssets: Array.isArray(parsed.customerAssets)
        ? parsed.customerAssets
        : [],
      fleetVehicles: Array.isArray(parsed.fleetVehicles) ? parsed.fleetVehicles : [],
      fleetLogs: Array.isArray(parsed.fleetLogs) ? parsed.fleetLogs : [],
      networkNodes: Array.isArray(parsed.networkNodes) ? parsed.networkNodes : [],
      ipSubnets: Array.isArray(parsed.ipSubnets) ? parsed.ipSubnets : [],
      ipAllocations: Array.isArray(parsed.ipAllocations) ? parsed.ipAllocations : [],
      rmaClaims: Array.isArray(parsed.rmaClaims) ? parsed.rmaClaims : [],
      cashTransactions: Array.isArray(parsed.cashTransactions) ? parsed.cashTransactions : [],
      upstreamVendors: Array.isArray(parsed.upstreamVendors) ? parsed.upstreamVendors : [],
      upstreamOutages: Array.isArray(parsed.upstreamOutages) ? parsed.upstreamOutages : [],
      hsePermits: Array.isArray(parsed.hsePermits) ? parsed.hsePermits : [],
      hseIncidents: Array.isArray(parsed.hseIncidents) ? parsed.hseIncidents : [],
      boqRecords: Array.isArray(parsed.boqRecords) ? parsed.boqRecords : [],
      quotations: Array.isArray(parsed.quotations) ? parsed.quotations : [],
      customerPos: Array.isArray(parsed.customerPos) ? parsed.customerPos : [],
      projectInvoices: Array.isArray(parsed.projectInvoices) ? parsed.projectInvoices : [],
      shiftRosterPresets: Array.isArray(parsed.shiftRosterPresets)
        ? parsed.shiftRosterPresets
        : [],
      taskRoutinePresets: Array.isArray(parsed.taskRoutinePresets)
        ? parsed.taskRoutinePresets
        : [],
      payrollSettings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        ...(parsed.payrollSettings ?? {}),
      },
      salaryOverrides:
        parsed.salaryOverrides && typeof parsed.salaryOverrides === 'object'
          ? parsed.salaryOverrides
          : {},
      payrollArchives:
        parsed.payrollArchives && typeof parsed.payrollArchives === 'object'
          ? parsed.payrollArchives
          : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      rolePermissions: mergeRolePermissions(parsed.rolePermissions),
      userAccounts: Array.isArray(parsed.userAccounts) ? parsed.userAccounts : [],
      geofenceSettings: normalizeGeofenceSettings(parsed.geofenceSettings),
      workHourSettings: normalizeWorkHourSettings(parsed.workHourSettings),
      attendanceCorrections: Array.isArray(parsed.attendanceCorrections)
        ? parsed.attendanceCorrections
        : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      employeeCertifications: Array.isArray(parsed.employeeCertifications)
        ? parsed.employeeCertifications
        : [],
      kpiEvaluations: Array.isArray(parsed.kpiEvaluations) ? parsed.kpiEvaluations : [],
      incidentTickets: Array.isArray(parsed.incidentTickets) ? parsed.incidentTickets : [],
      pmTemplates: Array.isArray(parsed.pmTemplates) ? parsed.pmTemplates : [],
      pmRecords: Array.isArray(parsed.pmRecords) ? parsed.pmRecords : [],
      expenseClaims: Array.isArray(parsed.expenseClaims) ? parsed.expenseClaims : [],
      lifecyclePlans: Array.isArray(parsed.lifecyclePlans) ? parsed.lifecyclePlans : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      approvalWorkflows: resolveApprovalWorkflows(parsed.approvalWorkflows),
      telegramSettings:
        parsed.telegramSettings && typeof parsed.telegramSettings === 'object'
          ? parsed.telegramSettings
          : undefined,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportStateBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `backup-netkerja-${today}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseBackupFile(text: string): AppState | null {
  try {
    const parsed = JSON.parse(text) as Partial<AppState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.employees) ||
      !Array.isArray(parsed.divisions) ||
      !parsed.schedules
    ) {
      return null;
    }
    const base = createInitialState();
    return {
      version: CURRENT_DATA_VERSION,
      company: { ...base.company, ...(parsed.company ?? {}) },
      divisions: normalizeDivisions(parsed.divisions as Division[]),
      employees: parsed.employees,
      schedules: parsed.schedules,
      holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
      overtimeRequests: Array.isArray(parsed.overtimeRequests) ? parsed.overtimeRequests : [],
      shiftSwapRequests: Array.isArray(parsed.shiftSwapRequests) ? parsed.shiftSwapRequests : [],
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      workTasks: normalizeWorkTasks(parsed.workTasks),
      nocJobRequests: Array.isArray(parsed.nocJobRequests) ? parsed.nocJobRequests : [],
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      toolLoans: Array.isArray(parsed.toolLoans) ? parsed.toolLoans : [],
      taskToolRequests: Array.isArray(parsed.taskToolRequests) ? parsed.taskToolRequests : [],
      warehouses: Array.isArray(parsed.warehouses) ? parsed.warehouses : [],
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders : [],
      purchaseRequests: Array.isArray(parsed.purchaseRequests) ? parsed.purchaseRequests : [],
      stockOpnames: Array.isArray(parsed.stockOpnames) ? parsed.stockOpnames : [],
      inventoryItemTypes: resolveInventoryTypes(
        Array.isArray(parsed.inventoryItemTypes) ? parsed.inventoryItemTypes : undefined,
        Array.isArray(parsed.toolsMaterialsCatalog) ? parsed.toolsMaterialsCatalog : undefined,
      ),
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
      customerAssets: Array.isArray(parsed.customerAssets)
        ? parsed.customerAssets
        : [],
      fleetVehicles: Array.isArray(parsed.fleetVehicles) ? parsed.fleetVehicles : [],
      fleetLogs: Array.isArray(parsed.fleetLogs) ? parsed.fleetLogs : [],
      networkNodes: Array.isArray(parsed.networkNodes) ? parsed.networkNodes : [],
      ipSubnets: Array.isArray(parsed.ipSubnets) ? parsed.ipSubnets : [],
      ipAllocations: Array.isArray(parsed.ipAllocations) ? parsed.ipAllocations : [],
      rmaClaims: Array.isArray(parsed.rmaClaims) ? parsed.rmaClaims : [],
      cashTransactions: Array.isArray(parsed.cashTransactions) ? parsed.cashTransactions : [],
      upstreamVendors: Array.isArray(parsed.upstreamVendors) ? parsed.upstreamVendors : [],
      upstreamOutages: Array.isArray(parsed.upstreamOutages) ? parsed.upstreamOutages : [],
      hsePermits: Array.isArray(parsed.hsePermits) ? parsed.hsePermits : [],
      hseIncidents: Array.isArray(parsed.hseIncidents) ? parsed.hseIncidents : [],
      boqRecords: Array.isArray(parsed.boqRecords) ? parsed.boqRecords : [],
      quotations: Array.isArray(parsed.quotations) ? parsed.quotations : [],
      customerPos: Array.isArray(parsed.customerPos) ? parsed.customerPos : [],
      projectInvoices: Array.isArray(parsed.projectInvoices) ? parsed.projectInvoices : [],
      shiftRosterPresets: Array.isArray(parsed.shiftRosterPresets)
        ? parsed.shiftRosterPresets
        : [],
      taskRoutinePresets: Array.isArray(parsed.taskRoutinePresets)
        ? parsed.taskRoutinePresets
        : [],
      payrollSettings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        ...(parsed.payrollSettings ?? {}),
      },
      salaryOverrides:
        parsed.salaryOverrides && typeof parsed.salaryOverrides === 'object'
          ? parsed.salaryOverrides
          : {},
      payrollArchives:
        parsed.payrollArchives && typeof parsed.payrollArchives === 'object'
          ? parsed.payrollArchives
          : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      rolePermissions: mergeRolePermissions(parsed.rolePermissions),
      userAccounts: Array.isArray(parsed.userAccounts) ? parsed.userAccounts : [],
      geofenceSettings: normalizeGeofenceSettings(parsed.geofenceSettings),
      workHourSettings: normalizeWorkHourSettings(parsed.workHourSettings),
      attendanceCorrections: Array.isArray(parsed.attendanceCorrections)
        ? parsed.attendanceCorrections
        : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      employeeCertifications: Array.isArray(parsed.employeeCertifications)
        ? parsed.employeeCertifications
        : [],
      kpiEvaluations: Array.isArray(parsed.kpiEvaluations) ? parsed.kpiEvaluations : [],
      incidentTickets: Array.isArray(parsed.incidentTickets) ? parsed.incidentTickets : [],
      pmTemplates: Array.isArray(parsed.pmTemplates) ? parsed.pmTemplates : [],
      pmRecords: Array.isArray(parsed.pmRecords) ? parsed.pmRecords : [],
      expenseClaims: Array.isArray(parsed.expenseClaims) ? parsed.expenseClaims : [],
      lifecyclePlans: Array.isArray(parsed.lifecyclePlans) ? parsed.lifecyclePlans : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      approvalWorkflows: resolveApprovalWorkflows(parsed.approvalWorkflows),
      telegramSettings:
        parsed.telegramSettings && typeof parsed.telegramSettings === 'object'
          ? parsed.telegramSettings
          : undefined,
    };
  } catch {
    return null;
  }
}

export function loadAccessProfile(): AccessProfile {
  try {
    const raw = window.localStorage.getItem(ACCESS_PROFILE_KEY);
    if (!raw) return { role: 'Admin', employeeId: '' };
    const parsed = JSON.parse(raw) as Partial<AccessProfile>;
    const role =
      parsed.role === 'Admin' || parsed.role === 'Supervisor' || parsed.role === 'Karyawan'
        ? parsed.role
        : 'Admin';
    return {
      role,
      employeeId: typeof parsed.employeeId === 'string' ? parsed.employeeId : '',
    };
  } catch {
    return { role: 'Admin', employeeId: '' };
  }
}

export function saveAccessProfile(profile: AccessProfile): void {
  try {
    window.localStorage.setItem(ACCESS_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}
