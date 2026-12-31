import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Hash,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  CustomerItem,
  Division,
  Employee,
  PmBastRecord,
  PmCheckResult,
  PmChecklistEntry,
  PmChecklistTemplate,
  PmCounterpartySignerType,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { isSafeImageDataUrl } from '../utils/attendance';
import { SignatureCanvas } from './SignatureCanvas';

interface PmBastViewProps {
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  customersCatalog: CustomerItem[];
  workTasks: WorkTask[];
  catalog?: ToolMaterialItem[];
  templates: PmChecklistTemplate[];
  records: PmBastRecord[];
  onAddTemplate: (tpl: Omit<PmChecklistTemplate, 'id'>) => void;
  onUpdateTemplate: (tpl: PmChecklistTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onAddRecord: (rec: Omit<PmBastRecord, 'id' | 'docNumber' | 'createdAt'>) => void;
  onUpdateRecord: (rec: PmBastRecord) => void;
  onDeleteRecord: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
  prefillTask?: WorkTask | null;
  onClearPrefillTask?: () => void;
}

const CHECK_RESULTS: PmCheckResult[] = ['Baik', 'Perlu Perhatian', 'Tidak Ada'];

const RESULT_STYLE: Record<PmCheckResult, string> = {
  Baik: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Perlu Perhatian': 'border-amber-200 bg-amber-50 text-amber-800',
  'Tidak Ada': 'border-slate-200 bg-slate-100 text-slate-600',
};

export const PmBastView: React.FC<PmBastViewProps> = ({
  company,
  divisions,
  employees,
  customersCatalog,
  workTasks,
  catalog = [],
  templates,
  records,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
  prefillTask = null,
  onClearPrefillTask,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [tab, setTab] = useState<'records' | 'templates'>('records');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Draft' | 'Selesai'>('all');

  // Record modal state
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<PmBastRecord | null>(null);
  const [recDate, setRecDate] = useState(todayISO);
  const [recTemplateId, setRecTemplateId] = useState('');
  const [recAssetType, setRecAssetType] = useState('POP / Node');
  const [recDeviceSerials, setRecDeviceSerials] = useState('');
  const [recTaskId, setRecTaskId] = useState('');
  const [recCustomerName, setRecCustomerName] = useState('');
  const [recCustomerPic, setRecCustomerPic] = useState('');
  const [recLocation, setRecLocation] = useState('');
  const [recDivisionId, setRecDivisionId] = useState('');
  const [recTechIds, setRecTechIds] = useState<string[]>([]);
  const [recSummary, setRecSummary] = useState('');
  const [recStatus, setRecStatus] = useState<'Draft' | 'Selesai'>('Draft');
  const [recChecklist, setRecChecklist] = useState<PmChecklistEntry[]>([]);
  const [recTechSig, setRecTechSig] = useState<string | undefined>(undefined);
  const [recCustSig, setRecCustSig] = useState<string | undefined>(undefined);
  const [recCustSignerType, setRecCustSignerType] =
    useState<PmCounterpartySignerType>('customer');
  const [recCustSignerEmpId, setRecCustSignerEmpId] = useState('');

  // Print preview modal
  const [previewRec, setPreviewRec] = useState<PmBastRecord | null>(null);

  // Template modal state
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<PmChecklistTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplAssetType, setTplAssetType] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplItemsText, setTplItemsText] = useState('');

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const divisionMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const divisionHeadIds = useMemo(() => {
    const s = new Set<string>();
    divisions.forEach((d) => {
      if (d.headEmployeeId) s.add(d.headEmployeeId);
    });
    return s;
  }, [divisions]);

  const leaderOptions = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Aktif');
    const selectedDivHeadId = divisionMap.get(recDivisionId)?.headEmployeeId || '';
    const isLeaderRole = (emp: Employee) =>
      emp.id === selectedDivHeadId ||
      divisionHeadIds.has(emp.id) ||
      emp.appRole === 'Supervisor' ||
      emp.appRole === 'Admin' ||
      /leader|lead|supervisor|spv|kepala|head|manager|manajer|koordinator|koor/i.test(
        emp.position || '',
      );
    const sortBySelectedDiv = (a: Employee, b: Employee) => {
      const aHead = a.id === selectedDivHeadId ? 0 : 1;
      const bHead = b.id === selectedDivHeadId ? 0 : 1;
      if (aHead !== bHead) return aHead - bHead;
      const aSameDiv = a.divisionId === recDivisionId ? 0 : 1;
      const bSameDiv = b.divisionId === recDivisionId ? 0 : 1;
      if (aSameDiv !== bSameDiv) return aSameDiv - bSameDiv;
      return a.name.localeCompare(b.name);
    };
    const priority = active.filter(isLeaderRole).sort(sortBySelectedDiv);
    const others = active.filter((e) => !isLeaderRole(e)).sort(sortBySelectedDiv);
    return { priority, others };
  }, [employees, divisionMap, divisionHeadIds, recDivisionId]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return [
          r.docNumber,
          r.templateName,
          r.assetType,
          ...(r.deviceSerials ?? []),
          r.customerName,
          r.customerPic,
          r.location,
          r.summary,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [records, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const doneCount = records.filter((r) => r.status === 'Selesai').length;
    const draftCount = records.filter((r) => r.status === 'Draft').length;
    const signedCount = records.filter(
      (r) => Boolean(r.techSignatureDataUrl) && Boolean(r.customerSignatureDataUrl),
    ).length;
    return { total: records.length, doneCount, draftCount, signedCount };
  }, [records]);

  const applyTemplateToChecklist = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setRecTemplateId(tpl.id);
    setRecAssetType(tpl.assetType);
    setRecChecklist(
      tpl.items.map((label, idx) => ({
        id: `chk-${Date.now()}-${idx}`,
        label,
        result: 'Baik',
        note: '',
      })),
    );
  };

  const openCreateRecord = () => {
    setEditingRec(null);
    setRecDate(todayISO);
    setRecDeviceSerials('');
    setRecTaskId('');
    setRecCustomerName('');
    setRecCustomerPic('');
    setRecLocation('');
    setRecDivisionId(divisions[0]?.id || '');
    setRecTechIds([]);
    setRecSummary('');
    setRecStatus('Draft');
    setRecTechSig(undefined);
    setRecCustSig(undefined);
    setRecCustSignerType('customer');
    setRecCustSignerEmpId('');
    if (templates[0]) {
      setRecTemplateId(templates[0].id);
      setRecAssetType(templates[0].assetType);
      setRecChecklist(
        templates[0].items.map((label, idx) => ({
          id: `chk-${Date.now()}-${idx}`,
          label,
          result: 'Baik',
          note: '',
        })),
      );
    } else {
      setRecTemplateId('');
      setRecAssetType('POP / Node');
      setRecChecklist([]);
    }
    setRecModalOpen(true);
  };

  const openEditRecord = (rec: PmBastRecord) => {
    setEditingRec(rec);
    setRecDate(rec.date);
    setRecTemplateId(rec.templateId || '');
    setRecAssetType(rec.assetType);
    setRecDeviceSerials((rec.deviceSerials ?? []).join(', '));
    setRecTaskId(rec.taskId || '');
    setRecCustomerName(rec.customerName);
    setRecCustomerPic(rec.customerPic);
    setRecLocation(rec.location);
    setRecDivisionId(rec.divisionId);
    setRecTechIds(rec.technicianIds);
    setRecSummary(rec.summary);
    setRecStatus(rec.status);
    setRecChecklist(rec.checklist.map((c) => ({ ...c })));
    setRecTechSig(rec.techSignatureDataUrl);
    setRecCustSig(rec.customerSignatureDataUrl);
    setRecCustSignerType(rec.counterpartySignerType || 'customer');
    setRecCustSignerEmpId(rec.counterpartySignerEmployeeId || '');
    setRecModalOpen(true);
  };

  const handleLinkTask = (taskId: string) => {
    setRecTaskId(taskId);
    const task = workTasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.customerName) setRecCustomerName(task.customerName);
    if (task.customerPic) setRecCustomerPic(task.customerPic);
    if (task.customerAddress) setRecLocation(task.customerAddress);
    if (task.divisionId) setRecDivisionId(task.divisionId);
    if (task.assigneeIds?.length) setRecTechIds([...task.assigneeIds]);
  };

  useEffect(() => {
    if (!prefillTask) return;
    setTab('records');
    openCreateRecord();
    setRecTaskId(prefillTask.id);
    if (prefillTask.date) setRecDate(prefillTask.date);
    if (prefillTask.customerName) setRecCustomerName(prefillTask.customerName);
    if (prefillTask.customerPic) setRecCustomerPic(prefillTask.customerPic);
    if (prefillTask.customerAddress) setRecLocation(prefillTask.customerAddress);
    if (prefillTask.divisionId) setRecDivisionId(prefillTask.divisionId);
    if (prefillTask.assigneeIds?.length) setRecTechIds([...prefillTask.assigneeIds]);
    if (prefillTask.usedSerialNumbers?.length) {
      setRecDeviceSerials(prefillTask.usedSerialNumbers.join(', '));
    }
    setRecSummary(
      `Tindak lanjut pekerjaan: ${prefillTask.title}${prefillTask.description ? ` — ${prefillTask.description}` : ''}`,
    );
    onClearPrefillTask?.();
  }, [prefillTask]);

  const handlePickCustomer = (name: string) => {
    setRecCustomerName(name);
    const cust = customersCatalog.find((c) => c.name === name);
    if (!cust) return;
    if (cust.pic && !recCustomerPic) setRecCustomerPic(cust.pic);
    if (cust.address && !recLocation) setRecLocation(cust.address);
  };

  const handleToggleTech = (empId: string) => {
    setRecTechIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const tplName =
      templates.find((t) => t.id === recTemplateId)?.name ||
      editingRec?.templateName ||
      `PM ${recAssetType || 'Umum'}`;
    const signedAt =
      recTechSig || recCustSig
        ? editingRec?.signedAt || new Date().toISOString()
        : undefined;

    const chosenLeader =
      recCustSignerType === 'leader' && recCustSignerEmpId
        ? employeeMap.get(recCustSignerEmpId)
        : undefined;

    const parsedSerials = Array.from(
      new Set(
        recDeviceSerials
          .split(/[\r\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );

    const payload = {
      date: recDate,
      templateId: recTemplateId || undefined,
      templateName: tplName,
      assetType: recAssetType.trim() || 'Umum',
      deviceSerials: parsedSerials.length > 0 ? parsedSerials : undefined,
      taskId: recTaskId || undefined,
      customerName: recCustomerName.trim(),
      customerPic: recCustomerPic.trim(),
      location: recLocation.trim(),
      divisionId: recDivisionId,
      technicianIds: recTechIds,
      summary: recSummary.trim(),
      checklist: recChecklist,
      status: recStatus,
      techSignatureDataUrl: recTechSig,
      customerSignatureDataUrl: recCustSig,
      counterpartySignerType: recCustSignerType,
      counterpartySignerEmployeeId:
        recCustSignerType === 'leader' ? recCustSignerEmpId || undefined : undefined,
      counterpartySignerName:
        recCustSignerType === 'leader' ? chosenLeader?.name : undefined,
      counterpartySignerTitle:
        recCustSignerType === 'leader' ? chosenLeader?.position : undefined,
      signedAt,
    };

    if (editingRec) {
      onUpdateRecord({ ...editingRec, ...payload });
    } else {
      onAddRecord(payload);
    }
    setRecModalOpen(false);
  };

  const openCreateTemplate = () => {
    setEditingTpl(null);
    setTplName('');
    setTplAssetType('');
    setTplDesc('');
    setTplItemsText('');
    setTplModalOpen(true);
  };

  const openEditTemplate = (tpl: PmChecklistTemplate) => {
    setEditingTpl(tpl);
    setTplName(tpl.name);
    setTplAssetType(tpl.assetType);
    setTplDesc(tpl.description);
    setTplItemsText(tpl.items.join('\n'));
    setTplModalOpen(true);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const items = tplItemsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!tplName.trim() || items.length === 0) return;
    if (editingTpl) {
      onUpdateTemplate({
        ...editingTpl,
        name: tplName.trim(),
        assetType: tplAssetType.trim() || 'Umum',
        description: tplDesc.trim(),
        items,
      });
    } else {
      onAddTemplate({
        name: tplName.trim(),
        assetType: tplAssetType.trim() || 'Umum',
        description: tplDesc.trim(),
        items,
      });
    }
    setTplModalOpen(false);
  };

  const handleExportExcel = () => {
    const rows = filteredRecords.map((r, idx) => ({
      No: idx + 1,
      'No. BAST': r.docNumber,
      Tanggal: formatDisplayDateID(r.date),
      Template: r.templateName,
      'Jenis Aset': r.assetType,
      Pelanggan: r.customerName || '-',
      'PIC Pelanggan': r.customerPic || '-',
      'Penandatangan Pihak Kedua':
        r.counterpartySignerType === 'leader'
          ? `Leader / Supervisi Divisi (${r.counterpartySignerName || employeeMap.get(r.counterpartySignerEmployeeId || '')?.name || '-'})`
          : `Pelanggan / PIC (${r.customerPic || '-'})`,
      Lokasi: r.location || '-',
      Teknisi: r.technicianIds.map((id) => employeeMap.get(id)?.name || id).join(', ') || '-',
      'Item Baik': r.checklist.filter((c) => c.result === 'Baik').length,
      'Perlu Perhatian': r.checklist.filter((c) => c.result === 'Perlu Perhatian').length,
      Status: r.status,
      'TTD Lengkap':
        r.techSignatureDataUrl && r.customerSignatureDataUrl ? 'Ya' : 'Belum',
      Ringkasan: r.summary || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'PM & BAST');
    XLSX.writeFile(wb, `pm-bast-${todayISO}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Mode Switch */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('records')}
            className={`h-8 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'records'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Daftar BAST &amp; PM ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('templates')}
            className={`h-8 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'templates'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Template Checklist ({templates.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'records' && canExport && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Ekspor Excel
            </button>
          )}
          {tab === 'records' && canCreate && (
            <button
              type="button"
              onClick={openCreateRecord}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat PM / BAST
            </button>
          )}
          {tab === 'templates' && canCreate && (
            <button
              type="button"
              onClick={openCreateTemplate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Template
            </button>
          )}
        </div>
      </div>

      {tab === 'records' ? (
        <>
          {/* KPI Strip */}
          <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total BAST / PM
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Selesai
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-800 tabular-nums">
                {stats.doneCount}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Draft Berjalan
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-amber-800 tabular-nums">
                {stats.draftCount}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                TTD Lengkap
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#163A6C] tabular-nums">
                {stats.signedCount}
              </p>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari no. BAST, pelanggan, aset..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Draft' | 'Selesai')}
              aria-label="Filter status BAST"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="Draft">Draft</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>

          {/* Table */}
          <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#163A6C] text-left text-[11px] font-bold uppercase tracking-wider text-white">
                    <th className="border-r border-white/15 px-3 py-3">No. BAST &amp; Tanggal</th>
                    <th className="border-r border-white/15 px-3 py-3">Template / Jenis Aset</th>
                    <th className="border-r border-white/15 px-3 py-3">Pelanggan / Lokasi</th>
                    <th className="border-r border-white/15 px-3 py-3 text-center">Checklist</th>
                    <th className="border-r border-white/15 px-3 py-3 text-center">Tanda Tangan</th>
                    <th className="border-r border-white/15 px-3 py-3 text-center">Status</th>
                    <th className="px-3 py-3 text-center w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        Belum ada dokumen PM / BAST Digital. Klik &ldquo;Buat PM / BAST&rdquo; untuk memulai.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const okCount = rec.checklist.filter((c) => c.result === 'Baik').length;
                      const warnCount = rec.checklist.filter(
                        (c) => c.result === 'Perlu Perhatian',
                      ).length;
                      const hasBothSig =
                        Boolean(rec.techSignatureDataUrl) && Boolean(rec.customerSignatureDataUrl);
                      return (
                        <tr
                          key={rec.id}
                          className="border-t border-slate-200 hover:bg-slate-50/80"
                        >
                          <td className="border-r border-slate-100 px-3 py-2.5">
                            <p className="font-mono font-bold text-[#163A6C]">{rec.docNumber}</p>
                            <p className="text-[11px] text-slate-500">
                              {formatDisplayDateID(rec.date)}
                            </p>
                          </td>
                          <td className="border-r border-slate-100 px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{rec.templateName}</p>
                            <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {rec.assetType}
                            </span>
                            {rec.deviceSerials && rec.deviceSerials.length > 0 && (
                              <p
                                className="mt-0.5 font-mono text-[10px] font-semibold text-[#163A6C] truncate max-w-[200px]"
                                title={rec.deviceSerials.join(', ')}
                              >
                                SN: {rec.deviceSerials.slice(0, 2).join(', ')}
                                {rec.deviceSerials.length > 2 ? ` +${rec.deviceSerials.length - 2}` : ''}
                              </p>
                            )}
                          </td>
                          <td className="border-r border-slate-100 px-3 py-2.5">
                            <p className="font-medium text-slate-800">
                              {rec.customerName || 'Internal / POP'}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                              {rec.location || rec.customerPic || '—'}
                            </p>
                          </td>
                          <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                            <span className="font-mono font-semibold text-emerald-700">
                              {okCount}/{rec.checklist.length} Baik
                            </span>
                            {warnCount > 0 && (
                              <p className="text-[10px] font-bold text-amber-700">
                                {warnCount} perhatian
                              </p>
                            )}
                          </td>
                          <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                                hasBothSig
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {hasBothSig ? 'Lengkap (2/2)' : rec.techSignatureDataUrl || rec.customerSignatureDataUrl ? 'Sebagian (1/2)' : 'Belum'}
                            </span>
                          </td>
                          <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                                rec.status === 'Selesai'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPreviewRec(rec)}
                                title="Lihat & Cetak BAST"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditRecord(rec)}
                                  title="Ubah"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteRecord(rec.id)}
                                  title="Hapus"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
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
        </>
      ) : (
        /* Templates Grid */
        <div className="no-print grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#163A6C] border border-blue-200">
                      {tpl.assetType}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">{tpl.name}</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditTemplate(tpl)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {tpl.description && (
                  <p className="mt-1 text-xs text-slate-500">{tpl.description}</p>
                )}
                <ul className="mt-3 space-y-1 text-xs text-slate-700">
                  {tpl.items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => {
                    openCreateRecord();
                    applyTemplateToChecklist(tpl.id);
                  }}
                  className="mt-4 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#163A6C]/25 bg-blue-50 text-xs font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Gunakan Template Ini
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit PM & BAST Modal */}
      {recModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">
                  {editingRec ? `Edit ${editingRec.docNumber}` : 'Buat Dokumen PM & BAST Digital'}
                </h3>
                <p className="text-[11px] text-blue-100">
                  Isi checklist pemeriksaan dan lengkapi tanda tangan digital
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecModalOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveRecord}
              className="flex-1 overflow-y-auto space-y-4 p-5 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    required
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Template Checklist</label>
                  <select
                    value={recTemplateId}
                    onChange={(e) => applyTemplateToChecklist(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Kustom / Manual --</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status</label>
                  <select
                    value={recStatus}
                    onChange={(e) => setRecStatus(e.target.value as 'Draft' | 'Selesai')}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tautkan dari Jadwal Pekerjaan (Opsional)
                  </label>
                  <select
                    value={recTaskId}
                    onChange={(e) => handleLinkTask(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Tanpa tautan SPK --</option>
                    {workTasks.slice(0, 60).map((t) => (
                      <option key={t.id} value={t.id}>
                        {formatDisplayDateID(t.date)} — {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jenis Aset</label>
                  <input
                    type="text"
                    value={recAssetType}
                    onChange={(e) => setRecAssetType(e.target.value)}
                    placeholder="POP / Node, ODP, Router, AC Server"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 inline-flex items-center gap-1 font-bold text-slate-700">
                  <Hash className="h-3.5 w-3.5 text-[#163A6C]" />
                  Serial Number Perangkat (1/1, pisahkan koma — opsional)
                </label>
                <input
                  type="text"
                  list="pm-catalog-sn-list"
                  value={recDeviceSerials}
                  onChange={(e) => setRecDeviceSerials(e.target.value)}
                  placeholder="Contoh: HWTC1234ABCD, MIK-202612-0001"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                />
                {catalog.length > 0 && (
                  <datalist id="pm-catalog-sn-list">
                    {catalog.flatMap((it) =>
                      (it.serialUnits ?? []).map((u) => (
                        <option key={u.id} value={u.serialNumber}>
                          {it.name} ({u.status})
                        </option>
                      )),
                    )}
                  </datalist>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Pelanggan / Site</label>
                  <input
                    type="text"
                    list="pm-customer-list"
                    value={recCustomerName}
                    onChange={(e) => handlePickCustomer(e.target.value)}
                    placeholder="Nama pelanggan / POP"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="pm-customer-list">
                    {customersCatalog.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">PIC Pelanggan</label>
                  <input
                    type="text"
                    value={recCustomerPic}
                    onChange={(e) => setRecCustomerPic(e.target.value)}
                    placeholder="Nama perwakilan"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Divisi</label>
                  <select
                    value={recDivisionId}
                    onChange={(e) => setRecDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Pilih Divisi --</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Lokasi / Alamat</label>
                <input
                  type="text"
                  value={recLocation}
                  onChange={(e) => setRecLocation(e.target.value)}
                  placeholder="Alamat lengkap site / koordinat"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Teknisi Pelaksana</label>
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2 max-h-24 overflow-y-auto">
                  {employees
                    .filter((e) => e.status === 'Aktif')
                    .map((emp) => {
                      const active = recTechIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => handleToggleTech(emp.id)}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                            active
                              ? 'border-[#163A6C] bg-[#163A6C] text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {emp.name}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Checklist Items */}
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-900">
                    Checklist Pemeriksaan ({recChecklist.length} item)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRecChecklist((prev) => [
                        ...prev,
                        {
                          id: `chk-${Date.now()}`,
                          label: 'Item pemeriksaan tambahan',
                          result: 'Baik',
                          note: '',
                        },
                      ])
                    }
                    className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Tambah Baris
                  </button>
                </div>
                {recChecklist.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Pilih template checklist atau tambah baris manual.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recChecklist.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-[1fr_130px_1fr_auto]"
                      >
                        <input
                          type="text"
                          value={entry.label}
                          onChange={(e) =>
                            setRecChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, label: e.target.value } : c,
                              ),
                            )
                          }
                          className="h-8 rounded border border-slate-200 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                        />
                        <select
                          value={entry.result}
                          onChange={(e) =>
                            setRecChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx
                                  ? { ...c, result: e.target.value as PmCheckResult }
                                  : c,
                              ),
                            )
                          }
                          className="h-8 rounded border border-slate-200 bg-white px-2 text-xs font-semibold focus:border-[#163A6C] focus:outline-none"
                        >
                          {CHECK_RESULTS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={entry.note}
                          onChange={(e) =>
                            setRecChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, note: e.target.value } : c,
                              ),
                            )
                          }
                          placeholder="Catatan / nilai ukur..."
                          className="h-8 rounded border border-slate-200 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Ringkasan / Rekomendasi Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={recSummary}
                  onChange={(e) => setRecSummary(e.target.value)}
                  placeholder="Hasil pemeriksaan akhir atau tindakan perbaikan yang disarankan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              {/* Digital Signatures */}
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                <div className="flex flex-col justify-end">
                  <SignatureCanvas
                    label="Tanda Tangan Teknisi"
                    initialDataUrl={recTechSig}
                    onChange={setRecTechSig}
                  />
                </div>
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-slate-700">
                        Penandatangan Pihak Kedua
                      </span>
                      <select
                        value={recCustSignerType}
                        onChange={(e) => {
                          const next = e.target.value as PmCounterpartySignerType;
                          setRecCustSignerType(next);
                          if (next === 'leader' && !recCustSignerEmpId) {
                            const headId = divisionMap.get(recDivisionId)?.headEmployeeId;
                            if (headId && employeeMap.get(headId)?.status === 'Aktif') {
                              setRecCustSignerEmpId(headId);
                            }
                          }
                        }}
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
                      >
                        <option value="customer">Pelanggan / PIC</option>
                        <option value="leader">Leader / Supervisi Divisi</option>
                      </select>
                    </label>
                    {recCustSignerType === 'leader' && (
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold text-slate-700">
                          Pilih Leader / Supervisi
                        </span>
                        <select
                          value={recCustSignerEmpId}
                          onChange={(e) => setRecCustSignerEmpId(e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
                        >
                          <option value="">-- Pilih Leader / Supervisi Divisi --</option>
                          {leaderOptions.priority.length > 0 && (
                            <optgroup label="Kepala Divisi / Leader / Supervisor">
                              {leaderOptions.priority.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name}
                                  {emp.position ? ` — ${emp.position}` : ''}
                                  {divisionMap.get(emp.divisionId)?.name
                                    ? ` (${divisionMap.get(emp.divisionId)?.name})`
                                    : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {leaderOptions.others.length > 0 && (
                            <optgroup label="Karyawan Aktif Lainnya">
                              {leaderOptions.others.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name}
                                  {emp.position ? ` — ${emp.position}` : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </label>
                    )}
                  </div>
                  <SignatureCanvas
                    label={
                      recCustSignerType === 'leader'
                        ? 'Tanda Tangan Leader / Supervisi Divisi'
                        : 'Tanda Tangan Pelanggan / PIC'
                    }
                    initialDataUrl={recCustSig}
                    onChange={setRecCustSig}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setRecModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  Simpan BAST
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Template Modal */}
      {tplModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editingTpl ? 'Ubah Template Checklist' : 'Tambah Template Checklist'}
              </h3>
              <button
                type="button"
                onClick={() => setTplModalOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="space-y-3 p-5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nama Template</label>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Mis. Preventive Maintenance Tower Wireless"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Jenis Aset</label>
                <input
                  type="text"
                  required
                  value={tplAssetType}
                  onChange={(e) => setTplAssetType(e.target.value)}
                  placeholder="Mis. POP / Node, ODP / FO, Radio"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Daftar Item Checklist (satu item per baris)
                </label>
                <textarea
                  rows={6}
                  required
                  value={tplItemsText}
                  onChange={(e) => setTplItemsText(e.target.value)}
                  placeholder="Cek kelistrikan PLN & UPS&#10;Cek suhu ruang perangkat&#10;Bersihkan filter udara"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  Simpan Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Berita Acara Modal */}
      {previewRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print:static print:bg-white print:p-0">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl print:max-h-none print:max-w-none print:border-0 print:shadow-none">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <span className="text-sm font-bold">Pratinjau &amp; Cetak {previewRec.docNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewRec(null)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 text-xs text-slate-900 space-y-5">
              <div className="flex items-start justify-between border-b-2 border-[#163A6C] pb-4">
                <div>
                  <h2 className="text-lg font-extrabold uppercase tracking-tight text-[#163A6C]">
                    Berita Acara Preventive Maintenance
                  </h2>
                  <p className="text-xs font-semibold text-slate-700">{company.name}</p>
                  {company.address && (
                    <p className="text-[11px] text-slate-500">{company.address}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-extrabold text-slate-900">
                    {previewRec.docNumber}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Tanggal: {formatDisplayDateID(previewRec.date)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">Pelanggan / Site</p>
                  <p className="font-bold text-slate-900">
                    {previewRec.customerName || 'Internal / POP'}
                  </p>
                  <p className="text-slate-600">PIC: {previewRec.customerPic || '—'}</p>
                  <p className="text-slate-600">Lokasi: {previewRec.location || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">Detail Pekerjaan</p>
                  <p className="font-bold text-slate-900">{previewRec.templateName}</p>
                  <p className="text-slate-600">
                    Aset: {previewRec.assetType} · Divisi:{' '}
                    {divisionMap.get(previewRec.divisionId)?.name || '—'}
                  </p>
                  {previewRec.deviceSerials && previewRec.deviceSerials.length > 0 && (
                    <p className="font-mono text-[11px] font-semibold text-[#163A6C]">
                      SN Perangkat: {previewRec.deviceSerials.join(', ')}
                    </p>
                  )}
                  <p className="text-slate-600">
                    Teknisi:{' '}
                    {previewRec.technicianIds
                      .map((id) => employeeMap.get(id)?.name || id)
                      .join(', ') || '—'}
                  </p>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="border border-slate-300 px-2.5 py-2 w-10 text-center">No</th>
                    <th className="border border-slate-300 px-2.5 py-2">Item Pemeriksaan</th>
                    <th className="border border-slate-300 px-2.5 py-2 w-32 text-center">Hasil</th>
                    <th className="border border-slate-300 px-2.5 py-2">Catatan / Nilai Ukur</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRec.checklist.map((item, i) => (
                    <tr key={item.id}>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono">
                        {i + 1}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{item.label}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${RESULT_STYLE[item.result]}`}
                        >
                          {item.result}
                        </span>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-slate-700">
                        {item.note || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {previewRec.summary && (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    Ringkasan &amp; Rekomendasi
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-800">{previewRec.summary}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-4 text-center">
                <div>
                  <p className="font-bold text-slate-700">Teknisi Pelaksana</p>
                  <div className="my-2 flex h-24 items-center justify-center rounded border border-slate-200 bg-white">
                    {isSafeImageDataUrl(previewRec.techSignatureDataUrl) ? (
                      <img
                        src={previewRec.techSignatureDataUrl}
                        alt="Tanda tangan teknisi"
                        className="max-h-20 object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400">Belum ditandatangani</span>
                    )}
                  </div>
                  <p className="border-t border-slate-400 pt-1 font-semibold">
                    {previewRec.technicianIds
                      .map((id) => employeeMap.get(id)?.name)
                      .filter(Boolean)[0] || '( ........................ )'}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-700">
                    {previewRec.counterpartySignerType === 'leader'
                      ? 'Leader / Supervisi Divisi'
                      : 'PIC / Perwakilan Pelanggan'}
                  </p>
                  <div className="my-2 flex h-24 items-center justify-center rounded border border-slate-200 bg-white">
                    {isSafeImageDataUrl(previewRec.customerSignatureDataUrl) ? (
                      <img
                        src={previewRec.customerSignatureDataUrl}
                        alt={
                          previewRec.counterpartySignerType === 'leader'
                            ? 'Tanda tangan leader / supervisi divisi'
                            : 'Tanda tangan pelanggan'
                        }
                        className="max-h-20 object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400">Belum ditandatangani</span>
                    )}
                  </div>
                  {(() => {
                    if (previewRec.counterpartySignerType === 'leader') {
                      const leaderEmp = previewRec.counterpartySignerEmployeeId
                        ? employeeMap.get(previewRec.counterpartySignerEmployeeId)
                        : undefined;
                      const leaderName =
                        previewRec.counterpartySignerName || leaderEmp?.name || '';
                      const leaderTitle =
                        previewRec.counterpartySignerTitle || leaderEmp?.position || '';
                      return (
                        <div className="border-t border-slate-400 pt-1">
                          <p className="font-semibold">
                            {leaderName || '( ........................ )'}
                          </p>
                          {leaderTitle && (
                            <p className="text-[10px] text-slate-500">{leaderTitle}</p>
                          )}
                        </div>
                      );
                    }
                    return (
                      <p className="border-t border-slate-400 pt-1 font-semibold">
                        {previewRec.customerPic || '( ........................ )'}
                      </p>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
