import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  History,
  Lock,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  Unlock,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CompanyProfile,
  Division,
  Employee,
  EmployeeSalaryOverride,
  OvertimeRequest,
  PayrollPeriodArchive,
  PayrollSettings,
  PayrollStatus,
  ScheduleMap,
} from '../types';
import { formatDisplayDateID, MONTH_NAMES_TITLE_ID } from '../utils/date';
import { isSafeImageDataUrl } from '../utils/attendance';
import {
  buildDefaultPayDate,
  computeMonthlyPayroll,
  formatRupiah,
  formatTerbilangRupiah,
  getSlipStatus,
  PayrollRow,
} from '../utils/payroll';
import { exportBulkPayslipsPdf, exportSinglePayslipPdf } from '../utils/payslipPdf';
import { exportPayrollRecapExcel } from '../utils/payrollExcel';
import { EmployeeSalaryModal } from './EmployeeSalaryModal';

interface PayrollViewProps {
  companyName: string;
  company?: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  attendance: AttendanceMap;
  schedules: ScheduleMap;
  settings: PayrollSettings;
  overrides: Record<string, EmployeeSalaryOverride>;
  overtimeRequests: OvertimeRequest[];
  archives?: Record<string, PayrollPeriodArchive>;
  onUpdateSettings: (next: PayrollSettings) => void;
  onUpdateOverride: (employeeId: string, override: EmployeeSalaryOverride | null) => void;
  onFinalizePeriod?: (
    monthKey: string,
    payDate: string,
    rows: PayrollRow[],
    note?: string,
  ) => void;
  onFinalizeSlip?: (monthKey: string, row: PayrollRow, payDate: string) => void;
  onMarkSlipPaid?: (
    monthKey: string,
    employeeId: string,
    payDate?: string,
    rows?: PayrollRow[],
  ) => void;
  onMarkAllPaid?: (monthKey: string, payDate: string, rows: PayrollRow[]) => void;
  onReopenSlip?: (monthKey: string, employeeId: string) => void;
  onReopenPeriod?: (monthKey: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

function getDefaultMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

function statusBadgeClass(status: PayrollStatus): string {
  if (status === 'Dibayar') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'Final') {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }
  return 'border-amber-200 bg-amber-50 text-amber-700';
}

export const PayrollView: React.FC<PayrollViewProps> = ({
  companyName,
  company,
  divisions,
  employees,
  attendance,
  schedules,
  settings,
  overrides,
  overtimeRequests,
  archives = {},
  onUpdateSettings,
  onUpdateOverride,
  onFinalizePeriod,
  onFinalizeSlip,
  onMarkSlipPaid,
  onMarkAllPaid,
  onReopenSlip,
  onReopenPeriod,
  canEdit = true,
  canExport = true,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const keys = Object.keys(attendance)
      .map((d) => d.slice(0, 7))
      .filter((mk) => /^\d{4}-\d{2}$/.test(mk))
      .sort();
    return keys.length > 0 ? keys[keys.length - 1] : getDefaultMonthKey();
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PayrollStatus>('all');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');

  const activeArchive = archives[selectedMonth];

  const [payDateDraft, setPayDateDraft] = useState<string>(() =>
    buildDefaultPayDate(selectedMonth, settings.payDayOfMonth ?? 25),
  );
  useEffect(() => {
    setPayDateDraft(
      activeArchive?.payDate ||
        buildDefaultPayDate(selectedMonth, settings.payDayOfMonth ?? 25),
    );
  }, [selectedMonth, activeArchive?.payDate, settings.payDayOfMonth]);

  const [confirmReopen, setConfirmReopen] = useState(false);
  useEffect(() => {
    setConfirmReopen(false);
  }, [selectedMonth]);

  const [excelBusy, setExcelBusy] = useState(false);

  // Settings Modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'dasar' | 'bpjs' | 'pajak'>('dasar');
  const [draftSettings, setDraftSettings] = useState<PayrollSettings>(settings);

  // Per-employee Salary Modal target
  const [overrideTarget, setOverrideTarget] = useState<PayrollRow | null>(null);

  // Official Slip preview modal (tracks exact monthKey so past-month history opens accurately)
  const [slipContext, setSlipContext] = useState<{ row: PayrollRow; monthKey: string } | null>(null);
  const slipRow = slipContext?.row ?? null;
  const slipMonthKey = slipContext?.monthKey ?? selectedMonth;

  const effectiveCompany: CompanyProfile = useMemo(
    () =>
      company ?? {
        name: companyName,
        unit: '',
        address: '',
        directorName: '',
        directorTitle: '',
        defaultAnnualLeaveQuota: 12,
      },
    [company, companyName],
  );

  const rows = useMemo(
    () =>
      computeMonthlyPayroll(
        selectedMonth,
        employees,
        divisions,
        attendance,
        schedules,
        settings,
        overrides,
        overtimeRequests,
        activeArchive,
      ),
    [
      selectedMonth,
      employees,
      divisions,
      attendance,
      schedules,
      settings,
      overrides,
      overtimeRequests,
      activeArchive,
    ],
  );

  const divisionNames = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.divisionName));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedEmployeeId && r.employeeId !== selectedEmployeeId) return false;
      if (divisionFilter !== 'all' && r.divisionName !== divisionFilter) return false;
      const slipSt = getSlipStatus(r.employeeId, activeArchive);
      if (statusFilter !== 'all' && slipSt !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.position.toLowerCase().includes(q) ||
        r.slipNumber.toLowerCase().includes(q)
      );
    });
  }, [rows, selectedEmployeeId, searchQuery, divisionFilter, statusFilter, activeArchive]);

  // Options for the employee picker (narrowed by search & division filter for fast lookup)
  const employeePickerOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (divisionFilter !== 'all' && r.divisionName !== divisionFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.position.toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, divisionFilter]);

  const selectedEmployeeRow = useMemo(() => {
    if (!selectedEmployeeId) return null;
    return rows.find((r) => r.employeeId === selectedEmployeeId) ?? null;
  }, [rows, selectedEmployeeId]);

  const selectedEmployeeHistory = useMemo(() => {
    if (!selectedEmployeeId) return [];
    const targetEmp = employees.find((e) => e.id === selectedEmployeeId);
    const monthSet = new Set<string>();
    monthSet.add(selectedMonth);
    Object.keys(archives).forEach((mk) => {
      if (/^\d{4}-\d{2}$/.test(mk)) monthSet.add(mk);
    });
    Object.keys(attendance).forEach((d) => {
      const mk = d.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mk)) monthSet.add(mk);
    });
    Object.keys(schedules).forEach((mk) => {
      if (/^\d{4}-\d{2}$/.test(mk)) monthSet.add(mk);
    });

    const sortedMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    const list: Array<{
      monthKey: string;
      row: PayrollRow;
      status: PayrollStatus;
      payDate: string;
      isArchived: boolean;
    }> = [];

    for (const mk of sortedMonths) {
      const arch = archives[mk];
      const archivedSlip = arch?.slips?.[selectedEmployeeId];
      if (archivedSlip) {
        if (statusFilter !== 'all' && archivedSlip.status !== statusFilter) continue;
        list.push({
          monthKey: mk,
          row: archivedSlip.row,
          status: archivedSlip.status,
          payDate: archivedSlip.payDate,
          isArchived: true,
        });
        continue;
      }
      if (!targetEmp) continue;
      if (statusFilter !== 'all' && statusFilter !== 'Draft') continue;
      const computed = computeMonthlyPayroll(
        mk,
        [targetEmp],
        divisions,
        attendance,
        schedules,
        settings,
        overrides,
        overtimeRequests,
        arch,
      );
      const empRow = computed.find((r) => r.employeeId === selectedEmployeeId);
      if (!empRow) continue;
      list.push({
        monthKey: mk,
        row: empRow,
        status: 'Draft',
        payDate:
          arch?.payDate ||
          (mk === selectedMonth
            ? payDateDraft
            : buildDefaultPayDate(mk, settings.payDayOfMonth ?? 25)),
        isArchived: false,
      });
    }
    return list;
  }, [
    selectedEmployeeId,
    selectedMonth,
    employees,
    divisions,
    attendance,
    schedules,
    settings,
    overrides,
    overtimeRequests,
    archives,
    statusFilter,
    payDateDraft,
  ]);

  const selectedHistorySummary = useMemo(() => {
    return selectedEmployeeHistory.reduce(
      (acc, item) => ({
        totalNet: acc.totalNet + item.row.netPay,
        paidCount: acc.paidCount + (item.status === 'Dibayar' ? 1 : 0),
        finalCount: acc.finalCount + (item.status === 'Final' ? 1 : 0),
        draftCount: acc.draftCount + (item.status === 'Draft' ? 1 : 0),
      }),
      { totalNet: 0, paidCount: 0, finalCount: 0, draftCount: 0 },
    );
  }, [selectedEmployeeHistory]);

  const effectivePayDate = activeArchive?.payDate || payDateDraft;

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        const slipSt = getSlipStatus(r.employeeId, activeArchive);
        return {
          grossPay: acc.grossPay + r.grossPay,
          bpjsEmployee: acc.bpjsEmployee + r.bpjsEmployeeTotal,
          bpjsCompany: acc.bpjsCompany + r.bpjsCompanyTotal,
          pph21: acc.pph21 + r.pph21Amount,
          totalDeductions: acc.totalDeductions + r.totalDeductions,
          netPay: acc.netPay + r.netPay,
          draftCount: acc.draftCount + (slipSt === 'Draft' ? 1 : 0),
          finalCount: acc.finalCount + (slipSt === 'Final' ? 1 : 0),
          paidCount: acc.paidCount + (slipSt === 'Dibayar' ? 1 : 0),
        };
      },
      {
        grossPay: 0,
        bpjsEmployee: 0,
        bpjsCompany: 0,
        pph21: 0,
        totalDeductions: 0,
        netPay: 0,
        draftCount: 0,
        finalCount: 0,
        paidCount: 0,
      },
    );
  }, [rows, activeArchive]);

  const lockedCount = totals.finalCount + totals.paidCount;
  const allLocked = rows.length > 0 && totals.draftCount === 0;
  const allPaid = rows.length > 0 && totals.paidCount === rows.length;
  const periodStatus: PayrollStatus = allPaid
    ? 'Dibayar'
    : lockedCount > 0
      ? 'Final'
      : 'Draft';

  const openSettings = () => {
    setDraftSettings({
      ...settings,
      defaultPositionAllowance: settings.defaultPositionAllowance ?? 0,
      defaultMealAllowance: settings.defaultMealAllowance ?? 0,
      defaultTransportAllowance: settings.defaultTransportAllowance ?? 0,
      payDayOfMonth: settings.payDayOfMonth ?? 25,
      payrollSignatoryName: settings.payrollSignatoryName ?? company?.directorName ?? '',
      payrollSignatoryTitle: settings.payrollSignatoryTitle ?? 'HR & Finance',
      bpjsKesEnabled: settings.bpjsKesEnabled ?? false,
      bpjsKesEmployeePct: settings.bpjsKesEmployeePct ?? 1,
      bpjsKesCompanyPct: settings.bpjsKesCompanyPct ?? 4,
      bpjsKesCap: settings.bpjsKesCap ?? 12000000,
      bpjsTkEnabled: settings.bpjsTkEnabled ?? false,
      jhtEmployeePct: settings.jhtEmployeePct ?? 2,
      jhtCompanyPct: settings.jhtCompanyPct ?? 3.7,
      jpEmployeePct: settings.jpEmployeePct ?? 1,
      jpCompanyPct: settings.jpCompanyPct ?? 2,
      jpCap: settings.jpCap ?? 10547400,
      jkkCompanyPct: settings.jkkCompanyPct ?? 0.24,
      jkmCompanyPct: settings.jkmCompanyPct ?? 0.3,
      pph21Enabled: settings.pph21Enabled ?? false,
      pph21Mode: settings.pph21Mode ?? 'TER',
      pph21FlatPct: settings.pph21FlatPct ?? 5,
    });
    setSettingsTab('dasar');
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      defaultBaseSalary: Math.max(0, Number(draftSettings.defaultBaseSalary) || 0),
      dailyWorkHours: Math.max(1, Number(draftSettings.dailyWorkHours) || 8),
      overtimeHourlyRate: Math.max(0, Number(draftSettings.overtimeHourlyRate) || 0),
      holidayDutyBonus: Math.max(0, Number(draftSettings.holidayDutyBonus) || 0),
      latePenaltyPerDay: Math.max(0, Number(draftSettings.latePenaltyPerDay) || 0),
      alphaPenaltyPerDay: Math.max(0, Number(draftSettings.alphaPenaltyPerDay) || 0),
      defaultPositionAllowance: Math.max(0, Number(draftSettings.defaultPositionAllowance) || 0),
      defaultMealAllowance: Math.max(0, Number(draftSettings.defaultMealAllowance) || 0),
      defaultTransportAllowance: Math.max(0, Number(draftSettings.defaultTransportAllowance) || 0),
      payDayOfMonth: Math.max(1, Math.min(31, Number(draftSettings.payDayOfMonth) || 25)),
      payrollSignatoryName: (draftSettings.payrollSignatoryName ?? '').trim(),
      payrollSignatoryTitle: (draftSettings.payrollSignatoryTitle ?? '').trim() || 'HR & Finance',
      bpjsKesEnabled: Boolean(draftSettings.bpjsKesEnabled),
      bpjsKesEmployeePct: Math.max(0, Number(draftSettings.bpjsKesEmployeePct) || 0),
      bpjsKesCompanyPct: Math.max(0, Number(draftSettings.bpjsKesCompanyPct) || 0),
      bpjsKesCap: Math.max(0, Number(draftSettings.bpjsKesCap) || 0),
      bpjsTkEnabled: Boolean(draftSettings.bpjsTkEnabled),
      jhtEmployeePct: Math.max(0, Number(draftSettings.jhtEmployeePct) || 0),
      jhtCompanyPct: Math.max(0, Number(draftSettings.jhtCompanyPct) || 0),
      jpEmployeePct: Math.max(0, Number(draftSettings.jpEmployeePct) || 0),
      jpCompanyPct: Math.max(0, Number(draftSettings.jpCompanyPct) || 0),
      jpCap: Math.max(0, Number(draftSettings.jpCap) || 0),
      jkkCompanyPct: Math.max(0, Number(draftSettings.jkkCompanyPct) || 0),
      jkmCompanyPct: Math.max(0, Number(draftSettings.jkmCompanyPct) || 0),
      pph21Enabled: Boolean(draftSettings.pph21Enabled),
      pph21Mode: draftSettings.pph21Mode === 'FLAT' ? 'FLAT' : 'TER',
      pph21FlatPct: Math.max(0, Number(draftSettings.pph21FlatPct) || 0),
    });
    setSettingsOpen(false);
  };

  const handleDownloadSinglePdf = (row: PayrollRow, monthKey: string = selectedMonth) => {
    const arch = archives[monthKey];
    exportSinglePayslipPdf({
      row,
      company: effectiveCompany,
      monthKey,
      status: getSlipStatus(row.employeeId, arch),
      signatoryName: settings.payrollSignatoryName || company?.directorName,
      signatoryTitle: settings.payrollSignatoryTitle || 'HR & Finance',
    });
  };

  const handleDownloadBulkPdf = () => {
    exportBulkPayslipsPdf({
      rows: filteredRows,
      company: effectiveCompany,
      monthKey: selectedMonth,
      getStatus: (empId) => getSlipStatus(empId, activeArchive),
      signatoryName: settings.payrollSignatoryName || company?.directorName,
      signatoryTitle: settings.payrollSignatoryTitle || 'HR & Finance',
    });
  };

  const handleExportExcel = async () => {
    setExcelBusy(true);
    try {
      await exportPayrollRecapExcel({
        companyName: effectiveCompany.name,
        monthKey: selectedMonth,
        payDate: effectivePayDate,
        periodStatus,
        rows: filteredRows,
        getStatus: (empId) => getSlipStatus(empId, activeArchive),
      });
    } finally {
      setExcelBusy(false);
    }
  };

  const slipArchive = archives[slipMonthKey];
  const slipRowStatus: PayrollStatus = slipRow
    ? getSlipStatus(slipRow.employeeId, slipArchive)
    : 'Draft';
  const slipPayDate = slipRow?.payDate || slipArchive?.payDate || effectivePayDate;

  const overrideTargetStatus: PayrollStatus = overrideTarget
    ? getSlipStatus(overrideTarget.employeeId, activeArchive)
    : 'Draft';
  const overrideTargetLocked =
    overrideTargetStatus === 'Final' || overrideTargetStatus === 'Dibayar';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-semibold text-slate-600">Periode:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
            />
            {canEdit && (
              <button
                type="button"
                onClick={openSettings}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Aturan Default &amp; BPJS/PPh 21
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canExport && (
              <>
                <button
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={handleDownloadBulkPdf}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-[#163A6C] hover:bg-blue-100 disabled:opacity-40 cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  PDF Massal ({filteredRows.length})
                </button>
                <button
                  type="button"
                  disabled={filteredRows.length === 0 || excelBusy}
                  onClick={handleExportExcel}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  {excelBusy ? 'Menyiapkan...' : 'Export Excel (.xlsx)'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & Specific Employee Picker Row */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3 text-xs">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIK, jabatan, no. slip..."
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <UserRound className="h-3.5 w-3.5 text-[#163A6C]" />
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              aria-label="Pilih karyawan spesifik untuk riwayat slip gaji"
              className="h-9 min-w-[220px] max-w-[300px] rounded-lg border border-blue-200 bg-blue-50/40 px-2.5 font-semibold text-[#163A6C] focus:border-[#163A6C] focus:outline-none cursor-pointer"
            >
              <option value="">Semua Karyawan (Ringkasan Periode)</option>
              {employeePickerOptions.map((r) => (
                <option key={r.employeeId} value={r.employeeId}>
                  {r.name} ({r.nik}) — {r.divisionName}
                </option>
              ))}
            </select>
          </div>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter divisi"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {divisionNames.map((divName) => (
              <option key={divName} value={divName}>
                {divName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PayrollStatus)}
            aria-label="Filter status slip"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="Draft">Draft</option>
            <option value="Final">Final</option>
            <option value="Dibayar">Dibayar</option>
          </select>
          {(searchQuery || selectedEmployeeId || divisionFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedEmployeeId('');
                setDivisionFilter('all');
                setStatusFilter('all');
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-slate-100 cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Period Status & Archive Banner */}
      <div
        className={`no-print flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
          allPaid
            ? 'border-emerald-200 bg-emerald-50/60'
            : lockedCount > 0
              ? 'border-blue-200 bg-blue-50/60'
              : 'border-amber-200 bg-amber-50/60'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-bold ${statusBadgeClass(periodStatus)}`}
          >
            {allLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            Periode: {allPaid ? 'Dibayar Semua' : lockedCount > 0 && totals.draftCount > 0 ? 'Sebagian Terkunci' : periodStatus}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-600">Tgl. Gajian:</span>
            {allLocked || !canEdit ? (
              <span className="font-semibold text-slate-900">
                {formatDisplayDateID(effectivePayDate)}
              </span>
            ) : (
              <input
                type="date"
                value={payDateDraft}
                onChange={(e) => e.target.value && setPayDateDraft(e.target.value)}
                className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
              />
            )}
          </div>
          <span className="text-slate-600">
            <strong>{totals.draftCount}</strong> Draft · <strong>{totals.finalCount}</strong> Final ·{' '}
            <strong>{totals.paidCount}</strong> Dibayar
          </span>
        </div>

        {canEdit && rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {totals.draftCount > 0 && onFinalizePeriod && (
              <button
                type="button"
                onClick={() => onFinalizePeriod(selectedMonth, effectivePayDate, rows)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                Finalkan Semua
              </button>
            )}
            {!allPaid && onMarkAllPaid && (
              <button
                type="button"
                onClick={() => onMarkAllPaid(selectedMonth, effectivePayDate, rows)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Bayar Semua
              </button>
            )}
            {lockedCount > 0 && onReopenPeriod && !confirmReopen && (
              <button
                type="button"
                onClick={() => setConfirmReopen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Buka Semua Draft
              </button>
            )}
            {lockedCount > 0 && onReopenPeriod && confirmReopen && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px]">
                <span className="font-semibold text-rose-800">Buka semua slip ke Draft?</span>
                <button
                  type="button"
                  onClick={() => {
                    onReopenPeriod(selectedMonth);
                    setConfirmReopen(false);
                  }}
                  className="rounded bg-rose-600 px-2 py-0.5 font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReopen(false)}
                  className="rounded bg-white px-2 py-0.5 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Total Pendapatan (Bruto)
          </p>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-slate-900">
            {formatRupiah(totals.grossPay)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{rows.length} karyawan aktif</p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
            BPJS Karyawan
          </p>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-blue-900">
            {formatRupiah(totals.bpjsEmployee)}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-700/80">
            Persh.: {formatRupiah(totals.bpjsCompany)}
          </p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            PPh 21 ({settings.pph21Mode === 'FLAT' ? 'Flat' : 'TER'})
          </p>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-indigo-900">
            {formatRupiah(totals.pph21)}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-700/80">
            {settings.pph21Enabled ? 'Aktif' : 'Nonaktif'}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
            Total Potongan
          </p>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-rose-800">
            {formatRupiah(totals.totalDeductions)}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700/80">BPJS, Pajak, Telat, Kasbon</p>
        </div>
        <div className="col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-sm lg:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Total Take Home Pay
          </p>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-emerald-900">
            {formatRupiah(totals.netPay)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">
            {formatMonthLabel(selectedMonth)}
          </p>
        </div>
      </div>

      {/* Dedicated Individual Payslip History Panel when a specific employee is selected */}
      {selectedEmployeeRow ? (
        <section className="overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-200 bg-[#163A6C] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <History className="h-4 w-4 text-blue-200" />
              <div>
                <h3 className="text-sm font-bold">
                  Riwayat Slip Gaji — {selectedEmployeeRow.name}
                </h3>
                <p className="text-[11px] text-blue-100">
                  {selectedEmployeeRow.nik} · {selectedEmployeeRow.position} ·{' '}
                  {selectedEmployeeRow.divisionName} · PTKP {selectedEmployeeRow.ptkpStatus}
                  {selectedEmployeeRow.bankName
                    ? ` · ${selectedEmployeeRow.bankName} ${selectedEmployeeRow.bankAccountNumber}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setOverrideTarget(selectedEmployeeRow)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Atur Gaji Karyawan
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedEmployeeId('')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Tampilkan Semua
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-slate-500">Total Periode</p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-slate-900">
                {selectedEmployeeHistory.length} bulan
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Akumulasi THP</p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-900">
                {formatRupiah(selectedHistorySummary.totalNet)}
              </p>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
              <p className="text-[10px] font-bold uppercase text-blue-700">Dibayar / Final</p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-blue-900">
                {selectedHistorySummary.paidCount} / {selectedHistorySummary.finalCount}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
              <p className="text-[10px] font-bold uppercase text-amber-700">Draft</p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-amber-900">
                {selectedHistorySummary.draftCount} slip
              </p>
            </div>
          </div>

          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                    Periode
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                    No. Slip / Tgl. Gajian
                  </th>
                  <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                    Kehadiran / Lembur
                  </th>
                  <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                    Bruto
                  </th>
                  <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                    Potongan
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                    Take Home Pay
                  </th>
                  <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">
                    Status
                  </th>
                  <th className="no-print w-52 border border-slate-200 px-2 py-2.5 text-center font-bold">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {selectedEmployeeHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-slate-200 px-4 py-8 text-center text-slate-500"
                    >
                      Tidak ada riwayat slip gaji yang cocok dengan filter status.
                    </td>
                  </tr>
                ) : (
                  selectedEmployeeHistory.map((item) => {
                    const slipLocked = item.status === 'Final' || item.status === 'Dibayar';
                    return (
                      <tr
                        key={item.monthKey}
                        className={`hover:bg-slate-50 ${
                          item.monthKey === selectedMonth ? 'bg-blue-50/30' : ''
                        }`}
                      >
                        <td className="border border-slate-200 px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {formatMonthLabel(item.monthKey)}
                            </span>
                            {item.monthKey === selectedMonth && (
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#163A6C]">
                                Aktif
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5">
                          <p className="font-mono font-semibold text-slate-800">
                            {item.row.slipNumber}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatDisplayDateID(item.payDate)}
                          </p>
                        </td>
                        <td className="border border-slate-200 px-2.5 py-2.5 text-center font-mono tabular-nums">
                          <span className="font-semibold text-emerald-700">
                            {item.row.presentDays}H
                          </span>
                          {' · '}
                          <span className="font-semibold text-amber-700">
                            {item.row.lateDays}T
                          </span>
                          {' · '}
                          <span className="font-semibold text-rose-700">
                            {item.row.alphaDays}A
                          </span>
                          {item.row.overtimeHours > 0 && (
                            <span className="block text-[10px] text-blue-700">
                              Lembur {item.row.overtimeHours}j
                            </span>
                          )}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-slate-800">
                          {formatRupiah(item.row.grossPay)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-rose-700">
                          -{formatRupiah(item.row.totalDeductions)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-mono font-extrabold tabular-nums text-emerald-800">
                          {formatRupiah(item.row.netPay)}
                        </td>
                        <td className="border border-slate-200 px-2 py-2.5 text-center">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClass(item.status)}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="no-print border border-slate-200 px-2 py-2 text-center">
                          <div className="inline-flex flex-wrap items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setSlipContext({ row: item.row, monthKey: item.monthKey })
                              }
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Lihat Slip
                            </button>
                            {canExport && (
                              <button
                                type="button"
                                onClick={() => handleDownloadSinglePdf(item.row, item.monthKey)}
                                title={`Unduh PDF ${formatMonthLabel(item.monthKey)}`}
                                className="rounded border border-blue-200 bg-blue-50 p-1 text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canEdit && item.status === 'Draft' && onFinalizeSlip && (
                              <button
                                type="button"
                                onClick={() =>
                                  onFinalizeSlip(item.monthKey, item.row, item.payDate)
                                }
                                title={`Finalkan slip ${formatMonthLabel(item.monthKey)}`}
                                className="rounded border border-blue-200 bg-blue-50 p-1 text-blue-700 hover:bg-blue-100 cursor-pointer"
                              >
                                <Lock className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canEdit && item.status !== 'Dibayar' && onMarkSlipPaid && (
                              <button
                                type="button"
                                onClick={() =>
                                  onMarkSlipPaid(item.monthKey, item.row.employeeId, item.payDate, [
                                    item.row,
                                  ])
                                }
                                title={`Tandai Dibayar ${formatMonthLabel(item.monthKey)}`}
                                className="rounded border border-emerald-200 bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canEdit && slipLocked && onReopenSlip && (
                              <button
                                type="button"
                                onClick={() => onReopenSlip(item.monthKey, item.row.employeeId)}
                                title={`Buka kembali slip ${formatMonthLabel(item.monthKey)}`}
                                className="rounded border border-amber-200 bg-amber-50 p-1 text-amber-700 hover:bg-amber-100 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
            Menampilkan riwayat lintas bulan dari arsip slip <strong>Final/Dibayar</strong> serta
            perhitungan aktif <strong>Draft</strong> untuk {selectedEmployeeRow.name}.
          </p>
        </section>
      ) : null}

      {/* Main Table */}
      <section
        className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${
          selectedEmployeeRow ? 'hidden' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            <h3 className="text-sm font-bold">
              Gaji &amp; Slip Per Karyawan — {formatMonthLabel(selectedMonth)}
            </h3>
          </div>
          <span className="text-[11px] text-white/80">
            Menampilkan <strong>{filteredRows.length}</strong> dari {rows.length} karyawan · Klik
            nama karyawan untuk riwayat slip
          </span>
        </div>

        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[1200px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold">
                  No
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Karyawan
                </th>
                <th className="border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Kehadiran / Lembur
                </th>
                <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                  Gaji Pokok
                </th>
                <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                  Tunj. &amp; Lembur
                </th>
                <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                  BPJS + PPh 21
                </th>
                <th className="border border-slate-200 px-2.5 py-2.5 text-right font-bold">
                  Pot. Lain
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                  Take Home Pay
                </th>
                <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Status
                </th>
                <th className="no-print w-56 border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Aksi Per Karyawan
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="border border-slate-200 px-4 py-8 text-center text-slate-500"
                  >
                    {rows.length === 0
                      ? 'Belum ada karyawan aktif. Tambahkan data karyawan terlebih dahulu.'
                      : 'Tidak ada karyawan yang sesuai filter.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((r, idx) => {
                  const slipSt = getSlipStatus(r.employeeId, activeArchive);
                  const slipLocked = slipSt === 'Final' || slipSt === 'Dibayar';
                  const allowancesAndExtra = r.grossPay - r.baseSalary;
                  const statutoryDed = r.bpjsEmployeeTotal + r.pph21Amount;
                  const otherDed = r.totalDeductions - statutoryDed;
                  return (
                    <tr key={r.employeeId} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedEmployeeId(r.employeeId)}
                            title={`Lihat riwayat slip gaji ${r.name}`}
                            className="text-left font-bold text-slate-900 hover:text-[#163A6C] hover:underline cursor-pointer"
                          >
                            {r.name}
                          </button>
                          {r.hasOverride && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700">
                              Kustom
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {r.slipNumber} · {r.divisionName}
                        </p>
                        {r.bankName && (
                          <p className="text-[10px] text-slate-400">
                            {r.bankName} {r.bankAccountNumber ? `· ${r.bankAccountNumber}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <div>
                          <span className="font-semibold text-emerald-700">{r.presentDays}H</span>
                          {' · '}
                          <span className="font-semibold text-amber-700">{r.lateDays}T</span>
                          {' · '}
                          <span className="font-semibold text-rose-700">{r.alphaDays}A</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-blue-700">
                          {r.holidayDutyDays > 0 ? `Piket ${r.holidayDutyDays}h` : 'Piket 0h'}
                          {r.overtimeHours > 0 ? ` · Lmb ${r.overtimeHours}j` : ''}
                        </div>
                      </td>
                      <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {formatRupiah(r.baseSalary)}
                      </td>
                      <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-blue-800">
                        {formatRupiah(allowancesAndExtra)}
                      </td>
                      <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-indigo-700">
                        {statutoryDed > 0 ? `-${formatRupiah(statutoryDed)}` : 'Rp 0'}
                        <span className="block font-sans text-[10px] text-slate-400">
                          {r.ptkpStatus}
                          {r.pph21RatePct > 0 ? ` · ${r.pph21RatePct}%` : ''}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2.5 py-2.5 text-right font-mono tabular-nums text-rose-700">
                        {otherDed > 0 ? `-${formatRupiah(otherDed)}` : 'Rp 0'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-right font-mono font-extrabold tabular-nums text-emerald-800">
                        {formatRupiah(r.netPay)}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClass(slipSt)}`}
                        >
                          {slipSt}
                        </span>
                      </td>
                      <td className="no-print border border-slate-200 px-2 py-2 text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setOverrideTarget(r)}
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              {slipLocked ? 'Detail' : 'Atur Gaji'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSlipContext({ row: r, monthKey: selectedMonth })}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Slip
                          </button>
                          {canExport && (
                            <button
                              type="button"
                              onClick={() => handleDownloadSinglePdf(r)}
                              title={`Unduh PDF slip ${r.name}`}
                              className="rounded border border-blue-200 bg-blue-50 p-1 text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && slipSt === 'Draft' && onFinalizeSlip && (
                            <button
                              type="button"
                              onClick={() => onFinalizeSlip(selectedMonth, r, effectivePayDate)}
                              title={`Finalkan & kunci slip ${r.name}`}
                              className="rounded border border-blue-200 bg-blue-50 p-1 text-blue-700 hover:bg-blue-100 cursor-pointer"
                            >
                              <Lock className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && slipSt !== 'Dibayar' && onMarkSlipPaid && (
                            <button
                              type="button"
                              onClick={() =>
                                onMarkSlipPaid(selectedMonth, r.employeeId, effectivePayDate, rows)
                              }
                              title={`Tandai slip ${r.name} Dibayar`}
                              className="rounded border border-emerald-200 bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && slipLocked && onReopenSlip && (
                            <button
                              type="button"
                              onClick={() => onReopenSlip(selectedMonth, r.employeeId)}
                              title={`Buka kembali slip ${r.name} ke Draft`}
                              className="rounded border border-amber-200 bg-amber-50 p-1 text-amber-700 hover:bg-amber-100 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          Setiap karyawan dapat diatur gajinya secara terpisah (termasuk denda terlambat/alpha,
          tunjangan, potongan kustom, BPJS, PPh 21, dan rekening bank) serta dikunci/dibayar/dibuka
          kembali satu per satu tanpa memengaruhi karyawan lain.
        </p>
      </section>

      {/* Global Settings Modal */}
      {settingsOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Aturan Default Payroll, BPJS &amp; PPh 21
                </h3>
                <p className="text-[11px] text-slate-500">
                  Menjadi acuan awal bagi karyawan yang belum memiliki pengaturan gaji khusus.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 bg-slate-50 px-5 text-xs font-semibold">
              {(
                [
                  ['dasar', 'Dasar & Tunjangan'],
                  ['bpjs', 'BPJS Kesehatan & TK'],
                  ['pajak', 'PPh 21 & Pengesahan'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSettingsTab(id)}
                  className={`border-b-2 px-3 py-2.5 cursor-pointer ${
                    settingsTab === id
                      ? 'border-[#163A6C] text-[#163A6C]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveSettings} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
                {settingsTab === 'dasar' && (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Gaji Pokok Default (Rp)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draftSettings.defaultBaseSalary}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              defaultBaseSalary: Number(e.target.value),
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Jam Kerja Normal / Hari
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          step="0.5"
                          value={draftSettings.dailyWorkHours}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              dailyWorkHours: Number(e.target.value),
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Tarif Lembur / Jam (Rp)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draftSettings.overtimeHourlyRate}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              overtimeHourlyRate: Number(e.target.value),
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Bonus Piket Libur / Hari (Rp)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draftSettings.holidayDutyBonus}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              holidayDutyBonus: Number(e.target.value),
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Tunjangan Default Bulanan
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Tunj. Jabatan
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.defaultPositionAllowance ?? 0}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                defaultPositionAllowance: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Tunj. Makan
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.defaultMealAllowance ?? 0}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                defaultMealAllowance: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Tunj. Transport
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.defaultTransportAllowance ?? 0}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                defaultTransportAllowance: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Potongan Kehadiran Default
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Potongan Terlambat / Hari (Rp)
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.latePenaltyPerDay}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                latePenaltyPerDay: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Potongan Alpha / Hari (Rp)
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.alphaPenaltyPerDay}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                alphaPenaltyPerDay: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {settingsTab === 'bpjs' && (
                  <>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <label className="mb-2.5 flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftSettings.bpjsKesEnabled)}
                          onChange={(e) =>
                            setDraftSettings((s) => ({ ...s, bpjsKesEnabled: e.target.checked }))
                          }
                          className="h-4 w-4 rounded accent-[#163A6C]"
                        />
                        Aktifkan BPJS Kesehatan
                      </label>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Karyawan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.bpjsKesEmployeePct ?? 1}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                bpjsKesEmployeePct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Perusahaan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.bpjsKesCompanyPct ?? 4}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                bpjsKesCompanyPct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Batas Upah / Cap (Rp)</span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.bpjsKesCap ?? 12000000}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                bpjsKesCap: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <label className="mb-2.5 flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftSettings.bpjsTkEnabled)}
                          onChange={(e) =>
                            setDraftSettings((s) => ({ ...s, bpjsTkEnabled: e.target.checked }))
                          }
                          className="h-4 w-4 rounded accent-[#163A6C]"
                        />
                        Aktifkan BPJS Ketenagakerjaan (JHT, JP, JKK, JKM)
                      </label>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JHT Karyawan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jhtEmployeePct ?? 2}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jhtEmployeePct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JHT Perusahaan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jhtCompanyPct ?? 3.7}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jhtCompanyPct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Batas Upah JP (Rp)</span>
                          <input
                            type="number"
                            min={0}
                            value={draftSettings.jpCap ?? 10547400}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jpCap: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JP Karyawan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jpEmployeePct ?? 1}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jpEmployeePct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JP Perusahaan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jpCompanyPct ?? 2}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jpCompanyPct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JKK Perusahaan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jkkCompanyPct ?? 0.24}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jkkCompanyPct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">JKM Perusahaan (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={draftSettings.jkmCompanyPct ?? 0.3}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                jkmCompanyPct: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {settingsTab === 'pajak' && (
                  <>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                      <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftSettings.pph21Enabled)}
                          onChange={(e) =>
                            setDraftSettings((s) => ({ ...s, pph21Enabled: e.target.checked }))
                          }
                          className="h-4 w-4 rounded accent-[#163A6C]"
                        />
                        Aktifkan Potongan PPh 21
                      </label>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-700">
                            Metode Perhitungan
                          </span>
                          <select
                            value={draftSettings.pph21Mode ?? 'TER'}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                pph21Mode: e.target.value === 'FLAT' ? 'FLAT' : 'TER',
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                          >
                            <option value="TER">TER PP 58/2023 (Otomatis sesuai PTKP)</option>
                            <option value="FLAT">Tarif Flat (%)</option>
                          </select>
                        </label>
                        {draftSettings.pph21Mode === 'FLAT' && (
                          <label className="block">
                            <span className="mb-1 block font-semibold text-slate-700">
                              Tarif Flat PPh 21 (%)
                            </span>
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={draftSettings.pph21FlatPct ?? 5}
                              onChange={(e) =>
                                setDraftSettings((s) => ({
                                  ...s,
                                  pph21FlatPct: Number(e.target.value),
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                            />
                          </label>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Pada mode TER, dasar pajak mencakup bruto kena pajak (tidak termasuk
                        reimbursement) ditambah premi BPJS Kesehatan, JKK, dan JKM perusahaan sesuai
                        ketentuan perpajakan Indonesia.
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                      <p className="font-bold text-slate-900">
                        Jadwal Pembayaran &amp; Tanda Tangan Slip
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Tanggal Gajian (1–31)</span>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={draftSettings.payDayOfMonth ?? 25}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                payDayOfMonth: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Nama Penandatangan</span>
                          <input
                            type="text"
                            value={draftSettings.payrollSignatoryName ?? ''}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                payrollSignatoryName: e.target.value,
                              }))
                            }
                            placeholder={company?.directorName || 'Nama HR / Direktur'}
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-slate-600">Jabatan Penandatangan</span>
                          <input
                            type="text"
                            value={draftSettings.payrollSignatoryTitle ?? ''}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                payrollSignatoryTitle: e.target.value,
                              }))
                            }
                            placeholder="HR & Finance"
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                          />
                        </label>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-Employee Salary Modal (shared with EmployeesView) */}
      <EmployeeSalaryModal
        open={Boolean(overrideTarget)}
        target={
          overrideTarget
            ? {
                employeeId: overrideTarget.employeeId,
                nik: overrideTarget.nik,
                name: overrideTarget.name,
                position: overrideTarget.position,
                divisionName: overrideTarget.divisionName,
              }
            : null
        }
        settings={settings}
        existingOverride={overrideTarget ? overrides[overrideTarget.employeeId] : undefined}
        archives={archives}
        company={effectiveCompany}
        readOnly={overrideTargetLocked}
        readOnlyReason={`Slip gaji ${overrideTarget?.name ?? ''} periode ${formatMonthLabel(selectedMonth)} berstatus ${overrideTargetStatus} (terkunci). Klik ikon Buka Kembali di tabel jika ingin mengubah komponen gaji bulan ini.`}
        canExport={canExport}
        onClose={() => setOverrideTarget(null)}
        onSave={onUpdateOverride}
      />

      {/* Official Slip Gaji Preview Modal */}
      {slipRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Slip Gaji Resmi</h3>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(slipRowStatus)}`}
                >
                  {slipRowStatus}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSlipContext(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#163A6C] pb-3.5">
                <div className="flex items-start gap-3">
                  {effectiveCompany.logoDataUrl &&
                    isSafeImageDataUrl(effectiveCompany.logoDataUrl) && (
                      <img
                        src={effectiveCompany.logoDataUrl}
                        alt={effectiveCompany.name}
                        className="h-12 w-12 rounded object-contain"
                      />
                    )}
                  <div>
                    <p className="text-base font-extrabold uppercase text-[#163A6C]">
                      {effectiveCompany.name}
                    </p>
                    {effectiveCompany.unit && (
                      <p className="text-[11px] font-semibold text-slate-700">
                        {effectiveCompany.unit}
                      </p>
                    )}
                    {effectiveCompany.address && (
                      <p className="max-w-xs text-[10px] text-slate-500">
                        {effectiveCompany.address}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold uppercase tracking-wide text-[#163A6C]">
                    SLIP GAJI
                  </p>
                  <p className="font-semibold text-slate-700">
                    {formatMonthLabel(slipMonthKey)}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">{slipRow.slipNumber}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-[11px] sm:grid-cols-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nama</span>
                  <span className="font-bold text-slate-900">{slipRow.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Tgl. Gajian</span>
                  <span className="font-semibold text-slate-800">
                    {formatDisplayDateID(slipRow.payDate)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">NIK / Jabatan</span>
                  <span className="text-slate-800">
                    {slipRow.nik} · {slipRow.position}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">PTKP / NPWP</span>
                  <span className="font-mono text-slate-800">
                    {slipRow.ptkpStatus} · {slipRow.npwp || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Divisi</span>
                  <span className="text-slate-800">{slipRow.divisionName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Rekening</span>
                  <span className="font-mono text-slate-800">
                    {slipRow.bankName
                      ? `${slipRow.bankName} · ${slipRow.bankAccountNumber || '-'}`
                      : '-'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-2.5 text-center text-[11px] sm:grid-cols-6">
                <div>
                  <span className="block text-[10px] text-slate-500">Hadir</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {slipRow.presentDays} hr
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Terlambat</span>
                  <span className="font-mono font-bold text-amber-700">{slipRow.lateDays} hr</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">S/I/C</span>
                  <span className="font-mono font-bold text-slate-700">
                    {slipRow.sickDays + slipRow.permitDays + slipRow.leaveDays} hr
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Alpha</span>
                  <span className="font-mono font-bold text-rose-700">{slipRow.alphaDays} hr</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Piket</span>
                  <span className="font-mono font-bold text-blue-700">
                    {slipRow.holidayDutyDays} hr
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Lembur</span>
                  <span className="font-mono font-bold text-blue-700">
                    {slipRow.overtimeHours} j
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-200 p-3">
                  <p className="mb-2 border-b border-emerald-100 pb-1 text-[11px] font-bold uppercase text-emerald-700">
                    Pendapatan
                  </p>
                  <div className="space-y-1">
                    <SlipLine label="Gaji Pokok" amount={slipRow.baseSalary} />
                    {slipRow.positionAllowance > 0 && (
                      <SlipLine label="Tunjangan Jabatan" amount={slipRow.positionAllowance} />
                    )}
                    {slipRow.mealAllowance > 0 && (
                      <SlipLine label="Tunjangan Makan" amount={slipRow.mealAllowance} />
                    )}
                    {slipRow.transportAllowance > 0 && (
                      <SlipLine label="Tunjangan Transport" amount={slipRow.transportAllowance} />
                    )}
                    {slipRow.otherAllowance > 0 && (
                      <SlipLine label="Tunjangan Lainnya" amount={slipRow.otherAllowance} />
                    )}
                    {slipRow.overtimePay > 0 && (
                      <SlipLine
                        label={`Lembur (${slipRow.overtimeHours}j)`}
                        amount={slipRow.overtimePay}
                      />
                    )}
                    {slipRow.holidayDutyPay > 0 && (
                      <SlipLine
                        label={`Piket Libur (${slipRow.holidayDutyDays}h)`}
                        amount={slipRow.holidayDutyPay}
                      />
                    )}
                    {slipRow.bonusThr > 0 && (
                      <SlipLine label="Bonus / THR" amount={slipRow.bonusThr} />
                    )}
                    {slipRow.reimbursement > 0 && (
                      <SlipLine label="Reimbursement" amount={slipRow.reimbursement} />
                    )}
                    {slipRow.extraEarnings.map((it) => (
                      <SlipLine key={it.id} label={it.label} amount={it.amount} />
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between border-t border-emerald-200 pt-1.5 font-bold text-emerald-800">
                    <span>Total Bruto</span>
                    <span className="font-mono tabular-nums">{formatRupiah(slipRow.grossPay)}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-rose-200 p-3">
                  <p className="mb-2 border-b border-rose-100 pb-1 text-[11px] font-bold uppercase text-rose-700">
                    Potongan
                  </p>
                  <div className="space-y-1">
                    {slipRow.lateDeduction > 0 && (
                      <SlipLine
                        label={`Terlambat (${slipRow.lateDays}h)`}
                        amount={slipRow.lateDeduction}
                        negative
                      />
                    )}
                    {slipRow.alphaDeduction > 0 && (
                      <SlipLine
                        label={`Alpha (${slipRow.alphaDays}h)`}
                        amount={slipRow.alphaDeduction}
                        negative
                      />
                    )}
                    {slipRow.bpjsKesEmployee > 0 && (
                      <SlipLine
                        label="BPJS Kesehatan"
                        amount={slipRow.bpjsKesEmployee}
                        negative
                      />
                    )}
                    {slipRow.jhtEmployee > 0 && (
                      <SlipLine label="BPJS TK — JHT" amount={slipRow.jhtEmployee} negative />
                    )}
                    {slipRow.jpEmployee > 0 && (
                      <SlipLine label="BPJS TK — JP" amount={slipRow.jpEmployee} negative />
                    )}
                    {slipRow.pph21Amount > 0 && (
                      <SlipLine
                        label={`PPh 21 (${slipRow.pph21RatePct}%)`}
                        amount={slipRow.pph21Amount}
                        negative
                      />
                    )}
                    {slipRow.cashAdvanceDeduction > 0 && (
                      <SlipLine
                        label="Kasbon / Pinjaman"
                        amount={slipRow.cashAdvanceDeduction}
                        negative
                      />
                    )}
                    {slipRow.otherDeduction > 0 && (
                      <SlipLine
                        label="Potongan Lainnya"
                        amount={slipRow.otherDeduction}
                        negative
                      />
                    )}
                    {slipRow.extraDeductions.map((it) => (
                      <SlipLine key={it.id} label={it.label} amount={it.amount} negative />
                    ))}
                    {slipRow.totalDeductions === 0 && (
                      <p className="text-[11px] text-slate-400">Tidak ada potongan.</p>
                    )}
                  </div>
                  <div className="mt-2 flex justify-between border-t border-rose-200 pt-1.5 font-bold text-rose-800">
                    <span>Total Potongan</span>
                    <span className="font-mono tabular-nums">
                      -{formatRupiah(slipRow.totalDeductions)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#163A6C] p-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-100">
                    Gaji Bersih (Take Home Pay)
                  </span>
                  <span className="font-mono text-xl font-extrabold tabular-nums">
                    {formatRupiah(slipRow.netPay)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] italic text-blue-100">
                  Terbilang: {formatTerbilangRupiah(slipRow.netPay)}
                </p>
              </div>

              {slipRow.bpjsCompanyTotal > 0 && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-[11px] text-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#163A6C]">
                    <span>Iuran BPJS Ditanggung Perusahaan (Info)</span>
                    <span className="font-mono">{formatRupiah(slipRow.bpjsCompanyTotal)}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-600">
                    Kesehatan: {formatRupiah(slipRow.bpjsKesCompany)} · JHT:{' '}
                    {formatRupiah(slipRow.jhtCompany)} · JP: {formatRupiah(slipRow.jpCompany)} ·
                    JKK: {formatRupiah(slipRow.jkkCompany)} · JKM:{' '}
                    {formatRupiah(slipRow.jkmCompany)}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-6 pt-3 text-center text-[11px]">
                <div>
                  <p className="text-slate-500">Disetujui oleh,</p>
                  <div className="mx-auto mt-10 w-36 border-b border-slate-400" />
                  <p className="mt-1 font-bold text-slate-900">
                    {settings.payrollSignatoryName ||
                      effectiveCompany.directorName ||
                      'HR & Finance'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {settings.payrollSignatoryTitle || 'HR & Finance'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Diterima oleh,</p>
                  <div className="mx-auto mt-10 w-36 border-b border-slate-400" />
                  <p className="mt-1 font-bold text-slate-900">{slipRow.name}</p>
                  <p className="text-[10px] text-slate-500">{slipRow.position}</p>
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              {canEdit && slipRowStatus === 'Draft' && onFinalizeSlip && (
                <button
                  type="button"
                  onClick={() => onFinalizeSlip(slipMonthKey, slipRow, slipPayDate)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Finalkan Slip Ini
                </button>
              )}
              {canEdit && (slipRowStatus === 'Final' || slipRowStatus === 'Dibayar') && onReopenSlip && (
                <button
                  type="button"
                  onClick={() => onReopenSlip(slipMonthKey, slipRow.employeeId)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Buka Draft
                </button>
              )}
              {canEdit && slipRowStatus !== 'Dibayar' && onMarkSlipPaid && (
                <button
                  type="button"
                  onClick={() =>
                    onMarkSlipPaid(
                      slipMonthKey,
                      slipRow.employeeId,
                      slipPayDate,
                      slipMonthKey === selectedMonth ? rows : [slipRow],
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Tandai Dibayar
                </button>
              )}
              {canExport && (
                <button
                  type="button"
                  onClick={() => handleDownloadSinglePdf(slipRow, slipMonthKey)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh PDF
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SlipLine: React.FC<{ label: string; amount: number; negative?: boolean }> = ({
  label,
  amount,
  negative = false,
}) => (
  <div className="flex justify-between gap-2">
    <span className="text-slate-600">{label}</span>
    <span
      className={`font-mono tabular-nums ${negative ? 'text-rose-700' : 'text-slate-800'}`}
    >
      {negative ? '-' : ''}
      {formatRupiah(amount)}
    </span>
  </div>
);
