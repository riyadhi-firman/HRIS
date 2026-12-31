import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  Menu,
  Search,
} from 'lucide-react';
import {
  AccessProfile,
  Announcement,
  ApprovalModule,
  ApprovalWorkflowConfig,
  AppState,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
  AuditCategory,
  AuditLogEntry,
  BoqLineItem,
  BoqRecord,
  CompanyProfile,
  CustomerItem,
  CustomerPoRecord,
  CustomerPoStatus,
  Division,
  DocumentRecord,
  Employee,
  EmployeeCertification,
  EmployeeLifecyclePlan,
  EmployeeSalaryOverride,
  ExpenseClaim,
  ExpenseClaimStatus,
  GeofenceSettings,
  Holiday,
  IncidentTicket,
  KpiEvaluation,
  LeaveRequest,
  LeaveStatus,
  NavPage,
  OvertimeRequest,
  PayrollSettings,
  PermissionAction,
  PmBastRecord,
  PmChecklistTemplate,
  ProjectInvoiceRecord,
  ProjectInvoiceStatus,
  ProjectInvoiceType,
  PurchaseOrder,
  PurchaseOrderStatus,
  PurchaseRequest,
  QuotationRecord,
  RequestApprovalStatus,
  SerializedUnit,
  ShiftCode,
  ShiftRosterPreset,
  ShiftSwapRequest,
  StockMovement,
  StockOpnameRecord,
  Supplier,
  TaskRoutinePreset,
  TaskToolHandoverPhoto,
  TaskToolRequest,
  TaskToolReturnRequestItem,
  TelegramSettings,
  ToolLoan,
  ToolMaterialItem,
  UserAccount,
  UserRole,
  Warehouse,
  WorkHourSettings,
  WorkTask,
  WorkTaskPriority,
  WorkTaskStatus,
} from './types';
import {
  cloneDefaultDivisions,
  cloneDefaultShiftRosterPresets,
  cloneDefaultTaskRoutinePresets,
  cloneDefaultWorkHourSettings,
  createInitialState,
} from './data/seed';
import {
  loadAccessProfile,
  loadAppState,
  saveAccessProfile,
  saveAppState,
} from './utils/storage';
import {
  enumerateDates,
  formatDateISO,
  formatDisplayDateID,
  formatMonthKey,
  getMonthDays,
} from './utils/date';
import { shiftCodeToDefaultAttendance } from './utils/attendance';
import { getDivisionSubtreeIds } from './utils/division';
import {
  applyStockDeltaWithMovements,
  computeDesiredDeductions,
  isLowStock,
  isOutOfStock,
} from './utils/toolUsage';
import { syncTaskSerialUnits } from './utils/serial';
import {
  buildTaskToolRequestLines,
  countPendingWarehouseActions,
  generateTaskToolRequestNumber,
  hasUnreturnedReturnableItems,
} from './utils/taskToolRequest';
import {
  notifyTelegramEvent,
  resolveTelegramSettings,
  sendTelegramMessage,
} from './utils/telegram';
import {
  addDaysISO,
  buildInvoiceReminderDigestMessage,
  computeBoqTotals,
  generateBoqNumber,
  generateCustomerPoInternalRef,
  generateInvoiceNumber,
  generateQuotationNumber,
  getInvoicesNeedingReminder,
} from './utils/sales';
import {
  IssueLinePayload,
  ReturnLinePayload,
} from './components/TaskToolRequestsPanel';
import {
  DEFAULT_INVENTORY_TYPES,
  resolveInventoryTypes,
} from './utils/inventoryTypes';
import { detectAllTaskConflicts } from './utils/conflicts';
import {
  advanceApprovalSteps,
  canActorApproveStep,
  createInitialApprovalSteps,
  ensureRequestApprovalSteps,
  getActiveApprovalStep,
  getEffectiveWorkflowForModule,
  getWorkflowForModule,
  resolveApprovalWorkflows,
} from './utils/approval';
import {
  ACTION_LABELS,
  cloneDefaultRolePermissions,
  hasPermission,
  isLockedPermission,
  RBAC_PAGES,
} from './utils/rbac';
import {
  generateSalt,
  hashPassword,
  normalizeUsername,
  verifyPassword,
} from './utils/auth';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { ScheduleView } from './components/ScheduleView';
import { WorkScheduleView } from './components/WorkScheduleView';
import { CustomersView } from './components/CustomersView';
import { SalesProjectsView } from './components/SalesProjectsView';
import { ToolsMaterialsView } from './components/ToolsMaterialsView';
import { RoutinePresetsView } from './components/RoutinePresetsView';
import { ReportsView } from './components/ReportsView';
import { PayrollView } from './components/PayrollView';
import { OvertimeSwapView } from './components/OvertimeSwapView';
import { AuditLogView } from './components/AuditLogView';
import { RbacView } from './components/RbacView';
import { EmployeePortalView } from './components/EmployeePortalView';
import { OrgStructureView } from './components/OrgStructureView';
import { EmployeesView } from './components/EmployeesView';
import { LeaveView } from './components/LeaveView';
import { AttendanceView } from './components/AttendanceView';
import { KpiContractView } from './components/KpiContractView';
import { TicketsSlaView } from './components/TicketsSlaView';
import { PmBastView } from './components/PmBastView';
import { ReimbursementView } from './components/ReimbursementView';
import { PurchaseRequestsView } from './components/PurchaseRequestsView';
import { OnboardingView } from './components/OnboardingView';
import { DocumentsView } from './components/DocumentsView';
import { ApprovalCenterView } from './components/ApprovalCenterView';
import { SettingsModal } from './components/SettingsModal';
import { CommandPalette } from './components/CommandPalette';
import { NotificationBell, NotificationItem } from './components/NotificationBell';
import { getAllowedNavItems, NAV_ITEMS, Sidebar } from './components/Sidebar';

function leaveTypeToShiftCode(type: LeaveRequest['type']): ShiftCode {
  if (type === 'Sakit') return 'S';
  if (type === 'Izin Khusus') return 'I';
  return 'C';
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activePage, setActivePage] = useState<NavPage>('jadwal');
  const [scheduleYear, setScheduleYear] = useState(2027);
  const [scheduleMonthIndex, setScheduleMonthIndex] = useState(0); // January 2027
  const [attendanceDate, setAttendanceDate] = useState('2027-01-02');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('kelolakerja_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [accessProfile, setAccessProfile] = useState<AccessProfile>(() =>
    loadAccessProfile(),
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolsTabRequest, setToolsTabRequest] = useState<{
    tab: 'catalog' | 'requests' | 'warehouses' | 'po' | 'opname' | 'loans' | 'assets' | 'hpp' | 'restock';
    key: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const openWarehouseRequestsTab = () => {
    setToolsTabRequest((prev) => ({ tab: 'requests', key: (prev?.key ?? 0) + 1 }));
    setActivePage('tool');
  };

  const currentUser = useMemo(
    () =>
      currentUserId
        ? (state.userAccounts.find(
            (a) => a.id === currentUserId && a.status === 'Aktif',
          ) ?? null)
        : null,
    [state.userAccounts, currentUserId],
  );

  // Keep effective role aligned with signed-in account when user is non-Admin
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role !== 'Admin' && accessProfile.role !== currentUser.role) {
      setAccessProfile((prev) => ({
        role: currentUser.role,
        employeeId: currentUser.employeeId || prev.employeeId,
      }));
    }
  }, [currentUser, accessProfile.role]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    saveAccessProfile(accessProfile);
  }, [accessProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'kelolakerja_sidebar_collapsed',
        sidebarCollapsed ? '1' : '0',
      );
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const autoInvoiceReminderRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentUser) return;
    const todayISO = new Date().toISOString().slice(0, 10);
    const tg = resolveTelegramSettings(state.telegramSettings);
    if (!tg.enabled || !tg.events.invoiceReminder) return;
    if (tg.lastInvoiceReminderDate === todayISO) return;
    if (autoInvoiceReminderRef.current === todayISO) return;
    const daysBefore = tg.invoiceReminderDaysBefore ?? 7;
    const items = getInvoicesNeedingReminder(state.projectInvoices ?? [], daysBefore, todayISO);
    if (items.length === 0) return;
    autoInvoiceReminderRef.current = todayISO;
    const message = buildInvoiceReminderDigestMessage(state.company.name, items);
    void sendTelegramMessage({
      chatId: tg.defaultChatId || undefined,
      message,
    }).then((res) => {
      if (!res.ok) return;
      const sentAt = new Date().toISOString();
      const matchedIds = new Set(items.map((i) => i.invoice.id));
      setState((prev) => ({
        ...prev,
        telegramSettings: {
          ...resolveTelegramSettings(prev.telegramSettings),
          lastInvoiceReminderDate: todayISO,
        },
        projectInvoices: (prev.projectInvoices ?? []).map((inv) =>
          matchedIds.has(inv.id) ? { ...inv, lastReminderSentAt: sentAt } : inv,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Pengingat Invoice Otomatis (Telegram)',
          `${items.length} invoice mendekati/melewati jatuh tempo`,
        ),
      }));
    });
  }, [
    currentUser,
    state.telegramSettings,
    state.projectInvoices,
    state.company.name,
  ]);

  const showToast = (msg: string) => setToast(msg);

  const allowedNavItems = useMemo(
    () => getAllowedNavItems(accessProfile.role, state.rolePermissions),
    [accessProfile.role, state.rolePermissions],
  );

  // Automatic division scoping for Supervisor / Leader Divisi
  const isSupervisorRole = accessProfile.role === 'Supervisor';
  const supervisorEmployeeId =
    currentUser?.role === 'Supervisor' && currentUser.employeeId
      ? currentUser.employeeId
      : accessProfile.employeeId;
  const supervisorEmployee = useMemo(
    () =>
      isSupervisorRole && supervisorEmployeeId
        ? (state.employees.find((e) => e.id === supervisorEmployeeId) ?? null)
        : null,
    [isSupervisorRole, supervisorEmployeeId, state.employees],
  );
  const supervisorRootDivision = useMemo(
    () =>
      supervisorEmployee?.divisionId
        ? (state.divisions.find((d) => d.id === supervisorEmployee.divisionId) ?? null)
        : null,
    [supervisorEmployee, state.divisions],
  );
  const isSupervisorUnlinked =
    isSupervisorRole && currentUser?.role === 'Supervisor' && !supervisorRootDivision;

  const supervisorScopeDivisionIds = useMemo(() => {
    if (!isSupervisorRole) return null;
    if (supervisorRootDivision) {
      return getDivisionSubtreeIds(state.divisions, supervisorRootDivision.id);
    }
    if (isSupervisorUnlinked) {
      return new Set<string>();
    }
    return null;
  }, [isSupervisorRole, supervisorRootDivision, isSupervisorUnlinked, state.divisions]);

  const scopedDivisions = useMemo(
    () =>
      supervisorScopeDivisionIds
        ? state.divisions.filter((d) => supervisorScopeDivisionIds.has(d.id))
        : state.divisions,
    [state.divisions, supervisorScopeDivisionIds],
  );

  const scopedEmployees = useMemo(
    () =>
      supervisorScopeDivisionIds
        ? state.employees.filter((e) => supervisorScopeDivisionIds.has(e.divisionId))
        : state.employees,
    [state.employees, supervisorScopeDivisionIds],
  );

  const scopedEmployeeIds = useMemo(
    () => (supervisorScopeDivisionIds ? new Set(scopedEmployees.map((e) => e.id)) : null),
    [supervisorScopeDivisionIds, scopedEmployees],
  );

  const scopedLeaveRequests = useMemo(
    () =>
      scopedEmployeeIds
        ? state.leaveRequests.filter((r) => scopedEmployeeIds.has(r.employeeId))
        : state.leaveRequests,
    [state.leaveRequests, scopedEmployeeIds],
  );

  const scopedOvertimeRequests = useMemo(
    () =>
      scopedEmployeeIds
        ? state.overtimeRequests.filter((r) => scopedEmployeeIds.has(r.employeeId))
        : state.overtimeRequests,
    [state.overtimeRequests, scopedEmployeeIds],
  );

  const scopedShiftSwapRequests = useMemo(
    () =>
      scopedEmployeeIds
        ? state.shiftSwapRequests.filter(
            (r) =>
              scopedEmployeeIds.has(r.requesterId) ||
              scopedEmployeeIds.has(r.targetEmployeeId),
          )
        : state.shiftSwapRequests,
    [state.shiftSwapRequests, scopedEmployeeIds],
  );

  const scopedAttendanceCorrections = useMemo(
    () =>
      scopedEmployeeIds
        ? state.attendanceCorrections.filter((c) => scopedEmployeeIds.has(c.employeeId))
        : state.attendanceCorrections,
    [state.attendanceCorrections, scopedEmployeeIds],
  );

  const scopedExpenseClaims = useMemo(
    () =>
      scopedEmployeeIds
        ? state.expenseClaims.filter((c) => scopedEmployeeIds.has(c.employeeId))
        : state.expenseClaims,
    [state.expenseClaims, scopedEmployeeIds],
  );

  const scopedPurchaseRequests = useMemo(
    () =>
      scopedEmployeeIds
        ? (state.purchaseRequests ?? []).filter((pr) =>
            scopedEmployeeIds.has(pr.requesterEmployeeId),
          )
        : (state.purchaseRequests ?? []),
    [state.purchaseRequests, scopedEmployeeIds],
  );

  const activeApprovalWorkflows = useMemo(
    () => resolveApprovalWorkflows(state.approvalWorkflows),
    [state.approvalWorkflows],
  );

  const activeActorEmployeeId = currentUser?.employeeId || accessProfile.employeeId || undefined;

  const getEmployeeWorkflow = (module: ApprovalModule, employeeId?: string) => {
    const empDivId = employeeId
      ? state.employees.find((e) => e.id === employeeId)?.divisionId
      : undefined;
    return getEffectiveWorkflowForModule(
      activeApprovalWorkflows,
      module,
      empDivId,
      state.divisions,
    );
  };

  // Redirect if current page is not allowed for active role
  useEffect(() => {
    if (!allowedNavItems.some((it) => it.id === activePage)) {
      setActivePage(allowedNavItems[0]?.id ?? 'portal');
    }
  }, [allowedNavItems, activePage]);

  const appendAudit = (
    prev: AppState,
    category: AuditCategory,
    action: string,
    detail: string,
    overrideRole?: UserRole,
    overrideActorName?: string,
  ): AuditLogEntry[] => {
    const role = overrideRole ?? accessProfile.role;
    const actorName =
      overrideActorName ||
      currentUser?.displayName ||
      prev.employees.find((e) => e.id === accessProfile.employeeId)?.name ||
      role;
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorName,
      actorRole: role,
      category,
      action,
      detail,
    };
    return [entry, ...(prev.auditLogs ?? [])].slice(0, 400);
  };

  const handleChangeRole = (role: UserRole) => {
    if (currentUser && currentUser.role !== 'Admin') return;
    setAccessProfile((prev) => ({
      role,
      employeeId:
        prev.employeeId ||
        state.employees.find((e) => e.status === 'Aktif')?.id ||
        '',
    }));
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Pratinjau Peran',
        `Beralih ke pratinjau peran: ${role}`,
        role,
      ),
    }));
    if (role === 'Karyawan' && hasPermission(state.rolePermissions, role, 'portal', 'view')) {
      setActivePage('portal');
    }
    showToast(`Pratinjau peran diubah ke ${role}.`);
  };

  // Auth & User Account handlers
  const handleSetupFirstAdmin = async (payload: {
    displayName: string;
    username: string;
    password: string;
    employeeId: string;
  }): Promise<string | null> => {
    if (state.userAccounts.length > 0) {
      return 'Akun Admin sudah terdaftar. Silakan masuk.';
    }
    const cleanUsername = normalizeUsername(payload.username);
    const salt = generateSalt();
    const hash = await hashPassword(payload.password, salt);
    const nowISO = new Date().toISOString();
    const account: UserAccount = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUsername,
      displayName: payload.displayName,
      role: 'Admin',
      employeeId: payload.employeeId,
      passwordHash: hash,
      passwordSalt: salt,
      status: 'Aktif',
      createdAt: nowISO,
      lastLoginAt: nowISO,
    };
    setState((prev) => ({
      ...prev,
      userAccounts: [account],
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Buat Akun Admin Pertama',
        `Akun @${cleanUsername} (${payload.displayName}) dibuat.`,
        'Admin',
        payload.displayName,
      ),
    }));
    setCurrentUserId(account.id);
    setAccessProfile({
      role: 'Admin',
      employeeId:
        payload.employeeId ||
        state.employees.find((e) => e.status === 'Aktif')?.id ||
        '',
    });
    setActivePage('jadwal');
    showToast(`Selamat datang, ${payload.displayName}.`);
    return null;
  };

  const handleLogin = async (
    username: string,
    password: string,
  ): Promise<string | null> => {
    const cleanUsername = normalizeUsername(username);
    const target = state.userAccounts.find(
      (a) => normalizeUsername(a.username) === cleanUsername,
    );
    if (!target) {
      return 'Username atau kata sandi tidak sesuai.';
    }
    if (target.status !== 'Aktif') {
      return 'Akun ini sedang dinonaktifkan. Hubungi Administrator.';
    }
    const valid = await verifyPassword(
      password,
      target.passwordSalt,
      target.passwordHash,
    );
    if (!valid) {
      return 'Username atau kata sandi tidak sesuai.';
    }
    const nowISO = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      userAccounts: prev.userAccounts.map((a) =>
        a.id === target.id ? { ...a, lastLoginAt: nowISO } : a,
      ),
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Login Berhasil',
        `@${target.username} (${target.role}) masuk ke aplikasi.`,
        target.role,
        target.displayName,
      ),
    }));
    setCurrentUserId(target.id);
    setAccessProfile({
      role: target.role,
      employeeId:
        target.employeeId ||
        state.employees.find((e) => e.status === 'Aktif')?.id ||
        '',
    });
    const allowed = getAllowedNavItems(target.role, state.rolePermissions);
    if (target.role === 'Karyawan' && hasPermission(state.rolePermissions, 'Karyawan', 'portal', 'view')) {
      setActivePage('portal');
    } else if (allowed.length > 0) {
      setActivePage(allowed[0].id);
    }
    setCommandOpen(false);
    setSettingsOpen(false);
    showToast(`Selamat datang, ${target.displayName}.`);
    return null;
  };

  const handleLogout = () => {
    if (currentUser) {
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Logout',
          `@${currentUser.username} keluar dari aplikasi.`,
          currentUser.role,
          currentUser.displayName,
        ),
      }));
    }
    setCurrentUserId(null);
    setCommandOpen(false);
    setSettingsOpen(false);
    setMobileMenuOpen(false);
  };

  const handleCreateAccount = async (payload: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
    employeeId: string;
    status: 'Aktif' | 'Nonaktif';
  }): Promise<string | null> => {
    const cleanUsername = normalizeUsername(payload.username);
    const exists = state.userAccounts.some(
      (a) => normalizeUsername(a.username) === cleanUsername,
    );
    if (exists) {
      return `Username "@${cleanUsername}" sudah digunakan.`;
    }
    const salt = generateSalt();
    const hash = await hashPassword(payload.password, salt);
    const newAcc: UserAccount = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUsername,
      displayName: payload.displayName,
      role: payload.role,
      employeeId: payload.employeeId,
      passwordHash: hash,
      passwordSalt: salt,
      status: payload.status,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      userAccounts: [...prev.userAccounts, newAcc],
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Buat Akun User',
        `@${cleanUsername} (${payload.displayName}) — peran ${payload.role}`,
      ),
    }));
    showToast(`Akun @${cleanUsername} berhasil dibuat.`);
    return null;
  };

  const handleUpdateAccount = async (payload: {
    id: string;
    username: string;
    displayName: string;
    password?: string;
    role: UserRole;
    employeeId: string;
    status: 'Aktif' | 'Nonaktif';
  }): Promise<string | null> => {
    const cleanUsername = normalizeUsername(payload.username);
    const conflict = state.userAccounts.some(
      (a) => a.id !== payload.id && normalizeUsername(a.username) === cleanUsername,
    );
    if (conflict) {
      return `Username "@${cleanUsername}" sudah dipakai akun lain.`;
    }
    let nextSalt: string | undefined;
    let nextHash: string | undefined;
    if (payload.password) {
      nextSalt = generateSalt();
      nextHash = await hashPassword(payload.password, nextSalt);
    }
    setState((prev) => ({
      ...prev,
      userAccounts: prev.userAccounts.map((a) =>
        a.id === payload.id
          ? {
              ...a,
              username: cleanUsername,
              displayName: payload.displayName,
              role: payload.role,
              employeeId: payload.employeeId,
              status: payload.status,
              passwordSalt: nextSalt ?? a.passwordSalt,
              passwordHash: nextHash ?? a.passwordHash,
            }
          : a,
      ),
      auditLogs: appendAudit(
        prev,
        'Sistem',
        payload.password ? 'Edit Akun & Reset Sandi' : 'Edit Akun User',
        `@${cleanUsername} (${payload.displayName}) — ${payload.role}, ${payload.status}`,
      ),
    }));
    showToast(`Akun @${cleanUsername} diperbarui.`);
    return null;
  };

  const handleDeleteAccount = (accountId: string) => {
    if (accountId === currentUserId) {
      showToast('Tidak dapat menghapus akun yang sedang aktif.');
      return;
    }
    setState((prev) => {
      const target = prev.userAccounts.find((a) => a.id === accountId);
      if (!target) return prev;
      const activeAdmins = prev.userAccounts.filter(
        (a) => a.role === 'Admin' && a.status === 'Aktif',
      ).length;
      if (target.role === 'Admin' && target.status === 'Aktif' && activeAdmins <= 1) {
        return prev;
      }
      return {
        ...prev,
        userAccounts: prev.userAccounts.filter((a) => a.id !== accountId),
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Hapus Akun User',
          `@${target.username} (${target.displayName})`,
        ),
      };
    });
    showToast('Akun user dihapus.');
  };

  // RBAC handlers
  const handleTogglePermission = (
    role: UserRole,
    page: NavPage,
    action: PermissionAction,
    value: boolean,
  ) => {
    if (isLockedPermission(role, page, action)) return;
    const pageMeta = RBAC_PAGES.find((p) => p.id === page);
    const pageLabel = pageMeta?.label ?? page;

    setState((prev) => {
      const currentPagePerm = prev.rolePermissions[role][page];
      const nextPagePerm = { ...currentPagePerm, [action]: value };
      if (action === 'view' && !value) {
        nextPagePerm.create = false;
        nextPagePerm.edit = false;
        nextPagePerm.delete = false;
        nextPagePerm.approve = false;
        nextPagePerm.export = false;
      } else if (action !== 'view' && value) {
        nextPagePerm.view = true;
      }
      if (role === 'Admin' && page === 'rbac') {
        nextPagePerm.view = true;
        nextPagePerm.edit = true;
      }
      return {
        ...prev,
        rolePermissions: {
          ...prev.rolePermissions,
          [role]: {
            ...prev.rolePermissions[role],
            [page]: nextPagePerm,
          },
        },
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Ubah Hak Akses RBAC',
          `${role} · ${pageLabel} · ${ACTION_LABELS[action]} → ${value ? 'Aktif' : 'Nonaktif'}`,
        ),
      };
    });
  };

  const handleSetRowPermissions = (role: UserRole, page: NavPage, enabled: boolean) => {
    const pageMeta = RBAC_PAGES.find((p) => p.id === page);
    const pageLabel = pageMeta?.label ?? page;
    const actions = pageMeta?.actions ?? ['view'];

    setState((prev) => {
      const nextPagePerm = { ...prev.rolePermissions[role][page] };
      for (const act of actions) {
        if (isLockedPermission(role, page, act)) {
          nextPagePerm[act] = true;
        } else {
          nextPagePerm[act] = enabled;
        }
      }
      return {
        ...prev,
        rolePermissions: {
          ...prev.rolePermissions,
          [role]: {
            ...prev.rolePermissions[role],
            [page]: nextPagePerm,
          },
        },
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Atur Baris Hak Akses',
          `${role} · ${pageLabel} → ${enabled ? 'Pilih Semua' : 'Kosongkan'}`,
        ),
      };
    });
    showToast(
      `Hak akses ${pageLabel} untuk ${role} ${enabled ? 'diaktifkan semua' : 'dikosongkan'}.`,
    );
  };

  const handleRestoreRbacDefaults = () => {
    setState((prev) => ({
      ...prev,
      rolePermissions: cloneDefaultRolePermissions(),
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Pulihkan RBAC Bawaan',
        'Seluruh matriks hak akses peran dikembalikan ke bawaan.',
      ),
    }));
    showToast('Matriks hak akses RBAC dikembalikan ke bawaan.');
  };

  const handleChangeEmployeeRole = (employeeId: string, role: UserRole) => {
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === employeeId);
      if (!emp) return prev;
      return {
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId ? { ...e, appRole: role } : e,
        ),
        auditLogs: appendAudit(
          prev,
          'Karyawan',
          'Ubah Peran RBAC',
          `${emp.name} → ${role}`,
        ),
      };
    });
    showToast(`Peran RBAC karyawan diubah ke ${role}.`);
  };

  const handleSimulateEmployee = (employee: Employee) => {
    const targetRole: UserRole = employee.appRole ?? 'Karyawan';
    setAccessProfile({ role: targetRole, employeeId: employee.id });
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(
        prev,
        'Sistem',
        'Uji Akses Karyawan',
        `Simulasi sebagai ${employee.name} (${targetRole})`,
        targetRole,
      ),
    }));
    if (
      targetRole === 'Karyawan' &&
      hasPermission(state.rolePermissions, targetRole, 'portal', 'view')
    ) {
      setActivePage('portal');
    }
    showToast(`Uji akses aktif sebagai ${employee.name} (${targetRole}).`);
  };

  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const pendingLeaveCount = useMemo(
    () => state.leaveRequests.filter((r) => r.status === 'Menunggu').length,
    [state.leaveRequests],
  );

  const pendingOvertimeSwapCount = useMemo(
    () =>
      state.overtimeRequests.filter((r) => r.status === 'Menunggu').length +
      state.shiftSwapRequests.filter((r) => r.status === 'Menunggu').length,
    [state.overtimeRequests, state.shiftSwapRequests],
  );

  const overdueTaskCount = useMemo(
    () =>
      state.workTasks.filter(
        (t) => t.date < todayISO && t.status !== 'Selesai' && t.status !== 'Ditunda',
      ).length,
    [state.workTasks, todayISO],
  );

  const overdueLoanCount = useMemo(
    () =>
      state.toolLoans.filter(
        (l) => l.status === 'Dipinjam' && l.dueDate < todayISO,
      ).length,
    [state.toolLoans, todayISO],
  );

  const pendingWarehouseRequestCount = useMemo(() => {
    const c = countPendingWarehouseActions(state.taskToolRequests ?? []);
    return c.waitingPrepare + c.overdueReturn + c.returnRequested;
  }, [state.taskToolRequests]);

  const openTicketCount = useMemo(
    () => state.incidentTickets.filter((t) => t.status !== 'Selesai').length,
    [state.incidentTickets],
  );

  const expiringContractCount = useMemo(() => {
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const within30 = (iso?: string): boolean => {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
      const [y, m, d] = iso.split('-').map(Number);
      const days = Math.round((new Date(y, (m || 1) - 1, d || 1).getTime() - todayMs) / 86400000);
      return days <= 30;
    };
    const empExpiring = state.employees.filter(
      (e) => e.status === 'Aktif' && within30(e.contractEndDate),
    ).length;
    const certExpiring = state.employeeCertifications.filter((c) =>
      within30(c.expiryDate),
    ).length;
    return empExpiring + certExpiring;
  }, [state.employees, state.employeeCertifications]);

  const pendingReimburseCount = useMemo(
    () => scopedExpenseClaims.filter((c) => c.status === 'Menunggu').length,
    [scopedExpenseClaims],
  );

  const pendingPurchaseRequestCount = useMemo(
    () => scopedPurchaseRequests.filter((p) => p.status === 'Menunggu').length,
    [scopedPurchaseRequests],
  );

  const pendingApprovalCount = useMemo(() => {
    const canApproveRole =
      hasPermission(state.rolePermissions, accessProfile.role, 'approval', 'approve') ||
      accessProfile.role !== 'Karyawan';
    if (!canApproveRole) return 0;
    const isActionable = (
      module: ApprovalModule,
      steps: LeaveRequest['approvalSteps'],
      status: 'Menunggu' | 'Draft',
      employeeId?: string,
    ): boolean => {
      const wf =
        module === 'po' || module === 'quotation'
          ? getWorkflowForModule(activeApprovalWorkflows, module)
          : getEmployeeWorkflow(module, employeeId);
      if (!wf.enabled || wf.levels.length === 0) return true;
      const resolved = ensureRequestApprovalSteps(steps, wf, status);
      const active = getActiveApprovalStep(resolved);
      return canActorApproveStep(active, accessProfile.role, activeActorEmployeeId).allowed;
    };
    let count = 0;
    for (const r of scopedLeaveRequests) {
      if (r.status === 'Menunggu' && isActionable('cuti', r.approvalSteps, 'Menunggu', r.employeeId)) count++;
    }
    for (const r of scopedOvertimeRequests) {
      if (r.status === 'Menunggu' && isActionable('lembur', r.approvalSteps, 'Menunggu', r.employeeId)) count++;
    }
    for (const r of scopedShiftSwapRequests) {
      if (r.status === 'Menunggu' && isActionable('tukar_shift', r.approvalSteps, 'Menunggu', r.requesterId)) count++;
    }
    for (const r of scopedAttendanceCorrections) {
      if (r.status === 'Menunggu' && isActionable('koreksi_absensi', r.approvalSteps, 'Menunggu', r.employeeId)) count++;
    }
    for (const r of scopedExpenseClaims) {
      if (r.status === 'Menunggu' && isActionable('reimburse', r.approvalSteps, 'Menunggu', r.employeeId)) count++;
    }
    for (const pr of scopedPurchaseRequests) {
      if (pr.status === 'Menunggu' && isActionable('purchase_request', pr.approvalSteps, 'Menunggu', pr.requesterEmployeeId)) count++;
    }
    const wfPo = getWorkflowForModule(activeApprovalWorkflows, 'po');
    if (wfPo.enabled) {
      for (const po of state.purchaseOrders ?? []) {
        if (po.status === 'Draft' && isActionable('po', po.approvalSteps, 'Draft')) count++;
      }
    }
    const wfQuo = getWorkflowForModule(activeApprovalWorkflows, 'quotation');
    if (wfQuo.enabled) {
      for (const quo of state.quotations ?? []) {
        if (
          quo.approvalStatus === 'Menunggu' &&
          isActionable('quotation', quo.approvalSteps, 'Menunggu')
        ) {
          count++;
        }
      }
    }
    return count;
  }, [
    state.rolePermissions,
    accessProfile.role,
    activeActorEmployeeId,
    activeApprovalWorkflows,
    state.employees,
    state.divisions,
    scopedLeaveRequests,
    scopedOvertimeRequests,
    scopedShiftSwapRequests,
    scopedAttendanceCorrections,
    scopedExpenseClaims,
    scopedPurchaseRequests,
    state.purchaseOrders,
    state.quotations,
  ]);

  const activeOnboardingCount = useMemo(
    () =>
      state.lifecyclePlans.filter(
        (p) => p.items.length > 0 && p.items.some((i) => !i.done),
      ).length,
    [state.lifecyclePlans],
  );

  const notifications = useMemo<NotificationItem[]>(() => {
    if (accessProfile.role === 'Karyawan') return [];
    const list: NotificationItem[] = [];

    state.workTasks
      .filter(
        (t) => t.date < todayISO && t.status !== 'Selesai' && t.status !== 'Ditunda',
      )
      .slice(0, 6)
      .forEach((t) => {
        list.push({
          id: `ov-${t.id}`,
          category: 'overdue',
          title: `Terlambat: ${t.title}`,
          detail: `${formatDisplayDateID(t.date)}${t.customerName ? ` · ${t.customerName}` : ''}`,
          page: 'pekerjaan',
        });
      });

    detectAllTaskConflicts(
      state.workTasks,
      state.schedules,
      state.employees,
      state.holidays,
    )
      .slice(0, 6)
      .forEach((c) => {
        list.push({
          id: `cf-${c.id}`,
          category: 'conflict',
          title: `Bentrok: ${c.employeeName}`,
          detail: `${c.taskTitle} (${formatDisplayDateID(c.date)}) — ${c.reasons.join(', ')}`,
          page: 'pekerjaan',
        });
      });

    state.toolLoans
      .filter((l) => l.status === 'Dipinjam' && l.dueDate < todayISO)
      .slice(0, 5)
      .forEach((l) => {
        list.push({
          id: `ln-${l.id}`,
          category: 'loan',
          title: `Alat belum kembali: ${l.itemName}`,
          detail: `${l.borrowerName} · Batas ${formatDisplayDateID(l.dueDate)}`,
          page: 'tool',
        });
      });

    state.toolsMaterialsCatalog
      .filter((item) => isOutOfStock(item) || isLowStock(item))
      .slice(0, 5)
      .forEach((item) => {
        list.push({
          id: `st-${item.id}`,
          category: 'stock',
          title: `${isOutOfStock(item) ? 'Stok habis' : 'Stok menipis'}: ${item.name}`,
          detail: `Sisa ${item.stock} ${item.unit}`,
          page: 'tool',
        });
      });

    (state.taskToolRequests ?? [])
      .filter((r) => r.status === 'Diminta')
      .slice(0, 6)
      .forEach((r) => {
        list.push({
          id: `wh-req-${r.id}`,
          category: 'warehouse',
          title: `Permintaan gudang: ${r.taskTitle}`,
          detail: `${r.requestNumber} · ${r.items.length} item · ${formatDisplayDateID(r.taskDate)}`,
          page: 'tool',
        });
      });

    (state.taskToolRequests ?? [])
      .filter((r) => r.taskDate < todayISO && hasUnreturnedReturnableItems(r))
      .slice(0, 5)
      .forEach((r) => {
        list.push({
          id: `wh-ret-${r.id}`,
          category: 'warehouse',
          title: `Alat belum kembali: ${r.taskTitle}`,
          detail: `${r.requestNumber}${r.receivedByName ? ` · ${r.receivedByName}` : ''} · Tgl ${formatDisplayDateID(r.taskDate)}`,
          page: 'tool',
        });
      });

    (state.taskToolRequests ?? [])
      .filter(
        (r) =>
          Boolean(r.returnRequestedAt) &&
          (r.status === 'Keluar' || r.status === 'Sebagian Kembali'),
      )
      .slice(0, 5)
      .forEach((r) => {
        list.push({
          id: `wh-tech-ret-${r.id}`,
          category: 'warehouse',
          title: `Pengajuan kembali: ${r.taskTitle}`,
          detail: `${r.requestNumber} · ${r.returnRequestedBy || r.receivedByName || 'Teknisi'}${r.returnRequestNote ? ` · ${r.returnRequestNote}` : ''}`,
          page: 'tool',
        });
      });

    state.leaveRequests
      .filter((r) => r.status === 'Menunggu')
      .slice(0, 5)
      .forEach((r) => {
        const empName =
          state.employees.find((e) => e.id === r.employeeId)?.name ?? 'Karyawan';
        list.push({
          id: `lv-${r.id}`,
          category: 'leave',
          title: `Cuti menunggu: ${empName}`,
          detail: `${r.type} · ${formatDisplayDateID(r.startDate)} (${r.days} hari)`,
          page: 'cuti',
        });
      });

    state.overtimeRequests
      .filter((r) => r.status === 'Menunggu')
      .slice(0, 5)
      .forEach((r) => {
        const empName =
          state.employees.find((e) => e.id === r.employeeId)?.name ?? 'Karyawan';
        list.push({
          id: `ot-${r.id}`,
          category: 'overtime',
          title: `Lembur menunggu: ${empName}`,
          detail: `${formatDisplayDateID(r.date)} · ${r.hours} jam`,
          page: 'lembur',
        });
      });

    state.shiftSwapRequests
      .filter((r) => r.status === 'Menunggu')
      .slice(0, 5)
      .forEach((r) => {
        const reqName =
          state.employees.find((e) => e.id === r.requesterId)?.name ?? 'Karyawan';
        const tgtName =
          state.employees.find((e) => e.id === r.targetEmployeeId)?.name ?? 'Rekan';
        list.push({
          id: `sw-${r.id}`,
          category: 'swap',
          title: `Tukar shift: ${reqName} ↔ ${tgtName}`,
          detail: `${formatDisplayDateID(r.date)}`,
          page: 'lembur',
        });
      });

    return list;
  }, [
    accessProfile.role,
    state.workTasks,
    state.schedules,
    state.employees,
    state.holidays,
    state.toolLoans,
    state.toolsMaterialsCatalog,
    state.taskToolRequests,
    state.leaveRequests,
    state.overtimeRequests,
    state.shiftSwapRequests,
    todayISO,
  ]);

  // Schedule handlers
  const handleSetCell = (
    monthKey: string,
    employeeId: string,
    day: number,
    code: ShiftCode,
  ) => {
    setState((prev) => {
      const monthMap = { ...(prev.schedules[monthKey] ?? {}) };
      const empMap = { ...(monthMap[employeeId] ?? {}) };
      if (code === '') {
        delete empMap[String(day)];
      } else {
        empMap[String(day)] = code;
      }
      monthMap[employeeId] = empMap;
      const empName = prev.employees.find((e) => e.id === employeeId)?.name ?? employeeId;
      return {
        ...prev,
        schedules: {
          ...prev.schedules,
          [monthKey]: monthMap,
        },
        auditLogs: appendAudit(
          prev,
          'Jadwal',
          'Ubah Shift',
          `${empName} tgl ${day}/${monthKey.slice(5)} → ${code || 'Kosong'}`,
        ),
      };
    });
  };

  const handleApplyBatchSchedule = (
    updates: Array<{ monthKey: string; employeeId: string; day: number; code: ShiftCode }>,
    summary: string,
  ) => {
    if (updates.length === 0) return;
    setState((prev) => {
      const nextSchedules = { ...prev.schedules };
      for (const u of updates) {
        const monthMap = { ...(nextSchedules[u.monthKey] ?? {}) };
        const empMap = { ...(monthMap[u.employeeId] ?? {}) };
        if (u.code === '') {
          delete empMap[String(u.day)];
        } else {
          empMap[String(u.day)] = u.code;
        }
        monthMap[u.employeeId] = empMap;
        nextSchedules[u.monthKey] = monthMap;
      }
      return {
        ...prev,
        schedules: nextSchedules,
        auditLogs: appendAudit(prev, 'Jadwal', 'Terapkan Pola Rutin', summary),
      };
    });
    showToast(`${updates.length} sel jadwal rutin berhasil diterapkan.`);
  };

  const handleQuickCreateNocDivision = () => {
    let created = false;
    setState((prev) => {
      const exists = prev.divisions.some((d) =>
        /\bnoc\b|network\s*operation/i.test(`${d.code} ${d.name}`),
      );
      if (exists) return prev;
      created = true;
      const topLevelOrder = prev.divisions
        .filter((d) => d.level === 1 && d.parentId === null)
        .reduce((max, d) => Math.max(max, d.order), 0);
      const newDiv: Division = {
        id: `div-noc-${Date.now()}`,
        code: 'NOC',
        name: 'Network Operations Center (NOC)',
        level: 1,
        parentId: null,
        headEmployeeId: '',
        color: '#163A6C',
        order: topLevelOrder + 1,
        description: 'Divisi operasional jaringan 24/7, monitoring trafik, dan penanganan insiden.',
      };
      return {
        ...prev,
        divisions: [...prev.divisions, newDiv],
        auditLogs: appendAudit(
          prev,
          'Karyawan',
          'Buat Divisi NOC',
          `${newDiv.code} — ${newDiv.name}`,
        ),
      };
    });
    if (created) {
      showToast('Divisi NOC berhasil dibuat.');
    }
  };

  const handleQuickCreateMsEosDivision = () => {
    let created = false;
    setState((prev) => {
      const exists = prev.divisions.some((d) =>
        /\bms\b|\beos\b|managed\s*service|engineer\s*on[\s-]*site/i.test(`${d.code} ${d.name}`),
      );
      if (exists) return prev;
      created = true;
      const topLevelOrder = prev.divisions
        .filter((d) => d.level === 1 && d.parentId === null)
        .reduce((max, d) => Math.max(max, d.order), 0);
      const newDiv: Division = {
        id: `div-mseos-${Date.now()}`,
        code: 'MS/EOS',
        name: 'Managed Service / Engineer On-Site (MS/EOS)',
        level: 1,
        parentId: null,
        headEmployeeId: '',
        color: '#0F766E',
        order: topLevelOrder + 1,
        description: 'Divisi dukungan teknis on-site pelanggan, preventive maintenance, dan piket akhir pekan.',
      };
      return {
        ...prev,
        divisions: [...prev.divisions, newDiv],
        auditLogs: appendAudit(
          prev,
          'Karyawan',
          'Buat Divisi MS/EOS',
          `${newDiv.code} — ${newDiv.name}`,
        ),
      };
    });
    if (created) {
      showToast('Divisi MS/EOS berhasil dibuat.');
    }
  };

  // Master Data Routine Preset handlers
  const handleAddShiftPreset = (preset: Omit<ShiftRosterPreset, 'id'>) => {
    const newPreset: ShiftRosterPreset = {
      ...preset,
      id: `preset-shift-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setState((prev) => ({
      ...prev,
      shiftRosterPresets: [...prev.shiftRosterPresets, newPreset],
      auditLogs: appendAudit(
        prev,
        'Jadwal',
        'Tambah Preset Shift',
        `${newPreset.divisionGroup} — ${newPreset.name}`,
      ),
    }));
    showToast(`Preset shift "${preset.name}" ditambahkan.`);
  };

  const handleUpdateShiftPreset = (preset: ShiftRosterPreset) => {
    setState((prev) => ({
      ...prev,
      shiftRosterPresets: prev.shiftRosterPresets.map((p) =>
        p.id === preset.id ? preset : p,
      ),
      auditLogs: appendAudit(
        prev,
        'Jadwal',
        'Ubah Preset Shift',
        `${preset.divisionGroup} — ${preset.name}`,
      ),
    }));
    showToast(`Preset shift "${preset.name}" diperbarui.`);
  };

  const handleDeleteShiftPreset = (id: string) => {
    setState((prev) => {
      const target = prev.shiftRosterPresets.find((p) => p.id === id);
      return {
        ...prev,
        shiftRosterPresets: prev.shiftRosterPresets.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Jadwal',
          'Hapus Preset Shift',
          target ? `${target.divisionGroup} — ${target.name}` : id,
        ),
      };
    });
    showToast('Preset shift dihapus.');
  };

  const handleAddTaskPreset = (preset: Omit<TaskRoutinePreset, 'id'>) => {
    const newPreset: TaskRoutinePreset = {
      ...preset,
      id: `preset-task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setState((prev) => ({
      ...prev,
      taskRoutinePresets: [...prev.taskRoutinePresets, newPreset],
      auditLogs: appendAudit(
        prev,
        'Pekerjaan',
        'Tambah Preset Pekerjaan',
        `${newPreset.divisionGroup} — ${newPreset.title}`,
      ),
    }));
    showToast(`Preset pekerjaan "${preset.label}" ditambahkan.`);
  };

  const handleUpdateTaskPreset = (preset: TaskRoutinePreset) => {
    setState((prev) => ({
      ...prev,
      taskRoutinePresets: prev.taskRoutinePresets.map((p) =>
        p.id === preset.id ? preset : p,
      ),
      auditLogs: appendAudit(
        prev,
        'Pekerjaan',
        'Ubah Preset Pekerjaan',
        `${preset.divisionGroup} — ${preset.title}`,
      ),
    }));
    showToast(`Preset pekerjaan "${preset.label}" diperbarui.`);
  };

  const handleDeleteTaskPreset = (id: string) => {
    setState((prev) => {
      const target = prev.taskRoutinePresets.find((p) => p.id === id);
      return {
        ...prev,
        taskRoutinePresets: prev.taskRoutinePresets.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Hapus Preset Pekerjaan',
          target ? `${target.divisionGroup} — ${target.title}` : id,
        ),
      };
    });
    showToast('Preset pekerjaan dihapus.');
  };

  const handleRestoreDefaultPresets = (kind: 'shift' | 'task') => {
    setState((prev) =>
      kind === 'shift'
        ? {
            ...prev,
            shiftRosterPresets: cloneDefaultShiftRosterPresets(),
            auditLogs: appendAudit(
              prev,
              'Sistem',
              'Pulihkan Preset Shift',
              'Preset pola shift bawaan (NOC & MS/EOS) dipulihkan.',
            ),
          }
        : {
            ...prev,
            taskRoutinePresets: cloneDefaultTaskRoutinePresets(),
            auditLogs: appendAudit(
              prev,
              'Sistem',
              'Pulihkan Preset Pekerjaan',
              'Preset pekerjaan rutin bawaan (NOC & MS/EOS) dipulihkan.',
            ),
          },
    );
    showToast(
      kind === 'shift'
        ? 'Preset pola shift bawaan dipulihkan.'
        : 'Preset pekerjaan rutin bawaan dipulihkan.',
    );
  };

  const handleCopyPreviousMonth = (targetMonthKey: string, sourceMonthKey: string) => {
    setState((prev) => {
      const source = prev.schedules[sourceMonthKey];
      if (!source) return prev;
      const cloned: Record<string, Record<string, ShiftCode>> = {};
      for (const [empId, days] of Object.entries(source)) {
        cloned[empId] = { ...days };
      }
      return {
        ...prev,
        schedules: {
          ...prev.schedules,
          [targetMonthKey]: cloned,
        },
        auditLogs: appendAudit(
          prev,
          'Jadwal',
          'Salin Jadwal Bulanan',
          `Dari ${sourceMonthKey} ke ${targetMonthKey}`,
        ),
      };
    });
    showToast(`Jadwal disalin dari ${sourceMonthKey} ke ${targetMonthKey}.`);
  };

  const handleAddHoliday = (holiday: Holiday) => {
    setState((prev) => {
      const exists = prev.holidays.some((h) => h.date === holiday.date);
      const next = exists
        ? prev.holidays.map((h) => (h.date === holiday.date ? holiday : h))
        : [...prev.holidays, holiday];
      return { ...prev, holidays: next };
    });
    showToast(`Hari libur ${holiday.name} disimpan.`);
  };

  const handleRemoveHoliday = (date: string) => {
    setState((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((h) => h.date !== date),
    }));
    showToast('Hari libur dihapus.');
  };

  // Company & Division handlers
  const handleUpdateCompany = (company: CompanyProfile) => {
    setState((prev) => ({ ...prev, company }));
    showToast('Profil perusahaan diperbarui.');
  };

  const handleAddDivision = (division: Omit<Division, 'id'>) => {
    const id = `div-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      divisions: [...prev.divisions, { ...division, id }],
      auditLogs: appendAudit(prev, 'Karyawan', 'Tambah Divisi', `${division.code} — ${division.name}`),
    }));
    showToast(`Divisi "${division.name}" ditambahkan.`);
  };

  const handleLoadDefaultDivisions = () => {
    const defaults = cloneDefaultDivisions();
    const existingIds = new Set(state.divisions.map((d) => d.id));
    const existingCodeToId = new Map(
      state.divisions.map((d) => [d.code.trim().toUpperCase(), d.id]),
    );
    const defaultById = new Map(defaults.map((d) => [d.id, d]));
    const toAdd: Division[] = [];

    // Add in level order (L1 -> L2 -> L3) so parent references resolve cleanly
    for (const def of defaults.slice().sort((a, b) => a.level - b.level || a.order - b.order)) {
      const codeKey = def.code.trim().toUpperCase();
      if (existingIds.has(def.id) || existingCodeToId.has(codeKey)) {
        continue;
      }
      let resolvedParentId = def.parentId;
      if (def.level > 1 && def.parentId) {
        const parentDef = defaultById.get(def.parentId);
        if (parentDef) {
          const matchedParentId = existingCodeToId.get(parentDef.code.trim().toUpperCase());
          if (matchedParentId) resolvedParentId = matchedParentId;
        }
      }
      const nextDiv: Division = {
        ...def,
        parentId: def.level === 1 ? null : resolvedParentId,
      };
      toAdd.push(nextDiv);
      existingIds.add(nextDiv.id);
      existingCodeToId.set(codeKey, nextDiv.id);
    }

    if (toAdd.length === 0) {
      showToast('Semua divisi default sudah tersedia.');
      return;
    }

    setState((prev) => ({
      ...prev,
      divisions: [
        ...prev.divisions,
        ...toAdd.filter((d) => !prev.divisions.some((p) => p.id === d.id)),
      ],
      auditLogs: appendAudit(
        prev,
        'Karyawan',
        'Muat Divisi Default',
        `${toAdd.length} divisi default ditambahkan`,
      ),
    }));
    showToast(`${toAdd.length} divisi default berhasil dimuat.`);
  };

  const handleUpdateDivision = (division: Division) => {
    setState((prev) => ({
      ...prev,
      divisions: prev.divisions.map((d) => (d.id === division.id ? division : d)),
      auditLogs: appendAudit(prev, 'Karyawan', 'Ubah Divisi', `${division.code} — ${division.name}`),
    }));
    showToast(`Divisi "${division.name}" diperbarui.`);
  };

  const handleDeleteDivision = (divisionId: string) => {
    setState((prev) => {
      const target = prev.divisions.find((d) => d.id === divisionId);
      return {
        ...prev,
        divisions: prev.divisions.filter((d) => d.id !== divisionId),
        auditLogs: appendAudit(prev, 'Karyawan', 'Hapus Divisi', target?.name ?? divisionId),
      };
    });
    showToast('Divisi dihapus.');
  };

  const handleReorderDivision = (divisionId: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const target = prev.divisions.find((d) => d.id === divisionId);
      if (!target) return prev;
      const siblings = prev.divisions
        .filter((d) => d.level === target.level && d.parentId === target.parentId)
        .sort((a, b) => a.order - b.order);
      const idx = siblings.findIndex((d) => d.id === divisionId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) return prev;

      const swapped = siblings.slice();
      const tmp = swapped[idx];
      swapped[idx] = swapped[swapIdx];
      swapped[swapIdx] = tmp;

      const orderMap = new Map<string, number>();
      swapped.forEach((d, i) => orderMap.set(d.id, i + 1));

      return {
        ...prev,
        divisions: prev.divisions.map((d) =>
          orderMap.has(d.id) ? { ...d, order: orderMap.get(d.id)! } : d,
        ),
      };
    });
  };

  // Employee handlers
  const handleAddEmployee = (emp: Omit<Employee, 'id'>) => {
    const id = `emp-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      employees: [...prev.employees, { ...emp, id }],
      auditLogs: appendAudit(prev, 'Karyawan', 'Tambah Karyawan', `${emp.name} (${emp.nik || '-'})`),
    }));
    showToast(`Karyawan ${emp.name} ditambahkan.`);
  };

  const handleUpdateEmployee = (emp: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === emp.id ? emp : e)),
      auditLogs: appendAudit(prev, 'Karyawan', 'Ubah Karyawan', `${emp.name} (${emp.status})`),
    }));
    showToast(`Data ${emp.name} diperbarui.`);
  };

  const handleDeleteEmployee = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      return {
        ...prev,
        employees: prev.employees.filter((e) => e.id !== employeeId),
        divisions: prev.divisions.map((d) =>
          d.headEmployeeId === employeeId ? { ...d, headEmployeeId: '' } : d,
        ),
        leaveRequests: prev.leaveRequests.filter((r) => r.employeeId !== employeeId),
        auditLogs: appendAudit(prev, 'Karyawan', 'Hapus Karyawan', target?.name ?? employeeId),
      };
    });
    showToast('Data karyawan dihapus.');
  };

  const handleMoveEmployeeToDivision = (employeeId: string, targetDivisionId: string) => {
    const targetEmp = state.employees.find((e) => e.id === employeeId);
    if (!targetEmp || targetEmp.divisionId === targetDivisionId) return;
    const targetDivName = state.divisions.find((d) => d.id === targetDivisionId)?.name ?? '';

    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === employeeId);
      if (!emp || emp.divisionId === targetDivisionId) return prev;
      const maxOrderInTarget = prev.employees
        .filter((e) => e.divisionId === targetDivisionId)
        .reduce((acc, e) => Math.max(acc, e.order), 0);

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId
            ? { ...e, divisionId: targetDivisionId, order: maxOrderInTarget + 1 }
            : e,
        ),
        divisions: prev.divisions.map((d) =>
          d.id === emp.divisionId && d.headEmployeeId === employeeId
            ? { ...d, headEmployeeId: '' }
            : d,
        ),
      };
    });
    showToast(`${targetEmp.name} dipindahkan ke ${targetDivName}.`);
  };

  const handleBulkMoveEmployeesToDivision = (
    employeeIds: string[],
    targetDivisionId: string,
  ) => {
    if (employeeIds.length === 0) return;
    const idSet = new Set(employeeIds);
    const targetDivName = state.divisions.find((d) => d.id === targetDivisionId)?.name ?? '';

    setState((prev) => {
      const toMove = prev.employees.filter(
        (e) => idSet.has(e.id) && e.divisionId !== targetDivisionId,
      );
      if (toMove.length === 0) return prev;
      let nextOrder = prev.employees
        .filter((e) => e.divisionId === targetDivisionId)
        .reduce((acc, e) => Math.max(acc, e.order), 0);
      const orderMap = new Map<string, number>();
      for (const emp of toMove.sort((a, b) => a.order - b.order)) {
        nextOrder += 1;
        orderMap.set(emp.id, nextOrder);
      }

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          orderMap.has(e.id)
            ? { ...e, divisionId: targetDivisionId, order: orderMap.get(e.id)! }
            : e,
        ),
        divisions: prev.divisions.map((d) =>
          d.id !== targetDivisionId && idSet.has(d.headEmployeeId)
            ? { ...d, headEmployeeId: '' }
            : d,
        ),
      };
    });
    showToast(`${employeeIds.length} karyawan ditambahkan ke ${targetDivName}.`);
  };

  const handleReorderEmployeeInDivision = (
    employeeId: string,
    direction: 'up' | 'down',
  ) => {
    setState((prev) => {
      const targetEmp = prev.employees.find((e) => e.id === employeeId);
      if (!targetEmp) return prev;
      const peers = prev.employees
        .filter((e) => e.divisionId === targetEmp.divisionId && e.status === 'Aktif')
        .sort((a, b) => a.order - b.order);
      const idx = peers.findIndex((e) => e.id === employeeId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= peers.length) return prev;

      const updatedOrders = new Map<string, number>();
      const swapped = peers.slice();
      const tmp = swapped[idx];
      swapped[idx] = swapped[swapIdx];
      swapped[swapIdx] = tmp;

      const baseOrder = peers.reduce((min, e) => Math.min(min, e.order), 1);
      swapped.forEach((p, i) => updatedOrders.set(p.id, baseOrder + i));

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          updatedOrders.has(e.id) ? { ...e, order: updatedOrders.get(e.id)! } : e,
        ),
      };
    });
  };

  // Leave handlers (auto-sync approved leave to Schedule matrix!)
  const handleAddLeave = (req: Omit<LeaveRequest, 'id' | 'createdAt' | 'status'>) => {
    const wf = getEmployeeWorkflow('cuti', req.employeeId);
    const steps = createInitialApprovalSteps(wf);
    const newReq: LeaveRequest = {
      ...req,
      id: `lv-${Date.now()}`,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
      approvalSteps: steps.length > 0 ? steps : undefined,
      currentApprovalLevel: steps.length > 0 ? 1 : undefined,
    };
    setState((prev) => {
      const empName = prev.employees.find((e) => e.id === req.employeeId)?.name ?? 'Karyawan';
      return {
        ...prev,
        leaveRequests: [newReq, ...prev.leaveRequests],
        auditLogs: appendAudit(
          prev,
          'Cuti',
          'Ajukan Cuti / Izin',
          `${empName} · ${req.type} (${req.startDate} s/d ${req.endDate})`,
        ),
      };
    });
    showToast('Pengajuan cuti / izin berhasil dikirim.');
    const empObj = state.employees.find((e) => e.id === req.employeeId);
    const empName = empObj?.name ?? 'Karyawan';
    const divName = state.divisions.find((d) => d.id === empObj?.divisionId)?.name;
    notifyTelegramEvent(
      state.telegramSettings,
      'leaveCreated',
      `[${state.company.name}] Pengajuan Cuti/Izin Baru\n• Karyawan: ${empName}${divName ? `\n• Divisi: ${divName}` : ''}\n• Jenis: ${req.type}\n• Tanggal: ${formatDisplayDateID(req.startDate)} s/d ${formatDisplayDateID(req.endDate)} (${req.days} hari)`,
      { divisionId: empObj?.divisionId, divisions: state.divisions },
    );
  };

  const handleUpdateLeaveStatus = (leaveId: string, status: LeaveStatus, note?: string) => {
    if (status === 'Menunggu') return;
    const current = state.leaveRequests.find((r) => r.id === leaveId);
    if (!current) return;
    const wf = getEmployeeWorkflow('cuti', current.employeeId);
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision: status,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
      return;
    }

    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.leaveRequests.find((r) => r.id === leaveId);
      if (!target) return prev;
      const empName = prev.employees.find((e) => e.id === target.employeeId)?.name ?? 'Karyawan';

      const updatedRequests = prev.leaveRequests.map((r) =>
        r.id === leaveId
          ? {
              ...r,
              status: res.finalStatus,
              approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : r.approvalSteps,
              currentApprovalLevel: res.nextLevel || r.currentApprovalLevel,
              rejectionReason: res.rejectionReason ?? r.rejectionReason,
              reviewedAt: res.finalStatus !== 'Menunggu' ? nowISO : r.reviewedAt,
            }
          : r,
      );

      let nextSchedules = prev.schedules;
      if (res.finalStatus === 'Disetujui') {
        const code = leaveTypeToShiftCode(target.type);
        nextSchedules = { ...prev.schedules };
        const dates = enumerateDates(target.startDate, target.endDate);
        for (const iso of dates) {
          const [y, m, d] = iso.split('-').map(Number);
          const mk = formatMonthKey(y, m - 1);
          const monthMap = { ...(nextSchedules[mk] ?? {}) };
          const empMap = { ...(monthMap[target.employeeId] ?? {}) };
          empMap[String(d)] = code;
          monthMap[target.employeeId] = empMap;
          nextSchedules[mk] = monthMap;
        }
      }

      const auditAction =
        res.finalStatus === 'Menunggu'
          ? `Setujui Cuti Tahap ${res.actedLevel}/${res.totalLevels}`
          : `${res.finalStatus} Pengajuan Cuti${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;

      return {
        ...prev,
        leaveRequests: updatedRequests,
        schedules: nextSchedules,
        auditLogs: appendAudit(
          prev,
          'Cuti',
          auditAction,
          `${empName} · ${target.type} (${target.startDate} s/d ${target.endDate})${note ? ` · ${note}` : ''}`,
        ),
      };
    });

    if (res.finalStatus === 'Menunggu') {
      showToast(`Tahap ${res.actedLevel}/${res.totalLevels} disetujui — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('Pengajuan disetujui final & disinkronkan ke Jadwal Kerja.');
    } else {
      showToast(`Pengajuan ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleDeleteLeave = (leaveId: string) => {
    setState((prev) => {
      const target = prev.leaveRequests.find((r) => r.id === leaveId);
      const empName = prev.employees.find((e) => e.id === target?.employeeId)?.name ?? '';
      return {
        ...prev,
        leaveRequests: prev.leaveRequests.filter((r) => r.id !== leaveId),
        auditLogs: appendAudit(
          prev,
          'Cuti',
          'Hapus Pengajuan Cuti',
          `${empName}${target ? ` · ${target.type} (${target.startDate})` : ''}`,
        ),
      };
    });
    showToast('Data pengajuan dihapus.');
  };

  // Overtime & Shift Swap handlers
  const handleAddOvertime = (req: Omit<OvertimeRequest, 'id' | 'status' | 'createdAt'>) => {
    const wf = getEmployeeWorkflow('lembur', req.employeeId);
    const steps = createInitialApprovalSteps(wf);
    const newReq: OvertimeRequest = {
      ...req,
      id: `ot-${Date.now()}`,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
      approvalSteps: steps.length > 0 ? steps : undefined,
      currentApprovalLevel: steps.length > 0 ? 1 : undefined,
    };
    setState((prev) => {
      const empName = prev.employees.find((e) => e.id === req.employeeId)?.name ?? 'Karyawan';
      return {
        ...prev,
        overtimeRequests: [newReq, ...prev.overtimeRequests],
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          'Ajukan Lembur',
          `${empName} · ${req.date} (${req.hours} jam)`,
        ),
      };
    });
    showToast('Pengajuan lembur berhasil dikirim.');
    const empObj = state.employees.find((e) => e.id === req.employeeId);
    const empName = empObj?.name ?? 'Karyawan';
    const divName = state.divisions.find((d) => d.id === empObj?.divisionId)?.name;
    notifyTelegramEvent(
      state.telegramSettings,
      'overtimeCreated',
      `[${state.company.name}] Pengajuan Lembur Baru\n• Karyawan: ${empName}${divName ? `\n• Divisi: ${divName}` : ''}\n• Tanggal: ${formatDisplayDateID(req.date)} (${req.hours} jam)\n• Alasan: ${req.reason || '-'}`,
      { divisionId: empObj?.divisionId, divisions: state.divisions },
    );
  };

  const handleUpdateOvertimeStatus = (
    id: string,
    status: RequestApprovalStatus,
    note?: string,
  ) => {
    if (status === 'Menunggu') return;
    const current = state.overtimeRequests.find((r) => r.id === id);
    if (!current) return;
    const wf = getEmployeeWorkflow('lembur', current.employeeId);
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision: status,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
      return;
    }

    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.overtimeRequests.find((r) => r.id === id);
      if (!target) return prev;
      const empName = prev.employees.find((e) => e.id === target.employeeId)?.name ?? 'Karyawan';
      const auditAction =
        res.finalStatus === 'Menunggu'
          ? `Setujui Lembur Tahap ${res.actedLevel}/${res.totalLevels}`
          : `${res.finalStatus} Lembur${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;
      return {
        ...prev,
        overtimeRequests: prev.overtimeRequests.map((r) =>
          r.id === id
            ? {
                ...r,
                status: res.finalStatus,
                approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : r.approvalSteps,
                currentApprovalLevel: res.nextLevel || r.currentApprovalLevel,
                rejectionReason: res.rejectionReason ?? r.rejectionReason,
                reviewedAt: res.finalStatus !== 'Menunggu' ? nowISO : r.reviewedAt,
              }
            : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          auditAction,
          `${empName} · ${target.date} (${target.hours} jam)${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(`Lembur disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('Lembur disetujui final & otomatis masuk ke estimasi Payroll.');
    } else {
      showToast(`Pengajuan lembur ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleDeleteOvertime = (id: string) => {
    setState((prev) => {
      const target = prev.overtimeRequests.find((r) => r.id === id);
      const empName = prev.employees.find((e) => e.id === target?.employeeId)?.name ?? '';
      return {
        ...prev,
        overtimeRequests: prev.overtimeRequests.filter((r) => r.id !== id),
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          'Hapus Pengajuan Lembur',
          `${empName}${target ? ` · ${target.date} (${target.hours} jam)` : ''}`,
        ),
      };
    });
    showToast('Pengajuan lembur dihapus.');
  };

  const handleAddShiftSwap = (req: Omit<ShiftSwapRequest, 'id' | 'status' | 'createdAt'>) => {
    const wf = getEmployeeWorkflow('tukar_shift', req.requesterId);
    const steps = createInitialApprovalSteps(wf);
    const newReq: ShiftSwapRequest = {
      ...req,
      id: `sw-${Date.now()}`,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
      approvalSteps: steps.length > 0 ? steps : undefined,
      currentApprovalLevel: steps.length > 0 ? 1 : undefined,
    };
    setState((prev) => {
      const reqName = prev.employees.find((e) => e.id === req.requesterId)?.name ?? 'Karyawan';
      const tgtName = prev.employees.find((e) => e.id === req.targetEmployeeId)?.name ?? 'Rekan';
      return {
        ...prev,
        shiftSwapRequests: [newReq, ...prev.shiftSwapRequests],
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          'Ajukan Tukar Shift',
          `${reqName} ↔ ${tgtName} tgl ${req.date}`,
        ),
      };
    });
    showToast('Pengajuan tukar shift berhasil dikirim.');
  };

  const handleUpdateShiftSwapStatus = (
    id: string,
    status: RequestApprovalStatus,
    note?: string,
  ) => {
    if (status === 'Menunggu') return;
    const current = state.shiftSwapRequests.find((r) => r.id === id);
    if (!current) return;
    const wf = getEmployeeWorkflow('tukar_shift', current.requesterId);
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision: status,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
      return;
    }

    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.shiftSwapRequests.find((r) => r.id === id);
      if (!target) return prev;
      const reqName = prev.employees.find((e) => e.id === target.requesterId)?.name ?? 'Karyawan';
      const tgtName = prev.employees.find((e) => e.id === target.targetEmployeeId)?.name ?? 'Rekan';

      let nextSchedules = prev.schedules;
      if (res.finalStatus === 'Disetujui' && target.status !== 'Disetujui') {
        const [y, m, d] = target.date.split('-').map(Number);
        const mk = formatMonthKey(y, m - 1);
        const dayKey = String(d);
        const monthMap = { ...(prev.schedules[mk] ?? {}) };
        const reqMap = { ...(monthMap[target.requesterId] ?? {}) };
        const tgtMap = { ...(monthMap[target.targetEmployeeId] ?? {}) };
        const codeReq: ShiftCode = reqMap[dayKey] ?? '';
        const codeTgt: ShiftCode = tgtMap[dayKey] ?? '';

        if (codeTgt === '') {
          delete reqMap[dayKey];
        } else {
          reqMap[dayKey] = codeTgt;
        }
        if (codeReq === '') {
          delete tgtMap[dayKey];
        } else {
          tgtMap[dayKey] = codeReq;
        }

        monthMap[target.requesterId] = reqMap;
        monthMap[target.targetEmployeeId] = tgtMap;
        nextSchedules = {
          ...prev.schedules,
          [mk]: monthMap,
        };
      }

      const auditAction =
        res.finalStatus === 'Menunggu'
          ? `Setujui Tukar Shift Tahap ${res.actedLevel}/${res.totalLevels}`
          : `${res.finalStatus} Tukar Shift${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;

      return {
        ...prev,
        shiftSwapRequests: prev.shiftSwapRequests.map((r) =>
          r.id === id
            ? {
                ...r,
                status: res.finalStatus,
                approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : r.approvalSteps,
                currentApprovalLevel: res.nextLevel || r.currentApprovalLevel,
                rejectionReason: res.rejectionReason ?? r.rejectionReason,
                reviewedAt: res.finalStatus !== 'Menunggu' ? nowISO : r.reviewedAt,
              }
            : r,
        ),
        schedules: nextSchedules,
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          auditAction,
          `${reqName} ↔ ${tgtName} tgl ${target.date}${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(`Tukar shift disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('Tukar shift disetujui final & Jadwal Kerja otomatis ditukar.');
    } else {
      showToast(`Pengajuan tukar shift ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleDeleteShiftSwap = (id: string) => {
    setState((prev) => {
      const target = prev.shiftSwapRequests.find((r) => r.id === id);
      const reqName = prev.employees.find((e) => e.id === target?.requesterId)?.name ?? '';
      return {
        ...prev,
        shiftSwapRequests: prev.shiftSwapRequests.filter((r) => r.id !== id),
        auditLogs: appendAudit(
          prev,
          'Lembur & Shift',
          'Hapus Tukar Shift',
          `${reqName}${target ? ` tgl ${target.date}` : ''}`,
        ),
      };
    });
    showToast('Pengajuan tukar shift dihapus.');
  };

  const handleClearAuditLogs = () => {
    setState((prev) => ({ ...prev, auditLogs: [] }));
    showToast('Log audit dibersihkan.');
  };

  // Attendance handlers
  const handleUpdateAttendance = (record: AttendanceRecord) => {
    setState((prev) => {
      const dateMap = { ...(prev.attendance[record.date] ?? {}) };
      dateMap[record.employeeId] = record;
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [record.date]: dateMap,
        },
      };
    });
  };

  const handleSyncAttendanceFromSchedule = (dateISO: string) => {
    const [y, m, d] = dateISO.split('-').map(Number);
    const mk = formatMonthKey(y, m - 1);
    setState((prev) => {
      const monthSched = prev.schedules[mk] ?? {};
      const nextDateMap: Record<string, AttendanceRecord> = {
        ...(prev.attendance[dateISO] ?? {}),
      };
      for (const emp of prev.employees) {
        if (emp.status !== 'Aktif') continue;
        if (supervisorScopeDivisionIds && !supervisorScopeDivisionIds.has(emp.divisionId)) {
          continue;
        }
        const code = (monthSched[emp.id]?.[String(d)] ?? '') as ShiftCode;
        const def = shiftCodeToDefaultAttendance(code, prev.workHourSettings);

        nextDateMap[emp.id] = {
          employeeId: emp.id,
          date: dateISO,
          status: def.status,
          checkIn: def.checkIn,
          checkOut: def.checkOut,
          note: nextDateMap[emp.id]?.note ?? def.note,
        };
      }
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [dateISO]: nextDateMap,
        },
        auditLogs: appendAudit(
          prev,
          'Absensi',
          'Isi Absensi dari Jadwal',
          `Sinkronisasi absensi tanggal ${dateISO}`,
        ),
      };
    });
    showToast(`Absensi tanggal ${dateISO} diisi otomatis sesuai jadwal.`);
  };

  const handleSyncAttendanceMonth = (year: number, monthIndex: number) => {
    const mk = formatMonthKey(year, monthIndex);
    const days = getMonthDays(year, monthIndex);
    let filledCount = 0;

    setState((prev) => {
      const monthSched = prev.schedules[mk] ?? {};
      const nextAttendance = { ...prev.attendance };
      for (const dayMeta of days) {
        const currentDay = { ...(nextAttendance[dayMeta.dateISO] ?? {}) };
        let changed = false;
        for (const emp of prev.employees) {
          if (emp.status !== 'Aktif') continue;
          if (supervisorScopeDivisionIds && !supervisorScopeDivisionIds.has(emp.divisionId)) {
            continue;
          }
          if (currentDay[emp.id]) continue;
          const code = (monthSched[emp.id]?.[String(dayMeta.day)] ?? '') as ShiftCode;
          const def = shiftCodeToDefaultAttendance(code, prev.workHourSettings);
          currentDay[emp.id] = {
            employeeId: emp.id,
            date: dayMeta.dateISO,
            ...def,
          };
          changed = true;
          filledCount += 1;
        }
        if (changed) {
          nextAttendance[dayMeta.dateISO] = currentDay;
        }
      }
      return {
        ...prev,
        attendance: nextAttendance,
        auditLogs:
          filledCount > 0
            ? appendAudit(
                prev,
                'Absensi',
                'Isi Absensi 1 Bulan',
                `Bulan ${mk}: ${filledCount} entri kosong diisi sesuai jadwal`,
              )
            : prev.auditLogs,
      };
    });
    showToast(
      filledCount > 0
        ? `${filledCount} entri absensi bulan ${mk} diisi otomatis.`
        : `Seluruh tanggal bulan ${mk} sudah tercatat.`,
    );
  };

  const handleBulkUpdateAttendance = (
    dateISO: string,
    records: AttendanceRecord[],
    summary: string,
  ) => {
    if (records.length === 0) return;
    setState((prev) => {
      const nextDay = { ...(prev.attendance[dateISO] ?? {}) };
      for (const r of records) {
        nextDay[r.employeeId] = r;
      }
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [dateISO]: nextDay,
        },
        auditLogs: appendAudit(prev, 'Absensi', 'Isi Absensi Massal', summary),
      };
    });
    showToast(`${records.length} data absensi berhasil disimpan.`);
  };

  const handleClearAttendanceDate = (dateISO: string) => {
    setState((prev) => {
      if (!prev.attendance[dateISO]) return prev;
      const nextAttendance = { ...prev.attendance };
      if (supervisorScopeDivisionIds) {
        if (!scopedEmployeeIds || scopedEmployeeIds.size === 0) return prev;
        const dayCopy = { ...nextAttendance[dateISO] };
        let removedAny = false;
        for (const empId of Object.keys(dayCopy)) {
          if (scopedEmployeeIds.has(empId)) {
            delete dayCopy[empId];
            removedAny = true;
          }
        }
        if (!removedAny) return prev;
        if (Object.keys(dayCopy).length === 0) {
          delete nextAttendance[dateISO];
        } else {
          nextAttendance[dateISO] = dayCopy;
        }
      } else {
        delete nextAttendance[dateISO];
      }
      return {
        ...prev,
        attendance: nextAttendance,
        auditLogs: appendAudit(
          prev,
          'Absensi',
          'Bersihkan Absensi Harian',
          supervisorRootDivision
            ? `Menghapus catatan absensi divisi ${supervisorRootDivision.name} tanggal ${dateISO}`
            : `Menghapus seluruh catatan absensi tanggal ${dateISO}`,
        ),
      };
    });
    showToast(
      supervisorRootDivision
        ? `Catatan absensi divisi ${supervisorRootDivision.name} tanggal ${dateISO} dibersihkan.`
        : `Catatan absensi tanggal ${dateISO} dibersihkan.`,
    );
  };

  const handleUpdateGeofenceSettings = (geofenceSettings: GeofenceSettings) => {
    if (!hasPermission(state.rolePermissions, accessProfile.role, 'absensi', 'edit')) {
      showToast('Akses ditolak: Anda tidak memiliki izin mengubah pengaturan absensi.');
      return;
    }
    const locs =
      Array.isArray(geofenceSettings.locations) && geofenceSettings.locations.length > 0
        ? geofenceSettings.locations
        : [
            {
              id: 'geo-1',
              label: geofenceSettings.label,
              lat: geofenceSettings.lat,
              lng: geofenceSettings.lng,
              radiusMeters: geofenceSettings.radiusMeters,
            },
          ];
    const primary = locs[0];
    const normalized: GeofenceSettings = {
      enabled: geofenceSettings.enabled,
      label: primary.label,
      lat: primary.lat,
      lng: primary.lng,
      radiusMeters: primary.radiusMeters,
      locations: locs,
    };
    const summary =
      locs.length > 1
        ? `${normalized.enabled ? 'Aktif' : 'Nonaktif'} — ${locs.length} lokasi kantor (${locs.map((l) => l.label).join(', ')})`
        : `${normalized.enabled ? 'Aktif' : 'Nonaktif'} — ${primary.label} (${primary.radiusMeters} m)`;
    setState((prev) => ({
      ...prev,
      geofenceSettings: normalized,
      auditLogs: appendAudit(prev, 'Absensi', 'Ubah Geofence GPS', summary),
    }));
    showToast(`Pengaturan geofence GPS disimpan (${locs.length} lokasi).`);
  };

  const handleUpdateWorkHourSettings = (workHourSettings: WorkHourSettings) => {
    if (!hasPermission(state.rolePermissions, accessProfile.role, 'absensi', 'edit')) {
      showToast('Akses ditolak: Anda tidak memiliki izin mengubah pengaturan jam kerja.');
      return;
    }
    const defaults = cloneDefaultWorkHourSettings();
    const cleanSlot = (slot: WorkHourSettings['reguler'] | undefined, fallback: WorkHourSettings['reguler']) => ({
      label:
        typeof slot?.label === 'string' && slot.label.trim()
          ? slot.label.trim().slice(0, 40)
          : fallback.label,
      start: slot?.start && /^\d{2}:\d{2}$/.test(slot.start) ? slot.start : fallback.start,
      end: slot?.end && /^\d{2}:\d{2}$/.test(slot.end) ? slot.end : fallback.end,
    });
    const tol = Number(workHourSettings.lateToleranceMinutes);
    const normalized: WorkHourSettings = {
      lateToleranceMinutes: Number.isFinite(tol) ? Math.max(0, Math.min(120, Math.round(tol))) : defaults.lateToleranceMinutes,
      reguler: cleanSlot(workHourSettings.reguler, defaults.reguler),
      shift1: cleanSlot(workHourSettings.shift1, defaults.shift1),
      shift2: cleanSlot(workHourSettings.shift2, defaults.shift2),
      shift3: cleanSlot(workHourSettings.shift3, defaults.shift3),
      piket: cleanSlot(workHourSettings.piket, defaults.piket),
    };
    const summary = `${normalized.reguler.label} ${normalized.reguler.start}–${normalized.reguler.end}, ${normalized.shift1.label} ${normalized.shift1.start}–${normalized.shift1.end}, ${normalized.shift2.label} ${normalized.shift2.start}–${normalized.shift2.end}, ${normalized.shift3.label} ${normalized.shift3.start}–${normalized.shift3.end}, ${normalized.piket.label} ${normalized.piket.start}–${normalized.piket.end}, Toleransi ${normalized.lateToleranceMinutes} menit`;
    setState((prev) => ({
      ...prev,
      workHourSettings: normalized,
      auditLogs: appendAudit(prev, 'Absensi', 'Ubah Nama & Jam Kerja Shift', summary),
    }));
    showToast('Pengaturan nama & jam kerja shift disimpan.');
  };

  const handleImportAttendanceRecords = (records: AttendanceRecord[], summary: string) => {
    if (!hasPermission(state.rolePermissions, accessProfile.role, 'absensi', 'edit')) {
      showToast('Akses ditolak: Anda tidak memiliki izin mengimpor absensi.');
      return;
    }
    setState((prev) => {
      const nextAttendance = { ...prev.attendance };
      for (const rec of records) {
        const dayBucket = { ...(nextAttendance[rec.date] ?? {}) };
        dayBucket[rec.employeeId] = {
          ...(dayBucket[rec.employeeId] ?? {}),
          ...rec,
        };
        nextAttendance[rec.date] = dayBucket;
      }
      return {
        ...prev,
        attendance: nextAttendance,
        auditLogs: appendAudit(prev, 'Absensi', 'Import Absensi Excel/CSV', summary),
      };
    });
    showToast(`${records.length} data absensi berhasil diimpor.`);
  };

  const handleAddAttendanceCorrection = (
    req: Omit<AttendanceCorrectionRequest, 'id' | 'createdAt' | 'status'>,
  ) => {
    const wf = getEmployeeWorkflow('koreksi_absensi', req.employeeId);
    const steps = createInitialApprovalSteps(wf);
    const newReq: AttendanceCorrectionRequest = {
      ...req,
      id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
      approvalSteps: steps.length > 0 ? steps : undefined,
      currentApprovalLevel: steps.length > 0 ? 1 : undefined,
    };
    setState((prev) => {
      const empName = prev.employees.find((e) => e.id === req.employeeId)?.name ?? req.employeeId;
      return {
        ...prev,
        attendanceCorrections: [newReq, ...prev.attendanceCorrections],
        auditLogs: appendAudit(
          prev,
          'Absensi',
          'Pengajuan Koreksi Absensi',
          `${empName} · ${req.date} (${req.requestedStatus})`,
        ),
      };
    });
    showToast('Pengajuan koreksi absensi dikirim.');
  };

  const handleUpdateAttendanceCorrectionStatus = (
    id: string,
    status: RequestApprovalStatus,
    note?: string,
  ) => {
    if (status === 'Menunggu') return;
    if (!hasPermission(state.rolePermissions, accessProfile.role, 'absensi', 'approve')) {
      showToast('Akses ditolak: Anda tidak memiliki izin menyetujui koreksi absensi.');
      return;
    }
    const current = state.attendanceCorrections.find((c) => c.id === id);
    if (!current) return;
    const wf = getEmployeeWorkflow('koreksi_absensi', current.employeeId);
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision: status,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
      return;
    }

    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.attendanceCorrections.find((c) => c.id === id);
      if (!target) return prev;
      const empName =
        prev.employees.find((e) => e.id === target.employeeId)?.name ?? target.employeeId;
      const nextCorrections = prev.attendanceCorrections.map((c) =>
        c.id === id
          ? {
              ...c,
              status: res.finalStatus,
              approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : c.approvalSteps,
              currentApprovalLevel: res.nextLevel || c.currentApprovalLevel,
              rejectionReason: res.rejectionReason ?? c.rejectionReason,
              reviewedAt: res.finalStatus !== 'Menunggu' ? nowISO : c.reviewedAt,
            }
          : c,
      );
      let nextAttendance = prev.attendance;
      if (res.finalStatus === 'Disetujui') {
        const dayBucket = { ...(prev.attendance[target.date] ?? {}) };
        const existing = dayBucket[target.employeeId];
        dayBucket[target.employeeId] = {
          ...(existing ?? {}),
          employeeId: target.employeeId,
          date: target.date,
          status: target.requestedStatus,
          checkIn: target.requestedCheckIn,
          checkOut: target.requestedCheckOut,
          note: `Koreksi disetujui: ${target.reason}`,
        };
        nextAttendance = { ...prev.attendance, [target.date]: dayBucket };
      }
      const auditAction =
        res.finalStatus === 'Menunggu'
          ? `Setujui Koreksi Tahap ${res.actedLevel}/${res.totalLevels}`
          : res.finalStatus === 'Disetujui'
            ? `Setujui Koreksi Absensi${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`
            : `Tolak Koreksi Absensi${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;
      return {
        ...prev,
        attendance: nextAttendance,
        attendanceCorrections: nextCorrections,
        auditLogs: appendAudit(
          prev,
          'Absensi',
          auditAction,
          `${empName} · ${target.date} (${target.requestedStatus})${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(`Koreksi absensi disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('Koreksi disetujui final & absensi diperbarui.');
    } else {
      showToast(`Pengajuan koreksi ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleDeleteAttendanceCorrection = (id: string) => {
    if (!hasPermission(state.rolePermissions, accessProfile.role, 'absensi', 'delete')) {
      showToast('Akses ditolak: Anda tidak memiliki izin menghapus koreksi absensi.');
      return;
    }
    setState((prev) => ({
      ...prev,
      attendanceCorrections: prev.attendanceCorrections.filter((c) => c.id !== id),
      auditLogs: appendAudit(prev, 'Absensi', 'Hapus Koreksi Absensi', `ID ${id}`),
    }));
    showToast('Pengajuan koreksi dihapus.');
  };

  const handleAddAnnouncement = (
    item: Omit<Announcement, 'id' | 'createdAt' | 'authorName'>,
  ) => {
    if (accessProfile.role === 'Karyawan') {
      showToast('Akses ditolak: hanya Admin atau Supervisor yang dapat membuat pengumuman.');
      return;
    }
    const newAnn: Announcement = {
      ...item,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: currentUser?.displayName || accessProfile.role,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      announcements: [newAnn, ...prev.announcements],
      auditLogs: appendAudit(prev, 'Sistem', 'Buat Pengumuman', newAnn.title),
    }));
    showToast('Pengumuman internal berhasil dipublikasikan.');
  };

  const handleTogglePinAnnouncement = (id: string) => {
    if (accessProfile.role === 'Karyawan') return;
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === id ? { ...a, pinned: !a.pinned } : a,
      ),
    }));
  };

  const handleDeleteAnnouncement = (id: string) => {
    if (accessProfile.role === 'Karyawan') {
      showToast('Akses ditolak: hanya Admin atau Supervisor yang dapat menghapus pengumuman.');
      return;
    }
    setState((prev) => {
      const target = prev.announcements.find((a) => a.id === id);
      return {
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Hapus Pengumuman',
          target?.title ?? id,
        ),
      };
    });
    showToast('Pengumuman dihapus.');
  };

  // KPI, Contracts & Certifications handlers
  const handleAddCertification = (cert: Omit<EmployeeCertification, 'id'>) => {
    const id = `cert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === cert.employeeId);
      return {
        ...prev,
        employeeCertifications: [{ ...cert, id }, ...prev.employeeCertifications],
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Tambah Sertifikasi',
          `${emp?.name ?? cert.employeeId} — ${cert.name}`,
        ),
      };
    });
    showToast(`Sertifikasi "${cert.name}" ditambahkan.`);
  };

  const handleDeleteCertification = (id: string) => {
    setState((prev) => {
      const target = prev.employeeCertifications.find((c) => c.id === id);
      return {
        ...prev,
        employeeCertifications: prev.employeeCertifications.filter((c) => c.id !== id),
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Hapus Sertifikasi',
          target?.name ?? id,
        ),
      };
    });
    showToast('Sertifikasi dihapus.');
  };

  const handleSaveKpiEvaluation = (evalItem: Omit<KpiEvaluation, 'id' | 'updatedAt'>) => {
    const updatedAt = new Date().toISOString();
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === evalItem.employeeId);
      const existingIdx = prev.kpiEvaluations.findIndex(
        (k) => k.employeeId === evalItem.employeeId && k.monthKey === evalItem.monthKey,
      );
      const nextList = prev.kpiEvaluations.slice();
      if (existingIdx >= 0) {
        nextList[existingIdx] = {
          ...nextList[existingIdx],
          ...evalItem,
          updatedAt,
        };
      } else {
        nextList.unshift({
          ...evalItem,
          id: `kpi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          updatedAt,
        });
      }
      return {
        ...prev,
        kpiEvaluations: nextList,
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Simpan Evaluasi KPI',
          `${emp?.name ?? evalItem.employeeId} (${evalItem.monthKey})`,
        ),
      };
    });
    showToast('Evaluasi KPI berhasil disimpan.');
  };

  // Incident Tickets & SLA handlers
  const handleAddTicket = (ticket: Omit<IncidentTicket, 'id' | 'ticketNumber' | 'createdAt'>) => {
    const createdAt = new Date().toISOString();
    const monthTag = todayISO.slice(0, 7).replace('-', '');
    setState((prev) => {
      const seq = prev.incidentTickets.filter((t) =>
        t.ticketNumber.startsWith(`TKT-${monthTag}-`),
      ).length + 1;
      const ticketNumber = `TKT-${monthTag}-${String(seq).padStart(3, '0')}`;
      const newTicket: IncidentTicket = {
        ...ticket,
        id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ticketNumber,
        createdAt,
      };
      return {
        ...prev,
        incidentTickets: [newTicket, ...prev.incidentTickets],
        auditLogs: appendAudit(
          prev,
          'Tiket & SLA',
          'Buat Tiket',
          `${ticketNumber} — ${ticket.title} (${ticket.severity})`,
        ),
      };
    });
    showToast('Tiket gangguan baru berhasil dibuat.');
    const ticketDivName = state.divisions.find((d) => d.id === ticket.divisionId)?.name;
    notifyTelegramEvent(
      state.telegramSettings,
      'ticketCreated',
      `[${state.company.name}] Tiket Gangguan Baru (${ticket.severity})\n• Judul: ${ticket.title}${ticketDivName ? `\n• Divisi: ${ticketDivName}` : ''}\n• Pelanggan: ${ticket.customerName || '-'}\n• Target SLA: ${ticket.slaTargetMinutes} menit`,
      { divisionId: ticket.divisionId, divisions: state.divisions },
    );
  };

  const handleUpdateTicket = (ticket: IncidentTicket) => {
    setState((prev) => ({
      ...prev,
      incidentTickets: prev.incidentTickets.map((t) =>
        t.id === ticket.id ? ticket : t,
      ),
      auditLogs: appendAudit(
        prev,
        'Tiket & SLA',
        'Perbarui Tiket',
        `${ticket.ticketNumber} — ${ticket.status}`,
      ),
    }));
    showToast(`Tiket ${ticket.ticketNumber} diperbarui (${ticket.status}).`);
  };

  const handleDeleteTicket = (id: string) => {
    setState((prev) => {
      const target = prev.incidentTickets.find((t) => t.id === id);
      return {
        ...prev,
        incidentTickets: prev.incidentTickets.filter((t) => t.id !== id),
        auditLogs: appendAudit(
          prev,
          'Tiket & SLA',
          'Hapus Tiket',
          target ? `${target.ticketNumber} — ${target.title}` : id,
        ),
      };
    });
    showToast('Tiket gangguan dihapus.');
  };

  // PM & BAST Digital handlers
  const handleAddPmTemplate = (tpl: Omit<PmChecklistTemplate, 'id'>) => {
    const id = `pmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setState((prev) => ({
      ...prev,
      pmTemplates: [...prev.pmTemplates, { ...tpl, id }],
      auditLogs: appendAudit(prev, 'PM & BAST', 'Tambah Template PM', tpl.name),
    }));
    showToast(`Template "${tpl.name}" ditambahkan.`);
  };

  const handleUpdatePmTemplate = (tpl: PmChecklistTemplate) => {
    setState((prev) => ({
      ...prev,
      pmTemplates: prev.pmTemplates.map((t) => (t.id === tpl.id ? tpl : t)),
      auditLogs: appendAudit(prev, 'PM & BAST', 'Ubah Template PM', tpl.name),
    }));
    showToast(`Template "${tpl.name}" diperbarui.`);
  };

  const handleDeletePmTemplate = (id: string) => {
    setState((prev) => {
      const target = prev.pmTemplates.find((t) => t.id === id);
      return {
        ...prev,
        pmTemplates: prev.pmTemplates.filter((t) => t.id !== id),
        auditLogs: appendAudit(prev, 'PM & BAST', 'Hapus Template PM', target?.name ?? id),
      };
    });
    showToast('Template PM dihapus.');
  };

  const handleAddPmRecord = (rec: Omit<PmBastRecord, 'id' | 'docNumber' | 'createdAt'>) => {
    const createdAt = new Date().toISOString();
    const monthTag = todayISO.slice(0, 7).replace('-', '');
    setState((prev) => {
      const seq =
        prev.pmRecords.filter((r) => r.docNumber.startsWith(`BAST-${monthTag}-`)).length + 1;
      const docNumber = `BAST-${monthTag}-${String(seq).padStart(3, '0')}`;
      const nextRec: PmBastRecord = {
        ...rec,
        id: `bast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docNumber,
        createdAt,
      };
      return {
        ...prev,
        pmRecords: [nextRec, ...prev.pmRecords],
        auditLogs: appendAudit(
          prev,
          'PM & BAST',
          'Buat BAST Digital',
          `${docNumber} — ${rec.customerName || rec.assetType}`,
        ),
      };
    });
    showToast('Dokumen PM / BAST Digital berhasil disimpan.');
  };

  const handleUpdatePmRecord = (rec: PmBastRecord) => {
    setState((prev) => ({
      ...prev,
      pmRecords: prev.pmRecords.map((r) => (r.id === rec.id ? rec : r)),
      auditLogs: appendAudit(
        prev,
        'PM & BAST',
        'Perbarui BAST Digital',
        `${rec.docNumber} — ${rec.status}`,
      ),
    }));
    showToast(`Dokumen ${rec.docNumber} diperbarui.`);
  };

  const handleDeletePmRecord = (id: string) => {
    setState((prev) => {
      const target = prev.pmRecords.find((r) => r.id === id);
      return {
        ...prev,
        pmRecords: prev.pmRecords.filter((r) => r.id !== id),
        auditLogs: appendAudit(
          prev,
          'PM & BAST',
          'Hapus BAST Digital',
          target ? `${target.docNumber} — ${target.customerName || target.assetType}` : id,
        ),
      };
    });
    showToast('Dokumen PM / BAST dihapus.');
  };

  // Reimbursement & Kasbon handlers
  const handleAddExpenseClaim = (claim: Omit<ExpenseClaim, 'id' | 'status' | 'createdAt'>) => {
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const createdAt = new Date().toISOString();
    const wf = getEmployeeWorkflow('reimburse', claim.employeeId);
    const steps = createInitialApprovalSteps(wf);
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === claim.employeeId);
      return {
        ...prev,
        expenseClaims: [
          {
            ...claim,
            id,
            status: 'Menunggu',
            createdAt,
            approvalSteps: steps.length > 0 ? steps : undefined,
            currentApprovalLevel: steps.length > 0 ? 1 : undefined,
          },
          ...prev.expenseClaims,
        ],
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          'Ajukan Klaim',
          `${emp?.name ?? claim.employeeId} — ${claim.type} Rp${claim.amount.toLocaleString('id-ID')}`,
        ),
      };
    });
    showToast('Pengajuan klaim berhasil dikirim.');
  };

  const handleUpdateExpenseClaimStatus = (
    id: string,
    status: ExpenseClaimStatus,
    reviewerNote?: string,
  ) => {
    const now = new Date().toISOString();
    if (status === 'Disetujui' || status === 'Ditolak') {
      const current = state.expenseClaims.find((c) => c.id === id);
      if (!current) return;
      const wf = getEmployeeWorkflow('reimburse', current.employeeId);
      const actorName = currentUser?.displayName || accessProfile.role;
      const res = advanceApprovalSteps({
        existingSteps: current.approvalSteps,
        workflow: wf,
        actorRole: accessProfile.role,
        actorName,
        actorEmployeeId: activeActorEmployeeId,
        decision: status,
        note: reviewerNote,
        timestamp: now,
      });
      if (!res.allowed) {
        showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
        return;
      }

      setState((prev) => {
        const target = prev.expenseClaims.find((c) => c.id === id);
        const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
        const auditAction =
          res.finalStatus === 'Menunggu'
            ? `Setujui Klaim Tahap ${res.actedLevel}/${res.totalLevels}`
            : `Status Klaim: ${res.finalStatus}${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;
        return {
          ...prev,
          expenseClaims: prev.expenseClaims.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: res.finalStatus,
                  approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : c.approvalSteps,
                  currentApprovalLevel: res.nextLevel || c.currentApprovalLevel,
                  rejectionReason: res.rejectionReason ?? c.rejectionReason,
                  reviewerNote: reviewerNote ?? c.reviewerNote,
                  reviewedAt: res.finalStatus !== 'Menunggu' ? now : c.reviewedAt,
                }
              : c,
          ),
          auditLogs: appendAudit(
            prev,
            'Reimbursement',
            auditAction,
            `${emp?.name ?? id} — ${target?.type ?? ''}${reviewerNote ? ` · ${reviewerNote}` : ''}`,
          ),
        };
      });
      if (res.finalStatus === 'Menunggu') {
        showToast(`Klaim disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
      } else {
        showToast(`Status klaim diubah menjadi ${res.finalStatus}.`);
      }
      return;
    }

    setState((prev) => {
      const target = prev.expenseClaims.find((c) => c.id === id);
      const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
      return {
        ...prev,
        expenseClaims: prev.expenseClaims.map((c) =>
          c.id === id
            ? {
                ...c,
                status,
                reviewerNote: reviewerNote ?? c.reviewerNote,
                paidAt: status === 'Dibayar' ? now : c.paidAt,
              }
            : c,
        ),
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          `Status Klaim: ${status}`,
          `${emp?.name ?? id} — ${target?.type ?? ''}`,
        ),
      };
    });
    showToast(`Status klaim diubah menjadi ${status}.`);
  };

  const handleDeleteExpenseClaim = (id: string) => {
    setState((prev) => {
      const target = prev.expenseClaims.find((c) => c.id === id);
      return {
        ...prev,
        expenseClaims: prev.expenseClaims.filter((c) => c.id !== id),
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          'Hapus Klaim',
          target ? `${target.type} — ${target.description}` : id,
        ),
      };
    });
    showToast('Pengajuan klaim dihapus.');
  };

  // Onboarding & Offboarding handlers
  const handleAddLifecyclePlan = (plan: Omit<EmployeeLifecyclePlan, 'id' | 'createdAt'>) => {
    const id = `lc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const createdAt = new Date().toISOString();
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === plan.employeeId);
      return {
        ...prev,
        lifecyclePlans: [{ ...plan, id, createdAt }, ...prev.lifecyclePlans],
        auditLogs: appendAudit(
          prev,
          'Onboarding',
          `Buat Checklist ${plan.type}`,
          emp?.name ?? plan.employeeId,
        ),
      };
    });
    showToast(`Checklist ${plan.type} berhasil dibuat.`);
  };

  const handleUpdateLifecyclePlan = (plan: EmployeeLifecyclePlan) => {
    setState((prev) => ({
      ...prev,
      lifecyclePlans: prev.lifecyclePlans.map((p) => (p.id === plan.id ? plan : p)),
    }));
  };

  const handleDeleteLifecyclePlan = (id: string) => {
    setState((prev) => {
      const target = prev.lifecyclePlans.find((p) => p.id === id);
      const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
      return {
        ...prev,
        lifecyclePlans: prev.lifecyclePlans.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Onboarding',
          'Hapus Checklist',
          `${target?.type ?? ''} — ${emp?.name ?? id}`,
        ),
      };
    });
    showToast('Checklist dihapus.');
  };

  // Documents & SOP handlers
  const handleAddDocument = (doc: Omit<DocumentRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setState((prev) => ({
      ...prev,
      documents: [{ ...doc, id, createdAt: now, updatedAt: now }, ...prev.documents],
      auditLogs: appendAudit(prev, 'Dokumen', 'Tambah Dokumen', `${doc.code} — ${doc.title}`),
    }));
    showToast(`Dokumen "${doc.title}" ditambahkan.`);
  };

  const handleUpdateDocument = (doc: DocumentRecord) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === doc.id ? doc : d)),
      auditLogs: appendAudit(prev, 'Dokumen', 'Perbarui Dokumen', `${doc.code} — ${doc.title}`),
    }));
    showToast(`Dokumen "${doc.title}" diperbarui.`);
  };

  const handleDeleteDocument = (id: string) => {
    setState((prev) => {
      const target = prev.documents.find((d) => d.id === id);
      return {
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
        auditLogs: appendAudit(
          prev,
          'Dokumen',
          'Hapus Dokumen',
          target ? `${target.code} — ${target.title}` : id,
        ),
      };
    });
    showToast('Dokumen dihapus.');
  };

  // Work task / job schedule handlers (tool/material requests route to Admin Gudang instead of blind auto-deduct)
  const getCurrentActorName = (prev?: AppState) =>
    currentUser?.displayName ||
    prev?.employees.find((e) => e.id === accessProfile.employeeId)?.name ||
    accessProfile.role;

  const handleAddWorkTask = (task: Omit<WorkTask, 'id' | 'createdAt'>) => {
    const id = `task-${Date.now()}`;
    const createdAt = new Date().toISOString();
    const hasTools = Boolean(task.toolsMaterials.trim());
    setState((prev) => {
      const nextCatalog = hasTools
        ? prev.toolsMaterialsCatalog
        : syncTaskSerialUnits(
            prev.toolsMaterialsCatalog,
            undefined,
            task.usedSerialNumbers,
            task.customerName?.trim() || task.title,
          );
      const existingReqs = prev.taskToolRequests ?? [];
      const newReq: TaskToolRequest | null = hasTools
        ? {
            id: `ttr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            requestNumber: generateTaskToolRequestNumber(existingReqs, task.date),
            taskId: id,
            taskTitle: task.title,
            taskDate: task.date,
            customerName: task.customerName,
            divisionId: task.divisionId,
            assigneeIds: [...task.assigneeIds],
            requestedBy: getCurrentActorName(prev),
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              task.toolsMaterials,
              prev.toolsMaterialsCatalog,
              task.usedSerialNumbers,
            ),
            note: task.notes,
            createdAt,
          }
        : null;
      const newTask: WorkTask = {
        ...task,
        id,
        createdAt,
        stockDeducted: {},
      };
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        taskToolRequests: newReq ? [newReq, ...existingReqs] : existingReqs,
        workTasks: [...prev.workTasks, newTask],
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          newReq ? 'Tambah Pekerjaan & Permintaan Gudang' : 'Tambah Pekerjaan',
          `${task.title} (${task.date})${newReq ? ` · ${newReq.requestNumber}` : ''}`,
        ),
      };
    });
    showToast(
      hasTools
        ? `Pekerjaan "${task.title}" ditambahkan & permintaan tool/material dikirim ke Admin Gudang.`
        : `Pekerjaan "${task.title}" ditambahkan.`,
    );
    if (hasTools) {
      const taskDivName = state.divisions.find((d) => d.id === task.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseRequest',
        `[${state.company.name}] Permintaan Gudang Baru\n• Tugas: ${task.title}${taskDivName ? `\n• Divisi: ${taskDivName}` : ''}\n• Pelanggan: ${task.customerName || '-'}\n• Tanggal: ${formatDisplayDateID(task.date)}\n• Item: ${task.toolsMaterials}`,
        { divisionId: task.divisionId, divisions: state.divisions },
      );
    }
  };

  // --- Penjualan & Proyek (BoQ, Penawaran, PO Pelanggan, Invoice) ---
  const handleAddBoq = (
    payload: Omit<BoqRecord, 'id' | 'boqNumber' | 'createdAt' | 'createdBy'>,
  ) => {
    const id = `boq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    setState((prev) => {
      const existing = prev.boqRecords ?? [];
      const boqNumber = generateBoqNumber(existing, payload.createdDate);
      const record: BoqRecord = {
        ...payload,
        id,
        boqNumber,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        boqRecords: [record, ...existing],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Tambah BoQ',
          `${boqNumber} — ${record.title} (${record.customerName})`,
        ),
      };
    });
  };

  const handleUpdateBoq = (id: string, patch: Partial<BoqRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.boqRecords ?? [];
      const target = list.find((b) => b.id === id);
      if (!target) return prev;
      return {
        ...prev,
        boqRecords: list.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now } : b)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah BoQ',
          `${target.boqNumber} — ${patch.title ?? target.title}`,
        ),
      };
    });
  };

  const handleDeleteBoq = (id: string) => {
    setState((prev) => {
      const list = prev.boqRecords ?? [];
      const target = list.find((b) => b.id === id);
      if (!target) return prev;
      return {
        ...prev,
        boqRecords: list.filter((b) => b.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus BoQ',
          `${target.boqNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleConvertBoqToQuotation = (boqId: string) => {
    const now = new Date().toISOString();
    const issueDate = now.slice(0, 10);
    setState((prev) => {
      const boqs = prev.boqRecords ?? [];
      const boq = boqs.find((b) => b.id === boqId);
      if (!boq) return prev;
      const existingQuos = prev.quotations ?? [];
      const quotationNumber = generateQuotationNumber(existingQuos, issueDate);
      const quo: QuotationRecord = {
        id: `quo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quotationNumber,
        boqId: boq.id,
        boqNumber: boq.boqNumber,
        title: boq.title,
        customerId: boq.customerId,
        customerName: boq.customerName,
        customerPic: boq.customerPic,
        customerAddress: boq.customerAddress,
        customerPhone: boq.customerPhone,
        customerMapsUrl: boq.customerMapsUrl,
        issueDate,
        validUntil: addDaysISO(issueDate, 14),
        status: 'Draft',
        lines: boq.lines.map((l) => ({ ...l })),
        marginPercent: boq.marginPercent,
        discountAmount: boq.discountAmount,
        ppnPercent: boq.ppnPercent,
        paymentTerms: 'DP 50% saat PO terbit, Pelunasan 50% setelah BAST',
        notes: boq.notes,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        boqRecords: boqs.map((b) =>
          b.id === boq.id ? { ...b, status: 'Dikonversi', updatedAt: now } : b,
        ),
        quotations: [quo, ...existingQuos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Konversi BoQ ke Penawaran',
          `${boq.boqNumber} → ${quotationNumber} (${boq.customerName})`,
        ),
      };
    });
  };

  const handleUpdateQuotation = (id: string, patch: Partial<QuotationRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === id);
      if (!target) return prev;
      return {
        ...prev,
        quotations: list.map((q) => (q.id === id ? { ...q, ...patch, updatedAt: now } : q)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah Penawaran',
          `${target.quotationNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteQuotation = (id: string) => {
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === id);
      if (!target) return prev;
      return {
        ...prev,
        quotations: list.filter((q) => q.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus Penawaran',
          `${target.quotationNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleConvertQuotationToPo = (
    quotationId: string,
    poNumber: string,
    poDate: string,
    targetDate?: string,
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const quos = prev.quotations ?? [];
      const quo = quos.find((q) => q.id === quotationId);
      if (!quo) return prev;
      const existingPos = prev.customerPos ?? [];
      const totals = computeBoqTotals(quo.lines, quo.discountAmount, quo.ppnPercent);
      const internalRef = generateCustomerPoInternalRef(existingPos, poDate);
      const po: CustomerPoRecord = {
        id: `cpo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        poNumber,
        internalRef,
        quotationId: quo.id,
        quotationNumber: quo.quotationNumber,
        boqId: quo.boqId,
        boqNumber: quo.boqNumber,
        title: quo.title,
        customerId: quo.customerId,
        customerName: quo.customerName,
        customerPic: quo.customerPic,
        customerAddress: quo.customerAddress,
        customerPhone: quo.customerPhone,
        customerMapsUrl: quo.customerMapsUrl,
        poDate,
        targetDate,
        status: 'Aktif',
        subtotal: totals.sellSubtotal,
        discountAmount: totals.discountAmount,
        ppnPercent: totals.ppnPercent,
        ppnAmount: totals.ppnAmount,
        grandTotal: totals.grandTotal,
        estimatedCost: totals.costSubtotal,
        paymentTerms: quo.paymentTerms,
        lines: quo.lines.map((l) => ({ ...l })),
        linkedTaskIds: [],
        notes: quo.notes,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        quotations: quos.map((q) =>
          q.id === quo.id ? { ...q, status: 'Deal', updatedAt: now } : q,
        ),
        customerPos: [po, ...existingPos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Catat PO Pelanggan',
          `${poNumber} dari ${quo.quotationNumber} (${quo.customerName})`,
        ),
      };
    });
  };

  const handleAddCustomerPo = (payload: {
    poNumber: string;
    title: string;
    customerId?: string;
    customerName: string;
    customerPic: string;
    customerAddress: string;
    customerPhone?: string;
    customerMapsUrl?: string;
    poDate: string;
    targetDate?: string;
    status: CustomerPoStatus;
    subtotal: number;
    discountAmount: number;
    ppnPercent: number;
    estimatedCost: number;
    paymentTerms: string;
    referenceDocNote?: string;
    attachmentName?: string;
    attachmentDataUrl?: string;
    attachmentType?: string;
    lines: BoqLineItem[];
    notes: string;
  }) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const existingPos = prev.customerPos ?? [];
      const dpp = Math.max(0, payload.subtotal - payload.discountAmount);
      const ppnAmount = Math.round((dpp * payload.ppnPercent) / 100);
      const po: CustomerPoRecord = {
        ...payload,
        id: `cpo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        internalRef: generateCustomerPoInternalRef(existingPos, payload.poDate),
        ppnAmount,
        grandTotal: dpp + ppnAmount,
        linkedTaskIds: [],
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        customerPos: [po, ...existingPos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Tambah PO Pelanggan',
          `${po.poNumber} — ${po.title} (${po.customerName})`,
        ),
      };
    });
  };

  const handleUpdateCustomerPo = (id: string, patch: Partial<CustomerPoRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.customerPos ?? [];
      const target = list.find((p) => p.id === id);
      if (!target) return prev;
      return {
        ...prev,
        customerPos: list.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah PO Pelanggan',
          `${target.poNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteCustomerPo = (id: string) => {
    setState((prev) => {
      const list = prev.customerPos ?? [];
      const target = list.find((p) => p.id === id);
      if (!target) return prev;
      return {
        ...prev,
        customerPos: list.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus PO Pelanggan',
          `${target.poNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleCreateTaskFromPo = (
    poId: string,
    payload: {
      date: string;
      title: string;
      divisionId: string;
      assigneeIds: string[];
      priority: WorkTaskPriority;
      toolsMaterials: string;
      notes: string;
    },
  ) => {
    const now = new Date().toISOString();
    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hasTools = Boolean(payload.toolsMaterials.trim());
    let customerNameForTg = '';
    setState((prev) => {
      const pos = prev.customerPos ?? [];
      const po = pos.find((p) => p.id === poId);
      if (!po) return prev;
      customerNameForTg = po.customerName;
      const existingReqs = prev.taskToolRequests ?? [];
      const newReq: TaskToolRequest | null = hasTools
        ? {
            id: `ttr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            requestNumber: generateTaskToolRequestNumber(existingReqs, payload.date),
            taskId,
            taskTitle: payload.title,
            taskDate: payload.date,
            customerName: po.customerName,
            divisionId: payload.divisionId,
            assigneeIds: [...payload.assigneeIds],
            requestedBy: getCurrentActorName(prev),
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              payload.toolsMaterials,
              prev.toolsMaterialsCatalog,
            ),
            note: payload.notes,
            createdAt: now,
          }
        : null;
      const newTask: WorkTask = {
        id: taskId,
        date: payload.date,
        category: 'Implementasi Proyek',
        title: payload.title,
        description: `Proyek PO Pelanggan ${po.poNumber}: ${po.title}`,
        customerName: po.customerName,
        customerPic: po.customerPic,
        customerAddress: po.customerAddress,
        customerMapsUrl: po.customerMapsUrl,
        customerService: '',
        divisionId: payload.divisionId,
        assigneeIds: [...payload.assigneeIds],
        toolsMaterials: payload.toolsMaterials,
        priority: payload.priority,
        status: 'Belum Mulai',
        notes: payload.notes,
        stockDeducted: {},
        customerPoId: po.id,
        createdAt: now,
      };
      return {
        ...prev,
        workTasks: [...prev.workTasks, newTask],
        taskToolRequests: newReq ? [newReq, ...existingReqs] : existingReqs,
        customerPos: pos.map((p) =>
          p.id === po.id
            ? {
                ...p,
                status: p.status === 'Aktif' ? 'Berjalan' : p.status,
                linkedTaskIds: [...(p.linkedTaskIds ?? []), taskId],
                updatedAt: now,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Turunkan PO ke SPK/Jadwal',
          `${po.poNumber} → ${payload.title}${newReq ? ` · ${newReq.requestNumber}` : ''}`,
        ),
      };
    });
    if (hasTools) {
      const poDivName = state.divisions.find((d) => d.id === payload.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseRequest',
        `[${state.company.name}] Permintaan Gudang Baru (dari PO)\n• Tugas: ${payload.title}${poDivName ? `\n• Divisi: ${poDivName}` : ''}\n• Pelanggan: ${customerNameForTg || '-'}\n• Tanggal: ${formatDisplayDateID(payload.date)}\n• Item: ${payload.toolsMaterials}`,
        { divisionId: payload.divisionId, divisions: state.divisions },
      );
    }
  };

  const handleAddProjectInvoice = (payload: {
    customerPoId: string;
    type: ProjectInvoiceType;
    percentOfContract: number;
    amount: number;
    ppnPercent: number;
    issueDate: string;
    dueDate: string;
    bankInfo: string;
    notes: string;
    status: ProjectInvoiceStatus;
    signerName?: string;
    signatureDataUrl?: string;
    paymentProofName?: string;
    paymentProofDataUrl?: string;
    paymentProofType?: string;
  }) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const po = (prev.customerPos ?? []).find((p) => p.id === payload.customerPoId);
      if (!po) return prev;
      const existing = prev.projectInvoices ?? [];
      const invoiceNumber = generateInvoiceNumber(existing, payload.issueDate);
      const ppnAmount = Math.round((payload.amount * payload.ppnPercent) / 100);
      const inv: ProjectInvoiceRecord = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        invoiceNumber,
        customerPoId: po.id,
        poNumber: po.poNumber,
        title: po.title,
        customerName: po.customerName,
        customerPic: po.customerPic,
        customerAddress: po.customerAddress,
        customerPhone: po.customerPhone,
        type: payload.type,
        percentOfContract: payload.percentOfContract,
        amount: payload.amount,
        ppnPercent: payload.ppnPercent,
        ppnAmount,
        totalAmount: payload.amount + ppnAmount,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paidDate: payload.status === 'Lunas' ? payload.issueDate : undefined,
        status: payload.status,
        bankInfo: payload.bankInfo,
        notes: payload.notes,
        signerName: payload.signerName,
        signatureDataUrl: payload.signatureDataUrl,
        paymentProofName: payload.paymentProofName,
        paymentProofDataUrl: payload.paymentProofDataUrl,
        paymentProofType: payload.paymentProofType,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        projectInvoices: [inv, ...existing],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Buat Invoice Proyek',
          `${invoiceNumber} (${inv.type}) — PO ${po.poNumber}`,
        ),
      };
    });
  };

  const handleUpdateProjectInvoice = (id: string, patch: Partial<ProjectInvoiceRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.projectInvoices ?? [];
      const target = list.find((i) => i.id === id);
      if (!target) return prev;
      return {
        ...prev,
        projectInvoices: list.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: now } : i)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah Invoice Proyek',
          `${target.invoiceNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteProjectInvoice = (id: string) => {
    setState((prev) => {
      const list = prev.projectInvoices ?? [];
      const target = list.find((i) => i.id === id);
      if (!target) return prev;
      return {
        ...prev,
        projectInvoices: list.filter((i) => i.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus Invoice Proyek',
          `${target.invoiceNumber} — ${target.customerName}`,
        ),
      };
    });
  };

  const handleAddWorkTasksBatch = (
    tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>,
  ) => {
    if (tasks.length === 0) return;
    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    setState((prev) => {
      const nextReqs = [...(prev.taskToolRequests ?? [])];
      const actor = getCurrentActorName(prev);
      const created: WorkTask[] = tasks.map((t, i) => {
        const id = `task-${nowMs}-${i}`;
        if (t.toolsMaterials.trim()) {
          nextReqs.unshift({
            id: `ttr-${nowMs}-${i}`,
            requestNumber: generateTaskToolRequestNumber(nextReqs, t.date),
            taskId: id,
            taskTitle: t.title,
            taskDate: t.date,
            customerName: t.customerName,
            divisionId: t.divisionId,
            assigneeIds: [...t.assigneeIds],
            requestedBy: actor,
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              t.toolsMaterials,
              prev.toolsMaterialsCatalog,
              t.usedSerialNumbers,
            ),
            note: t.notes,
            createdAt: nowISO,
          });
        }
        return {
          ...t,
          id,
          createdAt: nowISO,
          stockDeducted: {},
        };
      });
      return {
        ...prev,
        taskToolRequests: nextReqs,
        workTasks: [...prev.workTasks, ...created],
      };
    });
    showToast(`${tasks.length} jadwal rutin berhasil dibuat.`);
  };

  const handleUpdateWorkTask = (task: WorkTask) => {
    setState((prev) => {
      const existing = prev.workTasks.find((t) => t.id === task.id);
      const existingReqs = prev.taskToolRequests ?? [];
      const existingReq = existingReqs.find((r) => r.taskId === task.id);
      const hasTools = Boolean(task.toolsMaterials.trim());
      const nowISO = new Date().toISOString();

      let nextCatalog = prev.toolsMaterialsCatalog;
      let nextMovements = prev.stockMovements;
      let nextDeducted = existing?.stockDeducted ?? {};
      let nextReqs = existingReqs;

      if (existingReq || hasTools) {
        // Restore any legacy auto-deducted stock before switching to warehouse workflow
        if (!existingReq && existing?.stockDeducted && Object.keys(existing.stockDeducted).length > 0) {
          const restored = applyStockDeltaWithMovements(
            nextCatalog,
            existing.stockDeducted,
            {},
            {
              date: nowISO.slice(0, 10),
              taskId: task.id,
              taskTitle: `Alih ke Admin Gudang: ${task.title}`,
              sourceIn: 'Pengembalian (Alih ke Gudang)',
            },
          );
          nextCatalog = restored.catalog;
          if (restored.movements.length > 0) {
            nextMovements = [...restored.movements, ...nextMovements];
          }
          nextDeducted = {};
        }

        if (!existingReq && hasTools) {
          const newReq: TaskToolRequest = {
            id: `ttr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            requestNumber: generateTaskToolRequestNumber(existingReqs, task.date),
            taskId: task.id,
            taskTitle: task.title,
            taskDate: task.date,
            customerName: task.customerName,
            divisionId: task.divisionId,
            assigneeIds: [...task.assigneeIds],
            requestedBy: getCurrentActorName(prev),
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              task.toolsMaterials,
              nextCatalog,
              task.usedSerialNumbers,
            ),
            note: task.notes,
            createdAt: nowISO,
          };
          nextReqs = [newReq, ...existingReqs];
        } else if (existingReq) {
          const isEditable =
            existingReq.status === 'Diminta' || existingReq.status === 'Disiapkan';
          if (isEditable && !hasTools && existingReq.items.every((i) => i.qtyIssued <= 0)) {
            nextReqs = existingReqs.filter((r) => r.id !== existingReq.id);
          } else {
            nextReqs = existingReqs.map((r) => {
              if (r.id !== existingReq.id) return r;
              return {
                ...r,
                taskTitle: task.title,
                taskDate: task.date,
                customerName: task.customerName,
                divisionId: task.divisionId,
                assigneeIds: [...task.assigneeIds],
                items: isEditable
                  ? buildTaskToolRequestLines(
                      task.toolsMaterials,
                      nextCatalog,
                      task.usedSerialNumbers,
                      r.items,
                    )
                  : r.items,
                updatedAt: nowISO,
              };
            });
          }
        }
      } else if (existing?.stockDeducted && Object.keys(existing.stockDeducted).length > 0) {
        const res = applyStockDeltaWithMovements(
          nextCatalog,
          existing.stockDeducted,
          {},
          { date: task.date, taskId: task.id, taskTitle: task.title },
        );
        nextCatalog = res.catalog;
        if (res.movements.length > 0) {
          nextMovements = [...res.movements, ...nextMovements];
        }
        nextDeducted = {};
      }

      if (!existingReq && !hasTools) {
        nextCatalog = syncTaskSerialUnits(
          nextCatalog,
          existing?.usedSerialNumbers,
          task.usedSerialNumbers,
          task.customerName?.trim() || task.title,
        );
      }

      const updated: WorkTask = {
        ...task,
        stockDeducted: nextDeducted,
      };
      const evidenceChanged =
        existing?.signedAt !== task.signedAt ||
        (existing?.evidencePhotos?.length ?? 0) !== (task.evidencePhotos?.length ?? 0);
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: nextMovements,
        taskToolRequests: nextReqs,
        workTasks: prev.workTasks.map((t) => (t.id === task.id ? updated : t)),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          evidenceChanged ? 'Simpan Foto & TTD SPK' : 'Ubah Pekerjaan',
          `${task.title} (${task.date})`,
        ),
      };
    });
    showToast(`Pekerjaan "${task.title}" diperbarui.`);
  };

  const handleUpdateWorkTaskStatus = (taskId: string, status: WorkTaskStatus) => {
    setState((prev) => {
      const target = prev.workTasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const hasWarehouseReq = (prev.taskToolRequests ?? []).some((r) => r.taskId === taskId);
      // Do not auto-deduct/restore stock when request is managed by Admin Gudang
      let nextCatalog = prev.toolsMaterialsCatalog;
      let movements: StockMovement[] = [];
      let nextDeducted = target.stockDeducted;
      if (!hasWarehouseReq && target.stockDeducted && Object.keys(target.stockDeducted).length > 0) {
        const computed = computeDesiredDeductions(
          target.toolsMaterials,
          status,
          prev.toolsMaterialsCatalog,
        );
        const res = applyStockDeltaWithMovements(
          prev.toolsMaterialsCatalog,
          target.stockDeducted,
          computed,
          { date: target.date, taskId: target.id, taskTitle: `${target.title} (${status})` },
        );
        nextCatalog = res.catalog;
        movements = res.movements;
        nextDeducted = computed;
      }
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: movements.length > 0 ? [...movements, ...prev.stockMovements] : prev.stockMovements,
        workTasks: prev.workTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                stockDeducted: nextDeducted,
                updatedAt: new Date().toISOString(),
              }
            : t,
        ),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Ubah Status Pekerjaan',
          `${target.title} → ${status}`,
        ),
      };
    });
    showToast(`Status pekerjaan diubah menjadi ${status}.`);
  };

  const handleDeleteWorkTask = (taskId: string) => {
    setState((prev) => {
      const target = prev.workTasks.find((t) => t.id === taskId);
      const existingReq = (prev.taskToolRequests ?? []).find((r) => r.taskId === taskId);
      let nextCatalog = prev.toolsMaterialsCatalog;
      let movements: StockMovement[] = [];
      if (target && !existingReq) {
        const res = applyStockDeltaWithMovements(
          prev.toolsMaterialsCatalog,
          target.stockDeducted,
          {},
          {
            date: new Date().toISOString().slice(0, 10),
            taskId: target.id,
            taskTitle: `Hapus: ${target.title}`,
            sourceIn: 'Pengembalian (Hapus)',
          },
        );
        nextCatalog = syncTaskSerialUnits(
          res.catalog,
          target.usedSerialNumbers,
          undefined,
          '',
        );
        movements = res.movements;
      }
      const nextReqs = (prev.taskToolRequests ?? []).filter(
        (r) => !(r.taskId === taskId && (r.status === 'Diminta' || r.status === 'Disiapkan')),
      );
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: movements.length > 0 ? [...movements, ...prev.stockMovements] : prev.stockMovements,
        taskToolRequests: nextReqs,
        workTasks: prev.workTasks.filter((t) => t.id !== taskId),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Hapus Pekerjaan',
          target ? `${target.title} (${target.date})` : taskId,
        ),
      };
    });
    showToast('Pekerjaan dihapus.');
  };

  const handleImportWorkTasks = (
    tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    setState((prev) => {
      let runningCatalog = prev.toolsMaterialsCatalog;
      const newMovements: StockMovement[] = [];
      const nextReqs = mode === 'replace'
        ? (prev.taskToolRequests ?? []).filter(
            (r) => r.status !== 'Diminta' && r.status !== 'Disiapkan',
          )
        : [...(prev.taskToolRequests ?? [])];
      const actor = getCurrentActorName(prev);

      if (mode === 'replace') {
        for (const oldTask of prev.workTasks) {
          if (oldTask.stockDeducted && Object.keys(oldTask.stockDeducted).length > 0) {
            const res = applyStockDeltaWithMovements(
              runningCatalog,
              oldTask.stockDeducted,
              {},
              {
                date: nowISO.slice(0, 10),
                taskId: oldTask.id,
                taskTitle: `Ganti jadwal: ${oldTask.title}`,
                sourceIn: 'Pengembalian (Replace)',
              },
            );
            runningCatalog = res.catalog;
            if (res.movements.length > 0) newMovements.push(...res.movements);
          }
        }
      }

      const created: WorkTask[] = tasks.map((t, i) => {
        const id = `task-${nowMs}-${i}`;
        if (t.toolsMaterials.trim()) {
          nextReqs.unshift({
            id: `ttr-${nowMs}-${i}`,
            requestNumber: generateTaskToolRequestNumber(nextReqs, t.date),
            taskId: id,
            taskTitle: t.title,
            taskDate: t.date,
            customerName: t.customerName,
            divisionId: t.divisionId,
            assigneeIds: [...t.assigneeIds],
            requestedBy: actor,
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              t.toolsMaterials,
              runningCatalog,
              t.usedSerialNumbers,
            ),
            note: t.notes,
            createdAt: nowISO,
          });
        }
        return {
          ...t,
          id,
          createdAt: nowISO,
          stockDeducted: {},
        };
      });

      return {
        ...prev,
        toolsMaterialsCatalog: runningCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        taskToolRequests: nextReqs,
        workTasks: mode === 'replace' ? created : [...prev.workTasks, ...created],
      };
    });
    showToast(
      mode === 'replace'
        ? `${tasks.length} pekerjaan diimpor (mengganti data sebelumnya).`
        : `${tasks.length} pekerjaan berhasil diimpor dari Excel.`,
    );
  };

  // Admin Gudang handlers for WorkTask tool/material requests
  const handleSendTaskToolRequest = (task: WorkTask) => {
    if (!task.toolsMaterials.trim()) return;
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const existingReqs = prev.taskToolRequests ?? [];
      if (existingReqs.some((r) => r.taskId === task.id)) return prev;
      let nextCatalog = prev.toolsMaterialsCatalog;
      let nextMovements = prev.stockMovements;
      if (task.stockDeducted && Object.keys(task.stockDeducted).length > 0) {
        const res = applyStockDeltaWithMovements(
          nextCatalog,
          task.stockDeducted,
          {},
          {
            date: nowISO.slice(0, 10),
            taskId: task.id,
            taskTitle: `Alih ke Admin Gudang: ${task.title}`,
            sourceIn: 'Pengembalian (Alih ke Gudang)',
          },
        );
        nextCatalog = res.catalog;
        if (res.movements.length > 0) {
          nextMovements = [...res.movements, ...nextMovements];
        }
      }
      const newReq: TaskToolRequest = {
        id: `ttr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        requestNumber: generateTaskToolRequestNumber(existingReqs, task.date),
        taskId: task.id,
        taskTitle: task.title,
        taskDate: task.date,
        customerName: task.customerName,
        divisionId: task.divisionId,
        assigneeIds: [...task.assigneeIds],
        requestedBy: getCurrentActorName(prev),
        status: 'Diminta',
        items: buildTaskToolRequestLines(
          task.toolsMaterials,
          nextCatalog,
          task.usedSerialNumbers,
        ),
        note: task.notes,
        createdAt: nowISO,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: nextMovements,
        workTasks: prev.workTasks.map((t) =>
          t.id === task.id ? { ...t, stockDeducted: {} } : t,
        ),
        taskToolRequests: [newReq, ...existingReqs],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Kirim Permintaan Gudang',
          `${newReq.requestNumber} · ${task.title}`,
        ),
      };
    });
    showToast(`Permintaan tool/material "${task.title}" masuk ke antrian Admin Gudang.`);
    const reqDivName = state.divisions.find((d) => d.id === task.divisionId)?.name;
    notifyTelegramEvent(
      state.telegramSettings,
      'warehouseRequest',
      `[${state.company.name}] Permintaan Gudang Baru\n• Tugas: ${task.title}${reqDivName ? `\n• Divisi: ${reqDivName}` : ''}\n• Pelanggan: ${task.customerName || '-'}\n• Tanggal: ${formatDisplayDateID(task.date)}\n• Item: ${task.toolsMaterials}`,
      { divisionId: task.divisionId, divisions: state.divisions },
    );
  };

  const handleSyncAllLegacyTaskRequests = () => {
    const nowISO = new Date().toISOString();
    let addedCount = 0;
    setState((prev) => {
      const existingReqs = [...(prev.taskToolRequests ?? [])];
      const existingTaskIds = new Set(existingReqs.map((r) => r.taskId));
      const actor = getCurrentActorName(prev);
      let nextCatalog = prev.toolsMaterialsCatalog;
      let nextMovements = prev.stockMovements;
      const clearedTaskIds = new Set<string>();

      for (const task of prev.workTasks) {
        if (!task.toolsMaterials.trim() || existingTaskIds.has(task.id)) continue;
        addedCount += 1;
        if (task.stockDeducted && Object.keys(task.stockDeducted).length > 0) {
          const res = applyStockDeltaWithMovements(
            nextCatalog,
            task.stockDeducted,
            {},
            {
              date: nowISO.slice(0, 10),
              taskId: task.id,
              taskTitle: `Alih ke Admin Gudang: ${task.title}`,
              sourceIn: 'Pengembalian (Alih ke Gudang)',
            },
          );
          nextCatalog = res.catalog;
          if (res.movements.length > 0) {
            nextMovements = [...res.movements, ...nextMovements];
          }
          clearedTaskIds.add(task.id);
        }
        existingReqs.unshift({
          id: `ttr-${Date.now()}-${addedCount}-${Math.random().toString(36).slice(2, 6)}`,
          requestNumber: generateTaskToolRequestNumber(existingReqs, task.date),
          taskId: task.id,
          taskTitle: task.title,
          taskDate: task.date,
          customerName: task.customerName,
          divisionId: task.divisionId,
          assigneeIds: [...task.assigneeIds],
          requestedBy: actor,
          status: 'Diminta',
          items: buildTaskToolRequestLines(
            task.toolsMaterials,
            nextCatalog,
            task.usedSerialNumbers,
          ),
          note: task.notes,
          createdAt: nowISO,
        });
      }
      if (addedCount === 0) return prev;
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: nextMovements,
        workTasks:
          clearedTaskIds.size > 0
            ? prev.workTasks.map((t) =>
                clearedTaskIds.has(t.id) ? { ...t, stockDeducted: {} } : t,
              )
            : prev.workTasks,
        taskToolRequests: existingReqs,
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Tarik Permintaan Gudang Lama',
          `${addedCount} jadwal pekerjaan ditarik ke antrian Admin Gudang`,
        ),
      };
    });
    if (addedCount > 0) {
      showToast(`${addedCount} permintaan tool/material lama berhasil masuk ke antrian Gudang.`);
    }
  };

  const handleMarkToolRequestPrepared = (requestId: string) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = (prev.taskToolRequests ?? []).find((r) => r.id === requestId);
      if (!target) return prev;
      return {
        ...prev,
        taskToolRequests: (prev.taskToolRequests ?? []).map((r) =>
          r.id === requestId ? { ...r, status: 'Disiapkan', updatedAt: nowISO } : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Siapkan Permintaan Gudang',
          `${target.requestNumber} · ${target.taskTitle}`,
        ),
      };
    });
    showToast('Status permintaan diubah menjadi Disiapkan.');
  };

  const handleIssueTaskToolRequest = (payload: {
    requestId: string;
    issuedDate: string;
    receivedByName: string;
    note: string;
    adminSignatureDataUrl?: string;
    receiverSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: IssueLinePayload[];
  }) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const req = (prev.taskToolRequests ?? []).find((r) => r.id === payload.requestId);
      if (!req) return prev;
      const actor = getCurrentActorName(prev);
      const linePayloadMap = new Map<string, IssueLinePayload>();
      payload.lines.forEach((l) => linePayloadMap.set(l.lineId, l));

      let nextCatalog = [...prev.toolsMaterialsCatalog];
      const newMovements: StockMovement[] = [];
      let seq = 0;

      const updatedItems = req.items.map((item) => {
        const pl = linePayloadMap.get(item.id);
        if (!pl) return item;
        const resolvedItemId = pl.itemId || undefined;
        const catIdx = resolvedItemId
          ? nextCatalog.findIndex((c) => c.id === resolvedItemId)
          : -1;
        const catItem = catIdx >= 0 ? nextCatalog[catIdx] : undefined;
        const qtyNow = Math.max(0, Math.round(pl.qtyIssuedNow * 100) / 100);
        const nextSerials =
          pl.serialNumbers.length > 0 ? pl.serialNumbers : item.serialNumbers;
        const snSet = new Set(pl.serialNumbers.map((s) => s.trim().toUpperCase()));

        if (catItem && qtyNow > 0) {
          const nextStock = Math.max(0, Math.round((catItem.stock - qtyNow) * 100) / 100);
          const actualOut = Math.round((nextStock - catItem.stock) * 100) / 100;
          const nextUnits =
            snSet.size > 0 && catItem.serialUnits
              ? catItem.serialUnits.map((u) =>
                  snSet.has(u.serialNumber.trim().toUpperCase())
                    ? {
                        ...u,
                        status:
                          pl.returnType === 'kembali'
                            ? ('Dipinjam' as const)
                            : ('Terpakai' as const),
                        location: `${payload.receivedByName} · ${req.taskTitle}`,
                      }
                    : u,
                )
              : catItem.serialUnits;
          nextCatalog[catIdx] = {
            ...catItem,
            stock: nextStock,
            serialUnits: nextUnits,
          };
          if (actualOut !== 0) {
            seq += 1;
            const snNote =
              pl.serialNumbers.length > 0 ? ` · SN: ${pl.serialNumbers.join(', ')}` : '';
            newMovements.push({
              id: `mov-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
              itemId: catItem.id,
              itemName: catItem.name,
              itemCode: catItem.code,
              unit: catItem.unit,
              date: payload.issuedDate || nowISO.slice(0, 10),
              timestamp: nowISO,
              type: 'out',
              qtyChange: actualOut,
              stockAfter: nextStock,
              source: 'Barang Keluar Jadwal',
              note: `${req.requestNumber} · ${req.taskTitle} · Penerima: ${payload.receivedByName}${snNote}`,
              taskId: req.taskId,
            });
          }
        }

        return {
          ...item,
          itemId: catItem?.id ?? resolvedItemId,
          itemCode: catItem?.code ?? item.itemCode,
          itemName: catItem?.name ?? item.itemName,
          itemType: catItem?.type ?? item.itemType,
          unit: catItem?.unit ?? item.unit,
          returnType: pl.returnType,
          qtyIssued: Math.round((item.qtyIssued + qtyNow) * 100) / 100,
          serialNumbers: nextSerials,
          conditionNote: pl.conditionNote || item.conditionNote,
        };
      });

      const updatedReq: TaskToolRequest = {
        ...req,
        status: 'Keluar',
        items: updatedItems,
        issuedAt: nowISO,
        issuedDate: payload.issuedDate || nowISO.slice(0, 10),
        issuedBy: actor,
        receivedByName: payload.receivedByName,
        issueAdminSignatureDataUrl: payload.adminSignatureDataUrl ?? req.issueAdminSignatureDataUrl,
        issueReceiverSignatureDataUrl: payload.receiverSignatureDataUrl ?? req.issueReceiverSignatureDataUrl,
        issuePhotos: payload.photos ?? req.issuePhotos,
        note: payload.note || req.note,
        updatedAt: nowISO,
      };

      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        taskToolRequests: (prev.taskToolRequests ?? []).map((r) =>
          r.id === req.id ? updatedReq : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Barang Keluar Gudang',
          `${req.requestNumber} · ${req.taskTitle} → ${payload.receivedByName} (${newMovements.length} mutasi keluar)`,
        ),
      };
    });
    showToast('Barang keluar dicatat & stok gudang otomatis diperbarui.');
    const reqInfo = (state.taskToolRequests ?? []).find((r) => r.id === payload.requestId);
    if (reqInfo) {
      const reqDivName = state.divisions.find((d) => d.id === reqInfo.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseIssueReturn',
        `[${state.company.name}] Barang Keluar Gudang\n• No: ${reqInfo.requestNumber}\n• Tugas: ${reqInfo.taskTitle}${reqDivName ? `\n• Divisi: ${reqDivName}` : ''}\n• Penerima: ${payload.receivedByName}\n• Tanggal: ${formatDisplayDateID(payload.issuedDate)}`,
        { divisionId: reqInfo.divisionId, divisions: state.divisions },
      );
    }
  };

  const handleReturnTaskToolRequest = (payload: {
    requestId: string;
    returnedDate: string;
    note: string;
    markComplete: boolean;
    adminSignatureDataUrl?: string;
    techSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: ReturnLinePayload[];
  }) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const req = (prev.taskToolRequests ?? []).find((r) => r.id === payload.requestId);
      if (!req) return prev;
      const actor = getCurrentActorName(prev);
      const linePayloadMap = new Map<string, ReturnLinePayload>();
      payload.lines.forEach((l) => linePayloadMap.set(l.lineId, l));

      let nextCatalog = [...prev.toolsMaterialsCatalog];
      const newMovements: StockMovement[] = [];
      let seq = 0;

      const updatedItems = req.items.map((item) => {
        const pl = linePayloadMap.get(item.id);
        if (!pl) return item;
        const maxReturnable = Math.max(
          0,
          Math.round((item.qtyIssued - item.qtyReturned) * 100) / 100,
        );
        const qtyBack = Math.min(
          maxReturnable,
          Math.max(0, Math.round(pl.qtyReturnedNow * 100) / 100),
        );
        const nextReturned = Math.round((item.qtyReturned + qtyBack) * 100) / 100;
        const condLower = pl.conditionNote.toLowerCase();
        const returnedUnitStatus = condLower.includes('rusak')
          ? ('Rusak' as const)
          : condLower.includes('servis') || condLower.includes('service')
            ? ('Servis' as const)
            : ('Tersedia' as const);

        const catIdx = item.itemId
          ? nextCatalog.findIndex((c) => c.id === item.itemId)
          : -1;
        const catItem = catIdx >= 0 ? nextCatalog[catIdx] : undefined;

        if (catItem && qtyBack > 0) {
          const nextStock = Math.round((catItem.stock + qtyBack) * 100) / 100;
          const snSet = new Set(
            (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
          );
          const nextUnits =
            snSet.size > 0 && catItem.serialUnits && item.returnType === 'kembali'
              ? catItem.serialUnits.map((u) =>
                  snSet.has(u.serialNumber.trim().toUpperCase())
                    ? {
                        ...u,
                        status: returnedUnitStatus,
                        location: returnedUnitStatus === 'Tersedia' ? undefined : u.location,
                      }
                    : u,
                )
              : catItem.serialUnits;
          nextCatalog[catIdx] = {
            ...catItem,
            stock: nextStock,
            serialUnits: nextUnits,
          };
          seq += 1;
          const snNote =
            item.serialNumbers && item.serialNumbers.length > 0
              ? ` · SN: ${item.serialNumbers.join(', ')}`
              : '';
          newMovements.push({
            id: `mov-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: catItem.id,
            itemName: catItem.name,
            itemCode: catItem.code,
            unit: catItem.unit,
            date: payload.returnedDate || nowISO.slice(0, 10),
            timestamp: nowISO,
            type: 'in',
            qtyChange: qtyBack,
            stockAfter: nextStock,
            source: 'Pengembalian Jadwal',
            note: `${req.requestNumber} · ${req.taskTitle}${pl.conditionNote ? ` (${pl.conditionNote})` : ''}${snNote}`,
            taskId: req.taskId,
          });
        }

        return {
          ...item,
          qtyReturned: nextReturned,
          conditionNote: pl.conditionNote || item.conditionNote,
        };
      });

      const allReturnablesBack = updatedItems.every(
        (it) => it.returnType !== 'kembali' || it.qtyReturned >= it.qtyIssued,
      );
      const nextStatus: TaskToolRequest['status'] =
        payload.markComplete && allReturnablesBack
          ? 'Selesai'
          : 'Sebagian Kembali';

      const updatedReq: TaskToolRequest = {
        ...req,
        status: nextStatus,
        items: updatedItems,
        returnedAt: nowISO,
        returnedDate: payload.returnedDate || nowISO.slice(0, 10),
        returnedBy: actor,
        returnAdminSignatureDataUrl: payload.adminSignatureDataUrl ?? req.returnAdminSignatureDataUrl,
        returnTechSignatureDataUrl: payload.techSignatureDataUrl ?? req.returnTechSignatureDataUrl,
        returnPhotos: payload.photos ?? req.returnPhotos,
        returnRequestedAt: undefined,
        returnRequestedBy: undefined,
        returnRequestNote: undefined,
        returnRequestItems: undefined,
        note: payload.note ? `${req.note ? `${req.note} | ` : ''}${payload.note}` : req.note,
        updatedAt: nowISO,
      };

      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        taskToolRequests: (prev.taskToolRequests ?? []).map((r) =>
          r.id === req.id ? updatedReq : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Barang Kembali Gudang',
          `${req.requestNumber} · ${req.taskTitle} → ${nextStatus} (${newMovements.length} mutasi masuk)`,
        ),
      };
    });
    showToast('Pengembalian barang dicatat & stok gudang diperbarui.');
    const reqInfo = (state.taskToolRequests ?? []).find((r) => r.id === payload.requestId);
    if (reqInfo) {
      const reqDivName = state.divisions.find((d) => d.id === reqInfo.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseIssueReturn',
        `[${state.company.name}] Barang Kembali ke Gudang\n• No: ${reqInfo.requestNumber}\n• Tugas: ${reqInfo.taskTitle}${reqDivName ? `\n• Divisi: ${reqDivName}` : ''}\n• Tanggal: ${formatDisplayDateID(payload.returnedDate)}\n• Status: ${payload.markComplete ? 'Selesai / Dicek' : 'Sebagian Kembali'}`,
        { divisionId: reqInfo.divisionId, divisions: state.divisions },
      );
    }
  };

  const handleTechnicianRequestToolReturn = (
    requestId: string,
    note: string,
    partialItems?: TaskToolReturnRequestItem[],
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const req = (prev.taskToolRequests ?? []).find((r) => r.id === requestId);
      if (!req) return prev;
      const actor = getCurrentActorName(prev);
      const updatedReq: TaskToolRequest = {
        ...req,
        returnRequestedAt: nowISO,
        returnRequestedBy: actor,
        returnRequestNote: note,
        returnRequestItems: partialItems,
        updatedAt: nowISO,
      };
      return {
        ...prev,
        taskToolRequests: (prev.taskToolRequests ?? []).map((r) =>
          r.id === req.id ? updatedReq : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Pengajuan Kembali Teknisi',
          `${req.requestNumber} · ${req.taskTitle} oleh ${actor}${note ? ` (${note})` : ''}`,
        ),
      };
    });
    showToast('Pengajuan pengembalian terkirim ke Admin Gudang.');
    const reqInfo = (state.taskToolRequests ?? []).find((r) => r.id === requestId);
    if (reqInfo) {
      const reqDivName = state.divisions.find((d) => d.id === reqInfo.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseReturnRequest',
        `[${state.company.name}] Teknisi Ajukan Pengembalian Gudang\n• No: ${reqInfo.requestNumber}\n• Tugas: ${reqInfo.taskTitle}${reqDivName ? `\n• Divisi: ${reqDivName}` : ''}${note ? `\n• Catatan: ${note}` : ''}`,
        { divisionId: reqInfo.divisionId, divisions: state.divisions },
      );
    }
  };

  const handleDeleteTaskToolRequest = (requestId: string) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const req = (prev.taskToolRequests ?? []).find((r) => r.id === requestId);
      if (!req) return prev;
      let nextCatalog = [...prev.toolsMaterialsCatalog];
      const newMovements: StockMovement[] = [];
      let seq = 0;

      for (const item of req.items) {
        const unreturned = Math.max(
          0,
          Math.round((item.qtyIssued - item.qtyReturned) * 100) / 100,
        );
        if (!item.itemId || unreturned <= 0) continue;
        const catIdx = nextCatalog.findIndex((c) => c.id === item.itemId);
        if (catIdx < 0) continue;
        const catItem = nextCatalog[catIdx];
        const nextStock = Math.round((catItem.stock + unreturned) * 100) / 100;
        const snSet = new Set(
          (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
        );
        const nextUnits =
          snSet.size > 0 && catItem.serialUnits
            ? catItem.serialUnits.map((u) =>
                snSet.has(u.serialNumber.trim().toUpperCase()) &&
                (u.status === 'Dipinjam' || u.status === 'Terpakai')
                  ? { ...u, status: 'Tersedia' as const, location: undefined }
                  : u,
              )
            : catItem.serialUnits;
        nextCatalog[catIdx] = {
          ...catItem,
          stock: nextStock,
          serialUnits: nextUnits,
        };
        seq += 1;
        newMovements.push({
          id: `mov-${Date.now()}-${seq}-delreq`,
          itemId: catItem.id,
          itemName: catItem.name,
          itemCode: catItem.code,
          unit: catItem.unit,
          date: nowISO.slice(0, 10),
          timestamp: nowISO,
          type: 'in',
          qtyChange: unreturned,
          stockAfter: nextStock,
          source: 'Pembatalan Permintaan Gudang',
          note: `Hapus ${req.requestNumber} · ${req.taskTitle}`,
          taskId: req.taskId,
        });
      }

      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        taskToolRequests: (prev.taskToolRequests ?? []).filter((r) => r.id !== requestId),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Hapus Permintaan Gudang',
          `${req.requestNumber} · ${req.taskTitle}`,
        ),
      };
    });
    showToast('Permintaan gudang dihapus.');
  };

  const handleAddCustomer = (item: Omit<CustomerItem, 'id'>) => {
    const newItem: CustomerItem = {
      ...item,
      id: `cust-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      customersCatalog: [...prev.customersCatalog, newItem],
    }));
    showToast(`Pelanggan "${item.name}" ditambahkan ke master data.`);
  };

  const handleUpdateCustomerCatalog = (
    item: CustomerItem,
    originalNormalizedName: string,
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      customersCatalog: prev.customersCatalog.map((c) =>
        c.id === item.id ? item : c,
      ),
      workTasks: prev.workTasks.map((t) => {
        if (t.customerName.trim().toLowerCase() !== originalNormalizedName) return t;
        return {
          ...t,
          customerName: item.name,
          customerPic: item.pic,
          customerAddress: item.address,
          customerService: item.service,
          customerMapsUrl: item.mapsUrl !== undefined ? item.mapsUrl : t.customerMapsUrl,
          updatedAt: nowISO,
        };
      }),
    }));
    showToast(`Data pelanggan "${item.name}" diperbarui.`);
  };

  const handleDeleteCustomer = (customerId: string) => {
    setState((prev) => ({
      ...prev,
      customersCatalog: prev.customersCatalog.filter((c) => c.id !== customerId),
    }));
    showToast('Pelanggan dihapus dari master data.');
  };

  const handleUpdateCustomerAcrossTasks = (
    originalNormalizedName: string,
    next: {
      customerName: string;
      customerPic: string;
      customerAddress: string;
      customerService: string;
      profile?: Omit<CustomerItem, 'id' | 'name' | 'pic' | 'address' | 'service'>;
    },
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const existsInCatalog = prev.customersCatalog.some(
        (c) =>
          c.name.trim().toLowerCase() === originalNormalizedName ||
          c.name.trim().toLowerCase() === next.customerName.trim().toLowerCase(),
      );
      const nextCatalog = existsInCatalog
        ? prev.customersCatalog.map((c) => {
            if (c.name.trim().toLowerCase() !== originalNormalizedName) return c;
            return {
              ...c,
              ...(next.profile ?? {}),
              name: next.customerName,
              pic: next.customerPic,
              address: next.customerAddress,
              service: next.customerService,
            };
          })
        : [
            ...prev.customersCatalog,
            {
              id: `cust-${Date.now()}`,
              ...(next.profile ?? {}),
              name: next.customerName,
              pic: next.customerPic,
              address: next.customerAddress,
              service: next.customerService,
            },
          ];

      return {
        ...prev,
        customersCatalog: nextCatalog,
        workTasks: prev.workTasks.map((t) => {
          if (t.customerName.trim().toLowerCase() !== originalNormalizedName) return t;
          return {
            ...t,
            customerName: next.customerName,
            customerPic: next.customerPic,
            customerAddress: next.customerAddress,
            customerService: next.customerService,
            customerMapsUrl:
              next.profile?.mapsUrl !== undefined ? next.profile.mapsUrl : t.customerMapsUrl,
            updatedAt: nowISO,
          };
        }),
      };
    });
    showToast(`Data pelanggan "${next.customerName}" diperbarui di seluruh pekerjaan terkait.`);
  };

  // Master Data Tool & Material handlers (with Kartu Stok movement logging)
  const handleAddToolMaterial = (item: Omit<ToolMaterialItem, 'id'>) => {
    const nowISO = new Date().toISOString();
    const newItem: ToolMaterialItem = {
      ...item,
      id: `tm-${Date.now()}`,
    };
    const initMovements: StockMovement[] =
      item.stock > 0
        ? [
            {
              id: `mov-${Date.now()}-init`,
              itemId: newItem.id,
              itemName: newItem.name,
              itemCode: newItem.code,
              unit: newItem.unit,
              date: nowISO.slice(0, 10),
              timestamp: nowISO,
              type: 'in',
              qtyChange: newItem.stock,
              stockAfter: newItem.stock,
              source: 'Stok Awal',
              note: 'Input master data baru',
            },
          ]
        : [];
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog: [...prev.toolsMaterialsCatalog, newItem],
      stockMovements: [...initMovements, ...prev.stockMovements],
    }));
    showToast(`${item.type} "${item.name}" ditambahkan ke master data.`);
    return newItem;
  };

  const handleAddInventoryFromPr = (
    item: Omit<ToolMaterialItem, 'id'>,
  ): ToolMaterialItem | null => {
    if (!canDo('tool', 'create') && !canDo('pengajuan_pembelian', 'create')) {
      showToast('Akses ditolak: Anda tidak memiliki izin menambah item ke Inventory.');
      return null;
    }
    const created = handleAddToolMaterial(item);
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(
        prev,
        'Stok & Alat',
        'Tambah Item Inventory dari PR',
        `${created.code} · ${created.name} (${created.type})`,
      ),
    }));
    return created;
  };

  const handleUpdateToolMaterial = (item: ToolMaterialItem) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const existing = prev.toolsMaterialsCatalog.find((t) => t.id === item.id);
      const diff = existing
        ? Math.round((item.stock - existing.stock) * 100) / 100
        : 0;
      const movs: StockMovement[] =
        diff !== 0
          ? [
              {
                id: `mov-${Date.now()}-edit`,
                itemId: item.id,
                itemName: item.name,
                itemCode: item.code,
                unit: item.unit,
                date: nowISO.slice(0, 10),
                timestamp: nowISO,
                type: 'adjust',
                qtyChange: diff,
                stockAfter: item.stock,
                source: 'Edit Master Data',
                note: `Perubahan manual dari ${existing?.stock ?? 0} ke ${item.stock}`,
              },
            ]
          : [];
      return {
        ...prev,
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((t) =>
          t.id === item.id ? item : t,
        ),
        stockMovements: [...movs, ...prev.stockMovements],
      };
    });
    showToast(`${item.type} "${item.name}" diperbarui.`);
  };

  const handleAdjustToolStock = (
    itemId: string,
    delta: number,
    date: string,
    source: string,
    note: string,
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.toolsMaterialsCatalog.find((t) => t.id === itemId);
      if (!target) return prev;
      const nextStock = Math.max(0, Math.round((target.stock + delta) * 100) / 100);
      const actualChange = Math.round((nextStock - target.stock) * 100) / 100;
      if (actualChange === 0) return prev;
      const mov: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: target.id,
        itemName: target.name,
        itemCode: target.code,
        unit: target.unit,
        date: date || nowISO.slice(0, 10),
        timestamp: nowISO,
        type: actualChange > 0 ? 'in' : 'out',
        qtyChange: actualChange,
        stockAfter: nextStock,
        source: source || (actualChange > 0 ? 'Restock' : 'Penyesuaian'),
        note,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((t) =>
          t.id === itemId ? { ...t, stock: nextStock } : t,
        ),
        stockMovements: [mov, ...prev.stockMovements],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Mutasi Stok',
          `${target.name} ${actualChange > 0 ? '+' : ''}${actualChange} ${target.unit} (sisa ${nextStock})`,
        ),
      };
    });
    showToast('Mutasi stok berhasil dicatat.');
  };

  const handleDeleteToolMaterial = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog: prev.toolsMaterialsCatalog.filter((t) => t.id !== itemId),
    }));
    showToast('Item master data dihapus.');
  };

  const handleImportTools = (
    items: Array<Omit<ToolMaterialItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const created: ToolMaterialItem[] = items.map((item, i) => ({
      ...item,
      id: `tm-${nowMs}-${i}`,
    }));
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog:
        mode === 'replace' ? created : [...prev.toolsMaterialsCatalog, ...created],
    }));
    showToast(
      mode === 'replace'
        ? `${created.length} tool/material diimpor (mengganti data sebelumnya).`
        : `${created.length} tool/material berhasil diimpor dari Excel.`,
    );
  };

  const handleImportCustomers = (
    items: Array<Omit<CustomerItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const created: CustomerItem[] = items.map((item, i) => ({
      ...item,
      id: `cust-${nowMs}-${i}`,
    }));
    setState((prev) => ({
      ...prev,
      customersCatalog:
        mode === 'replace' ? created : [...prev.customersCatalog, ...created],
    }));
    showToast(
      mode === 'replace'
        ? `${created.length} pelanggan diimpor (mengganti master sebelumnya).`
        : `${created.length} pelanggan berhasil diimpor dari Excel.`,
    );
  };

  // Tool loan handlers (automatically deducts/restores stock & logs StockMovement)
  const handleBorrowTool = (loan: Omit<ToolLoan, 'id' | 'status' | 'createdAt'>) => {
    const nowISO = new Date().toISOString();
    const newLoan: ToolLoan = {
      ...loan,
      id: `loan-${Date.now()}`,
      status: 'Dipinjam',
      createdAt: nowISO,
    };
    setState((prev) => {
      const target = prev.toolsMaterialsCatalog.find((t) => t.id === loan.itemId);
      if (!target) return prev;
      const nextStock = Math.max(0, Math.round((target.stock - loan.qty) * 100) / 100);
      const loanSnSet = new Set((loan.serialNumbers ?? []).map((s) => s.trim().toUpperCase()));
      const loanSnNote =
        loan.serialNumbers && loan.serialNumbers.length > 0
          ? ` · SN: ${loan.serialNumbers.join(', ')}`
          : '';
      const mov: StockMovement = {
        id: `mov-${Date.now()}-loan`,
        itemId: target.id,
        itemName: target.name,
        itemCode: target.code,
        unit: target.unit,
        date: loan.borrowDate || nowISO.slice(0, 10),
        timestamp: nowISO,
        type: 'out',
        qtyChange: -Math.min(loan.qty, target.stock),
        stockAfter: nextStock,
        source: 'Peminjaman Alat',
        note: `Dipinjam ${loan.borrowerName}${loan.taskTitle ? ` — ${loan.taskTitle}` : ''}${loanSnNote}`,
        taskId: loan.taskId,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((t) => {
          if (t.id !== loan.itemId) return t;
          const nextUnits =
            loanSnSet.size > 0 && t.serialUnits
              ? t.serialUnits.map((u) =>
                  loanSnSet.has(u.serialNumber.trim().toUpperCase())
                    ? {
                        ...u,
                        status: 'Dipinjam' as const,
                        location: `Dipinjam: ${loan.borrowerName}`,
                      }
                    : u,
                )
              : t.serialUnits;
          return { ...t, stock: nextStock, serialUnits: nextUnits };
        }),
        stockMovements: [mov, ...prev.stockMovements],
        toolLoans: [newLoan, ...prev.toolLoans],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Pinjam Alat',
          `${loan.itemName} (${loan.qty}) oleh ${loan.borrowerName}${loanSnNote}`,
        ),
      };
    });
    showToast(`Peminjaman ${loan.itemName} oleh ${loan.borrowerName} dicatat.`);
  };

  const handleReturnTool = (loanId: string, returnDate: string, conditionNote: string) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const loan = prev.toolLoans.find((l) => l.id === loanId);
      if (!loan || loan.status === 'Dikembalikan') return prev;
      const target = prev.toolsMaterialsCatalog.find((t) => t.id === loan.itemId);
      const loanSnSet = new Set((loan.serialNumbers ?? []).map((s) => s.trim().toUpperCase()));
      const condLower = conditionNote.toLowerCase();
      const returnedUnitStatus = condLower.includes('rusak')
        ? ('Rusak' as const)
        : condLower.includes('servis') || condLower.includes('service')
          ? ('Servis' as const)
          : ('Tersedia' as const);
      const loanSnNote =
        loan.serialNumbers && loan.serialNumbers.length > 0
          ? ` · SN: ${loan.serialNumbers.join(', ')}`
          : '';
      const nextCatalog = target
        ? prev.toolsMaterialsCatalog.map((t) => {
            if (t.id !== loan.itemId) return t;
            const nextUnits =
              loanSnSet.size > 0 && t.serialUnits
                ? t.serialUnits.map((u) =>
                    loanSnSet.has(u.serialNumber.trim().toUpperCase())
                      ? {
                          ...u,
                          status: returnedUnitStatus,
                          location: returnedUnitStatus === 'Tersedia' ? undefined : u.location,
                        }
                      : u,
                  )
                : t.serialUnits;
            return {
              ...t,
              stock: Math.round((t.stock + loan.qty) * 100) / 100,
              serialUnits: nextUnits,
            };
          })
        : prev.toolsMaterialsCatalog;
      const movs: StockMovement[] = target
        ? [
            {
              id: `mov-${Date.now()}-ret`,
              itemId: target.id,
              itemName: target.name,
              itemCode: target.code,
              unit: target.unit,
              date: returnDate || nowISO.slice(0, 10),
              timestamp: nowISO,
              type: 'in',
              qtyChange: loan.qty,
              stockAfter: Math.round((target.stock + loan.qty) * 100) / 100,
              source: 'Pengembalian Alat',
              note: `Dikembalikan ${loan.borrowerName}${conditionNote ? ` (${conditionNote})` : ''}${loanSnNote}`,
              taskId: loan.taskId,
            },
          ]
        : [];
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...movs, ...prev.stockMovements],
        toolLoans: prev.toolLoans.map((l) =>
          l.id === loanId
            ? {
                ...l,
                status: 'Dikembalikan',
                returnDate,
                conditionNote: conditionNote || l.conditionNote,
              }
            : l,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Kembalikan Alat',
          `${loan.itemName} (${loan.qty}) dari ${loan.borrowerName}`,
        ),
      };
    });
    showToast('Alat berhasil ditandai sudah kembali & stok diperbarui.');
  };

  // Multi-warehouse handlers
  const handleAddWarehouse = (wh: Omit<Warehouse, 'id'>) => {
    const newWh: Warehouse = {
      ...wh,
      id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      warehouses: [...(prev.warehouses ?? []), newWh],
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Gudang', `${newWh.code} - ${newWh.name}`),
    }));
    showToast(`Gudang "${newWh.name}" ditambahkan.`);
  };

  const handleUpdateWarehouse = (wh: Warehouse) => {
    setState((prev) => ({
      ...prev,
      warehouses: (prev.warehouses ?? []).map((w) => (w.id === wh.id ? wh : w)),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Edit Gudang', `${wh.code} - ${wh.name}`),
    }));
    showToast(`Gudang "${wh.name}" diperbarui.`);
  };

  const handleDeleteWarehouse = (whId: string) => {
    const current = state.warehouses ?? [];
    if (current.length <= 1) {
      showToast('Minimal harus ada 1 gudang aktif.');
      return;
    }
    const target = current.find((w) => w.id === whId);
    setState((prev) => ({
      ...prev,
      warehouses: (prev.warehouses ?? []).filter((w) => w.id !== whId),
      toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((it) =>
        it.warehouseId === whId ? { ...it, warehouseId: undefined } : it,
      ),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Gudang', target?.name ?? whId),
    }));
    showToast('Gudang dihapus.');
  };

  // Supplier handlers
  const handleAddSupplier = (sup: Omit<Supplier, 'id'>) => {
    const newSup: Supplier = {
      ...sup,
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      suppliers: [...(prev.suppliers ?? []), newSup],
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Supplier', `${newSup.code} - ${newSup.name}`),
    }));
    showToast(`Supplier "${newSup.name}" ditambahkan.`);
  };

  const handleUpdateSupplier = (sup: Supplier) => {
    setState((prev) => ({
      ...prev,
      suppliers: (prev.suppliers ?? []).map((s) => (s.id === sup.id ? sup : s)),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Edit Supplier', `${sup.code} - ${sup.name}`),
    }));
    showToast(`Supplier "${sup.name}" diperbarui.`);
  };

  const handleDeleteSupplier = (supId: string) => {
    const target = (state.suppliers ?? []).find((s) => s.id === supId);
    setState((prev) => ({
      ...prev,
      suppliers: (prev.suppliers ?? []).filter((s) => s.id !== supId),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Supplier', target?.name ?? supId),
    }));
    showToast('Supplier dihapus.');
  };

  // Purchase order handlers
  const handleAddPurchaseOrder = (
    po: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'status'>,
  ) => {
    const nowISO = new Date().toISOString();
    const wfPo = getWorkflowForModule(activeApprovalWorkflows, 'po');
    const steps = wfPo.enabled ? createInitialApprovalSteps(wfPo) : [];
    setState((prev) => {
      const seq = (prev.purchaseOrders?.length ?? 0) + 1;
      const ym = nowISO.slice(0, 7).replace('-', '');
      const newPo: PurchaseOrder = {
        ...po,
        id: `po-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        poNumber: `PO-${ym}-${String(seq).padStart(3, '0')}`,
        status: 'Draft',
        createdAt: nowISO,
        approvalSteps: steps.length > 0 ? steps : undefined,
        currentApprovalLevel: steps.length > 0 ? 1 : undefined,
      };
      return {
        ...prev,
        purchaseOrders: [newPo, ...(prev.purchaseOrders ?? [])],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Buat PO Barang Masuk',
          `${newPo.poNumber} · ${newPo.supplierName} (Rp ${newPo.totalAmount.toLocaleString('id-ID')})`,
        ),
      };
    });
    showToast('Purchase Order baru berhasil dibuat.');
  };

  const handleSaveApprovalWorkflows = (next: ApprovalWorkflowConfig[]) => {
    const normalized = resolveApprovalWorkflows(next);
    const overrideCount = normalized.reduce(
      (sum, w) => sum + Object.keys(w.divisionOverrides ?? {}).length,
      0,
    );
    setState((prev) => ({
      ...prev,
      approvalWorkflows: normalized,
      auditLogs: appendAudit(
        prev,
        'Persetujuan',
        'Ubah Alur Approval Berjenjang',
        `${normalized.filter((w) => w.enabled).length} modul aktif${overrideCount > 0 ? ` · ${overrideCount} aturan khusus divisi` : ''}`,
      ),
    }));
    showToast('Pengaturan alur approval berjenjang disimpan.');
  };

  const handleApprovePurchaseOrderStep = (
    poId: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => {
    const current = (state.purchaseOrders ?? []).find((p) => p.id === poId);
    if (!current || current.status !== 'Draft') return;
    const wf = getWorkflowForModule(activeApprovalWorkflows, 'po');
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan PO.');
      return;
    }

    setState((prev) => {
      const list = prev.purchaseOrders ?? [];
      const target = list.find((p) => p.id === poId);
      if (!target) return prev;
      const nextStatus: PurchaseOrderStatus =
        res.finalStatus === 'Disetujui'
          ? 'Dipesan'
          : res.finalStatus === 'Ditolak'
            ? 'Dibatalkan'
            : 'Draft';
      return {
        ...prev,
        purchaseOrders: list.map((p) =>
          p.id === poId
            ? {
                ...p,
                status: nextStatus,
                approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : p.approvalSteps,
                currentApprovalLevel: res.nextLevel || p.currentApprovalLevel,
                rejectionReason: res.rejectionReason ?? p.rejectionReason,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Persetujuan',
          res.finalStatus === 'Menunggu'
            ? `Setujui PO Tahap ${res.actedLevel}/${res.totalLevels}`
            : `${res.finalStatus} PO (L${res.actedLevel}/${res.totalLevels})`,
          `${target.poNumber} → ${nextStatus}${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(`PO disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('PO disetujui final & berubah menjadi Dipesan.');
    } else {
      showToast(`PO ditolak & dibatalkan pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleSubmitQuotationApproval = (quotationId: string) => {
    const current = (state.quotations ?? []).find((q) => q.id === quotationId);
    if (!current) return;
    const wf = getWorkflowForModule(activeApprovalWorkflows, 'quotation');
    const steps = wf.enabled ? createInitialApprovalSteps(wf) : [];
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === quotationId);
      if (!target) return prev;
      return {
        ...prev,
        quotations: list.map((q) =>
          q.id === quotationId
            ? {
                ...q,
                approvalStatus: steps.length > 0 ? 'Menunggu' : 'Disetujui',
                approvalSteps: steps.length > 0 ? steps : undefined,
                currentApprovalLevel: steps.length > 0 ? 1 : undefined,
                rejectionReason: undefined,
                updatedAt: now,
              }
            : q,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ajukan Approval Penawaran',
          `${target.quotationNumber} (${target.customerName})`,
        ),
      };
    });
    showToast(
      steps.length > 0
        ? `Penawaran ${current.quotationNumber} diajukan ke Pusat Persetujuan.`
        : `Penawaran ${current.quotationNumber} otomatis disetujui (approval penawaran nonaktif).`,
    );
  };

  const handleApproveQuotationStep = (
    quotationId: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => {
    const current = (state.quotations ?? []).find((q) => q.id === quotationId);
    if (!current || current.approvalStatus !== 'Menunggu') return;
    const wf = getWorkflowForModule(activeApprovalWorkflows, 'quotation');
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan penawaran.');
      return;
    }
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === quotationId);
      if (!target) return prev;
      const nextApprovalStatus =
        res.finalStatus === 'Disetujui'
          ? 'Disetujui'
          : res.finalStatus === 'Ditolak'
            ? 'Ditolak'
            : 'Menunggu';
      return {
        ...prev,
        quotations: list.map((q) =>
          q.id === quotationId
            ? {
                ...q,
                approvalStatus: nextApprovalStatus,
                approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : q.approvalSteps,
                currentApprovalLevel: res.nextLevel || q.currentApprovalLevel,
                rejectionReason: res.rejectionReason ?? q.rejectionReason,
                updatedAt: now,
              }
            : q,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          res.finalStatus === 'Menunggu'
            ? `Setujui Penawaran Tahap ${res.actedLevel}/${res.totalLevels}`
            : `${res.finalStatus} Penawaran (L${res.actedLevel}/${res.totalLevels})`,
          `${target.quotationNumber} · ${target.customerName}${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(
        `Penawaran disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`,
      );
    } else if (res.finalStatus === 'Disetujui') {
      showToast('Penawaran disetujui final & siap dikirim / dikonversi menjadi PO.');
    } else {
      showToast(`Penawaran ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleSendInvoiceReminderDigest = async (): Promise<{
    ok: boolean;
    text: string;
  }> => {
    const todayISO = new Date().toISOString().slice(0, 10);
    const tg = resolveTelegramSettings(state.telegramSettings);
    const daysBefore = tg.invoiceReminderDaysBefore ?? 7;
    const items = getInvoicesNeedingReminder(state.projectInvoices ?? [], daysBefore, todayISO);
    if (items.length === 0) {
      return {
        ok: false,
        text: `Tidak ada invoice mendekati (H-${daysBefore}) atau melewati jatuh tempo.`,
      };
    }
    const message = buildInvoiceReminderDigestMessage(state.company.name, items);
    const res = await sendTelegramMessage({
      chatId: tg.defaultChatId || undefined,
      message,
    });
    if (!res.ok) {
      return {
        ok: false,
        text: res.error || 'Gagal mengirim pengingat ke Telegram. Pastikan bot sudah dikonfigurasi.',
      };
    }
    const sentAt = new Date().toISOString();
    const matchedIds = new Set(items.map((i) => i.invoice.id));
    setState((prev) => ({
      ...prev,
      telegramSettings: {
        ...resolveTelegramSettings(prev.telegramSettings),
        lastInvoiceReminderDate: todayISO,
      },
      projectInvoices: (prev.projectInvoices ?? []).map((inv) =>
        matchedIds.has(inv.id) ? { ...inv, lastReminderSentAt: sentAt } : inv,
      ),
      auditLogs: appendAudit(
        prev,
        'Penjualan',
        'Kirim Pengingat Invoice (Telegram)',
        `${items.length} invoice mendekati/melewati jatuh tempo`,
      ),
    }));
    showToast(`Pengingat ${items.length} invoice terkirim ke Telegram.`);
    return {
      ok: true,
      text: `Pengingat untuk ${items.length} invoice berhasil dikirim ke Telegram.`,
    };
  };

  // Purchase Request (PR) handlers — per-division multi-level approval + convert to PO
  const handleAddPurchaseRequest = (
    pr: Omit<PurchaseRequest, 'id' | 'prNumber' | 'createdAt' | 'status'>,
  ) => {
    const nowISO = new Date().toISOString();
    const wf = getEffectiveWorkflowForModule(
      activeApprovalWorkflows,
      'purchase_request',
      pr.divisionId,
      state.divisions,
    );
    const steps = createInitialApprovalSteps(wf);
    setState((prev) => {
      const seq = (prev.purchaseRequests?.length ?? 0) + 1;
      const ym = nowISO.slice(0, 7).replace('-', '');
      const newPr: PurchaseRequest = {
        ...pr,
        id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        prNumber: `PR-${ym}-${String(seq).padStart(3, '0')}`,
        status: 'Menunggu',
        createdAt: nowISO,
        approvalSteps: steps.length > 0 ? steps : undefined,
        currentApprovalLevel: steps.length > 0 ? 1 : undefined,
      };
      return {
        ...prev,
        purchaseRequests: [newPr, ...(prev.purchaseRequests ?? [])],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Ajukan Pembelian Perangkat (PR)',
          `${newPr.prNumber} · ${newPr.divisionName} · ${newPr.requesterName} (Rp ${newPr.totalEstimatedAmount.toLocaleString('id-ID')})`,
        ),
      };
    });
    showToast('Pengajuan pembelian perangkat (PR) berhasil dikirim.');
  };

  const handleUpdatePurchaseRequestStatus = (
    prId: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => {
    const current = (state.purchaseRequests ?? []).find((p) => p.id === prId);
    if (!current || current.status !== 'Menunggu') return;
    const wf = getEffectiveWorkflowForModule(
      activeApprovalWorkflows,
      'purchase_request',
      current.divisionId,
      state.divisions,
    );
    const actorName = currentUser?.displayName || accessProfile.role;
    const res = advanceApprovalSteps({
      existingSteps: current.approvalSteps,
      workflow: wf,
      actorRole: accessProfile.role,
      actorName,
      actorEmployeeId: activeActorEmployeeId,
      decision,
      note,
    });
    if (!res.allowed) {
      showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan PR ini.');
      return;
    }
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const list = prev.purchaseRequests ?? [];
      const target = list.find((p) => p.id === prId);
      if (!target) return prev;
      const auditAction =
        res.finalStatus === 'Menunggu'
          ? `Setujui PR Tahap ${res.actedLevel}/${res.totalLevels}`
          : `${res.finalStatus} PR${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;
      return {
        ...prev,
        purchaseRequests: list.map((p) =>
          p.id === prId
            ? {
                ...p,
                status: res.finalStatus,
                approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : p.approvalSteps,
                currentApprovalLevel: res.nextLevel || p.currentApprovalLevel,
                rejectionReason: res.rejectionReason ?? p.rejectionReason,
                reviewedAt: res.finalStatus !== 'Menunggu' ? nowISO : p.reviewedAt,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Persetujuan',
          auditAction,
          `${target.prNumber} · ${target.divisionName}${note ? ` · ${note}` : ''}`,
        ),
      };
    });
    if (res.finalStatus === 'Menunggu') {
      showToast(`PR disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
    } else if (res.finalStatus === 'Disetujui') {
      showToast('PR disetujui final & siap dikonversi menjadi Purchase Order (PO).');
    } else {
      showToast(`PR ditolak pada tahap ${res.actedLevel}/${res.totalLevels}.`);
    }
  };

  const handleDeletePurchaseRequest = (prId: string) => {
    setState((prev) => {
      const list = prev.purchaseRequests ?? [];
      const target = list.find((p) => p.id === prId);
      if (!target || target.status === 'Dikonversi PO') return prev;
      return {
        ...prev,
        purchaseRequests: list.filter((p) => p.id !== prId),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Hapus Pengajuan PR',
          `${target.prNumber} · ${target.divisionName}`,
        ),
      };
    });
    showToast('Pengajuan pembelian (PR) dihapus.');
  };

  const handleConvertPurchaseRequestToPo = (
    prId: string,
    payload: {
      supplierId: string;
      supplierName: string;
      warehouseId?: string;
      expectedDate?: string;
      note: string;
    },
  ) => {
    const nowISO = new Date().toISOString();
    const targetPr = (state.purchaseRequests ?? []).find((p) => p.id === prId);
    if (!targetPr || targetPr.status !== 'Disetujui' || targetPr.convertedPoId) return;

    const wfPo = getWorkflowForModule(activeApprovalWorkflows, 'po');
    const poSteps = wfPo.enabled ? createInitialApprovalSteps(wfPo) : [];

    setState((prev) => {
      const poSeq = (prev.purchaseOrders?.length ?? 0) + 1;
      const ym = nowISO.slice(0, 7).replace('-', '');
      const poId = `po-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const poNumber = `PO-${ym}-${String(poSeq).padStart(3, '0')}`;
      const newPo: PurchaseOrder = {
        id: poId,
        poNumber,
        supplierId: payload.supplierId,
        supplierName: payload.supplierName,
        warehouseId: payload.warehouseId,
        date: nowISO.slice(0, 10),
        expectedDate: payload.expectedDate,
        status: 'Draft',
        items: targetPr.items.map((it) => ({
          itemId: it.catalogItemId ?? '',
          itemCode: it.catalogItemId
            ? (prev.toolsMaterialsCatalog.find((c) => c.id === it.catalogItemId)?.code ?? 'PR-ITEM')
            : 'PR-ITEM',
          itemName: it.spec ? `${it.name} (${it.spec})` : it.name,
          unit: it.unit,
          qty: it.qty,
          unitPrice: it.estimatedUnitPrice,
          subtotal: it.subtotal,
        })),
        totalAmount: targetPr.totalEstimatedAmount,
        note: payload.note,
        createdAt: nowISO,
        approvalSteps: poSteps.length > 0 ? poSteps : undefined,
        currentApprovalLevel: poSteps.length > 0 ? 1 : undefined,
      };
      return {
        ...prev,
        purchaseOrders: [newPo, ...(prev.purchaseOrders ?? [])],
        purchaseRequests: (prev.purchaseRequests ?? []).map((p) =>
          p.id === prId
            ? {
                ...p,
                status: 'Dikonversi PO',
                convertedPoId: poId,
                convertedPoNumber: poNumber,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Konversi PR ke PO',
          `${targetPr.prNumber} → ${poNumber} (${payload.supplierName})`,
        ),
      };
    });
    showToast(`PR ${targetPr.prNumber} berhasil dikonversi menjadi PO.`);
  };

  const handleUnifiedApprovalAction = (
    module: ApprovalModule,
    id: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => {
    if (module === 'cuti') handleUpdateLeaveStatus(id, decision, note);
    else if (module === 'lembur') handleUpdateOvertimeStatus(id, decision, note);
    else if (module === 'tukar_shift') handleUpdateShiftSwapStatus(id, decision, note);
    else if (module === 'koreksi_absensi') handleUpdateAttendanceCorrectionStatus(id, decision, note);
    else if (module === 'reimburse') handleUpdateExpenseClaimStatus(id, decision, note);
    else if (module === 'purchase_request') handleUpdatePurchaseRequestStatus(id, decision, note);
    else if (module === 'po') handleApprovePurchaseOrderStep(id, decision, note);
    else if (module === 'quotation') handleApproveQuotationStep(id, decision, note);
  };

  const handleUpdatePurchaseOrderStatus = (
    poId: string,
    status: PurchaseOrderStatus,
    receivedSerials?: Record<number, string[]>,
  ) => {
    const wfPo = getWorkflowForModule(activeApprovalWorkflows, 'po');
    const existingPo = (state.purchaseOrders ?? []).find((p) => p.id === poId);
    if (
      wfPo.enabled &&
      existingPo?.status === 'Draft' &&
      (status === 'Dipesan' || status === 'Dibatalkan')
    ) {
      handleApprovePurchaseOrderStep(poId, status === 'Dipesan' ? 'Disetujui' : 'Ditolak');
      return;
    }

    const nowISO = new Date().toISOString();
    setState((prev) => {
      const list = prev.purchaseOrders ?? [];
      const target = list.find((p) => p.id === poId);
      if (!target) return prev;
      if (target.status === 'Diterima') return prev;

      let nextCatalog = prev.toolsMaterialsCatalog;
      let nextPoItems = target.items;
      const newMovs: StockMovement[] = [];
      let restockedCount = 0;
      let createdCount = 0;

      if (status === 'Diterima') {
        const running = [...prev.toolsMaterialsCatalog];
        const defaultType = resolveInventoryTypes(prev.inventoryItemTypes)[0] ?? 'Material';
        const usedCodes = new Set(running.map((it) => it.code.trim().toUpperCase()));
        const usedSns = new Set<string>();
        for (const it of running) {
          if (it.serialUnits) {
            for (const u of it.serialUnits) usedSns.add(u.serialNumber.trim().toUpperCase());
          } else if (it.serialNumber?.trim()) {
            usedSns.add(it.serialNumber.trim().toUpperCase());
          }
        }

        const buildUniqueCode = (rawName: string): string => {
          const letters = rawName
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '')
            .slice(0, 4);
          const prefix = letters.length >= 2 ? letters : 'INV';
          let seq = 1;
          while (seq < 10000) {
            const candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
            if (!usedCodes.has(candidate)) {
              usedCodes.add(candidate);
              return candidate;
            }
            seq += 1;
          }
          const fallback = `INV-${Date.now().toString().slice(-5)}`;
          usedCodes.add(fallback);
          return fallback;
        };

        nextPoItems = target.items.map((line, lineIdx) => {
          const qty = Math.max(0, Number(line.qty) || 0);
          if (qty <= 0) return line;

          const rawSns = receivedSerials?.[lineIdx] ?? [];
          const lineSerials: string[] = [];
          for (const raw of rawSns) {
            const sn = raw.trim();
            if (!sn) continue;
            const key = sn.toUpperCase();
            if (usedSns.has(key)) continue;
            usedSns.add(key);
            lineSerials.push(sn);
          }
          const newSerialUnits: SerializedUnit[] = lineSerials.map((sn, snIdx) => ({
            id: `sn-${Date.now()}-${lineIdx}-${snIdx}-${Math.random().toString(36).slice(2, 6)}`,
            serialNumber: sn,
            status: 'Tersedia',
            warehouseId: target.warehouseId || undefined,
            sourcePoNumber: target.poNumber,
            receivedAt: nowISO,
          }));
          const snNoteSuffix =
            lineSerials.length > 0
              ? ` · SN (${lineSerials.length}): ${lineSerials.slice(0, 5).join(', ')}${lineSerials.length > 5 ? '...' : ''}`
              : '';

          const trimmedName = (line.itemName ?? '').trim();
          let idx = line.itemId
            ? running.findIndex((it) => it.id === line.itemId)
            : -1;
          if (idx === -1 && line.itemCode && line.itemCode !== 'PR-ITEM') {
            const codeUpper = line.itemCode.trim().toUpperCase();
            idx = running.findIndex((it) => it.code.trim().toUpperCase() === codeUpper);
          }
          if (idx === -1 && trimmedName) {
            const nameLower = trimmedName.toLowerCase();
            idx = running.findIndex((it) => it.name.trim().toLowerCase() === nameLower);
          }

          if (idx !== -1) {
            const item = running[idx];
            const nextStock = Math.round((item.stock + qty) * 100) / 100;
            const existingUnits = item.serialUnits ?? [];
            const mergedUnits =
              newSerialUnits.length > 0 ? [...existingUnits, ...newSerialUnits] : existingUnits;
            running[idx] = {
              ...item,
              stock: nextStock,
              unitPrice: line.unitPrice > 0 ? line.unitPrice : item.unitPrice,
              warehouseId: target.warehouseId || item.warehouseId,
              serialUnits: mergedUnits.length > 0 ? mergedUnits : item.serialUnits,
              serialNumber: item.serialNumber || lineSerials[0],
            };
            newMovs.push({
              id: `mov-${Date.now()}-${lineIdx}-${Math.random().toString(36).slice(2, 6)}`,
              itemId: item.id,
              itemName: item.name,
              itemCode: item.code,
              unit: item.unit,
              date: nowISO.slice(0, 10),
              timestamp: nowISO,
              type: 'in',
              qtyChange: qty,
              stockAfter: nextStock,
              source: `PO ${target.poNumber}`,
              note: `Barang masuk dari ${target.supplierName}${snNoteSuffix}`,
            });
            restockedCount += 1;
            return {
              ...line,
              itemId: item.id,
              itemCode: item.code,
              serialNumbers: lineSerials.length > 0 ? lineSerials : line.serialNumbers,
            };
          }

          // Item belum terdaftar di Inventory -> buat otomatis saat barang diterima
          const newCode = buildUniqueCode(trimmedName || line.itemCode || 'INV');
          const newItemId = `tool-${Date.now()}-${lineIdx}-${Math.random().toString(36).slice(2, 6)}`;
          const newItem: ToolMaterialItem = {
            id: newItemId,
            code: newCode,
            name: trimmedName || `Item PO ${lineIdx + 1}`,
            type: defaultType,
            unit: (line.unit ?? '').trim() || 'unit',
            stock: Math.round(qty * 100) / 100,
            minStock: 0,
            unitPrice: line.unitPrice > 0 ? line.unitPrice : undefined,
            warehouseId: target.warehouseId || undefined,
            serialNumber: lineSerials[0],
            serialUnits: newSerialUnits.length > 0 ? newSerialUnits : undefined,
            note: `Otomatis masuk dari PO ${target.poNumber} (${target.supplierName})`,
          };
          running.push(newItem);
          newMovs.push({
            id: `mov-${Date.now()}-${lineIdx}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: newItem.id,
            itemName: newItem.name,
            itemCode: newItem.code,
            unit: newItem.unit,
            date: nowISO.slice(0, 10),
            timestamp: nowISO,
            type: 'in',
            qtyChange: newItem.stock,
            stockAfter: newItem.stock,
            source: `PO ${target.poNumber}`,
            note: `Item baru otomatis masuk inventory dari ${target.supplierName}${snNoteSuffix}`,
          });
          createdCount += 1;
          return {
            ...line,
            itemId: newItem.id,
            itemCode: newItem.code,
            serialNumbers: lineSerials.length > 0 ? lineSerials : line.serialNumbers,
          };
        });
        nextCatalog = running;
      }

      const auditDetail =
        status === 'Diterima'
          ? `${target.poNumber} → Diterima (${restockedCount} restok, ${createdCount} item baru masuk inventory)`
          : `${target.poNumber} → ${status}`;

      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...newMovs, ...prev.stockMovements],
        purchaseOrders: list.map((p) =>
          p.id === poId
            ? {
                ...p,
                items: status === 'Diterima' ? nextPoItems : p.items,
                status,
                receivedAt: status === 'Diterima' ? nowISO : p.receivedAt,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          status === 'Diterima' ? 'Terima Barang PO' : 'Ubah Status PO',
          auditDetail,
        ),
      };
    });
    if (status === 'Diterima' && existingPo) {
      let existingMatches = 0;
      let newItems = 0;
      for (const line of existingPo.items) {
        const qty = Math.max(0, Number(line.qty) || 0);
        if (qty <= 0) continue;
        const nameLower = (line.itemName ?? '').trim().toLowerCase();
        const codeUpper = (line.itemCode ?? '').trim().toUpperCase();
        const found = state.toolsMaterialsCatalog.some(
          (it) =>
            (line.itemId && it.id === line.itemId) ||
            (codeUpper && codeUpper !== 'PR-ITEM' && it.code.trim().toUpperCase() === codeUpper) ||
            (nameLower && it.name.trim().toLowerCase() === nameLower),
        );
        if (found) existingMatches += 1;
        else newItems += 1;
      }
      if (newItems > 0 && existingMatches > 0) {
        showToast(
          `Barang PO diterima: ${existingMatches} stok bertambah & ${newItems} item baru ditambahkan ke Inventory.`,
        );
      } else if (newItems > 0) {
        showToast(
          `Barang PO diterima: ${newItems} item baru otomatis ditambahkan ke Inventory & Kartu Stok.`,
        );
      } else {
        showToast('Barang PO diterima & stok otomatis bertambah di Inventory.');
      }
    } else {
      showToast(`Status PO diubah menjadi ${status}.`);
    }
  };

  const handleDeletePurchaseOrder = (poId: string) => {
    const target = (state.purchaseOrders ?? []).find((p) => p.id === poId);
    setState((prev) => ({
      ...prev,
      purchaseOrders: (prev.purchaseOrders ?? []).filter((p) => p.id !== poId),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus PO', target?.poNumber ?? poId),
    }));
    showToast('PO dihapus.');
  };

  // Stock Opname handler
  const handleSubmitStockOpname = (
    payload: Omit<StockOpnameRecord, 'id' | 'opnameNumber' | 'createdAt'>,
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const seq = (prev.stockOpnames?.length ?? 0) + 1;
      const ym = payload.date.slice(0, 7).replace('-', '');
      const opnameNumber = `OPN-${ym}-${String(seq).padStart(3, '0')}`;
      const record: StockOpnameRecord = {
        ...payload,
        id: `opn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        opnameNumber,
        createdAt: nowISO,
      };
      const running = [...prev.toolsMaterialsCatalog];
      const movs: StockMovement[] = [];
      for (const entry of payload.entries) {
        if (entry.diff === 0) continue;
        const idx = running.findIndex((it) => it.id === entry.itemId);
        if (idx === -1) continue;
        const item = running[idx];
        const nextStock = Math.max(0, Math.round(entry.physicalStock * 100) / 100);
        running[idx] = { ...item, stock: nextStock };
        movs.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: item.id,
          itemName: item.name,
          itemCode: item.code,
          unit: item.unit,
          date: payload.date,
          timestamp: nowISO,
          type: entry.diff > 0 ? 'in' : 'out',
          qtyChange: entry.diff,
          stockAfter: nextStock,
          source: `Opname ${opnameNumber}`,
          note: entry.note || `Penyesuaian fisik (${entry.systemStock} → ${nextStock})`,
        });
      }
      return {
        ...prev,
        toolsMaterialsCatalog: running,
        stockMovements: [...movs, ...prev.stockMovements],
        stockOpnames: [record, ...(prev.stockOpnames ?? [])],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Stock Opname',
          `${opnameNumber} · ${payload.warehouseName} (${payload.totalDiffItems} item berselisih)`,
        ),
      };
    });
    showToast('Stock opname disimpan & selisih stok berhasil diterapkan.');
  };

  // Warehouse-to-warehouse transfer handler (full move or partial split/merge)
  const handleTransferWarehouseStock = (
    itemId: string,
    targetWarehouseId: string,
    qty: number,
    date: string,
    note: string,
  ) => {
    const nowISO = new Date().toISOString();
    let toastMsg = '';
    setState((prev) => {
      const idx = prev.toolsMaterialsCatalog.findIndex((it) => it.id === itemId);
      if (idx === -1) return prev;
      const sourceItem = prev.toolsMaterialsCatalog[idx];
      if (sourceItem.warehouseId === targetWarehouseId) return prev;
      const whList = prev.warehouses ?? [];
      const fromWh = whList.find((w) => w.id === sourceItem.warehouseId);
      const toWh = whList.find((w) => w.id === targetWarehouseId);
      if (!toWh) return prev;

      const transferQty = Math.min(
        sourceItem.stock,
        Math.max(0, Math.round((Number(qty) || 0) * 100) / 100),
      );
      const isFullMove = sourceItem.stock === 0 || transferQty >= sourceItem.stock;
      const running = [...prev.toolsMaterialsCatalog];
      const newMovs: StockMovement[] = [];
      const detailNote =
        note.trim() || `${fromWh?.name ?? 'Tanpa gudang'} → ${toWh.name}`;

      if (isFullMove) {
        running[idx] = { ...sourceItem, warehouseId: targetWarehouseId };
        newMovs.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: sourceItem.id,
          itemName: sourceItem.name,
          itemCode: sourceItem.code,
          unit: sourceItem.unit,
          date: date || nowISO.slice(0, 10),
          timestamp: nowISO,
          type: 'adjust',
          qtyChange: 0,
          stockAfter: sourceItem.stock,
          source: `Pindah Gudang → ${toWh.code}`,
          note: detailNote,
        });
        toastMsg = `"${sourceItem.name}" dipindahkan ke ${toWh.name}.`;
      } else {
        if (transferQty <= 0) return prev;
        const remainStock = Math.round((sourceItem.stock - transferQty) * 100) / 100;
        running[idx] = { ...sourceItem, stock: remainStock };
        newMovs.push({
          id: `mov-${Date.now()}-a-${Math.random().toString(36).slice(2, 5)}`,
          itemId: sourceItem.id,
          itemName: sourceItem.name,
          itemCode: sourceItem.code,
          unit: sourceItem.unit,
          date: date || nowISO.slice(0, 10),
          timestamp: nowISO,
          type: 'out',
          qtyChange: -transferQty,
          stockAfter: remainStock,
          source: `Transfer ke ${toWh.code}`,
          note: detailNote,
        });

        const destIdx = running.findIndex(
          (it) =>
            it.id !== sourceItem.id &&
            it.warehouseId === targetWarehouseId &&
            it.name.toLowerCase() === sourceItem.name.toLowerCase() &&
            (it.code || '').toLowerCase() === (sourceItem.code || '').toLowerCase(),
        );
        if (destIdx !== -1) {
          const destItem = running[destIdx];
          const destStock = Math.round((destItem.stock + transferQty) * 100) / 100;
          running[destIdx] = { ...destItem, stock: destStock };
          newMovs.push({
            id: `mov-${Date.now()}-b-${Math.random().toString(36).slice(2, 5)}`,
            itemId: destItem.id,
            itemName: destItem.name,
            itemCode: destItem.code,
            unit: destItem.unit,
            date: date || nowISO.slice(0, 10),
            timestamp: nowISO,
            type: 'in',
            qtyChange: transferQty,
            stockAfter: destStock,
            source: `Transfer dari ${fromWh?.code ?? 'Asal'}`,
            note: detailNote,
          });
        } else {
          const splitItem: ToolMaterialItem = {
            ...sourceItem,
            id: `tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            stock: transferQty,
            warehouseId: targetWarehouseId,
          };
          running.push(splitItem);
          newMovs.push({
            id: `mov-${Date.now()}-b-${Math.random().toString(36).slice(2, 5)}`,
            itemId: splitItem.id,
            itemName: splitItem.name,
            itemCode: splitItem.code,
            unit: splitItem.unit,
            date: date || nowISO.slice(0, 10),
            timestamp: nowISO,
            type: 'in',
            qtyChange: transferQty,
            stockAfter: transferQty,
            source: `Transfer dari ${fromWh?.code ?? 'Asal'}`,
            note: detailNote,
          });
        }
        toastMsg = `${transferQty} ${sourceItem.unit} "${sourceItem.name}" ditransfer ke ${toWh.name}.`;
      }

      return {
        ...prev,
        toolsMaterialsCatalog: running,
        stockMovements: [...newMovs, ...prev.stockMovements],
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Transfer Gudang',
          `${sourceItem.name} (${transferQty} ${sourceItem.unit}): ${fromWh?.name ?? '-'} → ${toWh.name}`,
        ),
      };
    });
    if (toastMsg) showToast(toastMsg);
  };

  // Inventory item types (ISP defaults + user-defined custom types)
  const resolvedInventoryTypes = useMemo(
    () => resolveInventoryTypes(state.inventoryItemTypes, state.toolsMaterialsCatalog),
    [state.inventoryItemTypes, state.toolsMaterialsCatalog],
  );

  const handleAddInventoryType = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    if (resolvedInventoryTypes.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      showToast(`Jenis "${clean}" sudah ada.`);
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: [...current, clean],
        auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Jenis Inventory', clean),
      };
    });
    showToast(`Jenis "${clean}" berhasil ditambahkan.`);
  };

  const handleRenameInventoryType = (oldLabel: string, newLabel: string) => {
    const clean = newLabel.trim();
    if (!clean || clean === oldLabel) return;
    const conflict = resolvedInventoryTypes.some(
      (t) => t.toLowerCase() === clean.toLowerCase() && t.toLowerCase() !== oldLabel.toLowerCase(),
    );
    if (conflict) {
      showToast(`Jenis "${clean}" sudah digunakan.`);
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: current.map((t) => (t === oldLabel ? clean : t)),
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((it) =>
          it.type === oldLabel ? { ...it, type: clean } : it,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Ubah Jenis Inventory',
          `${oldLabel} → ${clean}`,
        ),
      };
    });
    showToast(`Jenis "${oldLabel}" diubah menjadi "${clean}".`);
  };

  const handleDeleteInventoryType = (label: string) => {
    const usedCount = state.toolsMaterialsCatalog.filter((it) => it.type === label).length;
    if (usedCount > 0) {
      showToast(`Tidak bisa menghapus "${label}" karena masih dipakai oleh ${usedCount} item.`);
      return;
    }
    if (resolvedInventoryTypes.length <= 1) {
      showToast('Minimal harus ada 1 jenis item.');
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: current.filter((t) => t !== label),
        auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Jenis Inventory', label),
      };
    });
    showToast(`Jenis "${label}" dihapus.`);
  };

  const handleResetInventoryTypes = () => {
    setState((prev) => {
      const merged = resolveInventoryTypes(DEFAULT_INVENTORY_TYPES, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: merged,
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Reset Jenis Inventory ISP',
          `${merged.length} jenis aktif`,
        ),
      };
    });
    showToast('Daftar jenis default ISP dipulihkan (jenis yang sedang dipakai tetap aman).');
  };

  // Payroll settings & per-employee override handlers
  const handleUpdatePayrollSettings = (payrollSettings: PayrollSettings) => {
    setState((prev) => ({
      ...prev,
      payrollSettings,
      auditLogs: appendAudit(
        prev,
        'Payroll',
        'Ubah Aturan Payroll',
        `Gaji pokok default Rp ${payrollSettings.defaultBaseSalary.toLocaleString('id-ID')}, lembur Rp ${payrollSettings.overtimeHourlyRate.toLocaleString('id-ID')}/jam`,
      ),
    }));
    showToast('Aturan tarif & potongan payroll disimpan.');
  };

  const handleUpdateSalaryOverride = (
    employeeId: string,
    override: EmployeeSalaryOverride | null,
  ) => {
    setState((prev) => {
      const empName = prev.employees.find((e) => e.id === employeeId)?.name ?? employeeId;
      const next = { ...prev.salaryOverrides };
      if (!override) {
        delete next[employeeId];
      } else {
        next[employeeId] = override;
      }
      return {
        ...prev,
        salaryOverrides: next,
        auditLogs: appendAudit(
          prev,
          'Payroll',
          override ? 'Set Tarif Kustom' : 'Hapus Tarif Kustom',
          empName,
        ),
      };
    });
    showToast('Tarif khusus karyawan diperbarui.');
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const activeEmployeeCount = state.employees.filter((e) => e.status === 'Aktif').length;

  const canDo = (page: NavPage, action: PermissionAction): boolean =>
    hasPermission(state.rolePermissions, accessProfile.role, page, action);

  const guardAction = <T extends unknown[]>(
    page: NavPage,
    action: PermissionAction,
    fn: (...args: T) => void,
    label = 'melakukan perubahan',
  ) => {
    return (...args: T) => {
      if (!canDo(page, action)) {
        showToast(`Akses ditolak: peran ${accessProfile.role} tidak diizinkan ${label}.`);
        return;
      }
      fn(...args);
    };
  };

  if (!currentUser) {
    return (
      <>
        <LoginView
          company={state.company}
          employees={state.employees}
          hasAccounts={state.userAccounts.length > 0}
          onLogin={handleLogin}
          onSetupFirstAdmin={handleSetupFirstAdmin}
        />
        {toast && (
          <div
            role="status"
            className="no-print fixed bottom-5 right-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <Sidebar
          activePage={activePage}
          onSelectPage={setActivePage}
          companyName={state.company.name}
          divisionCount={state.divisions.length}
          activeEmployeeCount={activeEmployeeCount}
          overdueTaskCount={overdueTaskCount}
          pendingLeaveCount={pendingLeaveCount}
          pendingOvertimeSwapCount={pendingOvertimeSwapCount}
          overdueLoanCount={overdueLoanCount}
          pendingWarehouseRequestCount={pendingWarehouseRequestCount}
          openTicketCount={openTicketCount}
          expiringContractCount={expiringContractCount}
          pendingReimburseCount={pendingReimburseCount}
          pendingPurchaseRequestCount={pendingPurchaseRequestCount}
          pendingApprovalCount={pendingApprovalCount}
          activeOnboardingCount={activeOnboardingCount}
          role={accessProfile.role}
          rolePermissions={state.rolePermissions}
          currentUser={currentUser}
          canSwitchRole={currentUser.role === 'Admin'}
          onChangeRole={handleChangeRole}
          onLogout={handleLogout}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="break-words text-base font-bold leading-tight text-slate-900 sm:text-lg">
                  {currentNav.title}
                </h1>
                <p className="hidden break-words text-xs leading-snug text-slate-500 sm:block">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                title="Pencarian cepat (Ctrl+K)"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer sm:px-3"
              >
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <span className="hidden md:inline">Cari...</span>
                <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 md:inline">
                  Ctrl+K
                </kbd>
              </button>

              {accessProfile.role !== 'Karyawan' && (
                <NotificationBell
                  items={notifications}
                  onNavigate={(page, category) => {
                    if (page === 'tool') {
                      const targetTab =
                        category === 'warehouse'
                          ? 'requests'
                          : category === 'loan'
                            ? 'loans'
                            : 'catalog';
                      setToolsTabRequest((prev) => ({
                        tab: targetTab,
                        key: (prev?.key ?? 0) + 1,
                      }));
                    }
                    setActivePage(page);
                  }}
                />
              )}

              {accessProfile.role === 'Admin' && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer lg:hidden"
                >
                  <Database className="h-3.5 w-3.5" />
                  Backup
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setActivePage(
                    activePage === 'jadwal'
                      ? accessProfile.role === 'Karyawan'
                        ? 'portal'
                        : 'cuti'
                      : 'jadwal',
                  )
                }
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer sm:inline-flex"
              >
                {activePage === 'jadwal'
                  ? accessProfile.role === 'Karyawan'
                    ? 'Portal Saya'
                    : 'Kelola Cuti'
                  : 'Lihat Jadwal'}
              </button>
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 p-4 sm:p-6">
            {activePage !== 'ringkasan' &&
              activePage !== 'portal' &&
              activePage !== 'laporan' &&
              activePage !== 'audit' &&
              activePage !== 'rbac' &&
              !canDo(activePage, 'create') &&
              !canDo(activePage, 'edit') &&
              !canDo(activePage, 'delete') && (
                <div className="no-print mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
                  Mode baca saja (Read-Only): peran <strong>{accessProfile.role}</strong> tidak memiliki izin mengubah data pada menu ini.
                </div>
              )}

            {supervisorScopeDivisionIds &&
              (activePage === 'jadwal' ||
                activePage === 'karyawan' ||
                activePage === 'absensi' ||
                activePage === 'cuti' ||
                activePage === 'lembur' ||
                activePage === 'approval') &&
              (supervisorRootDivision ? (
                <div className="no-print mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-900">
                  Cakupan Divisi Leader: menampilkan staf di divisi{' '}
                  <strong>{supervisorRootDivision.name}</strong>
                  {scopedDivisions.length > 1
                    ? ` (+${scopedDivisions.length - 1} sub-divisi)`
                    : ''}
                  .
                </div>
              ) : (
                <div className="no-print mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
                  Akun Supervisor ini belum terhubung ke data karyawan/divisi. Minta Admin
                  menghubungkannya di menu <strong>Akun &amp; Hak Akses</strong> agar daftar staf
                  divisi tampil.
                </div>
              ))}

            {activePage === 'approval' && (
              <ApprovalCenterView
                role={accessProfile.role}
                activeEmployeeId={activeActorEmployeeId}
                canApprove={canDo('approval', 'approve')}
                canEditConfig={canDo('approval', 'edit')}
                employees={state.employees}
                divisions={state.divisions}
                leaveRequests={scopedLeaveRequests}
                overtimeRequests={scopedOvertimeRequests}
                shiftSwapRequests={scopedShiftSwapRequests}
                attendanceCorrections={scopedAttendanceCorrections}
                expenseClaims={scopedExpenseClaims}
                purchaseOrders={state.purchaseOrders ?? []}
                purchaseRequests={scopedPurchaseRequests}
                quotations={state.quotations ?? []}
                workflows={activeApprovalWorkflows}
                onSaveWorkflows={guardAction(
                  'approval',
                  'edit',
                  handleSaveApprovalWorkflows,
                  'mengubah alur approval berjenjang',
                )}
                onAction={handleUnifiedApprovalAction}
              />
            )}

            {activePage === 'jadwal' && (
              <ScheduleView
                year={scheduleYear}
                monthIndex={scheduleMonthIndex}
                onChangeMonth={(y, m) => {
                  setScheduleYear(y);
                  setScheduleMonthIndex(m);
                }}
                companyName={state.company.name}
                divisions={scopedDivisions}
                employees={scopedEmployees}
                schedules={state.schedules}
                holidays={state.holidays}
                shiftPresets={state.shiftRosterPresets}
                workHourSettings={state.workHourSettings}
                onSetCell={guardAction('jadwal', 'edit', handleSetCell, 'mengubah jadwal')}
                onApplyBatchSchedule={guardAction(
                  'jadwal',
                  'edit',
                  handleApplyBatchSchedule,
                  'menerapkan jadwal massal',
                )}
                onQuickCreateNocDivision={guardAction(
                  'struktur',
                  'create',
                  handleQuickCreateNocDivision,
                  'membuat divisi NOC',
                )}
                onQuickCreateMsEosDivision={guardAction(
                  'struktur',
                  'create',
                  handleQuickCreateMsEosDivision,
                  'membuat divisi MS/EOS',
                )}
                onCopyPreviousMonth={guardAction(
                  'jadwal',
                  'edit',
                  handleCopyPreviousMonth,
                  'menyalin jadwal bulan sebelumnya',
                )}
                onAddHoliday={guardAction(
                  'jadwal',
                  'create',
                  handleAddHoliday,
                  'menambah hari libur',
                )}
                onRemoveHoliday={guardAction(
                  'jadwal',
                  'delete',
                  handleRemoveHoliday,
                  'menghapus hari libur',
                )}
              />
            )}

            {activePage === 'ringkasan' && (
              <DashboardView
                divisions={state.divisions}
                employees={state.employees}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
                toolLoans={state.toolLoans}
                schedules={state.schedules}
                holidays={state.holidays}
                leaveRequests={state.leaveRequests}
                attendance={state.attendance}
                overtimeRequests={state.overtimeRequests}
                announcements={state.announcements}
                incidentTickets={state.incidentTickets}
                certifications={state.employeeCertifications}
                canManageAnnouncements={accessProfile.role !== 'Karyawan'}
                onAddAnnouncement={handleAddAnnouncement}
                onTogglePinAnnouncement={handleTogglePinAnnouncement}
                onDeleteAnnouncement={handleDeleteAnnouncement}
                onUpdateWorkTaskStatus={guardAction(
                  'pekerjaan',
                  'edit',
                  handleUpdateWorkTaskStatus,
                  'mengubah status tugas',
                )}
                onNavigate={setActivePage}
              />
            )}

            {activePage === 'portal' && (
              <EmployeePortalView
                employees={state.employees}
                divisions={state.divisions}
                selectedEmployeeId={
                  currentUser.role === 'Karyawan' && currentUser.employeeId
                    ? currentUser.employeeId
                    : accessProfile.employeeId
                }
                lockProfileSelect={currentUser.role === 'Karyawan' && Boolean(currentUser.employeeId)}
                onSelectEmployee={(employeeId) =>
                  setAccessProfile((prev) => ({ ...prev, employeeId }))
                }
                schedules={state.schedules}
                holidays={state.holidays}
                attendance={state.attendance}
                workTasks={state.workTasks}
                toolLoans={state.toolLoans}
                taskToolRequests={state.taskToolRequests ?? []}
                leaveRequests={state.leaveRequests}
                geofenceSettings={state.geofenceSettings}
                workHourSettings={state.workHourSettings}
                announcements={state.announcements}
                attendanceCorrections={state.attendanceCorrections}
                payrollSettings={state.payrollSettings}
                salaryOverrides={state.salaryOverrides}
                overtimeRequests={state.overtimeRequests}
                company={state.company}
                onUpdateAttendance={handleUpdateAttendance}
                onUpdateWorkTaskStatus={handleUpdateWorkTaskStatus}
                onAddLeave={handleAddLeave}
                onAddAttendanceCorrection={handleAddAttendanceCorrection}
                onRequestToolReturn={handleTechnicianRequestToolReturn}
              />
            )}

            {activePage === 'pekerjaan' && (
              <WorkScheduleView
                company={state.company}
                divisions={state.divisions}
                employees={state.employees}
                schedules={state.schedules}
                holidays={state.holidays}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
                inventoryTypes={resolvedInventoryTypes}
                customersCatalog={state.customersCatalog}
                taskPresets={state.taskRoutinePresets}
                taskToolRequests={state.taskToolRequests ?? []}
                onSendTaskToolRequest={guardAction(
                  'pekerjaan',
                  'edit',
                  handleSendTaskToolRequest,
                  'mengirim permintaan ke gudang',
                )}
                onOpenWarehouseRequests={
                  canDo('tool', 'view') ? openWarehouseRequestsTab : undefined
                }
                onUpdateCompany={guardAction(
                  'struktur',
                  'edit',
                  handleUpdateCompany,
                  'mengubah profil perusahaan',
                )}
                onAddToolMaterial={guardAction(
                  'tool',
                  'create',
                  handleAddToolMaterial,
                  'menambah tool/material',
                )}
                onAddCustomer={guardAction(
                  'pelanggan',
                  'create',
                  handleAddCustomer,
                  'menambah pelanggan',
                )}
                onAddWorkTask={guardAction(
                  'pekerjaan',
                  'create',
                  handleAddWorkTask,
                  'menambah pekerjaan',
                )}
                onAddWorkTasksBatch={guardAction(
                  'pekerjaan',
                  'create',
                  handleAddWorkTasksBatch,
                  'menambah pekerjaan rutin',
                )}
                onUpdateWorkTask={guardAction(
                  'pekerjaan',
                  'edit',
                  handleUpdateWorkTask,
                  'mengubah pekerjaan',
                )}
                onUpdateWorkTaskStatus={guardAction(
                  'pekerjaan',
                  'edit',
                  handleUpdateWorkTaskStatus,
                  'mengubah status pekerjaan',
                )}
                onDeleteWorkTask={guardAction(
                  'pekerjaan',
                  'delete',
                  handleDeleteWorkTask,
                  'menghapus pekerjaan',
                )}
                onImportWorkTasks={guardAction(
                  'pekerjaan',
                  'create',
                  handleImportWorkTasks,
                  'mengimpor pekerjaan',
                )}
              />
            )}

            {activePage === 'pelanggan' && (
              <CustomersView
                customersCatalog={state.customersCatalog}
                workTasks={state.workTasks}
                pmRecords={state.pmRecords}
                customerPos={state.customerPos ?? []}
                projectInvoices={state.projectInvoices ?? []}
                divisions={state.divisions}
                employees={state.employees}
                onAddCustomer={guardAction(
                  'pelanggan',
                  'create',
                  handleAddCustomer,
                  'menambah pelanggan',
                )}
                onUpdateCustomerCatalog={guardAction(
                  'pelanggan',
                  'edit',
                  handleUpdateCustomerCatalog,
                  'mengubah pelanggan',
                )}
                onDeleteCustomer={guardAction(
                  'pelanggan',
                  'delete',
                  handleDeleteCustomer,
                  'menghapus pelanggan',
                )}
                onImportCustomers={guardAction(
                  'pelanggan',
                  'create',
                  handleImportCustomers,
                  'mengimpor pelanggan',
                )}
                onUpdateCustomerAcrossTasks={guardAction(
                  'pelanggan',
                  'edit',
                  handleUpdateCustomerAcrossTasks,
                  'memperbarui data pelanggan',
                )}
              />
            )}

            {activePage === 'penjualan' && (
              <SalesProjectsView
                company={state.company}
                customers={state.customersCatalog}
                catalog={state.toolsMaterialsCatalog}
                divisions={state.divisions}
                employees={state.employees}
                workTasks={state.workTasks}
                taskToolRequests={state.taskToolRequests ?? []}
                expenseClaims={state.expenseClaims}
                overtimeRequests={state.overtimeRequests}
                payrollSettings={state.payrollSettings}
                salaryOverrides={state.salaryOverrides}
                quotationWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'quotation')}
                reminderDaysBefore={resolveTelegramSettings(state.telegramSettings).invoiceReminderDaysBefore ?? 7}
                boqRecords={state.boqRecords ?? []}
                quotations={state.quotations ?? []}
                customerPos={state.customerPos ?? []}
                projectInvoices={state.projectInvoices ?? []}
                canCreate={canDo('penjualan', 'create')}
                canEdit={canDo('penjualan', 'edit')}
                canDelete={canDo('penjualan', 'delete')}
                canExport={canDo('penjualan', 'export')}
                onAddBoq={guardAction('penjualan', 'create', handleAddBoq, 'membuat BoQ')}
                onUpdateBoq={guardAction('penjualan', 'edit', handleUpdateBoq, 'mengubah BoQ')}
                onDeleteBoq={guardAction('penjualan', 'delete', handleDeleteBoq, 'menghapus BoQ')}
                onConvertBoqToQuotation={guardAction(
                  'penjualan',
                  'create',
                  handleConvertBoqToQuotation,
                  'membuat penawaran dari BoQ',
                )}
                onUpdateQuotation={guardAction(
                  'penjualan',
                  'edit',
                  handleUpdateQuotation,
                  'mengubah penawaran',
                )}
                onDeleteQuotation={guardAction(
                  'penjualan',
                  'delete',
                  handleDeleteQuotation,
                  'menghapus penawaran',
                )}
                onConvertQuotationToPo={guardAction(
                  'penjualan',
                  'create',
                  handleConvertQuotationToPo,
                  'mencatat PO pelanggan',
                )}
                onAddCustomerPo={guardAction(
                  'penjualan',
                  'create',
                  handleAddCustomerPo,
                  'mencatat PO pelanggan',
                )}
                onUpdateCustomerPo={guardAction(
                  'penjualan',
                  'edit',
                  handleUpdateCustomerPo,
                  'mengubah PO pelanggan',
                )}
                onDeleteCustomerPo={guardAction(
                  'penjualan',
                  'delete',
                  handleDeleteCustomerPo,
                  'menghapus PO pelanggan',
                )}
                onCreateTaskFromPo={guardAction(
                  'penjualan',
                  'create',
                  handleCreateTaskFromPo,
                  'menurunkan PO ke jadwal pekerjaan',
                )}
                onAddProjectInvoice={guardAction(
                  'penjualan',
                  'create',
                  handleAddProjectInvoice,
                  'membuat invoice proyek',
                )}
                onUpdateProjectInvoice={guardAction(
                  'penjualan',
                  'edit',
                  handleUpdateProjectInvoice,
                  'mengubah invoice proyek',
                )}
                onDeleteProjectInvoice={guardAction(
                  'penjualan',
                  'delete',
                  handleDeleteProjectInvoice,
                  'menghapus invoice proyek',
                )}
                onSubmitQuotationApproval={guardAction(
                  'penjualan',
                  'edit',
                  handleSubmitQuotationApproval,
                  'mengajukan approval penawaran',
                )}
                onSendInvoiceReminderDigest={handleSendInvoiceReminderDigest}
                onNavigateToTasks={() => setActivePage('pekerjaan')}
              />
            )}

            {activePage === 'tool' && (
              <ToolsMaterialsView
                companyName={state.company.name}
                items={state.toolsMaterialsCatalog}
                stockMovements={state.stockMovements}
                employees={state.employees}
                divisions={state.divisions}
                workTasks={state.workTasks}
                toolLoans={state.toolLoans}
                taskToolRequests={state.taskToolRequests ?? []}
                actorName={currentUser.displayName}
                openTabRequest={toolsTabRequest}
                onSyncAllLegacyTaskRequests={guardAction(
                  'tool',
                  'create',
                  handleSyncAllLegacyTaskRequests,
                  'menarik permintaan gudang lama',
                )}
                onMarkToolRequestPrepared={guardAction(
                  'tool',
                  'edit',
                  handleMarkToolRequestPrepared,
                  'menyiapkan permintaan gudang',
                )}
                onIssueTaskToolRequest={guardAction(
                  'tool',
                  'edit',
                  handleIssueTaskToolRequest,
                  'mencatat barang keluar gudang',
                )}
                onReturnTaskToolRequest={guardAction(
                  'tool',
                  'edit',
                  handleReturnTaskToolRequest,
                  'mencatat barang kembali gudang',
                )}
                onDeleteTaskToolRequest={guardAction(
                  'tool',
                  'delete',
                  handleDeleteTaskToolRequest,
                  'menghapus permintaan gudang',
                )}
                onAddItem={guardAction(
                  'tool',
                  'create',
                  handleAddToolMaterial,
                  'menambah item inventory',
                )}
                onUpdateItem={guardAction(
                  'tool',
                  'edit',
                  handleUpdateToolMaterial,
                  'mengubah item inventory',
                )}
                onDeleteItem={guardAction(
                  'tool',
                  'delete',
                  handleDeleteToolMaterial,
                  'menghapus item inventory',
                )}
                onAdjustStock={guardAction(
                  'tool',
                  'edit',
                  handleAdjustToolStock,
                  'menyesuaikan stok',
                )}
                onBorrowTool={guardAction(
                  'tool',
                  'create',
                  handleBorrowTool,
                  'mencatat peminjaman alat',
                )}
                onReturnTool={guardAction(
                  'tool',
                  'edit',
                  handleReturnTool,
                  'mencatat pengembalian alat',
                )}
                onImportItems={guardAction(
                  'tool',
                  'create',
                  handleImportTools,
                  'mengimpor data inventory',
                )}
                onTransferWarehouse={guardAction(
                  'tool',
                  'edit',
                  handleTransferWarehouseStock,
                  'mentransfer stok antar gudang',
                )}
                warehouses={state.warehouses ?? []}
                suppliers={state.suppliers ?? []}
                purchaseOrders={state.purchaseOrders ?? []}
                stockOpnames={state.stockOpnames ?? []}
                inventoryTypes={resolvedInventoryTypes}
                onAddInventoryType={guardAction('tool', 'create', handleAddInventoryType, 'menambah jenis inventory')}
                onRenameInventoryType={guardAction('tool', 'edit', handleRenameInventoryType, 'mengubah jenis inventory')}
                onDeleteInventoryType={guardAction('tool', 'delete', handleDeleteInventoryType, 'menghapus jenis inventory')}
                onResetInventoryTypes={guardAction('tool', 'edit', handleResetInventoryTypes, 'mereset jenis inventory')}
                onAddWarehouse={guardAction('tool', 'create', handleAddWarehouse, 'menambah gudang')}
                onUpdateWarehouse={guardAction('tool', 'edit', handleUpdateWarehouse, 'mengubah gudang')}
                onDeleteWarehouse={guardAction('tool', 'delete', handleDeleteWarehouse, 'menghapus gudang')}
                onAddSupplier={guardAction('tool', 'create', handleAddSupplier, 'menambah supplier')}
                onUpdateSupplier={guardAction('tool', 'edit', handleUpdateSupplier, 'mengubah supplier')}
                onDeleteSupplier={guardAction('tool', 'delete', handleDeleteSupplier, 'menghapus supplier')}
                onAddPurchaseOrder={guardAction('tool', 'create', handleAddPurchaseOrder, 'membuat PO')}
                onUpdatePurchaseOrderStatus={guardAction('tool', 'edit', handleUpdatePurchaseOrderStatus, 'mengubah status PO')}
                onDeletePurchaseOrder={guardAction('tool', 'delete', handleDeletePurchaseOrder, 'menghapus PO')}
                onSubmitStockOpname={guardAction('tool', 'edit', handleSubmitStockOpname, 'menyimpan stock opname')}
                canEdit={canDo('tool', 'edit')}
                canExport={canDo('tool', 'export')}
              />
            )}

            {activePage === 'tiket' && (
              <TicketsSlaView
                companyName={state.company.name}
                tickets={state.incidentTickets}
                divisions={state.divisions}
                employees={state.employees}
                customersCatalog={state.customersCatalog}
                onAddTicket={guardAction(
                  'tiket',
                  'create',
                  handleAddTicket,
                  'membuat tiket gangguan',
                )}
                onUpdateTicket={guardAction(
                  'tiket',
                  'edit',
                  handleUpdateTicket,
                  'mengubah tiket gangguan',
                )}
                onDeleteTicket={guardAction(
                  'tiket',
                  'delete',
                  handleDeleteTicket,
                  'menghapus tiket gangguan',
                )}
                canCreate={canDo('tiket', 'create')}
                canEdit={canDo('tiket', 'edit')}
                canDelete={canDo('tiket', 'delete')}
                canExport={canDo('tiket', 'export')}
              />
            )}

            {activePage === 'kpi' && (
              <KpiContractView
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                attendance={state.attendance}
                workTasks={state.workTasks}
                certifications={state.employeeCertifications}
                kpiEvaluations={state.kpiEvaluations}
                onUpdateEmployee={guardAction(
                  'kpi',
                  'edit',
                  handleUpdateEmployee,
                  'mengubah kontrak karyawan',
                )}
                onAddCertification={guardAction(
                  'kpi',
                  'create',
                  handleAddCertification,
                  'menambah sertifikasi teknis',
                )}
                onDeleteCertification={guardAction(
                  'kpi',
                  'delete',
                  handleDeleteCertification,
                  'menghapus sertifikasi teknis',
                )}
                onSaveKpiEvaluation={guardAction(
                  'kpi',
                  'edit',
                  handleSaveKpiEvaluation,
                  'menyimpan evaluasi KPI',
                )}
                canCreate={canDo('kpi', 'create')}
                canEdit={canDo('kpi', 'edit')}
                canDelete={canDo('kpi', 'delete')}
                canExport={canDo('kpi', 'export')}
              />
            )}

            {activePage === 'pm' && (
              <PmBastView
                company={state.company}
                divisions={state.divisions}
                employees={state.employees}
                customersCatalog={state.customersCatalog}
                workTasks={state.workTasks}
                catalog={state.toolsMaterialsCatalog}
                templates={state.pmTemplates}
                records={state.pmRecords}
                onAddTemplate={guardAction(
                  'pm',
                  'create',
                  handleAddPmTemplate,
                  'menambah template PM',
                )}
                onUpdateTemplate={guardAction(
                  'pm',
                  'edit',
                  handleUpdatePmTemplate,
                  'mengubah template PM',
                )}
                onDeleteTemplate={guardAction(
                  'pm',
                  'delete',
                  handleDeletePmTemplate,
                  'menghapus template PM',
                )}
                onAddRecord={guardAction(
                  'pm',
                  'create',
                  handleAddPmRecord,
                  'membuat dokumen PM/BAST',
                )}
                onUpdateRecord={guardAction(
                  'pm',
                  'edit',
                  handleUpdatePmRecord,
                  'mengubah dokumen PM/BAST',
                )}
                onDeleteRecord={guardAction(
                  'pm',
                  'delete',
                  handleDeletePmRecord,
                  'menghapus dokumen PM/BAST',
                )}
                canCreate={canDo('pm', 'create')}
                canEdit={canDo('pm', 'edit')}
                canDelete={canDo('pm', 'delete')}
                canExport={canDo('pm', 'export')}
              />
            )}

            {activePage === 'reimburse' && (
              <ReimbursementView
                role={accessProfile.role}
                activeEmployeeId={
                  currentUser.role === 'Karyawan' && currentUser.employeeId
                    ? currentUser.employeeId
                    : accessProfile.employeeId
                }
                employees={state.employees}
                customersCatalog={state.customersCatalog}
                workTasks={state.workTasks}
                claims={state.expenseClaims}
                onAddClaim={guardAction(
                  'reimburse',
                  'create',
                  handleAddExpenseClaim,
                  'mengajukan reimbursement',
                )}
                onUpdateStatus={guardAction(
                  'reimburse',
                  'approve',
                  handleUpdateExpenseClaimStatus,
                  'memproses persetujuan reimbursement',
                )}
                onDeleteClaim={guardAction(
                  'reimburse',
                  'delete',
                  handleDeleteExpenseClaim,
                  'menghapus pengajuan reimbursement',
                )}
                canCreate={canDo('reimburse', 'create')}
                canApprove={canDo('reimburse', 'approve')}
                canDelete={canDo('reimburse', 'delete')}
                canExport={canDo('reimburse', 'export')}
                approvalWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'reimburse')}
                divisions={state.divisions}
              />
            )}

            {activePage === 'pengajuan_pembelian' && (
              <PurchaseRequestsView
                role={accessProfile.role}
                activeEmployeeId={activeActorEmployeeId}
                divisions={scopedDivisions}
                allDivisions={state.divisions}
                employees={state.employees}
                catalog={state.toolsMaterialsCatalog}
                inventoryTypes={resolvedInventoryTypes}
                suppliers={state.suppliers ?? []}
                warehouses={state.warehouses ?? []}
                purchaseRequests={scopedPurchaseRequests}
                purchaseOrders={state.purchaseOrders ?? []}
                approvalWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'purchase_request')}
                canCreate={canDo('pengajuan_pembelian', 'create')}
                canApprove={canDo('pengajuan_pembelian', 'approve')}
                canDelete={canDo('pengajuan_pembelian', 'delete')}
                canConvertToPo={canDo('tool', 'create') || canDo('tool', 'edit')}
                canAddInventory={canDo('tool', 'create') || canDo('pengajuan_pembelian', 'create')}
                onAddInventoryItem={handleAddInventoryFromPr}
                onAddPurchaseRequest={guardAction(
                  'pengajuan_pembelian',
                  'create',
                  handleAddPurchaseRequest,
                  'membuat pengajuan pembelian perangkat',
                )}
                onUpdateStatus={guardAction(
                  'pengajuan_pembelian',
                  'approve',
                  handleUpdatePurchaseRequestStatus,
                  'memproses persetujuan pengajuan pembelian',
                )}
                onDeletePurchaseRequest={guardAction(
                  'pengajuan_pembelian',
                  'delete',
                  handleDeletePurchaseRequest,
                  'menghapus pengajuan pembelian perangkat',
                )}
                onConvertToPo={guardAction(
                  'tool',
                  'create',
                  handleConvertPurchaseRequestToPo,
                  'mengonversi PR menjadi PO',
                )}
              />
            )}

            {activePage === 'onboarding' && (
              <OnboardingView
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                plans={state.lifecyclePlans}
                onAddPlan={guardAction(
                  'onboarding',
                  'create',
                  handleAddLifecyclePlan,
                  'membuat checklist onboarding/offboarding',
                )}
                onUpdatePlan={guardAction(
                  'onboarding',
                  'edit',
                  handleUpdateLifecyclePlan,
                  'memperbarui checklist onboarding/offboarding',
                )}
                onDeletePlan={guardAction(
                  'onboarding',
                  'delete',
                  handleDeleteLifecyclePlan,
                  'menghapus checklist onboarding/offboarding',
                )}
                canCreate={canDo('onboarding', 'create')}
                canEdit={canDo('onboarding', 'edit')}
                canDelete={canDo('onboarding', 'delete')}
              />
            )}

            {activePage === 'dokumen' && (
              <DocumentsView
                customersCatalog={state.customersCatalog}
                documents={state.documents}
                actorName={currentUser.displayName}
                onAddDocument={guardAction(
                  'dokumen',
                  'create',
                  handleAddDocument,
                  'menambah dokumen/SOP',
                )}
                onUpdateDocument={guardAction(
                  'dokumen',
                  'edit',
                  handleUpdateDocument,
                  'mengubah dokumen/SOP',
                )}
                onDeleteDocument={guardAction(
                  'dokumen',
                  'delete',
                  handleDeleteDocument,
                  'menghapus dokumen/SOP',
                )}
                canCreate={canDo('dokumen', 'create')}
                canEdit={canDo('dokumen', 'edit')}
                canDelete={canDo('dokumen', 'delete')}
              />
            )}

            {activePage === 'preset' && (
              <RoutinePresetsView
                shiftPresets={state.shiftRosterPresets}
                taskPresets={state.taskRoutinePresets}
                onAddShiftPreset={guardAction(
                  'preset',
                  'create',
                  handleAddShiftPreset,
                  'menambah preset shift',
                )}
                onUpdateShiftPreset={guardAction(
                  'preset',
                  'edit',
                  handleUpdateShiftPreset,
                  'mengubah preset shift',
                )}
                onDeleteShiftPreset={guardAction(
                  'preset',
                  'delete',
                  handleDeleteShiftPreset,
                  'menghapus preset shift',
                )}
                onAddTaskPreset={guardAction(
                  'preset',
                  'create',
                  handleAddTaskPreset,
                  'menambah preset pekerjaan',
                )}
                onUpdateTaskPreset={guardAction(
                  'preset',
                  'edit',
                  handleUpdateTaskPreset,
                  'mengubah preset pekerjaan',
                )}
                onDeleteTaskPreset={guardAction(
                  'preset',
                  'delete',
                  handleDeleteTaskPreset,
                  'menghapus preset pekerjaan',
                )}
                onRestoreDefaults={guardAction(
                  'preset',
                  'edit',
                  handleRestoreDefaultPresets,
                  'memulihkan preset default',
                )}
              />
            )}

            {activePage === 'laporan' && (
              <ReportsView
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
                canExport={canDo('laporan', 'export')}
              />
            )}

            {activePage === 'lembur' && (
              <OvertimeSwapView
                role={accessProfile.role}
                activeEmployeeId={accessProfile.employeeId}
                divisions={scopedDivisions}
                employees={scopedEmployees}
                schedules={state.schedules}
                workHourSettings={state.workHourSettings}
                overtimeRequests={scopedOvertimeRequests}
                shiftSwapRequests={scopedShiftSwapRequests}
                onAddOvertime={handleAddOvertime}
                onUpdateOvertimeStatus={handleUpdateOvertimeStatus}
                onDeleteOvertime={handleDeleteOvertime}
                onAddShiftSwap={handleAddShiftSwap}
                onUpdateShiftSwapStatus={handleUpdateShiftSwapStatus}
                onDeleteShiftSwap={handleDeleteShiftSwap}
                canCreateOverride={hasPermission(
                  state.rolePermissions,
                  accessProfile.role,
                  'lembur',
                  'create',
                )}
                canApproveOverride={hasPermission(
                  state.rolePermissions,
                  accessProfile.role,
                  'lembur',
                  'approve',
                )}
                canDeleteOverride={hasPermission(
                  state.rolePermissions,
                  accessProfile.role,
                  'lembur',
                  'delete',
                )}
                overtimeWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'lembur')}
                shiftSwapWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'tukar_shift')}
                allDivisions={state.divisions}
              />
            )}

            {activePage === 'payroll' && (
              <PayrollView
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                attendance={state.attendance}
                schedules={state.schedules}
                settings={state.payrollSettings}
                overrides={state.salaryOverrides}
                overtimeRequests={state.overtimeRequests}
                onUpdateSettings={guardAction(
                  'payroll',
                  'edit',
                  handleUpdatePayrollSettings,
                  'mengubah aturan payroll',
                )}
                onUpdateOverride={guardAction(
                  'payroll',
                  'edit',
                  handleUpdateSalaryOverride,
                  'mengubah tarif khusus karyawan',
                )}
                canEdit={canDo('payroll', 'edit')}
                canExport={canDo('payroll', 'export')}
              />
            )}

            {activePage === 'struktur' && (
              <OrgStructureView
                company={state.company}
                divisions={state.divisions}
                employees={state.employees}
                onUpdateCompany={guardAction(
                  'struktur',
                  'edit',
                  handleUpdateCompany,
                  'mengubah profil perusahaan',
                )}
                onAddDivision={guardAction(
                  'struktur',
                  'create',
                  handleAddDivision,
                  'menambah divisi',
                )}
                onLoadDefaultDivisions={guardAction(
                  'struktur',
                  'create',
                  handleLoadDefaultDivisions,
                  'memuat divisi default',
                )}
                onUpdateDivision={guardAction(
                  'struktur',
                  'edit',
                  handleUpdateDivision,
                  'mengubah divisi',
                )}
                onDeleteDivision={guardAction(
                  'struktur',
                  'delete',
                  handleDeleteDivision,
                  'menghapus divisi',
                )}
                onReorderDivision={guardAction(
                  'struktur',
                  'edit',
                  handleReorderDivision,
                  'mengurutkan divisi',
                )}
                onAddEmployee={guardAction(
                  'karyawan',
                  'create',
                  handleAddEmployee,
                  'menambah karyawan',
                )}
                onUpdateEmployee={guardAction(
                  'karyawan',
                  'edit',
                  handleUpdateEmployee,
                  'mengubah karyawan',
                )}
                onDeleteEmployee={guardAction(
                  'karyawan',
                  'delete',
                  handleDeleteEmployee,
                  'menghapus karyawan',
                )}
                onMoveEmployeeToDivision={guardAction(
                  'struktur',
                  'edit',
                  handleMoveEmployeeToDivision,
                  'memindahkan karyawan',
                )}
                onBulkMoveEmployeesToDivision={guardAction(
                  'struktur',
                  'edit',
                  handleBulkMoveEmployeesToDivision,
                  'memindahkan karyawan massal',
                )}
                onReorderEmployeeInDivision={guardAction(
                  'struktur',
                  'edit',
                  handleReorderEmployeeInDivision,
                  'mengurutkan anggota divisi',
                )}
              />
            )}

            {activePage === 'karyawan' && (
              <EmployeesView
                divisions={scopedDivisions}
                employees={scopedEmployees}
                leaveRequests={scopedLeaveRequests}
                onAddEmployee={guardAction(
                  'karyawan',
                  'create',
                  handleAddEmployee,
                  'menambah karyawan',
                )}
                onUpdateEmployee={guardAction(
                  'karyawan',
                  'edit',
                  handleUpdateEmployee,
                  'mengubah karyawan',
                )}
                onDeleteEmployee={guardAction(
                  'karyawan',
                  'delete',
                  handleDeleteEmployee,
                  'menghapus karyawan',
                )}
                onLoadDefaultDivisions={
                  canDo('struktur', 'create') ? handleLoadDefaultDivisions : undefined
                }
                canCreate={canDo('karyawan', 'create')}
                canEdit={canDo('karyawan', 'edit')}
                canDelete={canDo('karyawan', 'delete')}
                canExport={canDo('karyawan', 'export')}
              />
            )}

            {activePage === 'cuti' && (
              <LeaveView
                divisions={scopedDivisions}
                employees={scopedEmployees}
                leaveRequests={scopedLeaveRequests}
                onAddLeave={handleAddLeave}
                onUpdateLeaveStatus={handleUpdateLeaveStatus}
                onDeleteLeave={handleDeleteLeave}
                canCreate={canDo('cuti', 'create')}
                canApprove={canDo('cuti', 'approve')}
                canDelete={canDo('cuti', 'delete')}
                approvalWorkflow={getWorkflowForModule(activeApprovalWorkflows, 'cuti')}
                allDivisions={state.divisions}
              />
            )}

            {activePage === 'absensi' && (
              <AttendanceView
                divisions={scopedDivisions}
                employees={scopedEmployees}
                schedules={state.schedules}
                holidays={state.holidays}
                attendance={state.attendance}
                selectedDate={attendanceDate}
                onChangeDate={setAttendanceDate}
                onUpdateAttendance={guardAction(
                  'absensi',
                  'edit',
                  handleUpdateAttendance,
                  'mengubah data absensi',
                )}
                onSyncFromSchedule={guardAction(
                  'absensi',
                  'edit',
                  handleSyncAttendanceFromSchedule,
                  'mengisi absensi dari jadwal',
                )}
                onSyncMonthFromSchedule={guardAction(
                  'absensi',
                  'edit',
                  handleSyncAttendanceMonth,
                  'mengisi absensi 1 bulan',
                )}
                onBulkUpdateAttendance={guardAction(
                  'absensi',
                  'edit',
                  handleBulkUpdateAttendance,
                  'memperbarui absensi massal',
                )}
                onClearDate={guardAction(
                  'absensi',
                  'delete',
                  handleClearAttendanceDate,
                  'membersihkan absensi harian',
                )}
                geofenceSettings={state.geofenceSettings}
                onUpdateGeofenceSettings={handleUpdateGeofenceSettings}
                workHourSettings={state.workHourSettings}
                onUpdateWorkHourSettings={handleUpdateWorkHourSettings}
                attendanceCorrections={scopedAttendanceCorrections}
                onUpdateCorrectionStatus={handleUpdateAttendanceCorrectionStatus}
                onDeleteCorrection={handleDeleteAttendanceCorrection}
                onImportAttendanceRecords={handleImportAttendanceRecords}
                canEdit={canDo('absensi', 'edit')}
                canApprove={canDo('absensi', 'approve')}
                canDelete={canDo('absensi', 'delete')}
                canExport={canDo('absensi', 'export')}
              />
            )}

            {activePage === 'audit' && (
              <AuditLogView
                logs={state.auditLogs}
                onClearLogs={handleClearAuditLogs}
                canExport={hasPermission(
                  state.rolePermissions,
                  accessProfile.role,
                  'audit',
                  'export',
                )}
                canDelete={hasPermission(
                  state.rolePermissions,
                  accessProfile.role,
                  'audit',
                  'delete',
                )}
              />
            )}

            {activePage === 'rbac' && (
              <RbacView
                rolePermissions={state.rolePermissions}
                divisions={state.divisions}
                employees={state.employees}
                userAccounts={state.userAccounts}
                currentUserId={currentUserId}
                activeRole={accessProfile.role}
                activeEmployeeId={accessProfile.employeeId}
                onTogglePermission={handleTogglePermission}
                onSetRowPermissions={handleSetRowPermissions}
                onRestoreDefaults={handleRestoreRbacDefaults}
                onChangeEmployeeRole={handleChangeEmployeeRole}
                onSimulateEmployee={handleSimulateEmployee}
                onCreateAccount={handleCreateAccount}
                onUpdateAccount={handleUpdateAccount}
                onDeleteAccount={handleDeleteAccount}
              />
            )}
          </main>
        </div>
      </div>

      {/* Global Search Command Palette (Ctrl+K) */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        navItems={allowedNavItems}
        employees={state.employees}
        customers={state.customersCatalog}
        workTasks={state.workTasks}
        tools={state.toolsMaterialsCatalog}
        onNavigate={(page, hint) => {
          setActivePage(page);
          if (hint) {
            showToast(`Membuka ${hint}`);
          }
        }}
      />

      {/* Backup / Restore Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onImportState={(next) => {
          setState({
            ...next,
            auditLogs: appendAudit(next, 'Sistem', 'Impor Backup JSON', 'Data aplikasi dipulihkan dari file backup.'),
          });
          if (!next.userAccounts.some((a) => a.id === currentUserId && a.status === 'Aktif')) {
            setCurrentUserId(null);
          }
          showToast('Data backup berhasil dimuat.');
        }}
        onResetState={() => {
          const fresh = createInitialState();
          setState({
            ...fresh,
            auditLogs: appendAudit(fresh, 'Sistem', 'Reset Data', 'Seluruh data aplikasi direset ke awal.'),
          });
          setCurrentUserId(null);
          setSettingsOpen(false);
          setScheduleYear(2027);
          setScheduleMonthIndex(0);
          setAttendanceDate('2027-01-01');
          showToast('Seluruh data telah dihapus.');
        }}
        onUpdateTelegramSettings={(next) => {
          setState((prev) => ({
            ...prev,
            telegramSettings: next,
          }));
        }}
      />

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
