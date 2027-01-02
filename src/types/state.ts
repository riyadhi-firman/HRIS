import type {
  Announcement,
  AppPreferences,
  ApprovalWorkflowConfig,
  AuditLogEntry,
  CompanyProfile,
  RolePermissionMatrix,
  UserAccount,
} from './core';
import type {
  AttendanceCorrectionRequest,
  AttendanceMap,
  Division,
  Employee,
  EmployeeCertification,
  EmployeeLifecyclePlan,
  EmployeeSalaryOverride,
  GeofenceSettings,
  Holiday,
  KpiEvaluation,
  LeaveRequest,
  OvertimeRequest,
  PayrollPeriodArchive,
  PayrollSettings,
  ScheduleMap,
  ShiftRosterPreset,
  ShiftSwapRequest,
  WorkHourSettings,
} from './hr';
import type {
  NocJobRequest,
  TaskRoutinePreset,
  WorkTask,
} from './work';
import type {
  PurchaseOrder,
  PurchaseRequest,
  StockMovement,
  StockOpnameRecord,
  Supplier,
  TaskToolRequest,
  ToolLoan,
  ToolMaterialItem,
  Warehouse,
} from './inventory';
import type { CustomerInstalledAsset, CustomerItem } from './customers';
import type {
  BoqRecord,
  CustomerPoRecord,
  ProjectInvoiceRecord,
  QuotationRecord,
} from './sales';
import type {
  DocumentRecord,
  ExpenseClaim,
  IncidentTicket,
  PmBastRecord,
  PmChecklistTemplate,
} from './service';
import type { TelegramSettings } from './notifications';
import type {
  CashTransaction,
  FleetFuelLog,
  FleetVehicle,
  HseIncident,
  HseWorkPermit,
  IpAllocation,
  IpSubnet,
  NetworkInfraNode,
  RmaClaim,
  UpstreamOutage,
  UpstreamVendor,
} from './ispOps';
import type {
  AccountingBudgets,
  AccountingPeriodClose,
  BankStatementLine,
  ChartOfAccount,
  JournalEntry,
} from './accounting';

export interface AppState {
  version: number;
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  leaveRequests: LeaveRequest[];
  overtimeRequests: OvertimeRequest[];
  shiftSwapRequests: ShiftSwapRequest[];
  attendance: AttendanceMap;
  workTasks: WorkTask[];
  nocJobRequests?: NocJobRequest[];
  toolsMaterialsCatalog: ToolMaterialItem[];
  stockMovements: StockMovement[];
  toolLoans: ToolLoan[];
  taskToolRequests?: TaskToolRequest[];
  warehouses?: Warehouse[];
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrder[];
  purchaseRequests?: PurchaseRequest[];
  stockOpnames?: StockOpnameRecord[];
  inventoryItemTypes?: string[];
  customersCatalog: CustomerItem[];
  customerAssets?: CustomerInstalledAsset[];
  boqRecords?: BoqRecord[];
  quotations?: QuotationRecord[];
  customerPos?: CustomerPoRecord[];
  projectInvoices?: ProjectInvoiceRecord[];
  shiftRosterPresets: ShiftRosterPreset[];
  taskRoutinePresets: TaskRoutinePreset[];
  payrollSettings: PayrollSettings;
  salaryOverrides: Record<string, EmployeeSalaryOverride>;
  payrollArchives?: Record<string, PayrollPeriodArchive>;
  auditLogs: AuditLogEntry[];
  rolePermissions: RolePermissionMatrix;
  userAccounts: UserAccount[];
  geofenceSettings: GeofenceSettings;
  workHourSettings?: WorkHourSettings;
  attendanceCorrections: AttendanceCorrectionRequest[];
  announcements: Announcement[];
  employeeCertifications: EmployeeCertification[];
  kpiEvaluations: KpiEvaluation[];
  incidentTickets: IncidentTicket[];
  pmTemplates: PmChecklistTemplate[];
  pmRecords: PmBastRecord[];
  expenseClaims: ExpenseClaim[];
  lifecyclePlans: EmployeeLifecyclePlan[];
  documents: DocumentRecord[];
  approvalWorkflows?: ApprovalWorkflowConfig[];
  telegramSettings?: TelegramSettings;
  appPreferences?: AppPreferences;
  // 7 New ISP Modules
  fleetVehicles?: FleetVehicle[];
  fleetLogs?: FleetFuelLog[];
  networkNodes?: NetworkInfraNode[];
  ipSubnets?: IpSubnet[];
  ipAllocations?: IpAllocation[];
  rmaClaims?: RmaClaim[];
  cashTransactions?: CashTransaction[];
  upstreamVendors?: UpstreamVendor[];
  upstreamOutages?: UpstreamOutage[];
  hsePermits?: HseWorkPermit[];
  hseIncidents?: HseIncident[];
  // Modul Akuntansi (Double-Entry)
  accountingAccounts?: ChartOfAccount[];
  journalEntries?: JournalEntry[];
  accountingClosedPeriods?: Record<string, AccountingPeriodClose>;
  accountingBankStatements?: BankStatementLine[];
  accountingBudgets?: AccountingBudgets;
}
