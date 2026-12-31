import { AccessProfile, AppState, Division, WorkTask } from '../types';
import {
  ACCESS_PROFILE_KEY,
  cloneDefaultPmTemplates,
  cloneDefaultShiftRosterPresets,
  cloneDefaultTaskRoutinePresets,
  createInitialState,
  CURRENT_DATA_VERSION,
  DEFAULT_GEOFENCE_SETTINGS,
  DEFAULT_PAYROLL_SETTINGS,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
} from '../data/seed';
import { mergeRolePermissions } from './rbac';

function normalizeDivisions(divisions: Division[]): Division[] {
  return divisions.map((d) => ({
    ...d,
    level: d.level === 1 || d.level === 2 || d.level === 3 ? d.level : 3,
    parentId: d.level === 1 ? null : (d.parentId ?? null),
  }));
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
      checklist: Array.isArray(t.checklist) ? t.checklist : [],
      progressLogs: Array.isArray(t.progressLogs) ? t.progressLogs : [],
      evidencePhotos: Array.isArray(t.evidencePhotos) ? t.evidencePhotos : [],
      techSignatureDataUrl:
        typeof t.techSignatureDataUrl === 'string' ? t.techSignatureDataUrl : undefined,
      customerSignatureDataUrl:
        typeof t.customerSignatureDataUrl === 'string' ? t.customerSignatureDataUrl : undefined,
      signedAt: typeof t.signedAt === 'string' ? t.signedAt : undefined,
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
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      toolLoans: Array.isArray(parsed.toolLoans) ? parsed.toolLoans : [],
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
      shiftRosterPresets: Array.isArray(parsed.shiftRosterPresets)
        ? parsed.shiftRosterPresets
        : cloneDefaultShiftRosterPresets(),
      taskRoutinePresets: Array.isArray(parsed.taskRoutinePresets)
        ? parsed.taskRoutinePresets
        : cloneDefaultTaskRoutinePresets(),
      payrollSettings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        ...(parsed.payrollSettings ?? {}),
      },
      salaryOverrides:
        parsed.salaryOverrides && typeof parsed.salaryOverrides === 'object'
          ? parsed.salaryOverrides
          : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      rolePermissions: mergeRolePermissions(parsed.rolePermissions),
      userAccounts: Array.isArray(parsed.userAccounts) ? parsed.userAccounts : [],
      geofenceSettings: {
        ...DEFAULT_GEOFENCE_SETTINGS,
        ...(parsed.geofenceSettings && typeof parsed.geofenceSettings === 'object'
          ? parsed.geofenceSettings
          : {}),
      },
      attendanceCorrections: Array.isArray(parsed.attendanceCorrections)
        ? parsed.attendanceCorrections
        : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      employeeCertifications: Array.isArray(parsed.employeeCertifications)
        ? parsed.employeeCertifications
        : [],
      kpiEvaluations: Array.isArray(parsed.kpiEvaluations) ? parsed.kpiEvaluations : [],
      incidentTickets: Array.isArray(parsed.incidentTickets) ? parsed.incidentTickets : [],
      pmTemplates:
        Array.isArray(parsed.pmTemplates) && parsed.pmTemplates.length > 0
          ? parsed.pmTemplates
          : cloneDefaultPmTemplates(),
      pmRecords: Array.isArray(parsed.pmRecords) ? parsed.pmRecords : [],
      expenseClaims: Array.isArray(parsed.expenseClaims) ? parsed.expenseClaims : [],
      lifecyclePlans: Array.isArray(parsed.lifecyclePlans) ? parsed.lifecyclePlans : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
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
  a.download = `backup-kelolakerja-${today}.json`;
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
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      toolLoans: Array.isArray(parsed.toolLoans) ? parsed.toolLoans : [],
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
      shiftRosterPresets: Array.isArray(parsed.shiftRosterPresets)
        ? parsed.shiftRosterPresets
        : cloneDefaultShiftRosterPresets(),
      taskRoutinePresets: Array.isArray(parsed.taskRoutinePresets)
        ? parsed.taskRoutinePresets
        : cloneDefaultTaskRoutinePresets(),
      payrollSettings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        ...(parsed.payrollSettings ?? {}),
      },
      salaryOverrides:
        parsed.salaryOverrides && typeof parsed.salaryOverrides === 'object'
          ? parsed.salaryOverrides
          : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      rolePermissions: mergeRolePermissions(parsed.rolePermissions),
      userAccounts: Array.isArray(parsed.userAccounts) ? parsed.userAccounts : [],
      geofenceSettings: {
        ...DEFAULT_GEOFENCE_SETTINGS,
        ...(parsed.geofenceSettings && typeof parsed.geofenceSettings === 'object'
          ? parsed.geofenceSettings
          : {}),
      },
      attendanceCorrections: Array.isArray(parsed.attendanceCorrections)
        ? parsed.attendanceCorrections
        : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      employeeCertifications: Array.isArray(parsed.employeeCertifications)
        ? parsed.employeeCertifications
        : [],
      kpiEvaluations: Array.isArray(parsed.kpiEvaluations) ? parsed.kpiEvaluations : [],
      incidentTickets: Array.isArray(parsed.incidentTickets) ? parsed.incidentTickets : [],
      pmTemplates:
        Array.isArray(parsed.pmTemplates) && parsed.pmTemplates.length > 0
          ? parsed.pmTemplates
          : cloneDefaultPmTemplates(),
      pmRecords: Array.isArray(parsed.pmRecords) ? parsed.pmRecords : [],
      expenseClaims: Array.isArray(parsed.expenseClaims) ? parsed.expenseClaims : [],
      lifecyclePlans: Array.isArray(parsed.lifecyclePlans) ? parsed.lifecyclePlans : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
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
