import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Filter,
  GitBranch,
  History,
  Inbox,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ApprovalModule,
  ApprovalStepRecord,
  ApprovalWorkflowConfig,
  AttendanceCorrectionRequest,
  Division,
  Employee,
  ExpenseClaim,
  LeaveRequest,
  OvertimeRequest,
  PurchaseOrder,
  ShiftSwapRequest,
  UserRole,
} from '../types';
import {
  APPROVAL_MODULE_META,
  canActorApproveStep,
  cloneDefaultApprovalWorkflows,
  ensureRequestApprovalSteps,
  getActiveApprovalStep,
  getWorkflowForModule,
  resolveApprovalWorkflows,
} from '../utils/approval';
import { formatDisplayDateID } from '../utils/date';
import { ApprovalStepsBadge } from './ApprovalStepsBadge';

interface UnifiedApprovalItem {
  key: string;
  id: string;
  module: ApprovalModule;
  title: string;
  requesterName: string;
  divisionName: string;
  dateLabel: string;
  detailLine: string;
  reasonLine: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Dibayar' | 'Draft' | 'Dipesan' | 'Diterima' | 'Dibatalkan';
  createdAt: string;
  steps: ApprovalStepRecord[];
  activeStep: ApprovalStepRecord | null;
  workflow: ApprovalWorkflowConfig;
  rejectionReason?: string;
  canApproveNow: boolean;
  isOverride: boolean;
  denyReason?: string;
}

interface ApprovalCenterViewProps {
  role: UserRole;
  canApprove: boolean;
  canEditConfig: boolean;
  employees: Employee[];
  divisions: Division[];
  leaveRequests: LeaveRequest[];
  overtimeRequests: OvertimeRequest[];
  shiftSwapRequests: ShiftSwapRequest[];
  attendanceCorrections: AttendanceCorrectionRequest[];
  expenseClaims: ExpenseClaim[];
  purchaseOrders: PurchaseOrder[];
  workflows: ApprovalWorkflowConfig[];
  onSaveWorkflows: (next: ApprovalWorkflowConfig[]) => void;
  onAction: (
    module: ApprovalModule,
    id: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => void;
}

const MODULE_COLORS: Record<ApprovalModule, string> = {
  cuti: 'bg-sky-50 text-sky-700 border-sky-200',
  lembur: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  tukar_shift: 'bg-purple-50 text-purple-700 border-purple-200',
  koreksi_absensi: 'bg-amber-50 text-amber-800 border-amber-200',
  reimburse: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  po: 'bg-slate-100 text-slate-700 border-slate-300',
};

export const ApprovalCenterView: React.FC<ApprovalCenterViewProps> = ({
  role,
  canApprove,
  canEditConfig,
  employees,
  divisions,
  leaveRequests,
  overtimeRequests,
  shiftSwapRequests,
  attendanceCorrections,
  expenseClaims,
  purchaseOrders,
  workflows,
  onSaveWorkflows,
  onAction,
}) => {
  const [tab, setTab] = useState<'inbox' | 'history' | 'config'>('inbox');
  const [moduleFilter, setModuleFilter] = useState<'ALL' | ApprovalModule>('ALL');
  const [onlyMyTurn, setOnlyMyTurn] = useState(false);
  const [search, setSearch] = useState('');

  // Action dialog state (inline modal for note / rejection reason)
  const [pendingAction, setPendingAction] = useState<{
    item: UnifiedApprovalItem;
    decision: 'Disetujui' | 'Ditolak';
  } | null>(null);
  const [actionNote, setActionNote] = useState('');

  // Workflow config draft state
  const resolvedWorkflows = useMemo(() => resolveApprovalWorkflows(workflows), [workflows]);
  const [draftWorkflows, setDraftWorkflows] = useState<ApprovalWorkflowConfig[]>(() =>
    resolvedWorkflows.map((w) => ({ ...w, levels: w.levels.map((l) => ({ ...l })) })),
  );
  const [configDirty, setConfigDirty] = useState(false);

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const divMap = useMemo(() => new Map(divisions.map((d) => [d.id, d])), [divisions]);

  const items = useMemo<UnifiedApprovalItem[]>(() => {
    const out: UnifiedApprovalItem[] = [];

    const getEmpMeta = (empId: string) => {
      const emp = empMap.get(empId);
      const divName = emp ? (divMap.get(emp.divisionId)?.name ?? '-') : '-';
      return { name: emp?.name ?? empId, divName };
    };

    const buildAccess = (
      status: UnifiedApprovalItem['status'],
      activeStep: ApprovalStepRecord | null,
      workflow: ApprovalWorkflowConfig,
    ) => {
      if (!canApprove) {
        return { canApproveNow: false, isOverride: false, denyReason: 'Peran Anda tidak memiliki izin menyetujui.' };
      }
      if (status !== 'Menunggu' && status !== 'Draft') {
        return { canApproveNow: false, isOverride: false };
      }
      if (!workflow.enabled || workflow.levels.length === 0) {
        return {
          canApproveNow: role !== 'Karyawan',
          isOverride: false,
        };
      }
      const check = canActorApproveStep(activeStep, role);
      return {
        canApproveNow: check.allowed,
        isOverride: check.isOverride,
        denyReason: check.reason,
      };
    };

    // 1. Leave
    const wfLeave = getWorkflowForModule(resolvedWorkflows, 'cuti');
    for (const r of leaveRequests) {
      const { name, divName } = getEmpMeta(r.employeeId);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, wfLeave, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, wfLeave);
      out.push({
        key: `cuti-${r.id}`,
        id: r.id,
        module: 'cuti',
        title: `${r.type} (${r.days} hari)`,
        requesterName: name,
        divisionName: divName,
        dateLabel: `${formatDisplayDateID(r.startDate)} – ${formatDisplayDateID(r.endDate)}`,
        detailLine: `${r.days} hari kerja`,
        reasonLine: r.reason || '-',
        status: r.status,
        createdAt: r.createdAt,
        steps,
        activeStep,
        workflow: wfLeave,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 2. Overtime
    const wfOt = getWorkflowForModule(resolvedWorkflows, 'lembur');
    for (const r of overtimeRequests) {
      const { name, divName } = getEmpMeta(r.employeeId);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, wfOt, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, wfOt);
      out.push({
        key: `lembur-${r.id}`,
        id: r.id,
        module: 'lembur',
        title: `Lembur ${r.hours} jam`,
        requesterName: name,
        divisionName: divName,
        dateLabel: formatDisplayDateID(r.date),
        detailLine: `${r.hours} jam lembur`,
        reasonLine: r.reason || '-',
        status: r.status,
        createdAt: r.createdAt,
        steps,
        activeStep,
        workflow: wfOt,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 3. Shift Swap
    const wfSwap = getWorkflowForModule(resolvedWorkflows, 'tukar_shift');
    for (const r of shiftSwapRequests) {
      const reqMeta = getEmpMeta(r.requesterId);
      const tgtMeta = getEmpMeta(r.targetEmployeeId);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, wfSwap, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, wfSwap);
      out.push({
        key: `tukar_shift-${r.id}`,
        id: r.id,
        module: 'tukar_shift',
        title: `Tukar Shift (${r.requesterShift || 'Reg'} ↔ ${r.targetShift || 'Reg'})`,
        requesterName: `${reqMeta.name} ↔ ${tgtMeta.name}`,
        divisionName: reqMeta.divName,
        dateLabel: formatDisplayDateID(r.date),
        detailLine: `Shift ${r.requesterShift || 'Reguler'} dengan ${r.targetShift || 'Reguler'}`,
        reasonLine: r.reason || '-',
        status: r.status,
        createdAt: r.createdAt,
        steps,
        activeStep,
        workflow: wfSwap,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 4. Attendance Correction
    const wfAtt = getWorkflowForModule(resolvedWorkflows, 'koreksi_absensi');
    for (const r of attendanceCorrections) {
      const { name, divName } = getEmpMeta(r.employeeId);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, wfAtt, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, wfAtt);
      out.push({
        key: `koreksi_absensi-${r.id}`,
        id: r.id,
        module: 'koreksi_absensi',
        title: `Koreksi Absensi → ${r.requestedStatus}`,
        requesterName: name,
        divisionName: divName,
        dateLabel: formatDisplayDateID(r.date),
        detailLine: `Jam: ${r.requestedCheckIn || '-'} / ${r.requestedCheckOut || '-'}`,
        reasonLine: r.reason || '-',
        status: r.status,
        createdAt: r.createdAt,
        steps,
        activeStep,
        workflow: wfAtt,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 5. Reimbursement / Expense Claim
    const wfReimb = getWorkflowForModule(resolvedWorkflows, 'reimburse');
    for (const r of expenseClaims) {
      const { name, divName } = getEmpMeta(r.employeeId);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, wfReimb, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, wfReimb);
      out.push({
        key: `reimburse-${r.id}`,
        id: r.id,
        module: 'reimburse',
        title: `${r.type} · Rp ${r.amount.toLocaleString('id-ID')}`,
        requesterName: name,
        divisionName: divName,
        dateLabel: formatDisplayDateID(r.date),
        detailLine: r.customerName ? `Pelanggan: ${r.customerName}` : 'Klaim biaya lapangan',
        reasonLine: r.description || '-',
        status: r.status,
        createdAt: r.createdAt,
        steps,
        activeStep,
        workflow: wfReimb,
        rejectionReason: r.rejectionReason ?? r.reviewerNote,
        ...access,
      });
    }

    // 6. Purchase Order (only when PO workflow is enabled or PO already has steps)
    const wfPo = getWorkflowForModule(resolvedWorkflows, 'po');
    if (wfPo.enabled) {
      for (const po of purchaseOrders) {
        const mappedStatus =
          po.status === 'Draft'
            ? 'Menunggu'
            : po.status === 'Dibatalkan'
              ? 'Ditolak'
              : 'Disetujui';
        const steps = ensureRequestApprovalSteps(po.approvalSteps, wfPo, po.status);
        const activeStep = po.status === 'Draft' ? getActiveApprovalStep(steps) : null;
        const access = buildAccess(po.status, activeStep, wfPo);
        out.push({
          key: `po-${po.id}`,
          id: po.id,
          module: 'po',
          title: `${po.poNumber} · Rp ${po.totalAmount.toLocaleString('id-ID')}`,
          requesterName: po.supplierName,
          divisionName: 'Inventory / Pengadaan',
          dateLabel: formatDisplayDateID(po.date),
          detailLine: `${po.items.length} item barang`,
          reasonLine: po.note || '-',
          status: mappedStatus,
          createdAt: po.createdAt,
          steps,
          activeStep,
          workflow: wfPo,
          rejectionReason: po.rejectionReason,
          ...access,
        });
      }
    }

    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    empMap,
    divMap,
    resolvedWorkflows,
    leaveRequests,
    overtimeRequests,
    shiftSwapRequests,
    attendanceCorrections,
    expenseClaims,
    purchaseOrders,
    canApprove,
    role,
  ]);

  const stats = useMemo(() => {
    const waiting = items.filter((i) => i.status === 'Menunggu');
    const myTurn = waiting.filter((i) => i.canApproveNow && !i.isOverride).length;
    const actionable = waiting.filter((i) => i.canApproveNow).length;
    const approved = items.filter((i) => i.status === 'Disetujui' || i.status === 'Dibayar').length;
    const rejected = items.filter((i) => i.status === 'Ditolak').length;
    return { waiting: waiting.length, myTurn, actionable, approved, rejected };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (tab === 'inbox' && it.status !== 'Menunggu') return false;
      if (tab === 'history' && it.status === 'Menunggu') return false;
      if (moduleFilter !== 'ALL' && it.module !== moduleFilter) return false;
      if (tab === 'inbox' && onlyMyTurn && !it.canApproveNow) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.requesterName.toLowerCase().includes(q) ||
        it.divisionName.toLowerCase().includes(q) ||
        it.reasonLine.toLowerCase().includes(q) ||
        APPROVAL_MODULE_META[it.module].label.toLowerCase().includes(q)
      );
    });
  }, [items, tab, moduleFilter, onlyMyTurn, search]);

  const openActionModal = (item: UnifiedApprovalItem, decision: 'Disetujui' | 'Ditolak') => {
    setActionNote('');
    setPendingAction({ item, decision });
  };

  const confirmAction = () => {
    if (!pendingAction) return;
    onAction(
      pendingAction.item.module,
      pendingAction.item.id,
      pendingAction.decision,
      actionNote.trim() || undefined,
    );
    setPendingAction(null);
    setActionNote('');
  };

  // Config helpers
  const syncDraftFromProps = () => {
    setDraftWorkflows(
      resolvedWorkflows.map((w) => ({ ...w, levels: w.levels.map((l) => ({ ...l })) })),
    );
    setConfigDirty(false);
  };

  const updateWf = (module: ApprovalModule, updater: (wf: ApprovalWorkflowConfig) => ApprovalWorkflowConfig) => {
    setDraftWorkflows((prev) => prev.map((w) => (w.module === module ? updater(w) : w)));
    setConfigDirty(true);
  };

  const handleAddLevel = (module: ApprovalModule) => {
    updateWf(module, (wf) => {
      if (wf.levels.length >= 3) return wf;
      const nextNum = wf.levels.length + 1;
      const defaultRole: UserRole = nextNum === 1 ? 'Supervisor' : 'Admin';
      const defaultLabel = nextNum === 1 ? 'Leader Divisi' : nextNum === 2 ? 'Admin / HR' : 'Direktur';
      return {
        ...wf,
        levels: [...wf.levels, { level: nextNum, label: defaultLabel, role: defaultRole }],
      };
    });
  };

  const handleRemoveLevel = (module: ApprovalModule, idx: number) => {
    updateWf(module, (wf) => {
      if (wf.levels.length <= 1) return wf;
      const nextLevels = wf.levels
        .filter((_, i) => i !== idx)
        .map((l, i) => ({ ...l, level: i + 1 }));
      return { ...wf, levels: nextLevels };
    });
  };

  const handleMoveLevel = (module: ApprovalModule, idx: number, dir: -1 | 1) => {
    updateWf(module, (wf) => {
      const target = idx + dir;
      if (target < 0 || target >= wf.levels.length) return wf;
      const copy = [...wf.levels];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return {
        ...wf,
        levels: copy.map((l, i) => ({ ...l, level: i + 1 })),
      };
    });
  };

  const handleSaveConfig = () => {
    onSaveWorkflows(draftWorkflows);
    setConfigDirty(false);
  };

  const handleResetDefaultConfig = () => {
    setDraftWorkflows(cloneDefaultApprovalWorkflows());
    setConfigDirty(true);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Siap Anda Proses</span>
            <ShieldCheck className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#163A6C]">{stats.actionable}</p>
          <p className="text-[11px] text-slate-400">
            {role === 'Admin' && stats.actionable > stats.myTurn
              ? `${stats.myTurn} tahap Admin · ${stats.actionable - stats.myTurn} bisa bypass L1`
              : `Tahap sesuai peran ${role}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Menunggu</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-amber-700">{stats.waiting}</p>
          <p className="text-[11px] text-slate-400">Lintas semua modul aktif</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Disetujui Final</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">{stats.approved}</p>
          <p className="text-[11px] text-slate-400">Seluruh jenjang selesai</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Ditolak</span>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-rose-700">{stats.rejected}</p>
          <p className="text-[11px] text-slate-400">Ditolak di salah satu tahap</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'inbox'
                ? 'border-[#163A6C] text-[#163A6C]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Inbox className="h-4 w-4" />
            Kotak Masuk
            {stats.waiting > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {stats.waiting}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'history'
                ? 'border-[#163A6C] text-[#163A6C]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="h-4 w-4" />
            Riwayat
          </button>
          {canEditConfig && (
            <button
              type="button"
              onClick={() => {
                syncDraftFromProps();
                setTab('config');
              }}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'config'
                  ? 'border-[#163A6C] text-[#163A6C]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <GitBranch className="h-4 w-4" />
              Atur Alur Berjenjang
            </button>
          )}
        </div>
      </div>

      {/* INBOX & HISTORY */}
      {(tab === 'inbox' || tab === 'history') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, divisi, alasan, atau nomor PO..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#163A6C] focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value as 'ALL' | ApprovalModule)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#163A6C]"
              >
                <option value="ALL">Semua Modul</option>
                {(Object.keys(APPROVAL_MODULE_META) as ApprovalModule[]).map((m) => (
                  <option key={m} value={m}>
                    {APPROVAL_MODULE_META[m].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {tab === 'inbox' && (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={onlyMyTurn}
                  onChange={(e) => setOnlyMyTurn(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#163A6C]"
                />
                Hanya yang siap saya proses
              </label>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <Inbox className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                {tab === 'inbox'
                  ? 'Tidak ada pengajuan yang menunggu persetujuan'
                  : 'Belum ada riwayat persetujuan'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tab === 'inbox'
                  ? 'Semua pengajuan pada filter ini sudah selesai diproses.'
                  : 'Riwayat pengajuan yang disetujui atau ditolak akan tampil di sini.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const statusClass =
                  item.status === 'Disetujui' || item.status === 'Dibayar'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : item.status === 'Ditolak'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';
                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      {/* Left details */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${MODULE_COLORS[item.module]}`}
                          >
                            {APPROVAL_MODULE_META[item.module].shortLabel}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusClass}`}
                          >
                            {item.status}
                          </span>
                          <span className="text-xs text-slate-400">{item.dateLabel}</span>
                        </div>

                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">{item.requesterName}</span>
                            {' · '}
                            <span>{item.divisionName}</span>
                            {' · '}
                            <span>{item.detailLine}</span>
                          </p>
                          <p className="mt-1 text-xs text-slate-500">Keterangan: {item.reasonLine}</p>
                        </div>

                        {/* Step timeline */}
                        {item.workflow.enabled && item.steps.length > 0 && (
                          <div className="pt-1 max-w-2xl">
                            <ApprovalStepsBadge
                              steps={item.steps}
                              workflow={item.workflow}
                              status={item.status}
                              rejectionReason={item.rejectionReason}
                              compact={false}
                            />
                          </div>
                        )}
                      </div>

                      {/* Right actions */}
                      {item.status === 'Menunggu' && (
                        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:w-52 lg:flex-col">
                          {item.canApproveNow ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openActionModal(item, 'Disetujui')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#102C54] cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {item.activeStep
                                  ? item.isOverride
                                    ? `Setujui (Bypass L${item.activeStep.level})`
                                    : `Setujui Tahap ${item.activeStep.level}`
                                  : 'Setujui'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openActionModal(item, 'Ditolak')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Tolak
                              </button>
                            </>
                          ) : (
                            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                              {item.denyReason || 'Menunggu tahap sebelumnya selesai.'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CONFIGURATION */}
      {tab === 'config' && canEditConfig && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Pengaturan Alur Persetujuan Berjenjang</h2>
              <p className="text-xs text-slate-500">
                Atur jumlah tahap (1–3 level), label jabatan, dan peran penyetuju untuk setiap modul pengajuan. Efek akhir (sinkron jadwal/payroll/stok) hanya berjalan saat tahap terakhir disetujui.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaultConfig}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Default
              </button>
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={!configDirty}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                  configDirty
                    ? 'bg-[#163A6C] hover:bg-[#102C54] cursor-pointer'
                    : 'bg-slate-300 cursor-not-allowed'
                }`}
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan
              </button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {draftWorkflows.map((wf) => {
              const meta = APPROVAL_MODULE_META[wf.module];
              return (
                <div
                  key={wf.module}
                  className="flex flex-col rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{meta.label}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-500">{meta.description}</p>
                    </div>
                    <label className="relative inline-flex shrink-0 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={wf.enabled}
                        onChange={(e) =>
                          updateWf(wf.module, (cur) => ({ ...cur, enabled: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#163A6C]"
                      />
                      <span className="text-xs font-semibold text-slate-700">
                        {wf.enabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </label>
                  </div>

                  <div className={`mt-3 flex-1 space-y-2 ${wf.enabled ? '' : 'opacity-50 pointer-events-none'}`}>
                    {wf.levels.map((lvl, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#163A6C] text-[11px] font-bold text-white">
                          L{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={lvl.label}
                          onChange={(e) =>
                            updateWf(wf.module, (cur) => ({
                              ...cur,
                              levels: cur.levels.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item,
                              ),
                            }))
                          }
                          placeholder="Nama tahap (mis. Leader Divisi)"
                          className="min-w-[120px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                        />
                        <select
                          value={lvl.role}
                          onChange={(e) =>
                            updateWf(wf.module, (cur) => ({
                              ...cur,
                              levels: cur.levels.map((item, i) =>
                                i === idx ? { ...item, role: e.target.value as UserRole } : item,
                              ),
                            }))
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#163A6C]"
                        >
                          <option value="Supervisor">Supervisor</option>
                          <option value="Admin">Admin</option>
                        </select>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveLevel(wf.module, idx, -1)}
                            disabled={idx === 0}
                            title="Naikkan urutan"
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveLevel(wf.module, idx, 1)}
                            disabled={idx === wf.levels.length - 1}
                            title="Turunkan urutan"
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveLevel(wf.module, idx)}
                            disabled={wf.levels.length <= 1}
                            title="Hapus tahap"
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {wf.levels.length < 3 && (
                      <button
                        type="button"
                        onClick={() => handleAddLevel(wf.module)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#163A6C] hover:text-[#163A6C] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah Tahap (Maks. 3)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setPendingAction(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              {pendingAction.decision === 'Disetujui'
                ? 'Konfirmasi Persetujuan'
                : 'Konfirmasi Penolakan'}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              <span className="font-semibold">{pendingAction.item.title}</span> —{' '}
              {pendingAction.item.requesterName}
            </p>
            {pendingAction.item.activeStep && (
              <p className="mt-1 text-[11px] font-medium text-[#163A6C]">
                Tahap {pendingAction.item.activeStep.level} dari {pendingAction.item.steps.length}:{' '}
                {pendingAction.item.activeStep.label}
                {pendingAction.item.isOverride ? ' (Bypass oleh Admin)' : ''}
              </p>
            )}

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {pendingAction.decision === 'Disetujui'
                  ? 'Catatan Persetujuan (opsional)'
                  : 'Alasan Penolakan (disarankan)'}
              </label>
              <textarea
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder={
                  pendingAction.decision === 'Disetujui'
                    ? 'Contoh: Oke lanjut, jadwal sudah aman.'
                    : 'Contoh: Jadwal bentrok dengan shift piket.'
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#163A6C] focus:bg-white"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmAction}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                  pendingAction.decision === 'Disetujui'
                    ? 'bg-[#163A6C] hover:bg-[#102C54]'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {pendingAction.decision === 'Disetujui' ? 'Ya, Setujui' : 'Ya, Tolak'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
