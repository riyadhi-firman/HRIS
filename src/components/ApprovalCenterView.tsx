import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Clock,
  Filter,
  GitBranch,
  Globe2,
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
  ApprovalLevelRule,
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
  PurchaseRequest,
  QuotationRecord,
  ShiftSwapRequest,
  UserRole,
} from '../types';
import {
  APPROVAL_MODULE_META,
  canActorApproveStep,
  cloneDefaultApprovalWorkflows,
  cloneWorkflowConfig,
  ensureRequestApprovalSteps,
  getActiveApprovalStep,
  getWorkflowForModule,
  resolveApprovalWorkflows,
  resolveEffectiveWorkflow,
  WorkflowSourceType,
} from '../utils/approval';
import {
  formatDivisionOptionLabel,
  getTreeOrderedDivisions,
} from '../utils/division';
import { formatDisplayDateID } from '../utils/date';
import { computeBoqTotals } from '../utils/sales';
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
  workflowSourceType?: WorkflowSourceType;
  workflowSourceDivisionName?: string | null;
  rejectionReason?: string;
  canApproveNow: boolean;
  isOverride: boolean;
  denyReason?: string;
}

interface ApprovalCenterViewProps {
  role: UserRole;
  roles?: UserRole[];
  activeEmployeeId?: string;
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
  purchaseRequests?: PurchaseRequest[];
  quotations?: QuotationRecord[];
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
  purchase_request: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  po: 'bg-slate-100 text-slate-700 border-slate-300',
  quotation: 'bg-blue-50 text-[#163A6C] border-blue-200',
};

const GENERIC_LEVEL_LABELS = new Set([
  '',
  'Leader Divisi',
  'Admin / HR',
  'Admin / Manajemen',
  'Manajemen / Finance',
  'Leader Gudang / Operasional',
  'Direktur',
]);

export const ApprovalCenterView: React.FC<ApprovalCenterViewProps> = ({
  role,
  roles,
  activeEmployeeId,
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
  purchaseRequests = [],
  quotations = [],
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
    resolvedWorkflows.map((w) => cloneWorkflowConfig(w)),
  );
  const [configScope, setConfigScope] = useState<'GLOBAL' | string>('GLOBAL');
  const [configDirty, setConfigDirty] = useState(false);

  const orderedDivisions = useMemo(() => getTreeOrderedDivisions(divisions), [divisions]);
  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const divMap = useMemo(() => new Map(divisions.map((d) => [d.id, d])), [divisions]);

  const activeEmployeesByDivision = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Aktif');
    const grouped: { divisionId: string; divisionName: string; members: Employee[] }[] = [];
    const seenIds = new Set<string>();

    for (const div of orderedDivisions) {
      const members = active
        .filter((e) => e.divisionId === div.id)
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      if (members.length > 0) {
        members.forEach((m) => seenIds.add(m.id));
        grouped.push({
          divisionId: div.id,
          divisionName: div.name,
          members,
        });
      }
    }

    const others = active
      .filter((e) => !seenIds.has(e.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (others.length > 0) {
      grouped.push({
        divisionId: '__other__',
        divisionName: 'Lainnya',
        members: others,
      });
    }

    return grouped;
  }, [employees, orderedDivisions]);

  const items = useMemo<UnifiedApprovalItem[]>(() => {
    const out: UnifiedApprovalItem[] = [];

    const getEmpMeta = (empId: string) => {
      const emp = empMap.get(empId);
      const divName = emp ? (divMap.get(emp.divisionId)?.name ?? '-') : '-';
      return { name: emp?.name ?? empId, divName, divisionId: emp?.divisionId };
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
      const effectiveRoles = roles && roles.length > 0 ? roles : [role];
      if (!workflow.enabled || workflow.levels.length === 0) {
        return {
          canApproveNow: effectiveRoles.some((r) => r !== 'Karyawan'),
          isOverride: false,
        };
      }
      const check = canActorApproveStep(activeStep, effectiveRoles, activeEmployeeId);
      return {
        canApproveNow: check.allowed,
        isOverride: check.isOverride,
        denyReason: check.reason,
      };
    };

    // 1. Leave
    const baseLeave = getWorkflowForModule(resolvedWorkflows, 'cuti');
    for (const r of leaveRequests) {
      const { name, divName, divisionId } = getEmpMeta(r.employeeId);
      const eff = resolveEffectiveWorkflow(baseLeave, divisionId, divisions);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, eff.workflow, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, eff.workflow);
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
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 2. Overtime
    const baseOt = getWorkflowForModule(resolvedWorkflows, 'lembur');
    for (const r of overtimeRequests) {
      const { name, divName, divisionId } = getEmpMeta(r.employeeId);
      const eff = resolveEffectiveWorkflow(baseOt, divisionId, divisions);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, eff.workflow, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, eff.workflow);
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
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 3. Shift Swap
    const baseSwap = getWorkflowForModule(resolvedWorkflows, 'tukar_shift');
    for (const r of shiftSwapRequests) {
      const reqMeta = getEmpMeta(r.requesterId);
      const tgtMeta = getEmpMeta(r.targetEmployeeId);
      const eff = resolveEffectiveWorkflow(baseSwap, reqMeta.divisionId, divisions);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, eff.workflow, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, eff.workflow);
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
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 4. Attendance Correction
    const baseAtt = getWorkflowForModule(resolvedWorkflows, 'koreksi_absensi');
    for (const r of attendanceCorrections) {
      const { name, divName, divisionId } = getEmpMeta(r.employeeId);
      const eff = resolveEffectiveWorkflow(baseAtt, divisionId, divisions);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, eff.workflow, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, eff.workflow);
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
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: r.rejectionReason,
        ...access,
      });
    }

    // 5. Reimbursement / Expense Claim
    const baseReimb = getWorkflowForModule(resolvedWorkflows, 'reimburse');
    for (const r of expenseClaims) {
      const { name, divName, divisionId } = getEmpMeta(r.employeeId);
      const eff = resolveEffectiveWorkflow(baseReimb, divisionId, divisions);
      const steps = ensureRequestApprovalSteps(r.approvalSteps, eff.workflow, r.status);
      const activeStep = r.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(r.status, activeStep, eff.workflow);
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
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: r.rejectionReason ?? r.reviewerNote,
        ...access,
      });
    }

    // 6. Purchase Request (PR) — per division!
    const basePr = getWorkflowForModule(resolvedWorkflows, 'purchase_request');
    for (const pr of purchaseRequests) {
      const eff = resolveEffectiveWorkflow(basePr, pr.divisionId, divisions);
      const mappedStatus: UnifiedApprovalItem['status'] =
        pr.status === 'Dikonversi PO' ? 'Disetujui' : pr.status;
      const steps = ensureRequestApprovalSteps(pr.approvalSteps, eff.workflow, mappedStatus);
      const activeStep = pr.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(pr.status === 'Dikonversi PO' ? 'Disetujui' : pr.status, activeStep, eff.workflow);
      out.push({
        key: `purchase_request-${pr.id}`,
        id: pr.id,
        module: 'purchase_request',
        title: `${pr.prNumber} · Rp ${pr.totalEstimatedAmount.toLocaleString('id-ID')}`,
        requesterName: pr.requesterName,
        divisionName: pr.divisionName,
        dateLabel: formatDisplayDateID(pr.date),
        detailLine: `${pr.items.length} item · ${pr.urgency}`,
        reasonLine: pr.purpose || '-',
        status: mappedStatus,
        createdAt: pr.createdAt,
        steps,
        activeStep,
        workflow: eff.workflow,
        workflowSourceType: eff.sourceType,
        workflowSourceDivisionName: eff.sourceDivisionName,
        rejectionReason: pr.rejectionReason,
        ...access,
      });
    }

    // 7. Purchase Order (only when PO workflow is enabled or PO already has steps)
    const wfPo = getWorkflowForModule(resolvedWorkflows, 'po');
    if (wfPo.enabled) {
      for (const po of purchaseOrders) {
        const mappedStatus =
          po.status === 'Draft'
            ? 'Menunggu'
            : po.status === 'Dibatalkan'
              ? 'Ditolak'
              : 'Disetujui';
        const approvalStatus = po.status === 'Diterima Sebagian' ? 'Diterima' : po.status;
        const steps = ensureRequestApprovalSteps(po.approvalSteps, wfPo, approvalStatus);
        const activeStep = po.status === 'Draft' ? getActiveApprovalStep(steps) : null;
        const access = buildAccess(approvalStatus, activeStep, wfPo);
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

    // 8. Quotation / Penawaran Harga (bernilai besar atau yang sudah diajukan)
    const wfQuo = getWorkflowForModule(resolvedWorkflows, 'quotation');
    for (const quo of quotations) {
      const hasApprovalLifecycle =
        quo.approvalStatus === 'Menunggu' ||
        quo.approvalStatus === 'Disetujui' ||
        quo.approvalStatus === 'Ditolak';
      if (!hasApprovalLifecycle) continue;
      const totals = computeBoqTotals(quo.lines, quo.discountAmount, quo.ppnPercent);
      const mappedStatus: UnifiedApprovalItem['status'] =
        quo.approvalStatus === 'Menunggu'
          ? 'Menunggu'
          : quo.approvalStatus === 'Ditolak'
            ? 'Ditolak'
            : 'Disetujui';
      const steps = ensureRequestApprovalSteps(quo.approvalSteps, wfQuo, mappedStatus);
      const activeStep = mappedStatus === 'Menunggu' ? getActiveApprovalStep(steps) : null;
      const access = buildAccess(mappedStatus, activeStep, wfQuo);
      out.push({
        key: `quotation-${quo.id}`,
        id: quo.id,
        module: 'quotation',
        title: `${quo.quotationNumber} · Rp ${totals.grandTotal.toLocaleString('id-ID')}`,
        requesterName: quo.customerName,
        divisionName: 'Penjualan & Proyek',
        dateLabel: formatDisplayDateID(quo.issueDate),
        detailLine: `${quo.lines.length} item · Margin ${totals.estimatedMarginPercent.toFixed(1)}%`,
        reasonLine: quo.title,
        status: mappedStatus,
        createdAt: quo.createdAt,
        steps,
        activeStep,
        workflow: wfQuo,
        rejectionReason: quo.rejectionReason,
        ...access,
      });
    }

    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    empMap,
    divMap,
    divisions,
    resolvedWorkflows,
    leaveRequests,
    overtimeRequests,
    shiftSwapRequests,
    attendanceCorrections,
    expenseClaims,
    purchaseOrders,
    purchaseRequests,
    quotations,
    canApprove,
    role,
    activeEmployeeId,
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
    setDraftWorkflows(resolvedWorkflows.map((w) => cloneWorkflowConfig(w)));
    setConfigDirty(false);
  };

  const overrideCountByDivision = useMemo(() => {
    const map = new Map<string, number>();
    for (const wf of draftWorkflows) {
      if (wf.module === 'po' || wf.module === 'quotation' || !wf.divisionOverrides) continue;
      for (const divId of Object.keys(wf.divisionOverrides)) {
        map.set(divId, (map.get(divId) ?? 0) + 1);
      }
    }
    return map;
  }, [draftWorkflows]);

  const selectedDivision = configScope !== 'GLOBAL' ? divMap.get(configScope) ?? null : null;
  const effectiveConfigScope = selectedDivision ? selectedDivision.id : 'GLOBAL';

  const updateWfScope = (
    module: ApprovalModule,
    updater: (target: { enabled: boolean; levels: ApprovalLevelRule[] }) => {
      enabled: boolean;
      levels: ApprovalLevelRule[];
    },
  ) => {
    setDraftWorkflows((prev) =>
      prev.map((w) => {
        if (w.module !== module) return w;
        if (effectiveConfigScope === 'GLOBAL' || module === 'po' || module === 'quotation') {
          const next = updater({ enabled: w.enabled, levels: w.levels });
          return { ...w, enabled: next.enabled, levels: next.levels };
        }
        const existing = w.divisionOverrides?.[effectiveConfigScope];
        const base = existing ?? resolveEffectiveWorkflow(w, effectiveConfigScope, divisions).workflow;
        const next = updater({ enabled: base.enabled, levels: base.levels });
        return {
          ...w,
          divisionOverrides: {
            ...(w.divisionOverrides ?? {}),
            [effectiveConfigScope]: {
              enabled: next.enabled,
              levels: next.levels,
            },
          },
        };
      }),
    );
    setConfigDirty(true);
  };

  const handleEnableDivisionOverride = (module: ApprovalModule) => {
    if (effectiveConfigScope === 'GLOBAL' || module === 'po' || module === 'quotation') return;
    setDraftWorkflows((prev) =>
      prev.map((w) => {
        if (w.module !== module) return w;
        const inherited = resolveEffectiveWorkflow(w, effectiveConfigScope, divisions).workflow;
        return {
          ...w,
          divisionOverrides: {
            ...(w.divisionOverrides ?? {}),
            [effectiveConfigScope]: {
              enabled: inherited.enabled,
              levels: inherited.levels.map((l) => ({ ...l })),
            },
          },
        };
      }),
    );
    setConfigDirty(true);
  };

  const handleRemoveDivisionOverride = (module: ApprovalModule) => {
    if (effectiveConfigScope === 'GLOBAL' || module === 'po' || module === 'quotation') return;
    setDraftWorkflows((prev) =>
      prev.map((w) => {
        if (w.module !== module || !w.divisionOverrides?.[effectiveConfigScope]) return w;
        const nextOverrides = { ...w.divisionOverrides };
        delete nextOverrides[effectiveConfigScope];
        return {
          ...w,
          divisionOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
        };
      }),
    );
    setConfigDirty(true);
  };

  const handleClearAllOverridesForSelectedDivision = () => {
    if (effectiveConfigScope === 'GLOBAL') return;
    setDraftWorkflows((prev) =>
      prev.map((w) => {
        if (!w.divisionOverrides?.[effectiveConfigScope]) return w;
        const nextOverrides = { ...w.divisionOverrides };
        delete nextOverrides[effectiveConfigScope];
        return {
          ...w,
          divisionOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
        };
      }),
    );
    setConfigDirty(true);
  };

  const handleAddLevel = (module: ApprovalModule) => {
    updateWfScope(module, (target) => {
      if (target.levels.length >= 3) return target;
      const nextNum = target.levels.length + 1;
      const defaultRole: UserRole = nextNum === 1 ? 'Supervisor' : 'Admin';
      const defaultLabel = nextNum === 1 ? 'Leader Divisi' : nextNum === 2 ? 'Admin / HR' : 'Direktur';
      return {
        ...target,
        levels: [...target.levels, { level: nextNum, label: defaultLabel, role: defaultRole }],
      };
    });
  };

  const handleRemoveLevel = (module: ApprovalModule, idx: number) => {
    updateWfScope(module, (target) => {
      if (target.levels.length <= 1) return target;
      const nextLevels = target.levels
        .filter((_, i) => i !== idx)
        .map((l, i) => ({ ...l, level: i + 1 }));
      return { ...target, levels: nextLevels };
    });
  };

  const handleMoveLevel = (module: ApprovalModule, idx: number, dir: -1 | 1) => {
    updateWfScope(module, (target) => {
      const dest = idx + dir;
      if (dest < 0 || dest >= target.levels.length) return target;
      const copy = [...target.levels];
      const [moved] = copy.splice(idx, 1);
      copy.splice(dest, 0, moved);
      return {
        ...target,
        levels: copy.map((l, i) => ({ ...l, level: i + 1 })),
      };
    });
  };

  const handleSelectApproverEmployee = (
    module: ApprovalModule,
    idx: number,
    empId: string,
  ) => {
    updateWfScope(module, (target) => {
      if (
        empId &&
        target.levels.some((other, i) => i !== idx && other.approverEmployeeId === empId)
      ) {
        return target;
      }
      return {
        ...target,
        levels: target.levels.map((item, i) => {
          if (i !== idx) return item;
          if (!empId) {
            return {
              level: item.level,
              label: item.label,
              role: item.role,
            };
          }
          const emp = empMap.get(empId);
          if (!emp) return item;
          const prevEmp = item.approverEmployeeId ? empMap.get(item.approverEmployeeId) : undefined;
          const isDefaultOrPrevLabel =
            GENERIC_LEVEL_LABELS.has(item.label.trim()) ||
            (prevEmp && (item.label === prevEmp.position || item.label === prevEmp.name));
          const nextRole: UserRole =
            emp.appRole === 'Supervisor' || emp.appRole === 'Admin'
              ? emp.appRole
              : item.role;
          return {
            ...item,
            approverEmployeeId: emp.id,
            approverEmployeeName: emp.name,
            role: nextRole,
            label: isDefaultOrPrevLabel ? emp.position || emp.name : item.label,
          };
        }),
      };
    });
  };

  const handleSaveConfig = () => {
    onSaveWorkflows(draftWorkflows);
    setConfigDirty(false);
  };

  const handleResetDefaultConfig = () => {
    setDraftWorkflows(cloneDefaultApprovalWorkflows());
    setConfigScope('GLOBAL');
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
                            className={`badge-transition inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusClass} ${
                              item.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                            }`}
                          >
                            {item.status === 'Menunggu' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                            )}
                            {item.status}
                          </span>
                          {item.workflowSourceType === 'direct' && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/20 bg-[#163A6C]/5 px-2 py-0.5 text-[10px] font-semibold text-[#163A6C]">
                              <Building2 className="h-3 w-3" />
                              Alur Kustom Divisi
                            </span>
                          )}
                          {item.workflowSourceType === 'inherited' && item.workflowSourceDivisionName && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              <Building2 className="h-3 w-3" />
                              Warisan: {item.workflowSourceDivisionName}
                            </span>
                          )}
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
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pengaturan Alur Persetujuan Berjenjang</h2>
                <p className="text-xs text-slate-500">
                  Atur alur Default Global atau buat aturan khusus per divisi (1–3 level). Sub-divisi/tim otomatis mewarisi aturan divisi induknya kecuali dikustomisasi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {effectiveConfigScope === 'GLOBAL' ? (
                  <button
                    type="button"
                    onClick={handleResetDefaultConfig}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Default
                  </button>
                ) : (
                  (overrideCountByDivision.get(effectiveConfigScope) ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllOverridesForSelectedDivision}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Hapus Kustom Divisi Ini
                    </button>
                  )
                )}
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

            {/* Scope selector: Global vs Per-Division */}
            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  {effectiveConfigScope === 'GLOBAL' ? (
                    <Globe2 className="h-4 w-4 text-[#163A6C]" />
                  ) : (
                    <Building2 className="h-4 w-4 text-[#163A6C]" />
                  )}
                  Terapkan Pada:
                </span>
                <select
                  value={effectiveConfigScope}
                  onChange={(e) => setConfigScope(e.target.value)}
                  className="min-w-[260px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#163A6C] focus:bg-white"
                >
                  <option value="GLOBAL">Default Global (Semua Divisi)</option>
                  {orderedDivisions.map((div) => {
                    const cnt = overrideCountByDivision.get(div.id) ?? 0;
                    return (
                      <option key={div.id} value={div.id}>
                        {formatDivisionOptionLabel(div)}
                        {cnt > 0 ? ` (${cnt} kustom)` : ''}
                      </option>
                    );
                  })}
                </select>
                {effectiveConfigScope !== 'GLOBAL' && (
                  <button
                    type="button"
                    onClick={() => setConfigScope('GLOBAL')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Kembali ke Global
                  </button>
                )}
              </div>

              {overrideCountByDivision.size > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500">Divisi kustom:</span>
                  {orderedDivisions
                    .filter((d) => (overrideCountByDivision.get(d.id) ?? 0) > 0)
                    .map((d) => {
                      const cnt = overrideCountByDivision.get(d.id) ?? 0;
                      const isActive = effectiveConfigScope === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setConfigScope(d.id)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#163A6C] bg-[#163A6C] text-white'
                              : 'border-[#163A6C]/20 bg-[#163A6C]/5 text-[#163A6C] hover:bg-[#163A6C]/10'
                          }`}
                        >
                          {d.name}
                          <span
                            className={`rounded px-1 text-[10px] ${
                              isActive ? 'bg-white/20 text-white' : 'bg-white text-[#163A6C]'
                            }`}
                          >
                            {cnt}
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            {selectedDivision && (
              <div className="rounded-lg border border-[#163A6C]/15 bg-[#163A6C]/[0.03] px-3.5 py-2.5 text-xs text-slate-700">
                Sedang mengatur alur khusus untuk{' '}
                <span className="font-bold text-[#163A6C]">
                  {selectedDivision.name} (L{selectedDivision.level})
                </span>
                . Modul yang tidak dikustomisasi akan otomatis mengikuti{' '}
                <span className="font-semibold">
                  {selectedDivision.parentId
                    ? `divisi induk (${divMap.get(selectedDivision.parentId)?.name ?? 'Induk'})`
                    : 'Default Global'}
                </span>
                .
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {draftWorkflows.map((wf) => {
              const meta = APPROVAL_MODULE_META[wf.module];
              const isDivisionMode = effectiveConfigScope !== 'GLOBAL';
              const isPoModule = wf.module === 'po' || wf.module === 'quotation';
              const overrideCount = wf.divisionOverrides
                ? Object.keys(wf.divisionOverrides).length
                : 0;

              const effRes =
                isDivisionMode && !isPoModule
                  ? resolveEffectiveWorkflow(wf, effectiveConfigScope, divisions)
                  : {
                      workflow: wf,
                      sourceType: 'global' as WorkflowSourceType,
                      sourceDivisionId: null,
                      sourceDivisionName: null,
                    };
              const isCustomHere = isDivisionMode && !isPoModule && effRes.sourceType === 'direct';
              const isReadOnly = isDivisionMode && (isPoModule || !isCustomHere);
              const displayedWf = effRes.workflow;

              return (
                <div
                  key={`${effectiveConfigScope}-${wf.module}`}
                  className={`flex flex-col rounded-xl border bg-white p-4 ${
                    isCustomHere ? 'border-[#163A6C]/40 ring-1 ring-[#163A6C]/10' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{meta.label}</h3>
                        {!isDivisionMode && !isPoModule && overrideCount > 0 && (
                          <span className="rounded-md border border-[#163A6C]/20 bg-[#163A6C]/5 px-1.5 py-0.5 text-[10px] font-semibold text-[#163A6C]">
                            {overrideCount} divisi kustom
                          </span>
                        )}
                        {isDivisionMode && !isPoModule && (
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                              isCustomHere
                                ? 'border-[#163A6C]/25 bg-[#163A6C] text-white'
                                : effRes.sourceType === 'inherited'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isCustomHere
                              ? 'Kustom Divisi'
                              : effRes.sourceType === 'inherited'
                                ? `Warisan: ${effRes.sourceDivisionName ?? 'Induk'}`
                                : 'Default Global'}
                          </span>
                        )}
                        {isDivisionMode && isPoModule && (
                          <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Lintas Divisi
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{meta.description}</p>
                    </div>

                    {!isReadOnly ? (
                      <label className="relative inline-flex shrink-0 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={displayedWf.enabled}
                          onChange={(e) =>
                            updateWfScope(wf.module, (cur) => ({ ...cur, enabled: e.target.checked }))
                          }
                          className="h-4 w-4 rounded border-slate-300 text-[#163A6C]"
                        />
                        <span className="text-xs font-semibold text-slate-700">
                          {displayedWf.enabled ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </label>
                    ) : (
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          displayedWf.enabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {displayedWf.enabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    )}
                  </div>

                  {wf.module === 'quotation' && !isReadOnly && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs">
                      <label className="font-semibold text-slate-700">
                        Ambang Wajib Approval (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={wf.minAmount ?? 10_000_000}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setDraftWorkflows((prev) =>
                            prev.map((w) =>
                              w.module === 'quotation' ? { ...w, minAmount: val } : w,
                            ),
                          );
                          setConfigDirty(true);
                        }}
                        className="w-40 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-xs font-semibold outline-none focus:border-[#163A6C]"
                      />
                    </div>
                  )}

                  {/* Division override action bar */}
                  {isDivisionMode && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                      {isPoModule ? (
                        <>
                          <span className="text-[11px] text-slate-600">
                            Purchase Order mengikuti pengaturan Default Global.
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfigScope('GLOBAL')}
                            className="text-[11px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                          >
                            Atur di Global
                          </button>
                        </>
                      ) : isCustomHere ? (
                        <>
                          <span className="text-[11px] font-medium text-[#163A6C]">
                            Menggunakan aturan khusus untuk {selectedDivision?.name}.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDivisionOverride(wf.module)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Ikuti {selectedDivision?.parentId ? 'Induk / Global' : 'Global'}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-[11px] text-slate-600">
                            {effRes.sourceType === 'inherited'
                              ? `Otomatis mengikuti ${effRes.sourceDivisionName}.`
                              : 'Otomatis mengikuti Default Global.'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleEnableDivisionOverride(wf.module)}
                            className="rounded-md bg-[#163A6C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                          >
                            Kustomisasi Divisi Ini
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Levels preview (read-only) vs editor */}
                  {isReadOnly ? (
                    <div className="mt-3 flex-1 space-y-1.5">
                      {!displayedWf.enabled || displayedWf.levels.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-500">
                          Persetujuan langsung 1 tahap (alur berjenjang nonaktif).
                        </p>
                      ) : (
                        displayedWf.levels.map((lvl, idx) => {
                          const assignedEmp = lvl.approverEmployeeId
                            ? empMap.get(lvl.approverEmployeeId)
                            : undefined;
                          const assignedName = assignedEmp?.name || lvl.approverEmployeeName;
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-400 text-[10px] font-bold text-white">
                                  L{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-800">
                                    {assignedName || lvl.label}
                                  </p>
                                  {assignedName && (
                                    <p className="truncate text-[10px] text-slate-500">
                                      {lvl.label}
                                      {assignedEmp?.position && assignedEmp.position !== lvl.label
                                        ? ` · ${assignedEmp.position}`
                                        : ''}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="shrink-0 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {lvl.role}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className={`mt-3 flex-1 space-y-2 ${displayedWf.enabled ? '' : 'opacity-50 pointer-events-none'}`}>
                      {displayedWf.levels.map((lvl, idx) => {
                        const selectedEmpMissing =
                          Boolean(lvl.approverEmployeeId) && !empMap.has(lvl.approverEmployeeId!);
                        const usedByOtherLevels = new Map<string, number>();
                        displayedWf.levels.forEach((other, otherIdx) => {
                          if (otherIdx !== idx && other.approverEmployeeId) {
                            usedByOtherLevels.set(other.approverEmployeeId, otherIdx + 1);
                          }
                        });
                        return (
                          <div
                            key={idx}
                            className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#163A6C] text-[11px] font-bold text-white">
                                L{idx + 1}
                              </span>
                              <select
                                value={lvl.approverEmployeeId ?? ''}
                                onChange={(e) =>
                                  handleSelectApproverEmployee(wf.module, idx, e.target.value)
                                }
                                className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-[#163A6C]"
                              >
                                <option value="">— Berdasarkan Peran ({lvl.role}) —</option>
                                {selectedEmpMissing && lvl.approverEmployeeId && (
                                  <option value={lvl.approverEmployeeId}>
                                    {lvl.approverEmployeeName || lvl.approverEmployeeId} (Nonaktif/Terhapus)
                                  </option>
                                )}
                                {activeEmployeesByDivision.map((group) => (
                                  <optgroup key={group.divisionId} label={group.divisionName}>
                                    {group.members.map((emp) => {
                                      const usedLevel = usedByOtherLevels.get(emp.id);
                                      return (
                                        <option
                                          key={emp.id}
                                          value={emp.id}
                                          disabled={usedLevel !== undefined}
                                        >
                                          {emp.name} — {emp.position || 'Staf'}
                                          {usedLevel !== undefined ? ` (Sudah di L${usedLevel})` : ''}
                                        </option>
                                      );
                                    })}
                                  </optgroup>
                                ))}
                              </select>
                              <div className="flex shrink-0 items-center gap-0.5">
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
                                  disabled={idx === displayedWf.levels.length - 1}
                                  title="Turunkan urutan"
                                  className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLevel(wf.module, idx)}
                                  disabled={displayedWf.levels.length <= 1}
                                  title="Hapus tahap"
                                  className="rounded p-1 text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pl-8">
                              <input
                                type="text"
                                value={lvl.label}
                                onChange={(e) =>
                                  updateWfScope(wf.module, (cur) => ({
                                    ...cur,
                                    levels: cur.levels.map((item, i) =>
                                      i === idx ? { ...item, label: e.target.value } : item,
                                    ),
                                  }))
                                }
                                placeholder="Label tahap (mis. Leader Divisi)"
                                className="min-w-[140px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 outline-none focus:border-[#163A6C]"
                              />
                              <select
                                value={lvl.role}
                                onChange={(e) =>
                                  updateWfScope(wf.module, (cur) => ({
                                    ...cur,
                                    levels: cur.levels.map((item, i) =>
                                      i === idx ? { ...item, role: e.target.value as UserRole } : item,
                                    ),
                                  }))
                                }
                                title="Peran fallback / hak akses"
                                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 outline-none focus:border-[#163A6C]"
                              >
                                <option value="Supervisor">Supervisor</option>
                                <option value="Admin">Admin</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}

                      <div className="flex flex-wrap items-center gap-2">
                        {displayedWf.levels.length < 3 && (
                          <button
                            type="button"
                            onClick={() => handleAddLevel(wf.module)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#163A6C] hover:text-[#163A6C] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah Tahap (Maks. 3)
                          </button>
                        )}
                        {isCustomHere &&
                          selectedDivision?.headEmployeeId &&
                          empMap.has(selectedDivision.headEmployeeId) &&
                          !displayedWf.levels.some(
                            (l) => l.approverEmployeeId === selectedDivision.headEmployeeId,
                          ) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectApproverEmployee(
                                  wf.module,
                                  0,
                                  selectedDivision.headEmployeeId,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#163A6C]/20 bg-[#163A6C]/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
                            >
                              Isi L1: {empMap.get(selectedDivision.headEmployeeId)?.name}
                            </button>
                          )}
                      </div>
                    </div>
                  )}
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
