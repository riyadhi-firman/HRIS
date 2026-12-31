import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  ListChecks,
  MapPin,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Radio,
  Receipt,
  Repeat,
  Search,
  Settings2,
  Table2,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  CustomerItem,
  Division,
  Employee,
  GeofenceSettings,
  Holiday,
  IncidentTicket,
  NocJobRequest,
  ScheduleMap,
  TaskRoutinePreset,
  TaskToolRequest,
  ToolMaterialItem,
  ToolMaterialType,
  WorkTask,
  WorkTaskPriority,
  WorkTaskStatus,
} from '../types';
import { formatSpkNumber } from '../utils/spk';
import { getGoogleMapsLabel, resolveGoogleMapsUrl } from '../utils/maps';
import {
  ChecklistProgressModal,
  RecurringTaskModal,
  SpkSettingsModal,
} from './WorkScheduleModals';
import { TaskEvidenceModal } from './TaskEvidenceModal';
import {
  downloadCSV,
  formatDateISO,
  formatDisplayDateID,
  formatHolidayFooterLabel,
  getMonthDays,
  MONTH_NAMES_ID,
  MONTH_NAMES_TITLE_ID,
} from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';
import {
  downloadWorkTasksTemplate,
  exportWorkTasksToExcel,
  ParsedExcelRow,
  parseWorkTasksExcelFile,
} from '../utils/workTaskExcel';
import {
  exportWorkTasksMatrixPdf,
  exportWorkTasksTablePdf,
} from '../utils/pdfExport';
import {
  ensureToolLineSelected,
  findToolLineQty,
  isLowStock,
  isOutOfStock,
  parseToolLine,
  setToolLineQty,
  splitToolLines,
  toggleToolLine,
} from '../utils/toolUsage';
import {
  getInventoryTypeStyle,
  resolveInventoryTypes,
} from '../utils/inventoryTypes';
import { TASK_TOOL_REQUEST_STATUS_STYLE } from '../utils/taskToolRequest';
import { countPendingNocRequests } from '../utils/nocRequest';
import {
  NocJobRequestsPanel,
  NocRequestFormPayload,
  ScheduleNocRequestPayload,
} from './NocJobRequestsPanel';
import { OpsMapPanel } from './OpsMapPanel';
import { TeamWorkloadHeatmap } from './TeamWorkloadHeatmap';

interface WorkScheduleViewProps {
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  workTasks: WorkTask[];
  toolsCatalog: ToolMaterialItem[];
  inventoryTypes?: string[];
  customersCatalog: CustomerItem[];
  taskPresets: TaskRoutinePreset[];
  taskToolRequests?: TaskToolRequest[];
  onSendTaskToolRequest?: (task: WorkTask) => void;
  onOpenWarehouseRequests?: () => void;
  onUpdateCompany: (company: CompanyProfile) => void;
  onAddToolMaterial: (item: Omit<ToolMaterialItem, 'id'>) => void;
  onAddCustomer: (item: Omit<CustomerItem, 'id'>) => void;
  onAddWorkTask: (task: Omit<WorkTask, 'id' | 'createdAt'>) => void;
  onAddWorkTasksBatch: (tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>) => void;
  onUpdateWorkTask: (task: WorkTask) => void;
  onUpdateWorkTaskStatus: (taskId: string, status: WorkTaskStatus) => void;
  onDeleteWorkTask: (taskId: string) => void;
  onImportWorkTasks: (
    tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>,
    mode: 'append' | 'replace',
  ) => void;
  allDivisions?: Division[];
  nocJobRequests?: NocJobRequest[];
  incidentTickets?: IncidentTicket[];
  leaderScopeDivisionIds?: Set<string> | null;
  canCreateNocRequest?: boolean;
  canEditNocRequest?: boolean;
  canDeleteNocRequest?: boolean;
  onAddNocJobRequest?: (payload: NocRequestFormPayload) => void;
  onUpdateNocJobRequest?: (req: NocJobRequest) => void;
  onDeleteNocJobRequest?: (id: string) => void;
  onScheduleNocJobRequest?: (requestId: string, payload: ScheduleNocRequestPayload) => void;
  onRejectNocJobRequest?: (requestId: string, reason: string) => void;
  openTabRequest?: {
    tab: ViewMode;
    key: number;
  } | null;
  prefillNocTicket?: IncidentTicket | null;
  onClearPrefillNocTicket?: () => void;
  geofenceSettings?: GeofenceSettings;
  onCreatePmFromTask?: (task: WorkTask) => void;
  onOpenPoInvoice?: (customerPoId: string) => void;
}

import {
  addDaysISO,
  BOARD_COLUMNS,
  CALENDAR_DAY_HEADERS,
  MATRIX_STATUS_CELL,
  PRIORITIES,
  PRIORITY_STYLE,
  SHIFT_CONFLICT_LABEL,
  STATUS_STYLE,
  STATUSES,
  WorkViewMode as ViewMode,
} from '../modules/work/workScheduleConfig';
import { getLocalTodayISO as getTodayISO } from '../modules/shared';

export const WorkScheduleView: React.FC<WorkScheduleViewProps> = ({
  company,
  divisions,
  employees,
  schedules,
  holidays,
  workTasks,
  toolsCatalog,
  inventoryTypes,
  customersCatalog,
  taskPresets,
  taskToolRequests = [],
  onSendTaskToolRequest,
  onOpenWarehouseRequests,
  onUpdateCompany,
  onAddToolMaterial,
  onAddCustomer,
  onAddWorkTask,
  onAddWorkTasksBatch,
  onUpdateWorkTask,
  onUpdateWorkTaskStatus,
  onDeleteWorkTask,
  onImportWorkTasks,
  allDivisions,
  nocJobRequests = [],
  incidentTickets = [],
  leaderScopeDivisionIds = null,
  canCreateNocRequest = true,
  canEditNocRequest = true,
  canDeleteNocRequest = true,
  onAddNocJobRequest,
  onUpdateNocJobRequest,
  onDeleteNocJobRequest,
  onScheduleNocJobRequest,
  onRejectNocJobRequest,
  openTabRequest,
  prefillNocTicket,
  onClearPrefillNocTicket,
  geofenceSettings,
  onCreatePmFromTask,
  onOpenPoInvoice,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const now = new Date();

  const [viewMode, setViewMode] = useState<ViewMode>(
    openTabRequest?.tab ?? 'table',
  );
  const pendingNocCount = useMemo(
    () => countPendingNocRequests(nocJobRequests),
    [nocJobRequests],
  );

  useEffect(() => {
    if (openTabRequest) {
      setViewMode(openTabRequest.tab);
    }
  }, [openTabRequest]);
  const [calendarScope, setCalendarScope] = useState<'month' | 'week'>('month');
  const [weekAnchorDate, setWeekAnchorDate] = useState(todayISO);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDivisionId, setFilterDivisionId] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | WorkTaskStatus>('all');
  const [filterPriority, setFilterPriority] = useState<'all' | WorkTaskPriority>('all');
  const [filterMonth, setFilterMonth] = useState(''); // YYYY-MM or ''
  const [filterDateFrom, setFilterDateFrom] = useState(''); // YYYY-MM-DD or ''
  const [filterDateTo, setFilterDateTo] = useState(''); // YYYY-MM-DD or ''
  const [spkTask, setSpkTask] = useState<WorkTask | null>(null);
  const [evidenceTask, setEvidenceTask] = useState<WorkTask | null>(null);
  const [checklistTask, setChecklistTask] = useState<WorkTask | null>(null);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [spkSettingsOpen, setSpkSettingsOpen] = useState(false);

  // Shared month navigation for Matrix & Calendar views
  const [monthYear, setMonthYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());

  // Inline quick-add row state inside the main table
  const [quickDate, setQuickDate] = useState(todayISO);
  const [quickCategory, setQuickCategory] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCustomerName, setQuickCustomerName] = useState('');
  const [quickCustomerPic, setQuickCustomerPic] = useState('');
  const [quickCustomerAddress, setQuickCustomerAddress] = useState('');
  const [quickCustomerMapsUrl, setQuickCustomerMapsUrl] = useState('');
  const [quickCustomerService, setQuickCustomerService] = useState('');
  const [quickDivId, setQuickDivId] = useState('');
  const [quickTeamIds, setQuickTeamIds] = useState<string[]>([]);
  const [quickTools, setQuickTools] = useState('');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickPriority, setQuickPriority] = useState<WorkTaskPriority>('Sedang');
  const [quickStatus, setQuickStatus] = useState<WorkTaskStatus>('Belum Mulai');
  const [quickError, setQuickError] = useState('');

  // Fixed popover for multi-select Tim in quick-add row (avoids clipping inside overflow-x-auto)
  const [teamPopoverRect, setTeamPopoverRect] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [quickTeamSearch, setQuickTeamSearch] = useState('');
  const teamPopoverRef = useRef<HTMLDivElement | null>(null);
  const teamTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Fixed popover for multi-select Tool / Material in quick-add row
  const [toolPopoverRect, setToolPopoverRect] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [quickToolSearch, setQuickToolSearch] = useState('');
  const allInventoryTypes = useMemo(
    () => resolveInventoryTypes(inventoryTypes, toolsCatalog),
    [inventoryTypes, toolsCatalog],
  );
  const [quickToolTypeFilter, setQuickToolTypeFilter] = useState<'all' | ToolMaterialType>('all');
  const [showQuickCreateTool, setShowQuickCreateTool] = useState(false);
  const [newQuickToolCode, setNewQuickToolCode] = useState('');
  const [newQuickToolName, setNewQuickToolName] = useState('');
  const [newQuickToolType, setNewQuickToolType] = useState<ToolMaterialType>('Tool');
  const [newQuickToolUnit, setNewQuickToolUnit] = useState('Unit');
  const [newQuickToolStock, setNewQuickToolStock] = useState('1');
  const [newQuickToolError, setNewQuickToolError] = useState('');
  const toolPopoverRef = useRef<HTMLDivElement | null>(null);
  const toolTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Fixed popover for selecting / creating Master Data Pelanggan in quick-add row
  const [customerPopoverRect, setCustomerPopoverRect] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [quickCustomerSearch, setQuickCustomerSearch] = useState('');
  const [showQuickCreateCustomer, setShowQuickCreateCustomer] = useState(false);
  const [newQuickCustName, setNewQuickCustName] = useState('');
  const [newQuickCustPic, setNewQuickCustPic] = useState('');
  const [newQuickCustAddress, setNewQuickCustAddress] = useState('');
  const [newQuickCustService, setNewQuickCustService] = useState('');
  const [newQuickCustError, setNewQuickCustError] = useState('');
  const customerPopoverRef = useRef<HTMLDivElement | null>(null);
  const customerTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Drag & drop state for board
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<WorkTaskStatus | null>(null);

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<WorkTask | null>(null);
  const [formDate, setFormDate] = useState(todayISO);
  const [formCategory, setFormCategory] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCustomerName, setFormCustomerName] = useState('');
  const [formCustomerPic, setFormCustomerPic] = useState('');
  const [formCustomerAddress, setFormCustomerAddress] = useState('');
  const [formCustomerMapsUrl, setFormCustomerMapsUrl] = useState('');
  const [formCustomerService, setFormCustomerService] = useState('');
  const [formDivisionId, setFormDivisionId] = useState('');
  const [formAssigneeIds, setFormAssigneeIds] = useState<string[]>([]);
  const [formToolsMaterials, setFormToolsMaterials] = useState('');
  const [formUsedSerials, setFormUsedSerials] = useState<
    Array<{ itemId: string; itemCode: string; itemName: string; serialNumber: string }>
  >([]);
  const [formPriority, setFormPriority] = useState<WorkTaskPriority>('Sedang');
  const [formStatus, setFormStatus] = useState<WorkTaskStatus>('Belum Mulai');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [formToolSearch, setFormToolSearch] = useState('');
  const [formToolTypeFilter, setFormToolTypeFilter] = useState<'all' | ToolMaterialType>('all');
  const [showFormCreateTool, setShowFormCreateTool] = useState(false);
  const [newFormToolCode, setNewFormToolCode] = useState('');
  const [newFormToolName, setNewFormToolName] = useState('');
  const [newFormToolType, setNewFormToolType] = useState<ToolMaterialType>('Tool');
  const [newFormToolUnit, setNewFormToolUnit] = useState('Unit');
  const [newFormToolStock, setNewFormToolStock] = useState('1');
  const [newFormToolError, setNewFormToolError] = useState('');
  const [formCustomerSearch, setFormCustomerSearch] = useState('');
  const [showFormCreateCustomer, setShowFormCreateCustomer] = useState(false);
  const [newFormCustName, setNewFormCustName] = useState('');
  const [newFormCustPic, setNewFormCustPic] = useState('');
  const [newFormCustAddress, setNewFormCustAddress] = useState('');
  const [newFormCustService, setNewFormCustService] = useState('');
  const [newFormCustError, setNewFormCustError] = useState('');

  // Excel import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<ParsedExcelRow[]>([]);
  const [importSkipped, setImportSkipped] = useState(0);
  const [importError, setImportError] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const openImportModal = () => {
    setImportFileName('');
    setImportRows([]);
    setImportSkipped(0);
    setImportError('');
    setImportMode('append');
    setImportModalOpen(true);
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);
    setImportError('');
    setImportFileName(file.name);
    const result = await parseWorkTasksExcelFile(file, divisions, employees);
    setImportLoading(false);
    if (result.error) {
      setImportRows([]);
      setImportSkipped(result.skippedCount);
      setImportError(result.error);
    } else {
      setImportRows(result.rows);
      setImportSkipped(result.skippedCount);
    }
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (importRows.length === 0) return;
    onImportWorkTasks(
      importRows.map((r) => r.task),
      importMode,
    );
    setImportModalOpen(false);
  };

  // Close quick-add team popover on outside click or Escape
  useEffect(() => {
    if (!teamPopoverRect) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        teamPopoverRef.current?.contains(target) ||
        teamTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setTeamPopoverRect(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTeamPopoverRect(null);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [teamPopoverRect]);

  // Close quick-add tool/material popover on outside click or Escape
  useEffect(() => {
    if (!toolPopoverRect) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        toolPopoverRef.current?.contains(target) ||
        toolTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setToolPopoverRect(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolPopoverRect(null);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [toolPopoverRect]);

  // Close quick-add customer popover on outside click or Escape
  useEffect(() => {
    if (!customerPopoverRect) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        customerPopoverRef.current?.contains(target) ||
        customerTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setCustomerPopoverRect(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCustomerPopoverRect(null);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [customerPopoverRect]);

  const orderedDivisions = useMemo(
    () => getTreeOrderedDivisions(divisions),
    [divisions],
  );

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    divisions.forEach((d) => map.set(d.id, d));
    return map;
  }, [divisions]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const taskToolRequestByTaskId = useMemo(() => {
    const map = new Map<string, TaskToolRequest>();
    taskToolRequests.forEach((r) => map.set(r.taskId, r));
    return map;
  }, [taskToolRequests]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    holidays.forEach((h) => map.set(h.date, h));
    return map;
  }, [holidays]);

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.status === 'Aktif')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  // Collect unique previously entered categories for datalist autocomplete
  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    workTasks.forEach((t) => {
      if (t.category.trim()) set.add(t.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workTasks]);

  // Unified customer directory combining Master Data Pelanggan + Jadwal Pekerjaan
  const customerDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        pic: string;
        address: string;
        service: string;
        mapsUrl?: string;
        sortKey: string;
        inCatalog: boolean;
      }
    >();
    customersCatalog.forEach((c) => {
      const name = c.name.trim();
      if (!name) return;
      map.set(name.toLowerCase(), {
        name,
        pic: c.pic.trim(),
        address: c.address.trim(),
        service: c.service.trim(),
        mapsUrl: c.mapsUrl?.trim() || undefined,
        sortKey: '9999-99-99|z',
        inCatalog: true,
      });
    });
    workTasks.forEach((t) => {
      const name = t.customerName.trim();
      if (!name) return;
      const key = name.toLowerCase();
      const sortKey = `${t.date}|${t.updatedAt ?? t.createdAt}`;
      const existing = map.get(key);
      if (existing?.inCatalog) {
        // Keep master record authoritative, fill only blank fields
        map.set(key, {
          ...existing,
          pic: existing.pic || t.customerPic.trim(),
          address: existing.address || t.customerAddress.trim(),
          service: existing.service || t.customerService.trim(),
          mapsUrl: existing.mapsUrl || t.customerMapsUrl?.trim() || undefined,
        });
      } else if (!existing || sortKey >= existing.sortKey) {
        map.set(key, {
          name,
          pic: t.customerPic.trim() || existing?.pic || '',
          address: t.customerAddress.trim() || existing?.address || '',
          service: t.customerService.trim() || existing?.service || '',
          mapsUrl: t.customerMapsUrl?.trim() || existing?.mapsUrl || undefined,
          sortKey,
          inCatalog: false,
        });
      }
    });
    return map;
  }, [customersCatalog, workTasks]);

  const customerList = useMemo(
    () => Array.from(customerDirectory.values()).sort((a, b) => a.name.localeCompare(b.name)),
    [customerDirectory],
  );

  const existingCustomerNames = useMemo(
    () => customerList.map((c) => c.name),
    [customerList],
  );

  const monthDays = useMemo(
    () => getMonthDays(monthYear, monthIndex),
    [monthYear, monthIndex],
  );

  const monthHolidays = useMemo(() => {
    const prefix = `${monthYear}-${String(monthIndex + 1).padStart(2, '0')}-`;
    return holidays
      .filter((h) => h.date.startsWith(prefix))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [holidays, monthYear, monthIndex]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allowedDivIds =
      filterDivisionId === 'all'
        ? null
        : getDivisionSubtreeIds(divisions, filterDivisionId);

    return workTasks
      .filter((task) => {
        if (allowedDivIds && !allowedDivIds.has(task.divisionId)) return false;
        if (filterStatus !== 'all' && task.status !== filterStatus) return false;
        if (filterPriority !== 'all' && task.priority !== filterPriority) return false;
        if (filterMonth && !task.date.startsWith(filterMonth)) return false;
        if (filterDateFrom && task.date < filterDateFrom) return false;
        if (filterDateTo && task.date > filterDateTo) return false;
        if (q) {
          const teamNames = task.assigneeIds
            .map((id) => employeeMap.get(id)?.name ?? '')
            .join(' ')
            .toLowerCase();
          const divName = divisionMap.get(task.divisionId)?.name.toLowerCase() ?? '';
          const match =
            task.title.toLowerCase().includes(q) ||
            task.category.toLowerCase().includes(q) ||
            task.description.toLowerCase().includes(q) ||
            task.customerName.toLowerCase().includes(q) ||
            task.customerPic.toLowerCase().includes(q) ||
            task.customerAddress.toLowerCase().includes(q) ||
            task.customerService.toLowerCase().includes(q) ||
            task.toolsMaterials.toLowerCase().includes(q) ||
            task.notes.toLowerCase().includes(q) ||
            teamNames.includes(q) ||
            divName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp;
        return a.title.localeCompare(b.title);
      });
  }, [
    workTasks,
    searchQuery,
    filterDivisionId,
    filterStatus,
    filterPriority,
    filterMonth,
    filterDateFrom,
    filterDateTo,
    divisions,
    employeeMap,
    divisionMap,
  ]);

  // Automatic team conflict detector (checks shift roster L/C/S/I, national holidays, + same-day overlapping work tasks)
  const getEmployeeConflicts = (
    empId: string,
    dateISO: string,
    excludeTaskId?: string,
  ): string[] => {
    if (!dateISO) return [];
    const warnings: string[] = [];
    const monthKey = dateISO.slice(0, 7);
    const dayNum = String(Number(dateISO.slice(8, 10)));
    const shiftCode = schedules[monthKey]?.[empId]?.[dayNum] ?? '';
    if (shiftCode && SHIFT_CONFLICT_LABEL[shiftCode]) {
      warnings.push(SHIFT_CONFLICT_LABEL[shiftCode]);
    } else {
      const holiday = holidays.find((h) => h.date === dateISO);
      if (holiday && shiftCode !== 'M') {
        warnings.push(`Libur Nasional (${holiday.name})`);
      }
    }
    const overlapCount = workTasks.filter(
      (t) =>
        t.id !== excludeTaskId &&
        t.date === dateISO &&
        t.status !== 'Ditunda' &&
        t.assigneeIds.includes(empId),
    ).length;
    if (overlapCount > 0) {
      warnings.push(`${overlapCount} tugas lain`);
    }
    return warnings;
  };

  const handlePrintSPK = () => {
    document.body.classList.add('printing-spk');
    const cleanup = () => {
      document.body.classList.remove('printing-spk');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      // Fallback cleanup in case browser does not fire afterprint
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  const matrixTasks = useMemo(() => {
    if (monthDays.length === 0) return [];
    const firstDay = monthDays[0].dateISO;
    const lastDay = monthDays[monthDays.length - 1].dateISO;
    return filteredTasks.filter((t) => t.date >= firstDay && t.date <= lastDay);
  }, [filteredTasks, monthDays]);

  const stats = useMemo(() => {
    const total = workTasks.length;
    const belumMulai = workTasks.filter((t) => t.status === 'Belum Mulai').length;
    const berjalan = workTasks.filter((t) => t.status === 'Berjalan').length;
    const review = workTasks.filter((t) => t.status === 'Menunggu Review').length;
    const selesai = workTasks.filter((t) => t.status === 'Selesai').length;
    const terlambat = workTasks.filter(
      (t) => t.date < todayISO && t.status !== 'Selesai' && t.status !== 'Ditunda',
    ).length;
    return { total, belumMulai, berjalan, review, selesai, terlambat };
  }, [workTasks, todayISO]);

  const filterEmployeesByQuery = (qRaw: string) => {
    const q = qRaw.trim().toLowerCase();
    return activeEmployees.filter((emp) => {
      if (!q) return true;
      const divName = divisionMap.get(emp.divisionId)?.name.toLowerCase() ?? '';
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.nik.toLowerCase().includes(q) ||
        emp.position.toLowerCase().includes(q) ||
        divName.includes(q)
      );
    });
  };

  const assigneeCandidates = useMemo(
    () => filterEmployeesByQuery(assigneeSearch),
    [activeEmployees, assigneeSearch, divisionMap],
  );

  const quickTeamCandidates = useMemo(
    () => filterEmployeesByQuery(quickTeamSearch),
    [activeEmployees, quickTeamSearch, divisionMap],
  );

  const openQuickTeamPopover = () => {
    if (teamPopoverRect) {
      setTeamPopoverRect(null);
      return;
    }
    const el = teamTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 280;
    const popoverHeight = 290;
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12,
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < popoverHeight && rect.top > popoverHeight
        ? rect.top - popoverHeight - 6
        : rect.bottom + 6;
    setToolPopoverRect(null);
    setCustomerPopoverRect(null);
    setQuickTeamSearch('');
    setTeamPopoverRect({ top, left });
  };

  const toggleQuickTeamMember = (empId: string) => {
    setQuickTeamIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const filterCatalogTools = (query: string, typeFilter: 'all' | ToolMaterialType) => {
    const q = query.trim().toLowerCase();
    return toolsCatalog
      .filter((item) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  };

  const quickToolCandidates = useMemo(
    () => filterCatalogTools(quickToolSearch, quickToolTypeFilter),
    [toolsCatalog, quickToolSearch, quickToolTypeFilter],
  );

  const formToolCandidates = useMemo(
    () => filterCatalogTools(formToolSearch, formToolTypeFilter),
    [toolsCatalog, formToolSearch, formToolTypeFilter],
  );

  const openQuickToolPopover = () => {
    if (toolPopoverRect) {
      setToolPopoverRect(null);
      return;
    }
    const el = toolTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 310;
    const popoverHeight = 360;
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12,
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < popoverHeight && rect.top > popoverHeight
        ? Math.max(12, rect.top - popoverHeight - 6)
        : Math.min(window.innerHeight - popoverHeight - 12, rect.bottom + 6);
    setTeamPopoverRect(null);
    setCustomerPopoverRect(null);
    setQuickToolSearch('');
    setQuickToolTypeFilter('all');
    setShowQuickCreateTool(toolsCatalog.length === 0);
    setNewQuickToolCode('');
    setNewQuickToolName('');
    setNewQuickToolType('Tool');
    setNewQuickToolUnit('Unit');
    setNewQuickToolStock('1');
    setNewQuickToolError('');
    setToolPopoverRect({ top: Math.max(12, top), left });
  };

  const filterCustomerOptions = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return customerList;
    return customerList.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.pic.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.service.toLowerCase().includes(q),
    );
  };

  const quickCustomerCandidates = useMemo(
    () => filterCustomerOptions(quickCustomerSearch),
    [customerList, quickCustomerSearch],
  );

  const formCustomerCandidates = useMemo(
    () => filterCustomerOptions(formCustomerSearch),
    [customerList, formCustomerSearch],
  );

  const isCustomerInCatalog = (name: string) => {
    const target = name.trim().toLowerCase();
    if (!target) return false;
    return customersCatalog.some((c) => c.name.trim().toLowerCase() === target);
  };

  const openQuickCustomerPopover = () => {
    if (customerPopoverRect) {
      setCustomerPopoverRect(null);
      return;
    }
    const el = customerTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 320;
    const popoverHeight = 380;
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12,
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < popoverHeight && rect.top > popoverHeight
        ? Math.max(12, rect.top - popoverHeight - 6)
        : Math.min(window.innerHeight - popoverHeight - 12, rect.bottom + 6);
    setTeamPopoverRect(null);
    setToolPopoverRect(null);
    setQuickCustomerSearch('');
    setShowQuickCreateCustomer(customerList.length === 0);
    setNewQuickCustName(quickCustomerName.trim());
    setNewQuickCustPic(quickCustomerPic.trim());
    setNewQuickCustAddress(quickCustomerAddress.trim());
    setNewQuickCustService(quickCustomerService.trim());
    setNewQuickCustError('');
    setCustomerPopoverRect({ top: Math.max(12, top), left });
  };

  const openQuickCreateCustomerInline = (presetName?: string) => {
    setNewQuickCustName((presetName ?? quickCustomerSearch ?? quickCustomerName).trim());
    setNewQuickCustPic(quickCustomerPic.trim());
    setNewQuickCustAddress(quickCustomerAddress.trim());
    setNewQuickCustService(quickCustomerService.trim());
    setNewQuickCustError('');
    setShowQuickCreateCustomer(true);
  };

  const openFormCreateCustomerInline = (presetName?: string) => {
    setNewFormCustName((presetName ?? formCustomerSearch ?? formCustomerName).trim());
    setNewFormCustPic(formCustomerPic.trim());
    setNewFormCustAddress(formCustomerAddress.trim());
    setNewFormCustService(formCustomerService.trim());
    setNewFormCustError('');
    setShowFormCreateCustomer(true);
  };

  const applyQuickCustomer = (cust: {
    name: string;
    pic: string;
    address: string;
    service: string;
    mapsUrl?: string;
  }) => {
    setQuickCustomerName(cust.name);
    setQuickCustomerPic(cust.pic);
    setQuickCustomerAddress(cust.address);
    setQuickCustomerService(cust.service);
    if (cust.mapsUrl) setQuickCustomerMapsUrl(cust.mapsUrl);
    setCustomerPopoverRect(null);
  };

  const applyFormCustomer = (cust: {
    name: string;
    pic: string;
    address: string;
    service: string;
    mapsUrl?: string;
  }) => {
    setFormCustomerName(cust.name);
    setFormCustomerPic(cust.pic);
    setFormCustomerAddress(cust.address);
    setFormCustomerService(cust.service);
    if (cust.mapsUrl) setFormCustomerMapsUrl(cust.mapsUrl);
  };

  const handleSaveQuickMasterCustomer = () => {
    const name = newQuickCustName.trim();
    if (!name) {
      setNewQuickCustError('Nama pelanggan wajib diisi.');
      return;
    }
    if (isCustomerInCatalog(name)) {
      setNewQuickCustError('Pelanggan sudah ada di master data.');
      return;
    }
    const payload = {
      name,
      pic: newQuickCustPic.trim(),
      address: newQuickCustAddress.trim(),
      service: newQuickCustService.trim(),
    };
    onAddCustomer(payload);
    applyQuickCustomer(payload);
    setNewQuickCustName('');
    setNewQuickCustPic('');
    setNewQuickCustAddress('');
    setNewQuickCustService('');
    setNewQuickCustError('');
    setQuickCustomerSearch('');
    setShowQuickCreateCustomer(false);
  };

  const handleSaveFormMasterCustomer = () => {
    const name = newFormCustName.trim();
    if (!name) {
      setNewFormCustError('Nama pelanggan wajib diisi.');
      return;
    }
    if (isCustomerInCatalog(name)) {
      setNewFormCustError('Pelanggan sudah ada di master data.');
      return;
    }
    const payload = {
      name,
      pic: newFormCustPic.trim(),
      address: newFormCustAddress.trim(),
      service: newFormCustService.trim(),
    };
    onAddCustomer(payload);
    applyFormCustomer(payload);
    setNewFormCustName('');
    setNewFormCustPic('');
    setNewFormCustAddress('');
    setNewFormCustService('');
    setNewFormCustError('');
    setFormCustomerSearch('');
    setShowFormCreateCustomer(false);
  };

  const hasCatalogToolItem = (currentRaw: string, itemName: string): boolean =>
    findToolLineQty(currentRaw, itemName) !== null;

  const toggleCatalogToolItem = (currentRaw: string, itemName: string): string =>
    toggleToolLine(currentRaw, itemName);

  const ensureCatalogToolSelected = (currentRaw: string, itemName: string): string =>
    ensureToolLineSelected(currentRaw, itemName);

  const hasExactCatalogName = (name: string): boolean => {
    const target = name.trim().toLowerCase();
    if (!target) return false;
    return toolsCatalog.some((it) => it.name.trim().toLowerCase() === target);
  };

  const handleSaveQuickMasterTool = () => {
    const trimmedName = newQuickToolName.trim();
    if (!trimmedName) {
      setNewQuickToolError('Nama tool/material wajib diisi.');
      return;
    }
    if (hasExactCatalogName(trimmedName)) {
      setNewQuickToolError('Nama sudah ada di master data.');
      return;
    }
    const parsedStock = Math.max(0, Number(newQuickToolStock) || 0);
    onAddToolMaterial({
      code: newQuickToolCode.trim(),
      name: trimmedName,
      type: newQuickToolType,
      unit: newQuickToolUnit.trim() || 'Unit',
      stock: parsedStock,
      note: '',
    });
    setQuickTools((prev) => ensureCatalogToolSelected(prev, trimmedName));
    setNewQuickToolCode('');
    setNewQuickToolName('');
    setNewQuickToolUnit('Unit');
    setNewQuickToolStock('1');
    setNewQuickToolError('');
    setQuickToolSearch('');
    setShowQuickCreateTool(false);
  };

  const handleSaveFormMasterTool = () => {
    const trimmedName = newFormToolName.trim();
    if (!trimmedName) {
      setNewFormToolError('Nama tool/material wajib diisi.');
      return;
    }
    if (hasExactCatalogName(trimmedName)) {
      setNewFormToolError('Nama sudah ada di master data.');
      return;
    }
    const parsedStock = Math.max(0, Number(newFormToolStock) || 0);
    onAddToolMaterial({
      code: newFormToolCode.trim(),
      name: trimmedName,
      type: newFormToolType,
      unit: newFormToolUnit.trim() || 'Unit',
      stock: parsedStock,
      note: '',
    });
    setFormToolsMaterials((prev) => ensureCatalogToolSelected(prev, trimmedName));
    setNewFormToolCode('');
    setNewFormToolName('');
    setNewFormToolUnit('Unit');
    setNewFormToolStock('1');
    setNewFormToolError('');
    setFormToolSearch('');
    setShowFormCreateTool(false);
  };

  const openQuickCreateToolInline = (presetName?: string) => {
    setNewQuickToolName((presetName ?? quickToolSearch).trim());
    setNewQuickToolType(quickToolTypeFilter !== 'all' ? quickToolTypeFilter : (allInventoryTypes[0] ?? 'Tool'));
    setNewQuickToolCode('');
    setNewQuickToolUnit('Unit');
    setNewQuickToolStock('1');
    setNewQuickToolError('');
    setShowQuickCreateTool(true);
  };

  const openFormCreateToolInline = (presetName?: string) => {
    setNewFormToolName((presetName ?? formToolSearch).trim());
    setNewFormToolType(formToolTypeFilter !== 'all' ? formToolTypeFilter : (allInventoryTypes[0] ?? 'Tool'));
    setNewFormToolCode('');
    setNewFormToolUnit('Unit');
    setNewFormToolStock('1');
    setNewFormToolError('');
    setShowFormCreateTool(true);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) {
      setQuickError('Judul pekerjaan wajib diisi.');
      return;
    }
    onAddWorkTask({
      date: quickDate || todayISO,
      category: quickCategory.trim(),
      title: quickTitle.trim(),
      description: '',
      customerName: quickCustomerName.trim(),
      customerPic: quickCustomerPic.trim(),
      customerAddress: quickCustomerAddress.trim(),
      customerMapsUrl: quickCustomerMapsUrl.trim() || undefined,
      customerService: quickCustomerService.trim(),
      divisionId: quickDivId,
      assigneeIds: quickTeamIds,
      toolsMaterials: quickTools.trim(),
      priority: quickPriority,
      status: quickStatus,
      notes: quickNotes.trim(),
    });
    setQuickCategory('');
    setQuickTitle('');
    setQuickCustomerName('');
    setQuickCustomerPic('');
    setQuickCustomerAddress('');
    setQuickCustomerMapsUrl('');
    setQuickCustomerService('');
    setQuickTeamIds([]);
    setQuickTools('');
    setQuickNotes('');
    setQuickError('');
    setTeamPopoverRect(null);
    setToolPopoverRect(null);
    setCustomerPopoverRect(null);
  };

  const openAddModal = (presetDate?: string) => {
    setEditingTask(null);
    setFormDate(presetDate ?? todayISO);
    setFormCategory('');
    setFormTitle('');
    setFormDescription('');
    setFormCustomerName('');
    setFormCustomerPic('');
    setFormCustomerAddress('');
    setFormCustomerMapsUrl('');
    setFormCustomerService('');
    setFormDivisionId(filterDivisionId !== 'all' ? filterDivisionId : '');
    setFormAssigneeIds([]);
    setFormToolsMaterials('');
    setFormUsedSerials([]);
    setFormPriority('Sedang');
    setFormStatus('Belum Mulai');
    setFormNotes('');
    setFormError('');
    setAssigneeSearch('');
    setFormToolSearch('');
    setFormToolTypeFilter('all');
    setShowFormCreateTool(false);
    setNewFormToolError('');
    setFormCustomerSearch('');
    setShowFormCreateCustomer(false);
    setNewFormCustError('');
    setModalOpen(true);
  };

  const openDuplicateModal = (task: WorkTask) => {
    setEditingTask(null);
    setFormDate(addDaysISO(task.date, 1));
    setFormCategory(task.category);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormCustomerName(task.customerName);
    setFormCustomerPic(task.customerPic);
    setFormCustomerAddress(task.customerAddress);
    setFormCustomerMapsUrl(task.customerMapsUrl ?? '');
    setFormCustomerService(task.customerService);
    setFormDivisionId(task.divisionId);
    setFormAssigneeIds([...task.assigneeIds]);
    setFormToolsMaterials(task.toolsMaterials);
    setFormUsedSerials([]);
    setFormPriority(task.priority);
    setFormStatus('Belum Mulai');
    setFormNotes(task.notes);
    setFormError('');
    setAssigneeSearch('');
    setFormToolSearch('');
    setFormToolTypeFilter('all');
    setShowFormCreateTool(false);
    setNewFormToolError('');
    setFormCustomerSearch('');
    setShowFormCreateCustomer(false);
    setNewFormCustError('');
    setModalOpen(true);
  };

  const openEditModal = (task: WorkTask) => {
    setEditingTask(task);
    setFormDate(task.date);
    setFormCategory(task.category);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormCustomerName(task.customerName);
    setFormCustomerPic(task.customerPic);
    setFormCustomerAddress(task.customerAddress);
    setFormCustomerMapsUrl(task.customerMapsUrl ?? '');
    setFormCustomerService(task.customerService);
    setFormDivisionId(task.divisionId);
    setFormAssigneeIds(task.assigneeIds);
    setFormToolsMaterials(task.toolsMaterials);
    setFormUsedSerials(task.usedSerialNumbers ? [...task.usedSerialNumbers] : []);
    setFormPriority(task.priority);
    setFormStatus(task.status);
    setFormNotes(task.notes);
    setFormError('');
    setAssigneeSearch('');
    setFormToolSearch('');
    setFormToolTypeFilter('all');
    setShowFormCreateTool(false);
    setNewFormToolError('');
    setFormCustomerSearch('');
    setShowFormCreateCustomer(false);
    setNewFormCustError('');
    setModalOpen(true);
  };

  const toggleAssignee = (empId: string) => {
    setFormAssigneeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDate) {
      setFormError('Tanggal wajib diisi.');
      return;
    }
    if (!formTitle.trim()) {
      setFormError('Judul pekerjaan wajib diisi.');
      return;
    }
    const payload = {
      date: formDate,
      category: formCategory.trim(),
      title: formTitle.trim(),
      description: formDescription.trim(),
      customerName: formCustomerName.trim(),
      customerPic: formCustomerPic.trim(),
      customerAddress: formCustomerAddress.trim(),
      customerMapsUrl: formCustomerMapsUrl.trim() || undefined,
      customerService: formCustomerService.trim(),
      divisionId: formDivisionId,
      assigneeIds: formAssigneeIds,
      toolsMaterials: formToolsMaterials.trim(),
      usedSerialNumbers: formUsedSerials.length > 0 ? formUsedSerials : undefined,
      priority: formPriority,
      status: formStatus,
      notes: formNotes.trim(),
    };
    if (editingTask) {
      onUpdateWorkTask({
        ...editingTask,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddWorkTask(payload);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    const header = [
      'No',
      'Tanggal',
      'Kategori & Pekerjaan',
      'Pelanggan (Nama)',
      'PIC Pelanggan',
      'Alamat Pelanggan',
      'Koordinat / Google Maps',
      'Layanan',
      'Divisi',
      'Tim',
      'Tool / Material',
      'Prioritas',
      'Status',
      'Catatan',
    ];
    const rows = filteredTasks.map((t, idx) => [
      String(idx + 1),
      t.date,
      t.category ? `${t.category} — ${t.title}` : t.title,
      t.customerName || '-',
      t.customerPic || '-',
      t.customerAddress || '-',
      resolveGoogleMapsUrl(t.customerMapsUrl) || t.customerMapsUrl || '-',
      t.customerService || '-',
      divisionMap.get(t.divisionId)?.name ?? '-',
      t.assigneeIds
        .map((id) => employeeMap.get(id)?.name ?? '')
        .filter(Boolean)
        .join('\n') || '-',
      parseToolsMaterials(t.toolsMaterials).join('\n') || '-',
      t.priority,
      t.status,
      t.notes || '-',
    ]);
    downloadCSV(`jadwal-pekerjaan-${todayISO}.csv`, [header, ...rows]);
  };

  const renderCustomerCell = (task: WorkTask) => {
    const mapsUrl = resolveGoogleMapsUrl(task.customerMapsUrl);
    const hasAny =
      task.customerName ||
      task.customerPic ||
      task.customerAddress ||
      task.customerService ||
      mapsUrl;
    if (!hasAny) {
      return <span className="text-slate-400">-</span>;
    }
    return (
      <div className="space-y-0.5 break-words whitespace-normal text-[11px] leading-snug text-slate-800">
        {task.customerName && (
          <p className="font-bold text-slate-900">{task.customerName}</p>
        )}
        {task.customerPic && (
          <p>
            <span className="font-semibold text-slate-600">PIC:</span>{' '}
            {task.customerPic}
          </p>
        )}
        {task.customerAddress && (
          <p>
            <span className="font-semibold text-slate-600">Alamat:</span>{' '}
            {task.customerAddress}
          </p>
        )}
        {task.customerService && (
          <p>
            <span className="font-semibold text-slate-600">Layanan:</span>{' '}
            {task.customerService}
          </p>
        )}
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-1 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100"
            title={task.customerMapsUrl}
          >
            <MapPin className="h-3 w-3 shrink-0" />
            <span>{getGoogleMapsLabel(task.customerMapsUrl)}</span>
          </a>
        )}
      </div>
    );
  };

  const isTaskOverdue = (task: WorkTask) =>
    task.date < todayISO && task.status !== 'Selesai' && task.status !== 'Ditunda';

  const getTeamNames = (ids: string[]) =>
    ids.map((id) => employeeMap.get(id)?.name).filter((n): n is string => Boolean(n));

  const parseToolsMaterials = (raw: string): string[] =>
    raw
      .split(/[\r\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);

  const renderTeam = (ids: string[]) => {
    const names = getTeamNames(ids);
    if (names.length === 0) {
      return <span className="text-slate-400">-</span>;
    }
    return (
      <ul className="space-y-0.5 break-words whitespace-normal">
        {names.map((name, i) => (
          <li key={`${name}-${i}`} className="leading-snug">
            {name}
          </li>
        ))}
      </ul>
    );
  };

  const renderToolsMaterials = (raw: string) => {
    const items = parseToolsMaterials(raw);
    if (items.length === 0) {
      return <span className="text-slate-400">-</span>;
    }
    return (
      <ul className="space-y-0.5 break-words whitespace-normal">
        {items.map((item, i) => (
          <li key={`${item}-${i}`} className="leading-snug">
            {item}
          </li>
        ))}
      </ul>
    );
  };

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      setMonthYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      setMonthYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const calendarWeeks = useMemo(() => {
    const firstDow = monthDays[0]?.dayOfWeek ?? 0;
    const leadingBlanks = (firstDow + 6) % 7;
    const cells: Array<{
      dateISO: string | null;
      day: number | null;
      isWeekend: boolean;
    }> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dateISO: null, day: null, isWeekend: false });
    }
    monthDays.forEach((d) => {
      cells.push({
        dateISO: formatDateISO(monthYear, monthIndex, d.day),
        day: d.day,
        isWeekend: d.isWeekend,
      });
    });
    while (cells.length % 7 !== 0) {
      cells.push({ dateISO: null, day: null, isWeekend: false });
    }
    const weeks: Array<typeof cells> = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [monthDays, monthYear, monthIndex]);

  const postponedTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'Ditunda'),
    [filteredTasks],
  );

  return (
    <>
    <div className="space-y-4 spk-hide-on-print">
      <datalist id="work-category-suggestions">
        {existingCategories.map((cat) => (
          <option key={cat} value={cat} />
        ))}
      </datalist>
      <datalist id="customer-name-suggestions">
        {existingCustomerNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Compact Inline Summary Strip */}
      <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{stats.total}</strong>{' '}
          total pekerjaan
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-slate-800 tabular-nums">{stats.belumMulai}</strong>{' '}
          belum mulai
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-blue-700 tabular-nums">{stats.berjalan}</strong>{' '}
          berjalan
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-amber-700 tabular-nums">{stats.review}</strong>{' '}
          menunggu review
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-emerald-700 tabular-nums">{stats.selesai}</strong>{' '}
          selesai
        </span>
        {stats.terlambat > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-red-600 tabular-nums">
              {stats.terlambat} lewat tanggal
            </span>
          </>
        )}
        {pendingNocCount > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setViewMode('noc_requests')}
              className="inline-flex items-center gap-1.5 font-bold text-amber-800 hover:underline cursor-pointer"
            >
              <Radio className="h-3.5 w-3.5 text-amber-600" />
              <span className="tabular-nums">{pendingNocCount}</span> pengajuan NOC menunggu dijadwalkan
            </button>
          </>
        )}
      </div>

      {/* Controls & Filters Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Tabel Daftar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Tabel Matriks
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Papan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Kalender
            </button>
            <button
              type="button"
              onClick={() => setViewMode('noc_requests')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'noc_requests'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              Pengajuan NOC
              {pendingNocCount > 0 && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-amber-800 tabular-nums">
                  {pendingNocCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ops_map')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'ops_map'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              Peta Ops
            </button>
            <button
              type="button"
              onClick={() => setViewMode('workload')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'workload'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Beban Tim
            </button>
          </div>

          {viewMode !== 'noc_requests' && viewMode !== 'ops_map' && viewMode !== 'workload' && (
          <>
          <div className="relative min-w-[190px] flex-1 sm:max-w-[250px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari pekerjaan, pelanggan, PIC, kategori, tim..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={filterDivisionId}
            onChange={(e) => setFilterDivisionId(e.target.value)}
            aria-label="Filter divisi"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {orderedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | WorkTaskStatus)}
            aria-label="Filter status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as 'all' | WorkTaskPriority)}
            aria-label="Filter prioritas"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Prioritas</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={filterMonth}
            onChange={(e) => {
              setFilterMonth(e.target.value);
              if (e.target.value) {
                setFilterDateFrom('');
                setFilterDateTo('');
              }
            }}
            aria-label="Filter bulan"
            title="Filter per bulan"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          />

          <div className="flex items-center gap-1">
            <input
              type="date"
              value={filterDateFrom}
              onChange={(e) => {
                setFilterDateFrom(e.target.value);
                if (e.target.value) setFilterMonth('');
              }}
              aria-label="Dari tanggal"
              title="Dari tanggal"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              type="date"
              value={filterDateTo}
              onChange={(e) => {
                setFilterDateTo(e.target.value);
                if (e.target.value) setFilterMonth('');
              }}
              aria-label="Sampai tanggal"
              title="Sampai tanggal"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          {(filterMonth || filterDateFrom || filterDateTo) && (
            <button
              type="button"
              onClick={() => {
                setFilterMonth('');
                setFilterDateFrom('');
                setFilterDateTo('');
              }}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Reset Tgl
            </button>
          )}
          </>
          )}
        </div>

        {viewMode !== 'noc_requests' && viewMode !== 'ops_map' && viewMode !== 'workload' && (
        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setRecurringOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 whitespace-nowrap cursor-pointer"
          >
            <Repeat className="h-3.5 w-3.5" />
            Jadwal Rutin
          </button>
          <button
            type="button"
            onClick={() => setSpkSettingsOpen(true)}
            title="Atur logo, format nomor, dan penandatangan SPK"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5 text-[#163A6C]" />
            Kop SPK
          </button>
          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#163A6C]" />
            Import Excel
          </button>
          <button
            type="button"
            disabled={filteredTasks.length === 0}
            onClick={() =>
              exportWorkTasksToExcel(filteredTasks, divisions, employees)
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            disabled={filteredTasks.length === 0}
            onClick={handleExportCSV}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => {
              if (viewMode === 'matrix') {
                exportWorkTasksMatrixPdf({
                  companyName: company.name,
                  year: monthYear,
                  monthIndex,
                  monthDays,
                  tasks: matrixTasks,
                  divisionMap,
                  employeeMap,
                  holidayMap,
                });
              } else {
                exportWorkTasksTablePdf({
                  companyName: company.name,
                  tasks: filteredTasks,
                  divisionMap,
                  employeeMap,
                });
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#163A6C]/30 bg-[#163A6C]/5 px-3 text-xs font-semibold text-[#163A6C] hover:bg-[#163A6C]/10 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Buka dialog cetak browser (Ctrl+P)"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Pekerjaan
          </button>
        </div>
        )}
      </div>

      {/* VIEW 0: PENGAJUAN JADWAL PEKERJAAN DARI NOC */}
      {viewMode === 'noc_requests' && (
        <NocJobRequestsPanel
          requests={nocJobRequests}
          allDivisions={allDivisions ?? divisions}
          leaderScopeDivisionIds={leaderScopeDivisionIds}
          employees={employees}
          workTasks={workTasks}
          customersCatalog={customersCatalog}
          incidentTickets={incidentTickets}
          toolsCatalog={toolsCatalog}
          todayISO={todayISO}
          getEmployeeConflicts={getEmployeeConflicts}
          canCreate={canCreateNocRequest}
          canEdit={canEditNocRequest}
          canDelete={canDeleteNocRequest}
          onAddRequest={(payload) => onAddNocJobRequest?.(payload)}
          onUpdateRequest={(req) => onUpdateNocJobRequest?.(req)}
          onDeleteRequest={(id) => onDeleteNocJobRequest?.(id)}
          onScheduleRequest={(reqId, payload) => onScheduleNocJobRequest?.(reqId, payload)}
          onRejectRequest={(reqId, reason) => onRejectNocJobRequest?.(reqId, reason)}
          onOpenTaskInTable={(task) => {
            setSearchQuery(task.title);
            setFilterDivisionId('all');
            setFilterStatus('all');
            setViewMode('table');
          }}
          prefillTicket={prefillNocTicket}
          onClearPrefillTicket={onClearPrefillNocTicket}
        />
      )}

      {/* VIEW 0B: PETA LOKASI PEKERJAAN & PENGAJUAN NOC */}
      {viewMode === 'ops_map' && (
        <OpsMapPanel
          workTasks={workTasks}
          nocJobRequests={nocJobRequests}
          customersCatalog={customersCatalog}
          divisions={allDivisions ?? divisions}
          employees={employees}
          geofenceSettings={geofenceSettings}
          todayISO={todayISO}
          onOpenTask={(task) => {
            setSearchQuery(task.title);
            setFilterDivisionId('all');
            setFilterStatus('all');
            setViewMode('table');
          }}
          onOpenNocRequests={() => setViewMode('noc_requests')}
        />
      )}

      {/* VIEW 0C: HEATMAP BEBAN KERJA TIM PER DIVISI */}
      {viewMode === 'workload' && (
        <TeamWorkloadHeatmap
          divisions={allDivisions ?? divisions}
          employees={employees}
          schedules={schedules}
          holidays={holidays}
          workTasks={workTasks}
          todayISO={todayISO}
        />
      )}

      {/* VIEW 1: TABEL DAFTAR PEKERJAAN */}
      {viewMode === 'table' && (
        <section className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-3 text-center">
            <h2 className="text-center text-base font-extrabold tracking-wide text-black sm:text-lg">
              TABEL JADWAL PEKERJAAN
            </h2>
            <p className="no-print text-[11px] text-slate-500">
              Isi baris paling bawah untuk tambah cepat langsung di tabel. Kolom <strong>Tim</strong> mendukung pemilihan lebih dari 1 karyawan.
            </p>
          </div>

          <div className="print-table-wrap roster-scroll overflow-x-auto">
            <form onSubmit={handleQuickAdd}>
              <table className="w-full min-w-[1320px] border-collapse border-[2px] border-black text-left text-xs text-black">
                <thead>
                  <tr className="bg-[#163A6C] text-center text-[11px] font-bold uppercase tracking-wide text-white">
                    <th className="w-10 border border-black px-2 py-2.5 text-center">No</th>
                    <th className="w-[126px] border border-black px-2 py-2.5 text-center">
                      Tanggal
                    </th>
                    <th className="min-w-[220px] border border-black px-2.5 py-2.5">
                      Kategori &amp; Pekerjaan
                    </th>
                    <th className="min-w-[205px] border border-black px-2.5 py-2.5">
                      Pelanggan
                    </th>
                    <th className="min-w-[125px] border border-black px-2.5 py-2.5">
                      Divisi
                    </th>
                    <th className="min-w-[165px] border border-black px-2.5 py-2.5">
                      Tim
                    </th>
                    <th className="min-w-[155px] border border-black px-2.5 py-2.5">
                      Tool / Material
                    </th>
                    <th className="min-w-[145px] border border-black px-2.5 py-2.5">
                      Catatan
                    </th>
                    <th className="w-[104px] border border-black px-2 py-2.5 text-center">
                      Prioritas
                    </th>
                    <th className="w-[132px] border border-black px-2 py-2.5 text-center">
                      Status
                    </th>
                    <th className="no-print w-[124px] border border-black px-2 py-2.5 text-center">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="border border-black bg-slate-50/60 px-4 py-7 text-center text-xs text-slate-500"
                      >
                        {workTasks.length === 0
                          ? 'Belum ada data jadwal pekerjaan. Silakan isi baris tambah cepat di bawah atau klik tombol Tambah Pekerjaan.'
                          : 'Tidak ada pekerjaan yang sesuai dengan filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((task, idx) => {
                      const div = divisionMap.get(task.divisionId);
                      const overdue = isTaskOverdue(task);

                      return (
                        <tr
                          key={task.id}
                          className="align-middle transition-colors hover:bg-slate-50"
                        >
                          <td className="border border-black px-2 py-2 text-center font-mono tabular-nums text-slate-700">
                            {idx + 1}
                          </td>
                          <td
                            className={`border border-black px-2 py-2 text-center font-mono text-[11px] tabular-nums ${
                              overdue ? 'bg-red-50 font-bold text-red-700' : 'text-slate-800'
                            }`}
                          >
                            {formatDisplayDateID(task.date)}
                            {overdue && (
                              <span className="block font-sans text-[10px] font-bold text-red-600">
                                Lewat tanggal
                              </span>
                            )}
                          </td>
                          <td className="border border-black px-2.5 py-2">
                            {(task.category || task.nocRequestNumber) && (
                              <div className="mb-0.5 flex flex-wrap items-center gap-1">
                                {task.category && (
                                  <span className="break-words whitespace-normal text-[10px] font-bold uppercase tracking-wide text-[#163A6C]">
                                    {task.category}
                                  </span>
                                )}
                                {task.nocRequestNumber && (
                                  <button
                                    type="button"
                                    onClick={() => setViewMode('noc_requests')}
                                    title={`Dari pengajuan NOC ${task.nocRequestNumber}`}
                                    className="no-print inline-flex items-center gap-0.5 rounded border border-indigo-200 bg-indigo-50 px-1 py-0 font-mono text-[9px] font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                  >
                                    <Radio className="h-2.5 w-2.5" />
                                    {task.nocRequestNumber}
                                  </button>
                                )}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              className="break-words whitespace-normal text-left font-bold leading-snug text-slate-900 hover:text-[#163A6C] hover:underline cursor-pointer"
                            >
                              {task.title}
                            </button>
                            {((task.checklist?.length ?? 0) > 0 || (task.progressLogs?.length ?? 0) > 0) && (
                              <button
                                type="button"
                                onClick={() => setChecklistTask(task)}
                                className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                              >
                                <ListChecks className="h-3 w-3 shrink-0" />
                                <span>
                                  Checklist: {task.checklist?.filter((c) => c.done).length ?? 0}/{task.checklist?.length ?? 0}
                                  {(task.progressLogs?.length ?? 0) > 0
                                    ? ` · ${task.progressLogs?.length} log`
                                    : ''}
                                </span>
                              </button>
                            )}
                          </td>
                          <td className="border border-black px-2.5 py-2">
                            {renderCustomerCell(task)}
                          </td>
                          <td className="border border-black px-2.5 py-2">
                            {div ? (
                              <div className="break-words whitespace-normal leading-snug">
                                <span
                                  className="font-mono text-[10px] font-bold"
                                  style={{ color: div.color }}
                                >
                                  {div.code}
                                </span>
                                <p className="text-[11px] text-slate-800">{div.name}</p>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="border border-black px-2.5 py-2 leading-snug text-slate-800">
                            {renderTeam(task.assigneeIds)}
                            {(() => {
                              const conflicts = task.assigneeIds
                                .map((id) => {
                                  const name = employeeMap.get(id)?.name;
                                  const warns = getEmployeeConflicts(id, task.date, task.id);
                                  if (!name || warns.length === 0) return null;
                                  return `${name}: ${warns.join(', ')}`;
                                })
                                .filter((x): x is string => Boolean(x));
                              if (conflicts.length === 0) return null;
                              return (
                                <div className="mt-1 space-y-0.5 border-t border-amber-200 pt-1 text-[10px] font-semibold text-amber-800">
                                  {conflicts.map((msg, i) => (
                                    <p key={`${msg}-${i}`} className="flex items-start gap-1 leading-snug">
                                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                                      <span className="break-words">{msg}</span>
                                    </p>
                                  ))}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="border border-black px-2.5 py-2 break-words whitespace-normal leading-snug text-slate-800">
                            {renderToolsMaterials(task.toolsMaterials)}
                            {task.usedSerialNumbers && task.usedSerialNumbers.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {task.usedSerialNumbers.map((u) => (
                                  <span
                                    key={`${u.itemId}-${u.serialNumber}`}
                                    title={`${u.itemName} (${u.itemCode})`}
                                    className="inline-block rounded border border-blue-200 bg-blue-50 px-1.5 py-0 font-mono text-[9px] font-bold text-[#163A6C]"
                                  >
                                    SN: {u.serialNumber}
                                  </span>
                                ))}
                              </div>
                            )}
                            {task.toolsMaterials.trim() && (() => {
                              const req = taskToolRequestByTaskId.get(task.id);
                              if (req) {
                                const st = TASK_TOOL_REQUEST_STATUS_STYLE[req.status];
                                return (
                                  <button
                                    type="button"
                                    onClick={() => onOpenWarehouseRequests?.()}
                                    title={`Permintaan Gudang ${req.requestNumber}: ${st.label}`}
                                    className={`no-print mt-1.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold cursor-pointer hover:opacity-85 ${st.badge}`}
                                  >
                                    <PackageCheck className="h-2.5 w-2.5" />
                                    {st.shortLabel}
                                  </button>
                                );
                              }
                              if (onSendTaskToolRequest) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => onSendTaskToolRequest(task)}
                                    title="Kirim permintaan tool/material ini ke antrian Admin Gudang"
                                    className="no-print mt-1.5 inline-flex items-center gap-1 rounded border border-dashed border-[#163A6C]/50 bg-blue-50/70 px-1.5 py-0.5 text-[9px] font-bold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                                  >
                                    <PackageCheck className="h-2.5 w-2.5" />
                                    Kirim ke Gudang
                                  </button>
                                );
                              }
                              return null;
                            })()}
                          </td>
                          <td className="border border-black px-2.5 py-2 break-words whitespace-normal leading-snug text-slate-700">
                            {task.notes || <span className="text-slate-400">-</span>}
                          </td>
                          <td className="border border-black px-1.5 py-1.5 text-center">
                            <select
                              value={task.priority}
                              onChange={(e) =>
                                onUpdateWorkTask({
                                  ...task,
                                  priority: e.target.value as WorkTaskPriority,
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              aria-label={`Prioritas ${task.title}`}
                              className={`w-full rounded border px-1.5 py-1 text-[11px] font-semibold focus:outline-none cursor-pointer ${PRIORITY_STYLE[task.priority]}`}
                            >
                              {PRIORITIES.map((p) => (
                                <option key={p} value={p} className="bg-white text-slate-900">
                                  {p}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border border-black px-1.5 py-1.5 text-center">
                            <select
                              value={task.status}
                              onChange={(e) =>
                                onUpdateWorkTaskStatus(
                                  task.id,
                                  e.target.value as WorkTaskStatus,
                                )
                              }
                              aria-label={`Status ${task.title}`}
                              className={`w-full rounded border px-1.5 py-1 text-[11px] font-semibold focus:outline-none cursor-pointer ${STATUS_STYLE[task.status]}`}
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s} className="bg-white text-slate-900">
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="no-print border border-black px-1.5 py-1.5 text-center">
                            {confirmDeleteId === task.id ? (
                              <div className="inline-flex flex-col gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteWorkTask(task.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-700 cursor-pointer"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => setChecklistTask(task)}
                                  title={`Checklist & progres ${task.title}`}
                                  className="rounded p-1 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                >
                                  <ListChecks className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSpkTask(task)}
                                  title={`Cetak SPK / Surat Tugas ${task.title}`}
                                  className="rounded p-1 text-slate-600 hover:bg-blue-50 hover:text-[#163A6C] cursor-pointer"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDuplicateModal(task)}
                                  title={`Duplikat ${task.title} ke hari berikutnya`}
                                  className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(task)}
                                  title={`Edit ${task.title}`}
                                  className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(task.id)}
                                  title={`Hapus ${task.title}`}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                            {task.status === 'Selesai' && (onCreatePmFromTask || (task.customerPoId && onOpenPoInvoice)) && (
                              <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                                {onCreatePmFromTask && (
                                  <button
                                    type="button"
                                    onClick={() => onCreatePmFromTask(task)}
                                    title="Buat dokumen PM & BAST dari pekerjaan ini"
                                    className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                                  >
                                    <ClipboardCheck className="h-2.5 w-2.5" />
                                    PM/BAST
                                  </button>
                                )}
                                {task.customerPoId && onOpenPoInvoice && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenPoInvoice(task.customerPoId!)}
                                    title="Lanjut buat tagihan / invoice PO ini"
                                    className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer whitespace-nowrap"
                                  >
                                    <Receipt className="h-2.5 w-2.5" />
                                    Tagih
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {/* Inline Quick-Add Row inside the table */}
                  <tr className="no-print border-t-[2px] border-black bg-slate-50 align-middle">
                    <td className="border border-black px-2 py-2.5 text-center font-mono text-[11px] font-bold text-[#163A6C]">
                      +
                    </td>
                    <td className="border border-black p-1.5">
                      <input
                        type="date"
                        value={quickDate}
                        onChange={(e) => setQuickDate(e.target.value)}
                        aria-label="Tanggal"
                        className="h-8 w-full rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </td>
                    <td className="border border-black p-1.5">
                      <div className="space-y-1">
                        <input
                          type="text"
                          list="work-category-suggestions"
                          value={quickCategory}
                          onChange={(e) => setQuickCategory(e.target.value)}
                          placeholder="Kategori..."
                          aria-label="Kategori pekerjaan"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={quickTitle}
                          onChange={(e) => {
                            setQuickTitle(e.target.value);
                            if (quickError) setQuickError('');
                          }}
                          placeholder="Nama pekerjaan baru..."
                          aria-label="Judul pekerjaan"
                          className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="border border-black p-1.5">
                      <div className="space-y-1">
                        <button
                          ref={customerTriggerRef}
                          type="button"
                          onClick={openQuickCustomerPopover}
                          className="flex h-7 w-full items-center justify-between gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700 hover:border-[#163A6C] hover:text-[#163A6C] cursor-pointer"
                        >
                          <span>
                            {customerList.length === 0
                              ? 'Pilih / Tambah'
                              : 'Pilih dari Master'}
                          </span>
                          <Building2 className="h-3 w-3 shrink-0 text-slate-400" />
                        </button>
                        <input
                          type="text"
                          list="customer-name-suggestions"
                          value={quickCustomerName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuickCustomerName(val);
                            const match = customerDirectory.get(val.trim().toLowerCase());
                            if (match) {
                              if (!quickCustomerPic) setQuickCustomerPic(match.pic);
                              if (!quickCustomerAddress) setQuickCustomerAddress(match.address);
                              if (!quickCustomerService) setQuickCustomerService(match.service);
                            }
                          }}
                          placeholder="Nama pelanggan..."
                          aria-label="Nama pelanggan"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={quickCustomerPic}
                          onChange={(e) => setQuickCustomerPic(e.target.value)}
                          placeholder="PIC..."
                          aria-label="PIC pelanggan"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={quickCustomerAddress}
                          onChange={(e) => setQuickCustomerAddress(e.target.value)}
                          placeholder="Alamat..."
                          aria-label="Alamat pelanggan"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={quickCustomerMapsUrl}
                          onChange={(e) => setQuickCustomerMapsUrl(e.target.value)}
                          placeholder="Koordinat / Link Maps (opsional)"
                          aria-label="Koordinat atau link Google Maps"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={quickCustomerService}
                          onChange={(e) => setQuickCustomerService(e.target.value)}
                          placeholder="Layanan..."
                          aria-label="Layanan pelanggan"
                          className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="border border-black p-1.5">
                      <select
                        value={quickDivId}
                        onChange={(e) => setQuickDivId(e.target.value)}
                        aria-label="Pilih divisi pekerjaan baru"
                        className="h-8 w-full rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                      >
                        <option value="">— Divisi —</option>
                        {orderedDivisions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {formatDivisionOptionLabel(d)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-black p-1.5">
                      <button
                        ref={teamTriggerRef}
                        type="button"
                        onClick={openQuickTeamPopover}
                        className="flex min-h-8 w-full items-start justify-between gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-left text-[11px] text-slate-800 hover:border-[#163A6C] cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 break-words whitespace-normal leading-snug">
                          {quickTeamIds.length === 0 ? (
                            <span className="text-slate-500">— Pilih Tim —</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {getTeamNames(quickTeamIds).map((name, i) => (
                                <li key={`${name}-${i}`}>{name}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    </td>
                    <td className="border border-black p-1.5">
                      <div className="space-y-1">
                        <button
                          ref={toolTriggerRef}
                          type="button"
                          onClick={openQuickToolPopover}
                          className="flex h-7 w-full items-center justify-between gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700 hover:border-[#163A6C] hover:text-[#163A6C] cursor-pointer"
                        >
                          <span>
                            {(() => {
                              const selectedCount = toolsCatalog.filter((it) =>
                                hasCatalogToolItem(quickTools, it.name),
                              ).length;
                              if (selectedCount > 0) return `Pilih (${selectedCount})`;
                              return toolsCatalog.length === 0
                                ? 'Pilih / Tambah'
                                : 'Pilih dari Master';
                            })()}
                          </span>
                          <Wrench className="h-3 w-3 shrink-0 text-slate-400" />
                        </button>
                        <textarea
                          value={quickTools}
                          onChange={(e) => setQuickTools(e.target.value)}
                          rows={2}
                          placeholder="1 item per baris..."
                          aria-label="Tool atau material"
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] leading-snug text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="border border-black p-1.5">
                      <input
                        type="text"
                        value={quickNotes}
                        onChange={(e) => setQuickNotes(e.target.value)}
                        placeholder="Catatan..."
                        className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </td>
                    <td className="border border-black p-1.5">
                      <select
                        value={quickPriority}
                        onChange={(e) => setQuickPriority(e.target.value as WorkTaskPriority)}
                        aria-label="Prioritas"
                        className="h-8 w-full rounded border border-slate-300 bg-white px-1 text-[11px] text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-black p-1.5">
                      <select
                        value={quickStatus}
                        onChange={(e) => setQuickStatus(e.target.value as WorkTaskStatus)}
                        aria-label="Status"
                        className="h-8 w-full rounded border border-slate-300 bg-white px-1 text-[11px] text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-black p-1.5 text-center">
                      <button
                        type="submit"
                        className="inline-flex h-8 w-full items-center justify-center rounded bg-[#163A6C] px-2 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                      >
                        Simpan
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              {quickError && (
                <p className="no-print mt-2 text-xs font-medium text-red-600">{quickError}</p>
              )}
            </form>
          </div>
        </section>
      )}

      {/* VIEW 2: TABEL MATRIKS BULANAN (1..31 Spreadsheet timeline matching JADWAL KERJA) */}
      {viewMode === 'matrix' && (
        <section className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] text-center text-sm font-bold text-slate-900">
                {MONTH_NAMES_TITLE_ID[monthIndex]} {monthYear}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              {STATUSES.map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center border border-black font-mono text-[10px] ${MATRIX_STATUS_CELL[s].className}`}
                  >
                    {MATRIX_STATUS_CELL[s].code}
                  </span>
                  <span>{s}</span>
                </span>
              ))}
            </div>
          </div>

          <h2 className="mb-3 text-center text-lg font-extrabold tracking-wide text-black sm:text-2xl">
            JADWAL PEKERJAAN {MONTH_NAMES_ID[monthIndex]} {monthYear}
          </h2>

          <div className="print-table-wrap roster-scroll overflow-x-auto">
            <table className="roster-table w-full min-w-[1220px] border-collapse border-[2px] border-black text-[11px] leading-tight text-black">
              <thead>
                <tr>
                  <th
                    rowSpan={2}
                    className="sticky-col-print-reset sticky left-0 z-20 w-[34px] border border-black border-b-[2px] bg-white px-1 py-1 text-center font-bold"
                  >
                    NO
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky-col-print-reset sticky left-[34px] z-20 min-w-[175px] border border-black border-b-[2px] bg-white px-2.5 py-1 text-center font-bold"
                  >
                    PEKERJAAN
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[64px] border border-black border-b-[2px] bg-white px-1 py-1 text-center font-bold"
                  >
                    DIVISI
                  </th>
                  <th
                    rowSpan={2}
                    className="min-w-[135px] border border-black border-b-[2px] border-r-[2px] bg-white px-2 py-1 text-center font-bold"
                  >
                    TIM
                  </th>
                  {monthDays.map((d, idx) => {
                    const isHoliday = holidayMap.has(d.dateISO);
                    const isWeekEndBorder = d.isSunday && idx < monthDays.length - 1;
                    const holidayInfo = holidayMap.get(d.dateISO);
                    const headerBg = isHoliday
                      ? 'bg-[#163A6C] text-white'
                      : d.isWeekend
                        ? 'bg-[#FF0000] text-white'
                        : 'bg-white text-black';
                    return (
                      <th
                        key={d.dateISO}
                        title={holidayInfo ? holidayInfo.name : `${d.abbr} ${d.day}`}
                        className={`min-w-[30px] border border-black px-0.5 py-1 text-center text-[10px] font-bold tracking-tight ${headerBg} ${
                          isWeekEndBorder ? 'border-r-[2px]' : ''
                        }`}
                      >
                        {d.abbr}
                      </th>
                    );
                  })}
                </tr>
                <tr>
                  {monthDays.map((d, idx) => {
                    const isWeekEndBorder = d.isSunday && idx < monthDays.length - 1;
                    return (
                      <th
                        key={`num-${d.dateISO}`}
                        className={`border border-black border-b-[2px] bg-white px-0.5 py-0.5 text-center font-mono text-[11px] font-bold tabular-nums text-black ${
                          isWeekEndBorder ? 'border-r-[2px]' : ''
                        }`}
                      >
                        {d.day}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {matrixTasks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4 + monthDays.length}
                      className="border border-black bg-slate-50/50 px-4 py-10 text-center text-xs text-slate-500"
                    >
                      Belum ada pekerjaan terjadwal pada bulan {MONTH_NAMES_TITLE_ID[monthIndex]} {monthYear}.
                    </td>
                  </tr>
                ) : (
                  matrixTasks.map((task, idx) => {
                    const div = divisionMap.get(task.divisionId);
                    const cellStyle = MATRIX_STATUS_CELL[task.status];
                    return (
                      <tr key={task.id}>
                        <td className="sticky-col-print-reset sticky left-0 z-10 border border-black bg-white px-1 py-1 text-center font-mono text-[11px] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="sticky-col-print-reset sticky left-[34px] z-10 border border-black bg-white px-2.5 py-1 text-left">
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="break-words whitespace-normal text-left text-[11px] font-semibold leading-snug text-black hover:text-[#163A6C] hover:underline cursor-pointer"
                          >
                            {task.title}
                          </button>
                          {task.category && (
                            <p className="break-words whitespace-normal text-[10px] text-slate-500">
                              {task.category}
                            </p>
                          )}
                          {task.customerName && (
                            <p className="break-words whitespace-normal text-[10px] font-medium text-[#163A6C]">
                              {task.customerName}
                              {task.customerService ? ` · ${task.customerService}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="border border-black bg-white px-1 py-1 text-center font-mono text-[10px] font-bold text-slate-700">
                          {div?.code ?? ''}
                        </td>
                        <td className="border border-black border-r-[2px] bg-white px-2 py-1 text-left text-[11px] leading-snug text-slate-800">
                          {renderTeam(task.assigneeIds)}
                        </td>
                        {monthDays.map((d, dIdx) => {
                          const isActive = task.date === d.dateISO;
                          const isHoliday = holidayMap.has(d.dateISO);
                          const isWeekEndBorder =
                            d.isSunday && dIdx < monthDays.length - 1;
                          const bgClass = isActive
                            ? cellStyle.className
                            : isHoliday
                              ? 'bg-[#163A6C]/15'
                              : d.isWeekend
                                ? 'bg-red-50/50'
                                : 'bg-white';
                          return (
                            <td
                              key={`${task.id}-${d.dateISO}`}
                              onClick={() => openEditModal(task)}
                              title={`${task.title} · ${formatDisplayDateID(d.dateISO)} (${task.status})`}
                              className={`cursor-pointer border border-black px-0.5 py-1 text-center font-mono text-[10px] ${bgClass} ${
                                isWeekEndBorder ? 'border-r-[2px]' : ''
                              }`}
                            >
                              {isActive ? cellStyle.code : ''}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {monthHolidays.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-center text-xs font-extrabold tracking-wide text-black">
              {monthHolidays.map((h) => (
                <span key={h.date}>{formatHolidayFooterLabel(h.date, h.name)}</span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* VIEW 3: PAPAN STATUS */}
      {viewMode === 'board' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {BOARD_COLUMNS.map((colStatus) => {
              const colTasks = filteredTasks.filter((t) => t.status === colStatus);
              const isTarget = dropColumn === colStatus;
              return (
                <div
                  key={colStatus}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropColumn(colStatus);
                  }}
                  onDragLeave={() => {
                    if (dropColumn === colStatus) setDropColumn(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain') || draggingTaskId;
                    if (id) onUpdateWorkTaskStatus(id, colStatus);
                    setDraggingTaskId(null);
                    setDropColumn(null);
                  }}
                  className={`flex min-h-[260px] flex-col rounded-xl border p-3 transition-colors ${
                    isTarget
                      ? 'border-[#163A6C] bg-[#163A6C]/5 ring-2 ring-[#163A6C]/15'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-bold text-slate-900">{colStatus}</h3>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-500">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {colTasks.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-[11px] text-slate-400">
                        Seret pekerjaan ke sini
                      </p>
                    ) : (
                      colTasks.map((task) => {
                        const div = divisionMap.get(task.divisionId);
                        const overdue = isTaskOverdue(task);

                        return (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingTaskId(task.id);
                              e.dataTransfer.setData('text/plain', task.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggingTaskId(null);
                              setDropColumn(null);
                            }}
                            className={`rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition-opacity ${
                              draggingTaskId === task.id ? 'opacity-40' : ''
                            }`}
                          >
                            <div className="mb-1.5 flex items-start justify-between gap-2">
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLE[task.priority]}`}
                              >
                                {task.priority}
                              </span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(task)}
                                  title="Edit pekerjaan"
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteWorkTask(task.id)}
                                  title="Hapus pekerjaan"
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            {task.category && (
                              <p className="mb-0.5 break-words whitespace-normal text-[10px] font-semibold uppercase tracking-wide text-[#163A6C]">
                                {task.category}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              className="break-words whitespace-normal text-left text-xs font-bold leading-snug text-slate-900 hover:text-[#163A6C] cursor-pointer"
                            >
                              {task.title}
                            </button>

                            {div && (
                              <p className="mt-1.5 break-words whitespace-normal text-[10px] font-semibold text-slate-600">
                                <span
                                  className="font-mono font-bold"
                                  style={{ color: div.color }}
                                >
                                  {div.code}
                                </span>{' '}
                                · {div.name}
                              </p>
                            )}

                            {(task.customerName ||
                              task.customerPic ||
                              task.customerAddress ||
                              task.customerService) && (
                              <div className="mt-2 rounded border border-slate-100 bg-slate-50/70 p-2">
                                {renderCustomerCell(task)}
                              </div>
                            )}

                            <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                              <div className="flex items-start gap-1.5">
                                <Users className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                                <span className="min-w-0 flex-1 break-words whitespace-normal leading-snug">
                                  {renderTeam(task.assigneeIds)}
                                </span>
                              </div>
                              {task.toolsMaterials && (
                                <div className="break-words whitespace-normal text-[10px] text-slate-600">
                                  <p className="font-semibold text-slate-700">Tool/Material:</p>
                                  {renderToolsMaterials(task.toolsMaterials)}
                                </div>
                              )}
                              {task.notes && (
                                <p className="break-words whitespace-normal text-[10px] italic text-slate-500">
                                  {task.notes}
                                </p>
                              )}
                              <p
                                className={`font-mono text-[10px] tabular-nums ${
                                  overdue ? 'font-bold text-red-600' : 'text-slate-500'
                                }`}
                              >
                                {formatDisplayDateID(task.date)}
                                {overdue ? ' (Lewat)' : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {postponedTasks.length > 0 && (
            <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <h3 className="mb-2.5 text-xs font-bold text-rose-800">
                Ditunda ({postponedTasks.length})
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {postponedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-white p-3"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        className="break-words whitespace-normal text-left text-xs font-bold text-slate-900 hover:text-[#163A6C] cursor-pointer"
                      >
                        {task.title}
                      </button>
                      <p className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                        {formatDisplayDateID(task.date)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateWorkTaskStatus(task.id, 'Belum Mulai')}
                      className="shrink-0 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      Aktifkan
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* VIEW 4: KALENDER PEKERJAAN (BULANAN / MINGGUAN) */}
      {viewMode === 'calendar' && (() => {
        // Compute Monday-start 7-day range for weekly view
        const [wy, wm, wd] = weekAnchorDate.split('-').map(Number);
        const anchorDt = wy && wm && wd ? new Date(wy, wm - 1, wd) : new Date();
        const mondayOffset = (anchorDt.getDay() + 6) % 7;
        const weekStartDt = new Date(
          anchorDt.getFullYear(),
          anchorDt.getMonth(),
          anchorDt.getDate() - mondayOffset,
        );
        const weekDays = Array.from({ length: 7 }, (_, i) => {
          const dt = new Date(
            weekStartDt.getFullYear(),
            weekStartDt.getMonth(),
            weekStartDt.getDate() + i,
          );
          const iso = formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
          return {
            iso,
            day: dt.getDate(),
            monthShort: MONTH_NAMES_TITLE_ID[dt.getMonth()]?.slice(0, 3) ?? '',
            label: CALENDAR_DAY_HEADERS[i],
            isWeekend: i >= 5,
          };
        });
        const weekLabel = `${formatDisplayDateID(weekDays[0].iso)} – ${formatDisplayDateID(weekDays[6].iso)}`;

        return (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (calendarScope === 'month') handlePrevMonth();
                    else setWeekAnchorDate(addDaysISO(weekAnchorDate, -7));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h3 className="min-w-[180px] text-center text-sm font-bold text-slate-900">
                  {calendarScope === 'month'
                    ? `${MONTH_NAMES_TITLE_ID[monthIndex]} ${monthYear}`
                    : weekLabel}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (calendarScope === 'month') handleNextMonth();
                    else setWeekAnchorDate(addDaysISO(weekAnchorDate, 7));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const n = new Date();
                    setMonthYear(n.getFullYear());
                    setMonthIndex(n.getMonth());
                    setWeekAnchorDate(todayISO);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Hari Ini
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setCalendarScope('month')}
                  className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
                    calendarScope === 'month'
                      ? 'bg-[#163A6C] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarScope('week')}
                  className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
                    calendarScope === 'week'
                      ? 'bg-[#163A6C] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mingguan
                </button>
              </div>
            </div>

            {calendarScope === 'month' ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] table-fixed border-collapse border border-black">
                  <thead>
                    <tr className="bg-slate-50">
                      {CALENDAR_DAY_HEADERS.map((hdr, idx) => (
                        <th
                          key={hdr}
                          className={`border border-black px-2 py-2 text-center text-[11px] font-bold ${
                            idx >= 5 ? 'text-red-600' : 'text-slate-700'
                          }`}
                        >
                          {hdr}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {calendarWeeks.map((week, wIdx) => (
                      <tr key={wIdx}>
                        {week.map((cell, cIdx) => {
                          if (!cell.dateISO || cell.day === null) {
                            return (
                              <td
                                key={`empty-${wIdx}-${cIdx}`}
                                className="h-28 border border-black bg-slate-50/50 align-top"
                              />
                            );
                          }
                          const dayISO = cell.dateISO;
                          const isToday = dayISO === todayISO;
                          const holiday = holidayMap.get(dayISO);
                          const dayTasks = filteredTasks.filter((t) => t.date === dayISO);
                          return (
                            <td
                              key={dayISO}
                              className={`h-28 border border-black p-1.5 align-top ${
                                isToday
                                  ? 'bg-blue-50/40'
                                  : holiday
                                    ? 'bg-rose-50/40'
                                    : 'bg-white'
                              }`}
                            >
                              <div className="mb-1 flex items-center justify-between gap-1">
                                <span
                                  className={`font-mono text-[11px] font-bold ${
                                    isToday
                                      ? 'rounded bg-[#163A6C] px-1.5 py-0.5 text-white'
                                      : holiday || cIdx >= 5
                                        ? 'text-red-600'
                                        : 'text-slate-800'
                                  }`}
                                >
                                  {cell.day}
                                </span>
                                <div className="flex items-center gap-1">
                                  {dayTasks.length > 0 && (
                                    <span className="font-mono text-[9px] font-semibold text-slate-500">
                                      {dayTasks.length} tugas
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openAddModal(dayISO)}
                                    title={`Tambah pekerjaan tanggal ${formatDisplayDateID(dayISO)}`}
                                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                              {holiday && (
                                <p className="mb-1 break-words text-[9px] font-bold leading-tight text-red-600">
                                  {holiday.name}
                                </p>
                              )}
                              <div className="space-y-1">
                                {dayTasks.map((task) => (
                                  <button
                                    key={task.id}
                                    type="button"
                                    onClick={() => openEditModal(task)}
                                    className={`block w-full rounded border px-1.5 py-1 text-left text-[10px] leading-snug cursor-pointer ${STATUS_STYLE[task.status]}`}
                                  >
                                    <span className="block break-words whitespace-normal font-semibold">
                                      {task.title}
                                    </span>
                                    {task.customerName && (
                                      <span className="block break-words whitespace-normal text-[9px] opacity-80">
                                        {task.customerName}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-7 md:divide-x md:divide-y-0">
                {weekDays.map((wd) => {
                  const isToday = wd.iso === todayISO;
                  const holiday = holidayMap.get(wd.iso);
                  const dayTasks = filteredTasks.filter((t) => t.date === wd.iso);
                  return (
                    <div
                      key={wd.iso}
                      className={`flex min-h-[260px] flex-col p-2.5 ${
                        isToday ? 'bg-blue-50/40' : holiday ? 'bg-rose-50/35' : 'bg-white'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5">
                        <div>
                          <p
                            className={`text-[10px] font-bold ${
                              holiday || wd.isWeekend ? 'text-red-600' : 'text-slate-500'
                            }`}
                          >
                            {wd.label}
                          </p>
                          <p
                            className={`font-mono text-xs font-extrabold ${
                              isToday ? 'text-[#163A6C]' : 'text-slate-900'
                            }`}
                          >
                            {wd.day} {wd.monthShort}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openAddModal(wd.iso)}
                          title={`Tambah pekerjaan ${formatDisplayDateID(wd.iso)}`}
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {holiday && (
                        <p className="mb-2 break-words text-[10px] font-bold text-red-600">
                          {holiday.name}
                        </p>
                      )}
                      <div className="flex-1 space-y-2">
                        {dayTasks.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-slate-400">
                            Kosong
                          </p>
                        ) : (
                          dayTasks.map((task) => {
                            const teamNames = task.assigneeIds
                              .map((id) => employeeMap.get(id)?.name)
                              .filter(Boolean) as string[];
                            return (
                              <div
                                key={task.id}
                                className={`rounded-lg border p-2 text-[11px] leading-snug ${STATUS_STYLE[task.status]}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openEditModal(task)}
                                  className="block w-full text-left font-bold break-words whitespace-normal hover:underline cursor-pointer"
                                >
                                  {task.title}
                                </button>
                                {task.customerName && (
                                  <p className="mt-0.5 text-[10px] opacity-85 break-words whitespace-normal">
                                    {task.customerName}
                                  </p>
                                )}
                                {teamNames.length > 0 && (
                                  <div className="mt-1 border-t border-current/15 pt-1 text-[10px] space-y-0.5">
                                    {teamNames.map((n, i) => (
                                      <div key={`${n}-${i}`} className="break-words">
                                        {n}
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div className="mt-1.5 flex items-center justify-between gap-1">
                                  <span className="text-[9px] font-bold uppercase">
                                    {task.status}
                                  </span>
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() => setChecklistTask(task)}
                                      title="Checklist & Progres"
                                      className="rounded p-0.5 hover:bg-white/60 cursor-pointer"
                                    >
                                      <ListChecks className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSpkTask(task)}
                                      title="Cetak SPK"
                                      className="rounded p-0.5 hover:bg-white/60 cursor-pointer"
                                    >
                                      <FileText className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Floating Multi-Select Tim Popover for Quick-Add Row */}
      {teamPopoverRect && (
        <div
          ref={teamPopoverRef}
          style={{ top: teamPopoverRect.top, left: teamPopoverRect.left }}
          className="no-print fixed z-50 flex max-h-[290px] w-[280px] flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900">
              Pilih Tim ({quickTeamIds.length} dipilih)
            </span>
            <button
              type="button"
              onClick={() => setTeamPopoverRect(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {activeEmployees.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-slate-500">
              Belum ada karyawan aktif di Data Karyawan.
            </p>
          ) : (
            <>
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickTeamSearch}
                  onChange={(e) => setQuickTeamSearch(e.target.value)}
                  placeholder="Cari nama karyawan..."
                  className="h-8 w-full rounded-md border border-slate-200 pl-7 pr-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto">
                {quickTeamCandidates.length === 0 ? (
                  <p className="py-3 text-center text-[11px] text-slate-400">
                    Tidak ada karyawan yang cocok.
                  </p>
                ) : (
                  quickTeamCandidates.map((emp) => {
                    const checked = quickTeamIds.includes(emp.id);
                    const div = divisionMap.get(emp.divisionId);
                    const conflicts = getEmployeeConflicts(emp.id, quickDate);
                    return (
                      <label
                        key={emp.id}
                        className={`flex cursor-pointer items-start justify-between gap-2 rounded-md border px-2 py-1.5 text-xs ${
                          checked
                            ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                            : conflicts.length > 0
                              ? 'border-amber-300 bg-amber-50/50 text-slate-800 hover:border-amber-400'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleQuickTeamMember(emp.id)}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                          />
                          <div className="min-w-0">
                            <p className="break-words font-semibold leading-snug">
                              {emp.name}
                            </p>
                            <p className="break-words text-[10px] leading-snug text-slate-500">
                              {emp.position}
                            </p>
                            {conflicts.length > 0 && (
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-amber-800">
                                <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                Bentrok: {conflicts.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>
                        {div && (
                          <span
                            className="shrink-0 font-mono text-[10px] font-bold"
                            style={{ color: div.color }}
                          >
                            {div.code}
                          </span>
                        )}
                      </label>
                    );
                  })
                )}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickTeamIds([])}
                  className="text-[11px] font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setTeamPopoverRect(null)}
                  className="rounded-md bg-[#163A6C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Floating Multi-Select Tool / Material Popover for Quick-Add Row */}
      {toolPopoverRect && (
        <div
          ref={toolPopoverRef}
          style={{ top: toolPopoverRect.top, left: toolPopoverRect.left }}
          className="no-print fixed z-50 flex max-h-[380px] w-[310px] flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900">
              Pilih Tool / Material
            </span>
            <div className="flex items-center gap-1">
              {!showQuickCreateTool && (
                <button
                  type="button"
                  onClick={() => openQuickCreateToolInline()}
                  className="inline-flex items-center gap-1 rounded border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Baru
                </button>
              )}
              <button
                type="button"
                onClick={() => setToolPopoverRect(null)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showQuickCreateTool && (
            <div className="mb-2.5 space-y-2 rounded-lg border border-[#163A6C]/25 bg-slate-50 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#163A6C]">
                  Tambah ke Data Master
                </span>
                {toolsCatalog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickCreateTool(false);
                      setNewQuickToolError('');
                    }}
                    className="text-[10px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
              <input
                type="text"
                value={newQuickToolName}
                onChange={(e) => {
                  setNewQuickToolName(e.target.value);
                  if (newQuickToolError) setNewQuickToolError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveQuickMasterTool();
                  }
                }}
                placeholder="Nama tool / material *"
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                  <select
                  value={newQuickToolType}
                  onChange={(e) => setNewQuickToolType(e.target.value)}
                  aria-label="Jenis master data"
                  className="h-7 rounded-md border border-slate-300 bg-white px-1.5 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  {allInventoryTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newQuickToolCode}
                  onChange={(e) => setNewQuickToolCode(e.target.value)}
                  placeholder="Kode (opsional)"
                  className="h-7 rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={newQuickToolStock}
                  onChange={(e) => setNewQuickToolStock(e.target.value)}
                  placeholder="Stok"
                  aria-label="Stok awal"
                  className="h-7 rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
                <input
                  type="text"
                  value={newQuickToolUnit}
                  onChange={(e) => setNewQuickToolUnit(e.target.value)}
                  placeholder="Satuan (Unit/Pcs)"
                  aria-label="Satuan"
                  className="h-7 rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              {newQuickToolError && (
                <p className="text-[10px] font-medium text-red-600">{newQuickToolError}</p>
              )}
              <button
                type="button"
                onClick={handleSaveQuickMasterTool}
                className="flex h-8 w-full items-center justify-center gap-1 rounded-md bg-[#163A6C] text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Simpan &amp; Pilih
              </button>
            </div>
          )}

          {toolsCatalog.length === 0 ? (
            !showQuickCreateTool && (
              <p className="py-3 text-center text-[11px] text-slate-500">
                Belum ada master data.
              </p>
            )
          ) : (
            <>
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickToolSearch}
                  onChange={(e) => setQuickToolSearch(e.target.value)}
                  placeholder="Cari nama atau kode..."
                  className="h-8 w-full rounded-md border border-slate-200 pl-7 pr-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <select
                value={quickToolTypeFilter}
                onChange={(e) => setQuickToolTypeFilter(e.target.value)}
                aria-label="Filter jenis item"
                className="mb-2 h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
              >
                <option value="all">Semua Jenis</option>
                {allInventoryTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <div className="flex-1 space-y-1 overflow-y-auto">
                {quickToolCandidates.length === 0 ? (
                  <div className="space-y-2 py-3 text-center">
                    <p className="text-[11px] text-slate-400">
                      Tidak ada item yang cocok.
                    </p>
                    {quickToolSearch.trim() && !hasExactCatalogName(quickToolSearch) && (
                      <button
                        type="button"
                        onClick={() => openQuickCreateToolInline(quickToolSearch)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#163A6C] bg-[#163A6C]/5 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Buat &ldquo;{quickToolSearch.trim()}&rdquo; ke Master
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {quickToolCandidates.map((item) => {
                      const selectedQty = findToolLineQty(quickTools, item.name);
                      const checked = selectedQty !== null;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-md border px-2 py-1.5 text-xs ${
                            checked
                              ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <label className="flex cursor-pointer items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setQuickTools((prev) => toggleCatalogToolItem(prev, item.name))
                                }
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                              />
                              <div className="min-w-0">
                                <p className="break-words font-semibold leading-snug">
                                  {item.name}
                                </p>
                                <p
                                  className={`break-words text-[10px] leading-snug ${
                                    isOutOfStock(item)
                                      ? 'font-bold text-red-700'
                                      : isLowStock(item)
                                        ? 'font-bold text-amber-800'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  {item.code ? `${item.code} · ` : ''}
                                  Stok: {item.stock} {item.unit || 'Unit'}
                                  {isOutOfStock(item) ? ' (Habis)' : isLowStock(item) ? ' (Menipis)' : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${getInventoryTypeStyle(item.type)}`}
                            >
                              {item.type}
                            </span>
                          </label>
                          {checked && (
                            <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-slate-200/70 pt-1">
                              <span className="text-[10px] font-medium text-slate-600">
                                Jumlah:
                              </span>
                              <input
                                type="number"
                                min={1}
                                value={selectedQty}
                                onChange={(e) => {
                                  const nextQty = Math.max(1, Number(e.target.value) || 1);
                                  setQuickTools((prev) =>
                                    setToolLineQty(prev, item.name, nextQty),
                                  );
                                }}
                                aria-label={`Jumlah ${item.name}`}
                                className="h-6 w-16 rounded border border-slate-300 bg-white px-1.5 text-center font-mono text-[11px] tabular-nums focus:border-[#163A6C] focus:outline-none"
                              />
                              <span className="text-[10px] text-slate-500">
                                {item.unit || 'Unit'}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {quickToolSearch.trim() &&
                      !hasExactCatalogName(quickToolSearch) &&
                      !showQuickCreateTool && (
                        <button
                          type="button"
                          onClick={() => openQuickCreateToolInline(quickToolSearch)}
                          className="mt-1 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-[#163A6C]/50 bg-[#163A6C]/5 py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Buat &ldquo;{quickToolSearch.trim()}&rdquo; ke Master
                        </button>
                      )}
                  </>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickTools('')}
                  className="text-[11px] font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Kosongkan
                </button>
                <button
                  type="button"
                  onClick={() => setToolPopoverRect(null)}
                  className="rounded-md bg-[#163A6C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Floating Select / Create Master Pelanggan Popover for Quick-Add Row */}
      {customerPopoverRect && (
        <div
          ref={customerPopoverRef}
          style={{ top: customerPopoverRect.top, left: customerPopoverRect.left }}
          className="no-print fixed z-50 flex max-h-[390px] w-[320px] flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900">
              Pilih Pelanggan
            </span>
            <div className="flex items-center gap-1">
              {!showQuickCreateCustomer && (
                <button
                  type="button"
                  onClick={() => openQuickCreateCustomerInline()}
                  className="inline-flex items-center gap-1 rounded border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Baru
                </button>
              )}
              <button
                type="button"
                onClick={() => setCustomerPopoverRect(null)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showQuickCreateCustomer && (
            <div className="mb-2.5 space-y-1.5 rounded-lg border border-[#163A6C]/25 bg-slate-50 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#163A6C]">
                  Tambah Pelanggan ke Master
                </span>
                {customerList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickCreateCustomer(false);
                      setNewQuickCustError('');
                    }}
                    className="text-[10px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
              <input
                type="text"
                value={newQuickCustName}
                onChange={(e) => {
                  setNewQuickCustName(e.target.value);
                  if (newQuickCustError) setNewQuickCustError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveQuickMasterCustomer();
                  }
                }}
                placeholder="Nama pelanggan *"
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              <input
                type="text"
                value={newQuickCustPic}
                onChange={(e) => setNewQuickCustPic(e.target.value)}
                placeholder="PIC (opsional)"
                className="h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              <input
                type="text"
                value={newQuickCustAddress}
                onChange={(e) => setNewQuickCustAddress(e.target.value)}
                placeholder="Alamat (opsional)"
                className="h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              <input
                type="text"
                value={newQuickCustService}
                onChange={(e) => setNewQuickCustService(e.target.value)}
                placeholder="Layanan (opsional)"
                className="h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              {newQuickCustError && (
                <p className="text-[10px] font-medium text-red-600">{newQuickCustError}</p>
              )}
              <button
                type="button"
                onClick={handleSaveQuickMasterCustomer}
                className="flex h-8 w-full items-center justify-center gap-1 rounded-md bg-[#163A6C] text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Simpan &amp; Pilih
              </button>
            </div>
          )}

          {customerList.length === 0 ? (
            !showQuickCreateCustomer && (
              <p className="py-3 text-center text-[11px] text-slate-500">
                Belum ada master pelanggan.
              </p>
            )
          ) : (
            <>
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickCustomerSearch}
                  onChange={(e) => setQuickCustomerSearch(e.target.value)}
                  placeholder="Cari nama, PIC, alamat, layanan..."
                  className="h-8 w-full rounded-md border border-slate-200 pl-7 pr-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto">
                {quickCustomerCandidates.length === 0 ? (
                  <div className="space-y-2 py-3 text-center">
                    <p className="text-[11px] text-slate-400">
                      Pelanggan tidak ditemukan.
                    </p>
                    {quickCustomerSearch.trim() && !isCustomerInCatalog(quickCustomerSearch) && (
                      <button
                        type="button"
                        onClick={() => openQuickCreateCustomerInline(quickCustomerSearch)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#163A6C] bg-[#163A6C]/5 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Buat &ldquo;{quickCustomerSearch.trim()}&rdquo; ke Master
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {quickCustomerCandidates.map((cust) => {
                      const isSelected =
                        quickCustomerName.trim().toLowerCase() === cust.name.toLowerCase();
                      return (
                        <button
                          key={cust.name.toLowerCase()}
                          type="button"
                          onClick={() => applyQuickCustomer(cust)}
                          className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-[#163A6C]/50 hover:bg-slate-50'
                          }`}
                        >
                          <p className="break-words font-bold leading-snug text-slate-900">
                            {cust.name}
                          </p>
                          {(cust.pic || cust.service) && (
                            <p className="mt-0.5 break-words text-[10px] leading-snug text-slate-500">
                              {[cust.pic && `PIC: ${cust.pic}`, cust.service]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          {cust.address && (
                            <p className="break-words text-[10px] leading-snug text-slate-400">
                              {cust.address}
                            </p>
                          )}
                        </button>
                      );
                    })}
                    {quickCustomerSearch.trim() &&
                      !isCustomerInCatalog(quickCustomerSearch) &&
                      !showQuickCreateCustomer && (
                        <button
                          type="button"
                          onClick={() => openQuickCreateCustomerInline(quickCustomerSearch)}
                          className="mt-1 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-[#163A6C]/50 bg-[#163A6C]/5 py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Buat &ldquo;{quickCustomerSearch.trim()}&rdquo; ke Master
                        </button>
                      )}
                  </>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuickCustomerName('');
                    setQuickCustomerPic('');
                    setQuickCustomerAddress('');
                    setQuickCustomerService('');
                    setCustomerPopoverRect(null);
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Kosongkan
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerPopoverRect(null)}
                  className="rounded-md bg-[#163A6C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add / Edit Work Task Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingTask ? 'Edit Jadwal Pekerjaan' : 'Tambah Jadwal Pekerjaan'}
                </h3>
                <p className="text-xs text-slate-500">
                  Lengkapi tanggal, kategori, uraian pekerjaan, tim, tool/material, dan catatan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kategori Pekerjaan
                  </label>
                  <input
                    type="text"
                    list="work-category-suggestions"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Contoh: Preventive Maintenance, Instalasi, Inspeksi"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pekerjaan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Pemeriksaan rutin panel listrik utama"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </div>

              {/* Data Pelanggan Section */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">Pelanggan</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {formCustomerName.trim() &&
                      !isCustomerInCatalog(formCustomerName) &&
                      !showFormCreateCustomer && (
                        <button
                          type="button"
                          onClick={() => openFormCreateCustomerInline(formCustomerName)}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#163A6C]/50 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Simpan &ldquo;{formCustomerName.trim()}&rdquo; ke Master
                        </button>
                      )}
                    {!showFormCreateCustomer && (
                      <button
                        type="button"
                        onClick={() => openFormCreateCustomerInline()}
                        className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Tambah ke Master
                      </button>
                    )}
                  </div>
                </div>

                {showFormCreateCustomer && (
                  <div className="space-y-2 rounded-lg border border-[#163A6C]/30 bg-blue-50/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#163A6C]">
                        Buat Data Master Pelanggan Baru
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFormCreateCustomer(false);
                          setNewFormCustError('');
                        }}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={newFormCustName}
                        onChange={(e) => {
                          setNewFormCustName(e.target.value);
                          if (newFormCustError) setNewFormCustError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveFormMasterCustomer();
                          }
                        }}
                        placeholder="Nama pelanggan *"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newFormCustPic}
                        onChange={(e) => setNewFormCustPic(e.target.value)}
                        placeholder="PIC (opsional)"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newFormCustAddress}
                        onChange={(e) => setNewFormCustAddress(e.target.value)}
                        placeholder="Alamat (opsional)"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newFormCustService}
                        onChange={(e) => setNewFormCustService(e.target.value)}
                        placeholder="Layanan (opsional)"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    {newFormCustError && (
                      <p className="text-[11px] font-medium text-red-600">{newFormCustError}</p>
                    )}
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={handleSaveFormMasterCustomer}
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Simpan ke Master &amp; Pilih
                      </button>
                    </div>
                  </div>
                )}

                {customerList.length === 0 ? (
                  !showFormCreateCustomer && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-500">
                      <span>Master data Pelanggan masih kosong.</span>
                      <button
                        type="button"
                        onClick={() => openFormCreateCustomerInline()}
                        className="inline-flex items-center gap-1 font-semibold text-[#163A6C] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Buat Data Master Sekarang
                      </button>
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white p-2">
                    <div className="relative mb-2">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={formCustomerSearch}
                        onChange={(e) => setFormCustomerSearch(e.target.value)}
                        placeholder="Pilih cepat dari master pelanggan..."
                        className="h-8 w-full rounded-md border border-slate-200 bg-slate-50/50 pl-8 pr-2 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="grid max-h-28 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {formCustomerCandidates.length === 0 ? (
                        <div className="col-span-full space-y-1.5 py-2 text-center">
                          <p className="text-[11px] text-slate-400">
                            Pelanggan tidak ditemukan.
                          </p>
                          {formCustomerSearch.trim() && !isCustomerInCatalog(formCustomerSearch) && (
                            <button
                              type="button"
                              onClick={() => openFormCreateCustomerInline(formCustomerSearch)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#163A6C] bg-[#163A6C]/5 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              Buat &ldquo;{formCustomerSearch.trim()}&rdquo; ke Master
                            </button>
                          )}
                        </div>
                      ) : (
                        formCustomerCandidates.map((cust) => {
                          const isSelected =
                            formCustomerName.trim().toLowerCase() === cust.name.toLowerCase();
                          return (
                            <button
                              key={cust.name.toLowerCase()}
                              type="button"
                              onClick={() => applyFormCustomer(cust)}
                              className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#163A6C]/50 hover:bg-slate-50'
                              }`}
                            >
                              <p className="break-words font-bold leading-snug text-slate-900">
                                {cust.name}
                              </p>
                              {cust.pic && (
                                <p className="break-words text-[10px] leading-snug text-slate-500">
                                  PIC: {cust.pic}
                                </p>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Nama
                    </label>
                    <input
                      type="text"
                      list="customer-name-suggestions"
                      value={formCustomerName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormCustomerName(val);
                        const match = customerDirectory.get(val.trim().toLowerCase());
                        if (match) {
                          if (!formCustomerPic) setFormCustomerPic(match.pic);
                          if (!formCustomerAddress) setFormCustomerAddress(match.address);
                          if (!formCustomerService) setFormCustomerService(match.service);
                        }
                      }}
                      placeholder="Nama perusahaan / pelanggan"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      PIC
                    </label>
                    <input
                      type="text"
                      value={formCustomerPic}
                      onChange={(e) => setFormCustomerPic(e.target.value)}
                      placeholder="Nama / kontak PIC pelanggan"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Alamat
                    </label>
                    <textarea
                      value={formCustomerAddress}
                      onChange={(e) => setFormCustomerAddress(e.target.value)}
                      rows={2}
                      placeholder="Alamat lokasi pelanggan"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Layanan
                    </label>
                    <textarea
                      value={formCustomerService}
                      onChange={(e) => setFormCustomerService(e.target.value)}
                      rows={2}
                      placeholder="Jenis layanan / paket pekerjaan"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Koordinat / Link Google Maps (opsional)
                      </label>
                      {resolveGoogleMapsUrl(formCustomerMapsUrl) && (
                        <a
                          href={resolveGoogleMapsUrl(formCustomerMapsUrl) ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C] hover:underline"
                        >
                          <MapPin className="h-3 w-3" />
                          Tes Buka Maps
                        </a>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formCustomerMapsUrl}
                      onChange={(e) => setFormCustomerMapsUrl(e.target.value)}
                      placeholder="Contoh: -6.2088, 106.8456 atau https://maps.app.goo.gl/..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Divisi / Unit
                  </label>
                  <select
                    value={formDivisionId}
                    onChange={(e) => setFormDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">— Tidak terikat divisi tertentu —</option>
                    {orderedDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatDivisionOptionLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Prioritas
                    </label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as WorkTaskPriority)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as WorkTaskStatus)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Multi-select Team picker from Data Karyawan */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Tim ({formAssigneeIds.length} karyawan dipilih)
                  </label>
                  {formAssigneeIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormAssigneeIds([])}
                      className="text-[11px] font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      Kosongkan pilihan
                    </button>
                  )}
                </div>

                {activeEmployees.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-[11px] text-slate-500">
                    Belum ada karyawan aktif. Tambahkan personel terlebih dahulu di menu Data Karyawan agar bisa dipilih ke dalam Tim.
                  </p>
                ) : (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={assigneeSearch}
                        onChange={(e) => setAssigneeSearch(e.target.value)}
                        placeholder="Cari nama, NIK, atau jabatan karyawan..."
                        className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div className="max-h-40 space-y-1 overflow-y-auto">
                      {assigneeCandidates.length === 0 ? (
                        <p className="py-3 text-center text-[11px] text-slate-400">
                          Tidak ada karyawan yang cocok.
                        </p>
                      ) : (
                        assigneeCandidates.map((emp) => {
                          const checked = formAssigneeIds.includes(emp.id);
                          const div = divisionMap.get(emp.divisionId);
                          const conflicts = getEmployeeConflicts(
                            emp.id,
                            formDate,
                            editingTask?.id,
                          );
                          return (
                            <label
                              key={emp.id}
                              className={`flex cursor-pointer items-start justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                                checked
                                  ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                                  : conflicts.length > 0
                                    ? 'border-amber-300 bg-amber-50/50 text-slate-800 hover:border-amber-400'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex min-w-0 items-start gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAssignee(emp.id)}
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                                />
                                <div className="min-w-0">
                                  <p className="break-words font-semibold leading-snug">
                                    {emp.name}
                                  </p>
                                  <p className="break-words text-[10px] leading-snug text-slate-500">
                                    {emp.nik} · {emp.position}
                                  </p>
                                  {conflicts.length > 0 && (
                                    <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-amber-800">
                                      <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                      Bentrok: {conflicts.join(', ')}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {div && (
                                <span
                                  className="shrink-0 font-mono text-[10px] font-bold"
                                  style={{ color: div.color }}
                                >
                                  {div.code}
                                </span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Tool / Material
                  </label>
                  <div className="flex items-center gap-2">
                    {toolsCatalog.length > 0 && (
                      <span className="text-[10px] font-medium text-slate-500">
                        {toolsCatalog.filter((it) => hasCatalogToolItem(formToolsMaterials, it.name)).length} dipilih dari master
                      </span>
                    )}
                    {!showFormCreateTool && (
                      <button
                        type="button"
                        onClick={() => openFormCreateToolInline()}
                        className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Tambah ke Master
                      </button>
                    )}
                  </div>
                </div>

                {showFormCreateTool && (
                  <div className="mb-2 space-y-2 rounded-lg border border-[#163A6C]/30 bg-blue-50/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#163A6C]">
                        Buat Data Master Tool / Material Baru
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFormCreateTool(false);
                          setNewFormToolError('');
                        }}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={newFormToolName}
                        onChange={(e) => {
                          setNewFormToolName(e.target.value);
                          if (newFormToolError) setNewFormToolError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveFormMasterTool();
                          }
                        }}
                        placeholder="Nama tool / material *"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none sm:col-span-2"
                      />
                      <select
                        value={newFormToolType}
                        onChange={(e) => setNewFormToolType(e.target.value)}
                        aria-label="Jenis item inventory"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                      >
                        {allInventoryTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newFormToolCode}
                        onChange={(e) => setNewFormToolCode(e.target.value)}
                        placeholder="Kode (opsional)"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={newFormToolStock}
                        onChange={(e) => setNewFormToolStock(e.target.value)}
                        placeholder="Stok"
                        aria-label="Stok awal master data"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newFormToolUnit}
                        onChange={(e) => setNewFormToolUnit(e.target.value)}
                        placeholder="Satuan (Unit/Pcs)"
                        aria-label="Satuan master data"
                        className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    {newFormToolError && (
                      <p className="text-[11px] font-medium text-red-600">{newFormToolError}</p>
                    )}
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={handleSaveFormMasterTool}
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Simpan ke Master &amp; Pilih
                      </button>
                    </div>
                  </div>
                )}

                {toolsCatalog.length === 0 ? (
                  !showFormCreateTool && (
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                      <span>Master data Tool &amp; Material masih kosong.</span>
                      <button
                        type="button"
                        onClick={() => openFormCreateToolInline()}
                        className="inline-flex items-center gap-1 font-semibold text-[#163A6C] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Buat Data Master Sekarang
                      </button>
                    </div>
                  )
                ) : (
                  <div className="mb-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[160px] flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={formToolSearch}
                          onChange={(e) => setFormToolSearch(e.target.value)}
                          placeholder="Cari dari master data..."
                          className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2 text-xs focus:border-[#163A6C] focus:outline-none"
                        />
                      </div>
                      <select
                        value={formToolTypeFilter}
                        onChange={(e) => setFormToolTypeFilter(e.target.value)}
                        aria-label="Filter jenis item inventory"
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
                      >
                        <option value="all">Semua Jenis</option>
                        {allInventoryTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {formToolCandidates.length === 0 ? (
                        <div className="col-span-full space-y-2 py-2 text-center">
                          <p className="text-[11px] text-slate-400">
                            Tidak ada item yang cocok.
                          </p>
                          {formToolSearch.trim() && !hasExactCatalogName(formToolSearch) && (
                            <button
                              type="button"
                              onClick={() => openFormCreateToolInline(formToolSearch)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#163A6C] bg-[#163A6C]/5 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              Buat &ldquo;{formToolSearch.trim()}&rdquo; ke Master
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          {formToolCandidates.map((item) => {
                            const selectedQty = findToolLineQty(formToolsMaterials, item.name);
                            const checked = selectedQty !== null;
                            return (
                              <div
                                key={item.id}
                                className={`rounded-md border px-2 py-1.5 text-xs ${
                                  checked
                                    ? 'border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <label className="flex cursor-pointer items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-start gap-2">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setFormToolsMaterials((prev) =>
                                          toggleCatalogToolItem(prev, item.name),
                                        )
                                      }
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                                    />
                                    <div className="min-w-0">
                                      <p className="break-words font-semibold leading-snug">
                                        {item.name}
                                      </p>
                                      <p
                                        className={`break-words text-[10px] leading-snug ${
                                          isOutOfStock(item)
                                            ? 'font-bold text-red-700'
                                            : isLowStock(item)
                                              ? 'font-bold text-amber-800'
                                              : 'text-slate-500'
                                        }`}
                                      >
                                        {item.code ? `${item.code} · ` : ''}
                                        Stok: {item.stock} {item.unit || 'Unit'}
                                        {isOutOfStock(item) ? ' (Habis)' : isLowStock(item) ? ' (Menipis)' : ''}
                                      </p>
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${getInventoryTypeStyle(item.type)}`}
                                  >
                                    {item.type}
                                  </span>
                                </label>
                                {checked && (
                                  <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-slate-200/70 pt-1">
                                    <span className="text-[10px] font-medium text-slate-600">
                                      Jumlah pakai:
                                    </span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={selectedQty}
                                      onChange={(e) => {
                                        const nextQty = Math.max(1, Number(e.target.value) || 1);
                                        setFormToolsMaterials((prev) =>
                                          setToolLineQty(prev, item.name, nextQty),
                                        );
                                      }}
                                      aria-label={`Jumlah ${item.name}`}
                                      className="h-6 w-16 rounded border border-slate-300 bg-white px-1.5 text-center font-mono text-[11px] tabular-nums focus:border-[#163A6C] focus:outline-none"
                                    />
                                    <span className="text-[10px] text-slate-500">
                                      {item.unit || 'Unit'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {formToolSearch.trim() &&
                            !hasExactCatalogName(formToolSearch) &&
                            !showFormCreateTool && (
                              <button
                                type="button"
                                onClick={() => openFormCreateToolInline(formToolSearch)}
                                className="col-span-full flex items-center justify-center gap-1 rounded-md border border-dashed border-[#163A6C]/50 bg-white py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                Buat &ldquo;{formToolSearch.trim()}&rdquo; ke Master
                              </button>
                            )}
                        </>
                      )}
                    </div>
                  </div>
                )}
                <textarea
                  value={formToolsMaterials}
                  onChange={(e) => setFormToolsMaterials(e.target.value)}
                  rows={3}
                  placeholder={'Tulis 1 item per baris atau pilih dari master di atas, contoh:\nObeng set\nMultimeter\nKabel NYM 3x2.5mm (10m)'}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs leading-snug text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
                {formToolsMaterials.trim() && (
                  <p className="mt-1.5 flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50/60 px-2.5 py-1.5 text-[10px] leading-snug text-[#163A6C]">
                    <PackageCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Daftar ini otomatis masuk ke antrian <strong>Admin Gudang (Inventory &amp; Aset → Permintaan Gudang)</strong>. Stok baru dipotong saat Admin mencatat barang keluar dan bertambah kembali saat barang dikembalikan.
                    </span>
                  </p>
                )}
                {(() => {
                  const uniqueMissing = Array.from(
                    new Map(
                      parseToolsMaterials(formToolsMaterials)
                        .filter((line) => !hasExactCatalogName(line))
                        .map((line) => [line.toLowerCase(), line]),
                    ).values(),
                  );
                  if (uniqueMissing.length === 0) return null;
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-medium text-slate-500">
                        Belum ada di master:
                      </span>
                      {uniqueMissing.map((missing) => (
                        <button
                          key={missing.toLowerCase()}
                          type="button"
                          onClick={() => openFormCreateToolInline(missing)}
                          className="inline-flex items-center gap-1 rounded border border-dashed border-[#163A6C]/50 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                        >
                          <Plus className="h-2.5 w-2.5" />
                          Simpan &ldquo;{missing}&rdquo;
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {/* Serial Number (1/1) Picker for used devices */}
                {(() => {
                  const serializedItems = toolsCatalog.filter(
                    (it) => it.serialUnits && it.serialUnits.length > 0,
                  );
                  if (serializedItems.length === 0 && formUsedSerials.length === 0) return null;
                  const matchingItems = serializedItems.filter((it) =>
                    hasCatalogToolItem(formToolsMaterials, it.name),
                  );
                  const displayItems =
                    matchingItems.length > 0 ? matchingItems : serializedItems;
                  return (
                    <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50/40 p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#163A6C]">
                          Serial Number Perangkat Terpakai (1/1)
                        </span>
                        <span className="font-mono text-[10px] text-slate-600">
                          {formUsedSerials.length} SN dipilih
                        </span>
                      </div>
                      {displayItems.length > 0 && (
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {displayItems.map((it) => {
                            const selectable = (it.serialUnits ?? []).filter(
                              (u) =>
                                u.status === 'Tersedia' ||
                                formUsedSerials.some(
                                  (sel) =>
                                    sel.itemId === it.id &&
                                    sel.serialNumber === u.serialNumber,
                                ),
                            );
                            if (selectable.length === 0) return null;
                            return (
                              <div key={it.id} className="space-y-1">
                                <p className="text-[10px] font-semibold text-slate-700">
                                  {it.name} <span className="font-mono text-slate-400">({it.code})</span>
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {selectable.map((u) => {
                                    const active = formUsedSerials.some(
                                      (sel) =>
                                        sel.itemId === it.id &&
                                        sel.serialNumber === u.serialNumber,
                                    );
                                    return (
                                      <button
                                        key={u.id}
                                        type="button"
                                        onClick={() =>
                                          setFormUsedSerials((prev) =>
                                            active
                                              ? prev.filter(
                                                  (s) =>
                                                    !(
                                                      s.itemId === it.id &&
                                                      s.serialNumber === u.serialNumber
                                                    ),
                                                )
                                              : [
                                                  ...prev,
                                                  {
                                                    itemId: it.id,
                                                    itemCode: it.code,
                                                    itemName: it.name,
                                                    serialNumber: u.serialNumber,
                                                  },
                                                ],
                                          )
                                        }
                                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                                          active
                                            ? 'border-[#163A6C] bg-[#163A6C] text-white'
                                            : 'border-slate-300 bg-white text-slate-700 hover:border-[#163A6C]'
                                        }`}
                                      >
                                        {u.serialNumber}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {formUsedSerials.length > 0 && (
                        <p className="text-[10px] text-slate-500">
                          Status SN terpilih otomatis menjadi <strong>Terpakai</strong> dengan lokasi nama pelanggan / judul pekerjaan.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan
                </label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  placeholder="Catatan tambahan, lokasi, atau kendala lapangan..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  {editingTask ? 'Simpan Perubahan' : 'Simpan Pekerjaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {importModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Import Jadwal Pekerjaan dari Excel
                </h3>
                <p className="text-xs text-slate-500">
                  Unggah file <strong>.xlsx</strong>, <strong>.xls</strong>, atau <strong>.csv</strong>. Gunakan template resmi agar seluruh kolom langsung cocok.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Template & Upload Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-slate-800">
                    {importFileName ? `File dipilih: ${importFileName}` : 'Pilih file Excel untuk diimpor'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Kolom wajib: <strong>Pekerjaan</strong>. Kolom Tim otomatis dicocokkan dengan nama di Data Karyawan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadWorkTasksTemplate}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                    Unduh Template Excel
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleSelectExcelFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {importFileName ? 'Ganti File' : 'Pilih File Excel'}
                  </button>
                </div>
              </div>

              {importLoading && (
                <p className="py-4 text-center text-xs font-medium text-slate-600">
                  Membaca isi file Excel...
                </p>
              )}

              {importError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {importError}
                </p>
              )}

              {importRows.length > 0 && (
                <>
                  {/* Mode Selector & Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                      <span>
                        <strong className="font-bold text-emerald-700 tabular-nums">
                          {importRows.length}
                        </strong>{' '}
                        baris siap diimpor
                      </span>
                      {importSkipped > 0 && (
                        <span className="text-amber-700 tabular-nums">
                          · {importSkipped} baris dilewati (Pekerjaan kosong)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'append'}
                          onChange={() => setImportMode('append')}
                          className="text-[#163A6C]"
                        />
                        Tambahkan ke data ada
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                          className="text-[#163A6C]"
                        />
                        Ganti seluruh data
                      </label>
                    </div>
                  </div>

                  {/* Unmatched warnings */}
                  {(() => {
                    const unmatchedTeam = Array.from(
                      new Set(importRows.flatMap((r) => r.unmatchedTeamNames)),
                    );
                    const unmatchedDivs = Array.from(
                      new Set(
                        importRows
                          .map((r) => r.unmatchedDivisionText)
                          .filter(Boolean),
                      ),
                    );
                    if (unmatchedTeam.length === 0 && unmatchedDivs.length === 0) {
                      return null;
                    }
                    return (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900 space-y-1">
                        {unmatchedTeam.length > 0 && (
                          <p>
                            <strong>Nama karyawan di kolom Tim tidak ditemukan:</strong>{' '}
                            {unmatchedTeam.join(', ')} (dilewati — tambahkan dulu di Data Karyawan jika ingin terhubung).
                          </p>
                        )}
                        {unmatchedDivs.length > 0 && (
                          <p>
                            <strong>Divisi tidak ditemukan:</strong>{' '}
                            {unmatchedDivs.join(', ')} (dibiarkan kosong).
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Preview Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse border border-black text-left text-[11px] text-black">
                      <thead>
                        <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase tracking-wide text-slate-800">
                          <th className="w-9 border border-black px-2 py-2 text-center">No</th>
                          <th className="w-[100px] border border-black px-2 py-2 text-center">Tanggal</th>
                          <th className="border border-black px-2.5 py-2">Kategori &amp; Pekerjaan</th>
                          <th className="border border-black px-2.5 py-2">Pelanggan</th>
                          <th className="border border-black px-2.5 py-2">Divisi</th>
                          <th className="border border-black px-2.5 py-2">Tim</th>
                          <th className="border border-black px-2.5 py-2">Tool / Material</th>
                          <th className="border border-black px-2 py-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 50).map((row, idx) => {
                          const t = row.task;
                          const div = divisionMap.get(t.divisionId);
                          return (
                            <tr key={idx} className="align-middle">
                              <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                                {t.date}
                              </td>
                              <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                                {t.category && (
                                  <p className="text-[10px] font-bold uppercase text-[#163A6C]">
                                    {t.category}
                                  </p>
                                )}
                                <p className="font-semibold">{t.title}</p>
                              </td>
                              <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                                {t.customerName || '-'}
                              </td>
                              <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                                {div ? div.code : '-'}
                              </td>
                              <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                                {renderTeam(t.assigneeIds)}
                              </td>
                              <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                                {renderToolsMaterials(t.toolsMaterials)}
                              </td>
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                {t.status}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {importRows.length > 50 && (
                      <p className="mt-1.5 text-center text-[11px] text-slate-500">
                        Menampilkan 50 baris pertama dari total {importRows.length} baris.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importRows.length === 0}
                onClick={handleConfirmImport}
                className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
              >
                Import {importRows.length > 0 ? `${importRows.length} Pekerjaan` : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Printable Surat Tugas / SPK Modal */}
    {spkTask && (() => {
      const div = divisionMap.get(spkTask.divisionId);
      const spkNumber = formatSpkNumber(spkTask, workTasks, company);
      const teamMembers = spkTask.assigneeIds
        .map((id) => employeeMap.get(id))
        .filter((e): e is Employee => Boolean(e));
      const toolLines = splitToolLines(spkTask.toolsMaterials).map((line) => {
        const parsed = parseToolLine(line);
        const match = toolsCatalog.find(
          (it) => it.name.trim().toLowerCase() === parsed.name.toLowerCase(),
        );
        return {
          ...parsed,
          type: match?.type ?? '-',
          unit: match?.unit ?? 'Unit',
          code: match?.code ?? '',
        };
      });
      const sig1Title = company.spkSignatory1Title || 'Koordinator / Pemberi Tugas';
      const sig1Name = company.spkSignatory1Name || '................................';
      const sig2Title = company.spkSignatory2Title || 'Perwakilan Tim / Teknisi';
      const sig2Name =
        company.spkSignatory2Name || teamMembers[0]?.name || '................................';
      const sig3Title = company.spkSignatory3Title || 'PIC Pelanggan';
      const sig3Name =
        company.spkSignatory3Name || spkTask.customerPic || '................................';

      return (
        <div className="spk-print-root fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="spk-print-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <span className="text-xs font-bold text-slate-800">
                Pratinjau Surat Tugas / SPK
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEvidenceTask(spkTask)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Foto &amp; TTD
                  {((spkTask.evidencePhotos?.length ?? 0) > 0 ||
                    spkTask.techSignatureDataUrl ||
                    spkTask.customerSignatureDataUrl) && (
                    <span className="rounded bg-[#163A6C]/10 px-1 font-mono text-[10px] font-bold text-[#163A6C] tabular-nums">
                      {(spkTask.evidencePhotos?.length ?? 0) +
                        (spkTask.techSignatureDataUrl ? 1 : 0) +
                        (spkTask.customerSignatureDataUrl ? 1 : 0)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSpkSettingsOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Atur Kop &amp; SPK
                </button>
                <button
                  type="button"
                  onClick={handlePrintSPK}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSpkTask(null)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs text-black">
              <div className="flex items-center gap-4 border-b-2 border-black pb-3">
                {company.logoDataUrl && (
                  <img
                    src={company.logoDataUrl}
                    alt={company.name}
                    className="h-16 w-16 shrink-0 object-contain"
                  />
                )}
                <div className={`flex-1 ${company.logoDataUrl ? 'text-left' : 'text-center'}`}>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-800">
                    {company.name || 'PERUSAHAAN'}
                  </p>
                  {company.address && (
                    <p className="mt-0.5 text-[10px] text-slate-600 break-words">
                      {company.address}
                    </p>
                  )}
                  <h2 className="mt-1 text-lg font-extrabold tracking-wide text-black">
                    SURAT PERINTAH KERJA (SPK)
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    No. {spkNumber}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded border border-black p-3">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Detail Pekerjaan
                  </p>
                  <table className="w-full text-xs">
                    <tbody>
                      <tr>
                        <td className="w-28 py-0.5 font-semibold text-slate-700">Tanggal</td>
                        <td className="py-0.5">: {formatDisplayDateID(spkTask.date)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Kategori</td>
                        <td className="py-0.5">: {spkTask.category || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Pekerjaan</td>
                        <td className="py-0.5 font-bold">: {spkTask.title}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Divisi</td>
                        <td className="py-0.5">: {div ? `${div.code} - ${div.name}` : '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Prioritas / Status</td>
                        <td className="py-0.5">
                          : {spkTask.priority} / {spkTask.status}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="rounded border border-black p-3">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Data Pelanggan
                  </p>
                  <table className="w-full text-xs">
                    <tbody>
                      <tr>
                        <td className="w-24 py-0.5 font-semibold text-slate-700">Nama</td>
                        <td className="py-0.5 font-bold">: {spkTask.customerName || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">PIC</td>
                        <td className="py-0.5">: {spkTask.customerPic || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Alamat</td>
                        <td className="py-0.5 break-words">: {spkTask.customerAddress || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-700">Layanan</td>
                        <td className="py-0.5 break-words">: {spkTask.customerService || '-'}</td>
                      </tr>
                      {spkTask.customerMapsUrl && (
                        <tr>
                          <td className="py-0.5 font-semibold text-slate-700">Maps</td>
                          <td className="py-0.5 break-all">: {spkTask.customerMapsUrl}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-black">
                  Tim / Personel Bertugas
                </p>
                <table className="w-full border-collapse border border-black text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase">
                      <th className="w-10 border border-black px-2 py-1.5">No</th>
                      <th className="border border-black px-2.5 py-1.5">Nama Karyawan</th>
                      <th className="w-28 border border-black px-2 py-1.5">NIK</th>
                      <th className="border border-black px-2.5 py-1.5">Jabatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamMembers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="border border-black px-2 py-3 text-center text-slate-500">
                          Belum ada tim ditugaskan
                        </td>
                      </tr>
                    ) : (
                      teamMembers.map((emp, i) => (
                        <tr key={emp.id} className="align-middle">
                          <td className="border border-black px-2 py-1.5 text-center font-mono">
                            {i + 1}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 font-semibold">
                            {emp.name}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-mono text-[11px]">
                            {emp.nik || '-'}
                          </td>
                          <td className="border border-black px-2.5 py-1.5">
                            {emp.position || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-black">
                  Daftar Tool &amp; Material
                </p>
                <table className="w-full border-collapse border border-black text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase">
                      <th className="w-10 border border-black px-2 py-1.5">No</th>
                      <th className="border border-black px-2.5 py-1.5">Nama Tool / Material</th>
                      <th className="w-24 border border-black px-2 py-1.5">Jenis</th>
                      <th className="w-24 border border-black px-2 py-1.5">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {toolLines.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="border border-black px-2 py-3 text-center text-slate-500">
                          Tidak ada tool / material tercatat
                        </td>
                      </tr>
                    ) : (
                      toolLines.map((tl, i) => (
                        <tr key={`${tl.name}-${i}`} className="align-middle">
                          <td className="border border-black px-2 py-1.5 text-center font-mono">
                            {i + 1}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 font-semibold">
                            {tl.code ? `${tl.code} — ` : ''}
                            {tl.name}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center">
                            {tl.type}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums">
                            {tl.qty} {tl.unit}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="rounded border border-black p-3">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  Catatan / Hasil Pekerjaan
                </p>
                <p className="min-h-[36px] whitespace-pre-wrap leading-relaxed text-slate-900">
                  {spkTask.notes || '-'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 text-center text-[11px]">
                <div>
                  <p className="font-semibold">{sig1Title}</p>
                  <div className="mt-14 border-b border-black" />
                  <p className="mt-1 text-slate-600">( {sig1Name} )</p>
                </div>
                <div>
                  <p className="font-semibold">{sig2Title}</p>
                  {spkTask.techSignatureDataUrl ? (
                    <div className="mt-1 flex h-14 items-end justify-center border-b border-black pb-0.5">
                      <img
                        src={spkTask.techSignatureDataUrl}
                        alt="Tanda tangan teknisi"
                        className="max-h-12 max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="mt-14 border-b border-black" />
                  )}
                  <p className="mt-1 text-slate-600">( {sig2Name} )</p>
                </div>
                <div>
                  <p className="font-semibold">{sig3Title}</p>
                  {spkTask.customerSignatureDataUrl ? (
                    <div className="mt-1 flex h-14 items-end justify-center border-b border-black pb-0.5">
                      <img
                        src={spkTask.customerSignatureDataUrl}
                        alt="Tanda tangan PIC pelanggan"
                        className="max-h-12 max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="mt-14 border-b border-black" />
                  )}
                  <p className="mt-1 text-slate-600">( {sig3Name} )</p>
                </div>
              </div>

              {spkTask.signedAt && (
                <p className="text-right text-[10px] text-slate-500">
                  Diperbarui tanda tangan/bukti:{' '}
                  {new Date(spkTask.signedAt).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              )}

              {(spkTask.evidencePhotos?.length ?? 0) > 0 && (
                <div className="border-t border-slate-300 pt-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-black">
                    Lampiran Foto Bukti Lapangan ({spkTask.evidencePhotos?.length ?? 0})
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {(spkTask.evidencePhotos ?? []).map((photo) => (
                      <figure
                        key={photo.id}
                        className="overflow-hidden rounded border border-slate-300 bg-slate-50 break-inside-avoid"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption || `Foto ${photo.label}`}
                          className="h-28 w-full object-cover"
                        />
                        <figcaption className="border-t border-slate-200 px-2 py-1 text-[10px]">
                          <span className="font-bold uppercase text-slate-800">
                            {photo.label}
                          </span>
                          {photo.caption && (
                            <span className="block truncate text-slate-600">
                              {photo.caption}
                            </span>
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              {company.spkFooterNote && (
                <p className="border-t border-slate-300 pt-2 text-center text-[10px] italic text-slate-600">
                  {company.spkFooterNote}
                </p>
              )}
            </div>
          </div>
        </div>
      );
    })()}

    {checklistTask && (
      <ChecklistProgressModal
        task={checklistTask}
        onClose={() => setChecklistTask(null)}
        onSave={onUpdateWorkTask}
      />
    )}

    {evidenceTask && (
      <TaskEvidenceModal
        task={evidenceTask}
        onClose={() => setEvidenceTask(null)}
        onSave={(updated) => {
          onUpdateWorkTask(updated);
          if (spkTask?.id === updated.id) {
            setSpkTask(updated);
          }
        }}
      />
    )}

    {recurringOpen && (
      <RecurringTaskModal
        todayISO={todayISO}
        divisions={orderedDivisions}
        employees={employees}
        existingTasks={workTasks}
        holidays={holidays}
        taskPresets={taskPresets}
        getEmployeeConflicts={(empId, dateISO) => getEmployeeConflicts(empId, dateISO)}
        onClose={() => setRecurringOpen(false)}
        onGenerate={onAddWorkTasksBatch}
      />
    )}

    {spkSettingsOpen && (
      <SpkSettingsModal
        company={company}
        onClose={() => setSpkSettingsOpen(false)}
        onSave={onUpdateCompany}
      />
    )}
    </>
  );
};
