import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  GitBranch,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApprovalWorkflowConfig,
  Division,
  Employee,
  PurchaseOrder,
  PurchaseRequest,
  PurchaseRequestItem,
  PurchaseRequestStatus,
  PurchaseRequestUrgency,
  Supplier,
  ToolMaterialItem,
  UserRole,
  Warehouse,
} from '../types';
import {
  canActorApproveStep,
  ensureRequestApprovalSteps,
  getActiveApprovalStep,
  resolveEffectiveWorkflow,
} from '../utils/approval';
import { formatDivisionOptionLabel, getTreeOrderedDivisions } from '../utils/division';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import { ApprovalStepsBadge } from './ApprovalStepsBadge';

interface PurchaseRequestsViewProps {
  role: UserRole;
  roles?: UserRole[];
  activeEmployeeId?: string;
  divisions: Division[];
  allDivisions?: Division[];
  employees: Employee[];
  catalog: ToolMaterialItem[];
  inventoryTypes?: string[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  purchaseRequests: PurchaseRequest[];
  purchaseOrders?: PurchaseOrder[];
  approvalWorkflow: ApprovalWorkflowConfig;
  canCreate: boolean;
  canApprove: boolean;
  canDelete: boolean;
  canConvertToPo: boolean;
  canAddInventory?: boolean;
  onAddInventoryItem?: (item: Omit<ToolMaterialItem, 'id'>) => ToolMaterialItem | null;
  onAddPurchaseRequest: (
    pr: Omit<PurchaseRequest, 'id' | 'prNumber' | 'createdAt' | 'status'>,
  ) => void;
  onUpdateStatus: (
    prId: string,
    decision: 'Disetujui' | 'Ditolak',
    note?: string,
  ) => void;
  onDeletePurchaseRequest: (prId: string) => void;
  onConvertToPo: (
    prId: string,
    payload: {
      supplierId: string;
      supplierName: string;
      warehouseId?: string;
      expectedDate?: string;
      note: string;
    },
  ) => void;
}

const STATUS_BADGE: Record<PurchaseRequestStatus, string> = {
  Menunggu: 'border-amber-200 bg-amber-50 text-amber-800',
  Disetujui: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Ditolak: 'border-rose-200 bg-rose-50 text-rose-700',
  'Dikonversi PO': 'border-blue-200 bg-blue-50 text-[#163A6C]',
};

const URGENCY_BADGE: Record<PurchaseRequestUrgency, string> = {
  Normal: 'border-slate-200 bg-slate-100 text-slate-600',
  Mendesak: 'border-amber-200 bg-amber-50 text-amber-800',
  Darurat: 'border-rose-200 bg-rose-50 text-rose-700',
};

interface DraftLineItem {
  id: string;
  catalogItemId: string;
  name: string;
  spec: string;
  qty: string;
  unit: string;
  estimatedUnitPrice: string;
}

const makeEmptyLine = (): DraftLineItem => ({
  id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  catalogItemId: '',
  name: '',
  spec: '',
  qty: '1',
  unit: 'unit',
  estimatedUnitPrice: '0',
});

export const PurchaseRequestsView: React.FC<PurchaseRequestsViewProps> = ({
  role,
  roles,
  activeEmployeeId,
  divisions,
  allDivisions,
  employees,
  catalog,
  inventoryTypes = ['Material', 'Alat', 'Perangkat'],
  suppliers,
  warehouses,
  purchaseRequests,
  purchaseOrders,
  approvalWorkflow,
  canCreate,
  canApprove,
  canDelete,
  canConvertToPo,
  canAddInventory = false,
  onAddInventoryItem,
  onAddPurchaseRequest,
  onUpdateStatus,
  onDeletePurchaseRequest,
  onConvertToPo,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const hierarchyDivisions = allDivisions ?? divisions;
  const orderedDivisions = useMemo(() => getTreeOrderedDivisions(divisions), [divisions]);
  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const divMap = useMemo(() => new Map(hierarchyDivisions.map((d) => [d.id, d])), [hierarchyDivisions]);
  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.status === 'Aktif')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseRequestStatus>('all');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | string>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | PurchaseRequestUrgency>('all');

  // Create PR Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [requesterId, setRequesterId] = useState<string>('');
  const [date, setDate] = useState(todayISO);
  const [neededDate, setNeededDate] = useState('');
  const [urgency, setUrgency] = useState<PurchaseRequestUrgency>('Normal');
  const [purpose, setPurpose] = useState('');
  const [preferredSupplierId, setPreferredSupplierId] = useState('');
  const [lines, setLines] = useState<DraftLineItem[]>([makeEmptyLine()]);
  const [formError, setFormError] = useState('');

  // Detail modal
  const [detailPr, setDetailPr] = useState<PurchaseRequest | null>(null);

  // Action confirm modal (approve/reject with note)
  const [actionTarget, setActionTarget] = useState<{
    pr: PurchaseRequest;
    decision: 'Disetujui' | 'Ditolak';
  } | null>(null);
  const [actionNote, setActionNote] = useState('');

  // Convert to PO modal
  const [convertPr, setConvertPr] = useState<PurchaseRequest | null>(null);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poSupplierName, setPoSupplierName] = useState('');
  const [poWarehouseId, setPoWarehouseId] = useState('');
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poNote, setPoNote] = useState('');

  // Inline "Tambah ke Inventory" state per line
  const [invDraftLineId, setInvDraftLineId] = useState<string | null>(null);
  const [invDraftCode, setInvDraftCode] = useState('');
  const [invDraftType, setInvDraftType] = useState(inventoryTypes[0] ?? 'Material');
  const [invDraftWarehouseId, setInvDraftWarehouseId] = useState('');
  const [invDraftStock, setInvDraftStock] = useState('0');
  const [invDraftError, setInvDraftError] = useState('');

  const suggestInventoryCode = (existing: ToolMaterialItem[], preferredName?: string): string => {
    const usedCodes = new Set(existing.map((c) => c.code.trim().toUpperCase()));
    const prefixRaw = (preferredName || 'INV')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 3);
    const prefix = prefixRaw.length >= 2 ? prefixRaw : 'INV';
    let seq = existing.length + 1;
    let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
    while (usedCodes.has(candidate)) {
      seq++;
      candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
    }
    return candidate;
  };

  const openInlineAddInventory = (line: DraftLineItem) => {
    setInvDraftLineId(line.id);
    setInvDraftCode(suggestInventoryCode(catalog, line.name));
    setInvDraftType(inventoryTypes[0] ?? 'Material');
    setInvDraftWarehouseId(warehouses[0]?.id ?? '');
    setInvDraftStock('0');
    setInvDraftError('');
  };

  const handleSaveInlineInventory = (line: DraftLineItem) => {
    if (!onAddInventoryItem) return;
    const cleanName = line.name.trim();
    const cleanCode = invDraftCode.trim().toUpperCase();
    if (!cleanName) {
      setInvDraftError('Isi nama perangkat / material terlebih dahulu.');
      return;
    }
    if (!cleanCode) {
      setInvDraftError('Kode barang wajib diisi.');
      return;
    }
    if (catalog.some((c) => c.code.trim().toUpperCase() === cleanCode)) {
      setInvDraftError(`Kode "${cleanCode}" sudah dipakai item lain di Inventory.`);
      return;
    }
    const created = onAddInventoryItem({
      code: cleanCode,
      name: cleanName,
      type: invDraftType || inventoryTypes[0] || 'Material',
      unit: line.unit.trim() || 'unit',
      stock: Math.max(0, Number(invDraftStock) || 0),
      note: line.spec.trim(),
      unitPrice: Math.max(0, Number(line.estimatedUnitPrice) || 0),
      warehouseId: invDraftWarehouseId || undefined,
    });
    if (!created) return;
    setLines((prev) =>
      prev.map((it) =>
        it.id === line.id
          ? {
              ...it,
              catalogItemId: created.id,
            }
          : it,
      ),
    );
    setInvDraftLineId(null);
    setInvDraftError('');
  };

  const openCreateModal = () => {
    const defaultEmp =
      (activeEmployeeId && empMap.has(activeEmployeeId) ? activeEmployeeId : undefined) ||
      activeEmployees[0]?.id ||
      '';
    setRequesterId(defaultEmp);
    setDate(todayISO);
    setNeededDate('');
    setUrgency('Normal');
    setPurpose('');
    setPreferredSupplierId('');
    setLines([makeEmptyLine()]);
    setInvDraftLineId(null);
    setInvDraftError('');
    setFormError('');
    setCreateOpen(true);
  };

  const selectedRequester = requesterId ? empMap.get(requesterId) : undefined;
  const selectedRequesterDivision = selectedRequester
    ? divMap.get(selectedRequester.divisionId)
    : undefined;

  const previewWorkflowResult = useMemo(
    () =>
      resolveEffectiveWorkflow(
        approvalWorkflow,
        selectedRequester?.divisionId,
        hierarchyDivisions,
      ),
    [approvalWorkflow, selectedRequester?.divisionId, hierarchyDivisions],
  );

  const stats = useMemo(() => {
    const waiting = purchaseRequests.filter((p) => p.status === 'Menunggu').length;
    const readyForPo = purchaseRequests.filter(
      (p) => p.status === 'Disetujui' && !p.convertedPoId,
    ).length;
    const activeTotal = purchaseRequests
      .filter((p) => p.status === 'Menunggu' || p.status === 'Disetujui' || p.status === 'Dikonversi PO')
      .reduce((sum, p) => sum + p.totalEstimatedAmount, 0);
    return {
      total: purchaseRequests.length,
      waiting,
      readyForPo,
      activeTotal,
    };
  }, [purchaseRequests]);

  const filteredPRs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseRequests.filter((pr) => {
      if (statusFilter !== 'all' && pr.status !== statusFilter) return false;
      if (divisionFilter !== 'ALL' && pr.divisionId !== divisionFilter) return false;
      if (urgencyFilter !== 'all' && pr.urgency !== urgencyFilter) return false;
      if (!q) return true;
      return (
        pr.prNumber.toLowerCase().includes(q) ||
        pr.requesterName.toLowerCase().includes(q) ||
        pr.divisionName.toLowerCase().includes(q) ||
        pr.purpose.toLowerCase().includes(q) ||
        (pr.convertedPoNumber?.toLowerCase().includes(q) ?? false) ||
        pr.items.some((it) => it.name.toLowerCase().includes(q) || it.spec.toLowerCase().includes(q))
      );
    });
  }, [purchaseRequests, search, statusFilter, divisionFilter, urgencyFilter]);

  const draftTotal = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const q = Math.max(0, Number(l.qty) || 0);
        const p = Math.max(0, Number(l.estimatedUnitPrice) || 0);
        return sum + q * p;
      }, 0),
    [lines],
  );

  const handleSelectCatalogForLine = (lineId: string, catalogItemId: string) => {
    const found = catalog.find((c) => c.id === catalogItemId);
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        if (!found) return { ...l, catalogItemId: '' };
        return {
          ...l,
          catalogItemId: found.id,
          name: found.name,
          spec: found.note || found.type || '',
          unit: found.unit || 'unit',
          estimatedUnitPrice: String(found.unitPrice ?? 0),
        };
      }),
    );
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequester) {
      setFormError('Pilih karyawan pemohon / leader divisi.');
      return;
    }
    if (!purpose.trim()) {
      setFormError('Keperluan / alasan pengajuan wajib diisi.');
      return;
    }
    const validItems: PurchaseRequestItem[] = [];
    for (const line of lines) {
      const name = line.name.trim();
      const qty = Number(line.qty) || 0;
      const estimatedUnitPrice = Math.max(0, Number(line.estimatedUnitPrice) || 0);
      if (!name || qty <= 0) continue;
      validItems.push({
        id: line.id,
        ...(line.catalogItemId ? { catalogItemId: line.catalogItemId } : {}),
        name,
        spec: line.spec.trim(),
        qty,
        unit: line.unit.trim() || 'unit',
        estimatedUnitPrice,
        subtotal: qty * estimatedUnitPrice,
      });
    }
    if (validItems.length === 0) {
      setFormError('Tambahkan minimal 1 perangkat / material dengan nama dan jumlah > 0.');
      return;
    }
    const totalEstimatedAmount = validItems.reduce((sum, it) => sum + it.subtotal, 0);
    const prefSup = preferredSupplierId
      ? suppliers.find((s) => s.id === preferredSupplierId)
      : undefined;

    onAddPurchaseRequest({
      date: date || todayISO,
      neededDate: neededDate || undefined,
      requesterEmployeeId: selectedRequester.id,
      requesterName: selectedRequester.name,
      divisionId: selectedRequester.divisionId,
      divisionName: selectedRequesterDivision?.name ?? '-',
      urgency,
      purpose: purpose.trim(),
      items: validItems,
      totalEstimatedAmount,
      preferredSupplierId: prefSup?.id,
      preferredSupplierName: prefSup?.name,
    });
    setCreateOpen(false);
  };

  const getPrAccess = (pr: PurchaseRequest) => {
    const eff = resolveEffectiveWorkflow(approvalWorkflow, pr.divisionId, hierarchyDivisions);
    const mappedStatus = pr.status === 'Dikonversi PO' ? 'Disetujui' : pr.status;
    const steps = ensureRequestApprovalSteps(pr.approvalSteps, eff.workflow, mappedStatus);
    const activeStep = pr.status === 'Menunggu' ? getActiveApprovalStep(steps) : null;
    if (!canApprove || pr.status !== 'Menunggu') {
      return {
        eff,
        steps,
        activeStep,
        allowed: false,
        isOverride: false,
        reason: undefined as string | undefined,
      };
    }
    const effectiveRoles = roles && roles.length > 0 ? roles : [role];
    if (!eff.workflow.enabled || eff.workflow.levels.length === 0) {
      return {
        eff,
        steps,
        activeStep,
        allowed: effectiveRoles.some((r) => r !== 'Karyawan'),
        isOverride: false,
        reason: undefined as string | undefined,
      };
    }
    const check = canActorApproveStep(activeStep, effectiveRoles, activeEmployeeId);
    return {
      eff,
      steps,
      activeStep,
      allowed: check.allowed,
      isOverride: check.isOverride,
      reason: check.reason,
    };
  };

  const openConvertModal = (pr: PurchaseRequest) => {
    setConvertPr(pr);
    setPoSupplierId(pr.preferredSupplierId ?? '');
    setPoSupplierName(pr.preferredSupplierName ?? '');
    setPoWarehouseId(warehouses[0]?.id ?? '');
    setPoExpectedDate(pr.neededDate ?? '');
    setPoNote(`Dari ${pr.prNumber} · ${pr.divisionName} (${pr.requesterName})`);
  };

  const handleConfirmConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertPr) return;
    const chosenSupplier = poSupplierId ? suppliers.find((s) => s.id === poSupplierId) : undefined;
    const finalSupplierName = chosenSupplier?.name || poSupplierName.trim();
    if (!finalSupplierName) return;

    onConvertToPo(convertPr.id, {
      supplierId: chosenSupplier?.id ?? '',
      supplierName: finalSupplierName,
      warehouseId: poWarehouseId || undefined,
      expectedDate: poExpectedDate || undefined,
      note: poNote.trim() || `Dari ${convertPr.prNumber}`,
    });
    setConvertPr(null);
    if (detailPr?.id === convertPr.id) setDetailPr(null);
  };

  const confirmAction = () => {
    if (!actionTarget) return;
    onUpdateStatus(
      actionTarget.pr.id,
      actionTarget.decision,
      actionNote.trim() || undefined,
    );
    setActionTarget(null);
    setActionNote('');
    setDetailPr(null);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Pengajuan</span>
            <ShoppingCart className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
          <p className="text-[11px] text-slate-400">Semua PR divisi</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Menunggu Approval</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 tabular-nums">{stats.waiting}</p>
          <p className="text-[11px] text-slate-400">Proses berjenjang L1–L3</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Siap Konversi PO</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">{stats.readyForPo}</p>
          <p className="text-[11px] text-slate-400">Disetujui final</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Estimasi</span>
            <Package className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-[#163A6C] tabular-nums">
            {formatRupiah(stats.activeTotal)}
          </p>
          <p className="text-[11px] text-slate-400">PR menunggu &amp; disetujui</p>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative min-w-[200px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No. PR, perangkat, pemohon, divisi..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseRequestStatus)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-[#163A6C]"
          >
            <option value="all">Semua Status</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Dikonversi PO">Dikonversi PO</option>
            <option value="Ditolak">Ditolak</option>
          </select>

          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-[#163A6C]"
          >
            <option value="ALL">Semua Divisi</option>
            {orderedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as 'all' | PurchaseRequestUrgency)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-[#163A6C]"
          >
            <option value="all">Semua Prioritas</option>
            <option value="Normal">Normal</option>
            <option value="Mendesak">Mendesak</option>
            <option value="Darurat">Darurat</option>
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102C54] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Buat Pengajuan (PR)
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">No. PR &amp; Tanggal</th>
                <th className="px-4 py-3">Pemohon &amp; Divisi</th>
                <th className="px-4 py-3">Perangkat / Material</th>
                <th className="px-3 py-3 text-right">Estimasi</th>
                <th className="px-3 py-3">Status &amp; Alur Approval</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPRs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <ShoppingCart className="mx-auto h-9 w-9 text-slate-300" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      Belum ada pengajuan pembelian perangkat
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Klik &ldquo;Buat Pengajuan (PR)&rdquo; untuk mengajukan kebutuhan perangkat/material divisi.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPRs.map((pr) => {
                  const { eff, steps, activeStep, allowed, isOverride } = getPrAccess(pr);
                  const mappedStatus = pr.status === 'Dikonversi PO' ? 'Disetujui' : pr.status;
                  return (
                    <tr key={pr.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono font-bold text-[#163A6C]">{pr.prNumber}</p>
                        <p className="text-[11px] text-slate-500">{formatDisplayDateID(pr.date)}</p>
                        {pr.neededDate && (
                          <p className="text-[10px] text-slate-400">
                            Butuh: {formatDisplayDateID(pr.neededDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{pr.requesterName}</p>
                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {pr.divisionName}
                        </p>
                        <div className="mt-1">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${URGENCY_BADGE[pr.urgency]}`}
                          >
                            {pr.urgency}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[280px]">
                        <p className="font-medium text-slate-800 line-clamp-2">
                          {pr.items
                            .slice(0, 2)
                            .map((it) => `${it.name} (${it.qty} ${it.unit})`)
                            .join(', ')}
                          {pr.items.length > 2 ? ` +${pr.items.length - 2} item lain` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                          {pr.purpose}
                        </p>
                        {pr.preferredSupplierName && (
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            Supplier ref: {pr.preferredSupplierName}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <p className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatRupiah(pr.totalEstimatedAmount)}
                        </p>
                        <p className="text-[10px] text-slate-400">{pr.items.length} item</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[pr.status]} ${
                              pr.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                            }`}
                          >
                            {pr.status === 'Menunggu' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                            )}
                            {pr.status}
                          </span>
                          {pr.convertedPoNumber && (() => {
                            const linkedPo = pr.convertedPoId
                              ? (purchaseOrders ?? []).find((p) => p.id === pr.convertedPoId)
                              : undefined;
                            return (
                              <span className="inline-flex flex-wrap items-center gap-1">
                                <span className="font-mono text-[10px] font-semibold text-[#163A6C]">
                                  → {pr.convertedPoNumber}
                                </span>
                                {linkedPo?.status === 'Diterima' ? (
                                  <span className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Diterima · Stok Masuk
                                  </span>
                                ) : linkedPo ? (
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    PO: {linkedPo.status}
                                  </span>
                                ) : null}
                              </span>
                            );
                          })()}
                        </div>
                        <ApprovalStepsBadge
                          steps={steps}
                          workflow={eff.workflow}
                          status={mappedStatus}
                          rejectionReason={pr.rejectionReason}
                        />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailPr(pr)}
                            title="Lihat detail"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {allowed && pr.status === 'Menunggu' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setActionNote('');
                                  setActionTarget({ pr, decision: 'Disetujui' });
                                }}
                                title={
                                  activeStep
                                    ? isOverride
                                      ? `Setujui (Bypass L${activeStep.level})`
                                      : `Setujui Tahap ${activeStep.level}`
                                    : 'Setujui'
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2 text-[10px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Setuju
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActionNote('');
                                  setActionTarget({ pr, decision: 'Ditolak' });
                                }}
                                title="Tolak"
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                              >
                                <XCircle className="h-3 w-3" />
                                Tolak
                              </button>
                            </>
                          )}

                          {canConvertToPo && pr.status === 'Disetujui' && !pr.convertedPoId && (
                            <button
                              type="button"
                              onClick={() => openConvertModal(pr)}
                              title="Konversi menjadi Purchase Order (PO)"
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#163A6C] px-2.5 text-[10px] font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                            >
                              <ArrowRight className="h-3 w-3" />
                              Jadikan PO
                            </button>
                          )}

                          {canDelete && pr.status !== 'Dikonversi PO' && (
                            <button
                              type="button"
                              onClick={() => onDeletePurchaseRequest(pr.id)}
                              title="Hapus pengajuan"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
      </div>

      {/* Create PR Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Buat Pengajuan Pembelian Perangkat (PR)
                </h3>
                <p className="text-xs text-slate-500">
                  Alur persetujuan berjenjang otomatis mengikuti aturan divisi pemohon.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="overflow-y-auto px-5 py-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pemohon (Leader / PIC Divisi) *
                  </label>
                  <select
                    value={requesterId}
                    onChange={(e) => setRequesterId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  >
                    <option value="">-- Pilih Karyawan --</option>
                    {activeEmployees.map((emp) => {
                      const d = divMap.get(emp.divisionId);
                      return (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} — {d?.name ?? '-'} ({emp.position || 'Staf'})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Divisi Pemohon
                  </label>
                  <div className="flex h-[34px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700">
                    {selectedRequesterDivision?.name ?? '-'}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal Pengajuan
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal Dibutuhkan (opsional)
                  </label>
                  <input
                    type="date"
                    value={neededDate}
                    onChange={(e) => setNeededDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Prioritas / Urgensi
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as PurchaseRequestUrgency)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Mendesak">Mendesak</option>
                    <option value="Darurat">Darurat</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Supplier Referensi (opsional)
                  </label>
                  <select
                    value={preferredSupplierId}
                    onChange={(e) => setPreferredSupplierId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  >
                    <option value="">— Belum ditentukan —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Approval Route Preview */}
              {selectedRequester && (
                <div className="rounded-lg border border-[#163A6C]/15 bg-[#163A6C]/[0.03] px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#163A6C]">
                      <GitBranch className="h-3.5 w-3.5" />
                      Alur Persetujuan ({selectedRequesterDivision?.name ?? 'Default'})
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">
                      {previewWorkflowResult.sourceType === 'direct'
                        ? 'Aturan kustom divisi'
                        : previewWorkflowResult.sourceType === 'inherited'
                          ? `Warisan: ${previewWorkflowResult.sourceDivisionName}`
                          : 'Default Global'}
                    </span>
                  </div>
                  {!previewWorkflowResult.workflow.enabled ||
                  previewWorkflowResult.workflow.levels.length === 0 ? (
                    <p className="mt-1 text-[11px] text-slate-600">
                      Persetujuan langsung 1 tahap (alur berjenjang nonaktif).
                    </p>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {previewWorkflowResult.workflow.levels.map((lvl, idx) => (
                        <React.Fragment key={idx}>
                          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">
                            L{idx + 1}: {lvl.approverEmployeeName || lvl.label} ({lvl.role})
                          </span>
                          {idx < previewWorkflowResult.workflow.levels.length - 1 && (
                            <span className="text-slate-400">→</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Keperluan / Justifikasi Pengajuan *
                </label>
                <textarea
                  rows={2}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Contoh: Penggantian router core POP Selatan yang overload dan penambahan SFP+ cadangan."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
                />
              </div>

              {/* Line items */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-slate-800">
                      Daftar Perangkat / Material
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Pilih langsung dari Inventory atau tambah item baru ke Inventory jika belum tersedia.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canAddInventory && onAddInventoryItem && (
                      <button
                        type="button"
                        onClick={() => {
                          const fresh = makeEmptyLine();
                          setLines((prev) => [...prev, fresh]);
                          openInlineAddInventory(fresh);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Package className="h-3.5 w-3.5" />
                        + Item Baru ke Inventory
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
                      className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/25 bg-[#163A6C]/5 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Baris
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {lines.map((line, idx) => {
                    const linkedItem = line.catalogItemId
                      ? catalog.find((c) => c.id === line.catalogItemId)
                      : undefined;
                    const isAddingInv = invDraftLineId === line.id;
                    const lineSubtotal =
                      Math.max(0, Number(line.qty) || 0) *
                      Math.max(0, Number(line.estimatedUnitPrice) || 0);
                    return (
                      <div
                        key={line.id}
                        className={`rounded-lg border p-3 space-y-2.5 ${
                          linkedItem
                            ? 'border-emerald-200/80 bg-emerald-50/20'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        {/* Row Header: Item # + Inventory Status + Delete */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-700">
                              Item #{idx + 1}
                            </span>
                            {linkedItem ? (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                <Package className="h-3 w-3" />
                                Inventory ({linkedItem.code}) · Stok: {linkedItem.stock}{' '}
                                {linkedItem.unit}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Belum di Inventory
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {!linkedItem && canAddInventory && onAddInventoryItem && !isAddingInv && (
                              <button
                                type="button"
                                onClick={() => openInlineAddInventory(line)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/25 bg-white px-2 py-1 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C]/5 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                Tambah ke Inventory
                              </button>
                            )}
                            {lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isAddingInv) setInvDraftLineId(null);
                                  setLines((prev) => prev.filter((item) => item.id !== line.id));
                                }}
                                className="rounded p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                                title="Hapus baris"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Load from Inventory Dropdown */}
                        <div>
                          <select
                            value={line.catalogItemId}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val && isAddingInv) setInvDraftLineId(null);
                              handleSelectCatalogForLine(line.id, val);
                            }}
                            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#163A6C]"
                          >
                            <option value="">
                              {catalog.length > 0
                                ? '— Load dari Inventory (atau ketik manual di bawah) —'
                                : '— Inventory masih kosong (isi manual atau tambah ke Inventory) —'}
                            </option>
                            {catalog.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.code}) · Stok: {c.stock} {c.unit}
                                {c.unitPrice ? ` · ${formatRupiah(c.unitPrice)}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Item details */}
                        <div className="grid gap-2 sm:grid-cols-12">
                          <input
                            type="text"
                            value={line.name}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((it) =>
                                  it.id === line.id ? { ...it, name: e.target.value } : it,
                                ),
                              )
                            }
                            placeholder="Nama perangkat (mis. MikroTik CCR2004)"
                            className="sm:col-span-5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                          />
                          <input
                            type="text"
                            value={line.spec}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((it) =>
                                  it.id === line.id ? { ...it, spec: e.target.value } : it,
                                ),
                              )
                            }
                            placeholder="Spesifikasi / tipe / catatan"
                            className="sm:col-span-7 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                          />
                          <input
                            type="number"
                            min={1}
                            step="any"
                            value={line.qty}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((it) =>
                                  it.id === line.id ? { ...it, qty: e.target.value } : it,
                                ),
                              )
                            }
                            placeholder="Qty"
                            className="sm:col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums outline-none focus:border-[#163A6C]"
                          />
                          <input
                            type="text"
                            value={line.unit}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((it) =>
                                  it.id === line.id ? { ...it, unit: e.target.value } : it,
                                ),
                              )
                            }
                            placeholder="Satuan"
                            className="sm:col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                          />
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={line.estimatedUnitPrice}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((it) =>
                                  it.id === line.id
                                    ? { ...it, estimatedUnitPrice: e.target.value }
                                    : it,
                                ),
                              )
                            }
                            placeholder="Estimasi harga satuan"
                            className="sm:col-span-4 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums outline-none focus:border-[#163A6C]"
                          />
                          <div className="sm:col-span-4 flex items-center justify-end px-2 font-mono text-xs font-bold text-slate-800 tabular-nums">
                            {formatRupiah(lineSubtotal)}
                          </div>
                        </div>

                        {/* Inline Quick-Add to Inventory Panel */}
                        {isAddingInv && (
                          <div className="rounded-lg border border-[#163A6C]/25 bg-white p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-[#163A6C]">
                                Simpan Item Baru ke Master Inventory
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setInvDraftLineId(null);
                                  setInvDraftError('');
                                }}
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            {invDraftError && (
                              <p className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700">
                                {invDraftError}
                              </p>
                            )}
                            <div className="grid gap-2 sm:grid-cols-4">
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Kode Barang *
                                </label>
                                <input
                                  type="text"
                                  value={invDraftCode}
                                  onChange={(e) => setInvDraftCode(e.target.value)}
                                  placeholder="INV-001"
                                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs uppercase outline-none focus:border-[#163A6C] focus:bg-white"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Jenis / Kategori
                                </label>
                                <select
                                  value={invDraftType}
                                  onChange={(e) => setInvDraftType(e.target.value)}
                                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
                                >
                                  {inventoryTypes.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Gudang
                                </label>
                                <select
                                  value={invDraftWarehouseId}
                                  onChange={(e) => setInvDraftWarehouseId(e.target.value)}
                                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
                                >
                                  <option value="">— Default —</option>
                                  {warehouses.map((w) => (
                                    <option key={w.id} value={w.id}>
                                      {w.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Stok Awal
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={invDraftStock}
                                  onChange={(e) => setInvDraftStock(e.target.value)}
                                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs tabular-nums outline-none focus:border-[#163A6C] focus:bg-white"
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="text-[10px] text-slate-500">
                                Nama, satuan, spesifikasi &amp; estimasi harga diambil dari baris di atas.
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInvDraftLineId(null);
                                    setInvDraftError('');
                                  }}
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineInventory(line)}
                                  className="rounded-md bg-[#163A6C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                                >
                                  Simpan ke Inventory
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-600">
                    Total Estimasi Pembelian
                  </span>
                  <span className="font-mono text-sm font-bold text-[#163A6C] tabular-nums">
                    {formatRupiah(draftTotal)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#163A6C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                >
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail PR Modal */}
      {detailPr && (() => {
        const { eff, steps, activeStep, allowed, isOverride, reason } = getPrAccess(detailPr);
        const mappedStatus = detailPr.status === 'Dikonversi PO' ? 'Disetujui' : detailPr.status;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
            onClick={() => setDetailPr(null)}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-mono text-base font-bold text-[#163A6C]">
                      {detailPr.prNumber}
                    </h3>
                    <span
                      className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[detailPr.status]} ${
                        detailPr.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                      }`}
                    >
                      {detailPr.status === 'Menunggu' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                      )}
                      {detailPr.status}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${URGENCY_BADGE[detailPr.urgency]}`}
                    >
                      {detailPr.urgency}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {detailPr.requesterName} · {detailPr.divisionName} ·{' '}
                    {formatDisplayDateID(detailPr.date)}
                    {detailPr.neededDate ? ` (Butuh: ${formatDisplayDateID(detailPr.neededDate)})` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailPr(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-y-auto px-5 py-4 space-y-4">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">Keperluan:</p>
                  <p className="mt-0.5">{detailPr.purpose}</p>
                  {detailPr.preferredSupplierName && (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Supplier Referensi: <span className="font-medium text-slate-700">{detailPr.preferredSupplierName}</span>
                    </p>
                  )}
                  {detailPr.convertedPoNumber && (() => {
                    const linkedPo = detailPr.convertedPoId
                      ? (purchaseOrders ?? []).find((p) => p.id === detailPr.convertedPoId)
                      : undefined;
                    return (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#163A6C]">
                        <span>
                          Sudah dikonversi ke PO:{' '}
                          <span className="font-mono">{detailPr.convertedPoNumber}</span>
                        </span>
                        {linkedPo?.status === 'Diterima' ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Diterima · Masuk Inventory
                          </span>
                        ) : linkedPo ? (
                          <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Status PO: {linkedPo.status}
                          </span>
                        ) : null}
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold text-slate-800">Daftar Item</h4>
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Perangkat / Material</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Est. Harga</th>
                          <th className="px-3 py-2 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailPr.items.map((it) => (
                          <tr key={it.id}>
                            <td className="px-3 py-2">
                              <p className="font-medium text-slate-900">{it.name}</p>
                              {it.spec && <p className="text-[11px] text-slate-500">{it.spec}</p>}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                              {it.qty} {it.unit}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatRupiah(it.estimatedUnitPrice)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                              {formatRupiah(it.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-50 font-bold">
                        <tr>
                          <td colSpan={3} className="px-3 py-2 text-right text-slate-600">
                            Total Estimasi
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#163A6C] tabular-nums">
                            {formatRupiah(detailPr.totalEstimatedAmount)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {eff.workflow.enabled && steps.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-bold text-slate-800">
                      Riwayat Persetujuan Berjenjang
                    </h4>
                    <ApprovalStepsBadge
                      steps={steps}
                      workflow={eff.workflow}
                      status={mappedStatus}
                      rejectionReason={detailPr.rejectionReason}
                      compact={false}
                    />
                  </div>
                )}

                {detailPr.status === 'Menunggu' && !allowed && reason && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {reason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
                {allowed && detailPr.status === 'Menunggu' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActionNote('');
                        setActionTarget({ pr: detailPr, decision: 'Ditolak' });
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionNote('');
                        setActionTarget({ pr: detailPr, decision: 'Disetujui' });
                      }}
                      className="rounded-lg bg-[#163A6C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                    >
                      {activeStep
                        ? isOverride
                          ? `Setujui (Bypass L${activeStep.level})`
                          : `Setujui Tahap ${activeStep.level}`
                        : 'Setujui'}
                    </button>
                  </>
                )}
                {canConvertToPo && detailPr.status === 'Disetujui' && !detailPr.convertedPoId && (
                  <button
                    type="button"
                    onClick={() => openConvertModal(detailPr)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    Konversi ke PO
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailPr(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Approve / Reject Modal */}
      {actionTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setActionTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              {actionTarget.decision === 'Disetujui'
                ? 'Konfirmasi Persetujuan PR'
                : 'Konfirmasi Penolakan PR'}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              <span className="font-mono font-bold">{actionTarget.pr.prNumber}</span> —{' '}
              {actionTarget.pr.requesterName} ({actionTarget.pr.divisionName})
            </p>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {actionTarget.decision === 'Disetujui'
                  ? 'Catatan (opsional)'
                  : 'Alasan Penolakan (disarankan)'}
              </label>
              <textarea
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Tambahkan catatan persetujuan atau alasan penolakan..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmAction}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                  actionTarget.decision === 'Disetujui'
                    ? 'bg-[#163A6C] hover:bg-[#102C54]'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {actionTarget.decision === 'Disetujui' ? 'Ya, Setujui' : 'Ya, Tolak'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Convert to PO Modal */}
      {convertPr && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setConvertPr(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              Konversi PR ke Purchase Order (PO)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              <span className="font-mono font-bold">{convertPr.prNumber}</span> ·{' '}
              {convertPr.items.length} item · {formatRupiah(convertPr.totalEstimatedAmount)}
            </p>

            <form onSubmit={handleConfirmConvert} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Supplier
                </label>
                <select
                  value={poSupplierId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPoSupplierId(id);
                    const sup = suppliers.find((s) => s.id === id);
                    if (sup) setPoSupplierName(sup.name);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                >
                  <option value="">— Input manual nama supplier —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {!poSupplierId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Supplier *
                  </label>
                  <input
                    type="text"
                    required
                    value={poSupplierName}
                    onChange={(e) => setPoSupplierName(e.target.value)}
                    placeholder="Contoh: PT Distribusi Jaringan Nusantara"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Gudang Tujuan
                </label>
                <select
                  value={poWarehouseId}
                  onChange={(e) => setPoWarehouseId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                >
                  <option value="">— Default —</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Estimasi Tanggal Tiba
                </label>
                <input
                  type="date"
                  value={poExpectedDate}
                  onChange={(e) => setPoExpectedDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#163A6C]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan PO</label>
                <textarea
                  rows={2}
                  value={poNote}
                  onChange={(e) => setPoNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#163A6C] focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertPr(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#163A6C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102C54] cursor-pointer"
                >
                  Buat PO Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
