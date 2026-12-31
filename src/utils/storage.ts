import { AppState, Division, WorkTask } from '../types';
import {
  createInitialState,
  CURRENT_DATA_VERSION,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
} from '../data/seed';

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
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      workTasks: normalizeWorkTasks(parsed.workTasks),
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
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
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      workTasks: normalizeWorkTasks(parsed.workTasks),
      toolsMaterialsCatalog: Array.isArray(parsed.toolsMaterialsCatalog)
        ? parsed.toolsMaterialsCatalog
        : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      customersCatalog: Array.isArray(parsed.customersCatalog)
        ? parsed.customersCatalog
        : [],
    };
  } catch {
    return null;
  }
}
