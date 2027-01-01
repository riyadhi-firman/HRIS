import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  ArchiveX,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Hash,
  Pencil,
  RotateCcw,
  Search,
  TrendingDown,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetDisposalMethod,
  Employee,
  ToolCondition,
  ToolMaterialItem,
} from '../types';
import { isAssetServiceType } from '../utils/inventoryTypes';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import {
  computeAssetDepreciation,
  formatStructuredLocation,
} from '../utils/assetAccounting';

interface ToolAssetsPanelProps {
  items: ToolMaterialItem[];
  employees?: Employee[];
  actorName?: string;
  onUpdateItem: (item: ToolMaterialItem) => void;
  onOpenSerials?: (itemId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const CONDITIONS: ToolCondition[] = ['Baik', 'Perlu Servis', 'Rusak'];
const DISPOSAL_METHODS: AssetDisposalMethod[] = [
  'Dijual',
  'Dihapusbukukan',
  'Rusak Total',
  'Hilang',
  'Hibah',
];

const CONDITION_STYLE: Record<ToolCondition, string> = {
  Baik: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Perlu Servis': 'border-amber-200 bg-amber-50 text-amber-800',
  Rusak: 'border-rose-200 bg-rose-50 text-rose-700',
};

function daysUntil(dateISO?: string): number | null {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = dateISO.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export const ToolAssetsPanel: React.FC<ToolAssetsPanelProps> = ({
  items,
  employees = [],
  actorName = 'Admin',
  onUpdateItem,
  onOpenSerials,
  canEdit = true,
  canExport = true,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'all' | ToolCondition | 'disposed'>('all');
  const [onlyTools, setOnlyTools] = useState(true);

  const [editing, setEditing] = useState<ToolMaterialItem | null>(null);
  const [serialNumber, setSerialNumber] = useState('');
  const [condition, setCondition] = useState<ToolCondition>('Baik');
  const [location, setLocation] = useState('');
  const [rackZone, setRackZone] = useState('');
  const [rackCode, setRackCode] = useState('');
  const [binCode, setBinCode] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState('');
  const [lastCalibrationDate, setLastCalibrationDate] = useState('');
  const [nextServiceDate, setNextServiceDate] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [usefulLifeMonths, setUsefulLifeMonths] = useState('');
  const [residualValue, setResidualValue] = useState('');

  // Disposal modal state
  const [disposing, setDisposing] = useState<ToolMaterialItem | null>(null);
  const [disposalDate, setDisposalDate] = useState(todayISO);
  const [disposalMethod, setDisposalMethod] = useState<AssetDisposalMethod>('Dihapusbukukan');
  const [disposalProceeds, setDisposalProceeds] = useState('0');
  const [disposalReason, setDisposalReason] = useState('');
  const [disposalError, setDisposalError] = useState('');

  const scopedItems = useMemo(
    () => (onlyTools ? items.filter((i) => isAssetServiceType(i.type)) : items),
    [items, onlyTools],
  );

  const stats = useMemo(() => {
    const toolItems = scopedItems;
    const activeItems = toolItems.filter((i) => !i.disposal);
    const disposedCount = toolItems.filter((i) => Boolean(i.disposal)).length;
    const goodCount = activeItems.filter((i) => (i.condition || 'Baik') === 'Baik').length;
    const attentionCount = activeItems.filter(
      (i) => i.condition === 'Perlu Servis' || i.condition === 'Rusak',
    ).length;
    const serviceDueCount = activeItems.filter((i) => {
      const d = daysUntil(i.nextServiceDate);
      return d !== null && d <= 30;
    }).length;

    let totalAcquisition = 0;
    let totalAccumDep = 0;
    let totalBookValue = 0;
    for (const item of activeItems) {
      const dep = computeAssetDepreciation(item, todayISO);
      totalAcquisition += dep.totalAcquisitionCost;
      totalAccumDep += dep.accumulatedDepreciation;
      totalBookValue += dep.bookValue;
    }

    return {
      totalTools: toolItems.length,
      goodCount,
      attentionCount,
      serviceDueCount,
      disposedCount,
      totalAcquisition,
      totalAccumDep,
      totalBookValue,
    };
  }, [scopedItems, todayISO]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedItems
      .filter((item) => {
        if (conditionFilter === 'disposed') {
          if (!item.disposal) return false;
        } else if (conditionFilter !== 'all') {
          if (item.disposal) return false;
          const effectiveCond: ToolCondition = item.condition || 'Baik';
          if (effectiveCond !== conditionFilter) return false;
        }
        if (!q) return true;
        const picName = item.assignedEmployeeId
          ? (employeeMap.get(item.assignedEmployeeId)?.name ?? '')
          : '';
        return [
          item.code,
          item.name,
          item.serialNumber,
          ...(item.serialUnits ?? []).map((u) => u.serialNumber),
          formatStructuredLocation(item),
          picName,
          item.note,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (Boolean(a.disposal) !== Boolean(b.disposal)) return a.disposal ? 1 : -1;
        const da = daysUntil(a.nextServiceDate);
        const db = daysUntil(b.nextServiceDate);
        if (da !== null && db !== null) return da - db;
        if (da !== null) return -1;
        if (db !== null) return 1;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [scopedItems, searchQuery, conditionFilter, employeeMap]);

  const openEdit = (item: ToolMaterialItem) => {
    setEditing(item);
    setSerialNumber(item.serialNumber || '');
    setCondition(item.condition || 'Baik');
    setLocation(item.location || '');
    setRackZone(item.rackZone || '');
    setRackCode(item.rackCode || '');
    setBinCode(item.binCode || '');
    setAssignedEmployeeId(item.assignedEmployeeId || '');
    setLastCalibrationDate(item.lastCalibrationDate || '');
    setNextServiceDate(item.nextServiceDate || '');
    setPurchaseDate(item.purchaseDate || '');
    setPurchasePrice(
      item.purchasePrice !== undefined
        ? String(item.purchasePrice)
        : item.unitPrice !== undefined
          ? String(item.unitPrice)
          : '',
    );
    setUsefulLifeMonths(item.usefulLifeMonths ? String(item.usefulLifeMonths) : '');
    setResidualValue(item.residualValue !== undefined ? String(item.residualValue) : '');
  };

  const editPreviewDep = useMemo(() => {
    if (!editing) return null;
    const candidate: ToolMaterialItem = {
      ...editing,
      purchaseDate: purchaseDate || undefined,
      purchasePrice: purchasePrice !== '' ? Math.max(0, Number(purchasePrice) || 0) : undefined,
      usefulLifeMonths:
        usefulLifeMonths !== '' ? Math.max(0, Math.floor(Number(usefulLifeMonths) || 0)) : undefined,
      residualValue: residualValue !== '' ? Math.max(0, Number(residualValue) || 0) : undefined,
    };
    return computeAssetDepreciation(candidate, todayISO);
  }, [editing, purchaseDate, purchasePrice, usefulLifeMonths, residualValue, todayISO]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    onUpdateItem({
      ...editing,
      serialNumber: serialNumber.trim() || undefined,
      condition,
      location: location.trim() || undefined,
      rackZone: rackZone.trim() || undefined,
      rackCode: rackCode.trim() || undefined,
      binCode: binCode.trim() || undefined,
      assignedEmployeeId: assignedEmployeeId || undefined,
      lastCalibrationDate: lastCalibrationDate || undefined,
      nextServiceDate: nextServiceDate || undefined,
      purchaseDate: purchaseDate || undefined,
      purchasePrice: purchasePrice !== '' ? Math.max(0, Number(purchasePrice) || 0) : undefined,
      usefulLifeMonths:
        usefulLifeMonths !== '' ? Math.max(0, Math.floor(Number(usefulLifeMonths) || 0)) : undefined,
      residualValue: residualValue !== '' ? Math.max(0, Number(residualValue) || 0) : undefined,
    });
    setEditing(null);
  };

  const openDisposalModal = (item: ToolMaterialItem) => {
    setDisposing(item);
    setDisposalDate(todayISO);
    setDisposalMethod('Dihapusbukukan');
    setDisposalProceeds('0');
    setDisposalReason('');
    setDisposalError('');
  };

  const disposingDep = useMemo(
    () => (disposing ? computeAssetDepreciation(disposing, disposalDate || todayISO) : null),
    [disposing, disposalDate, todayISO],
  );

  const handleConfirmDisposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disposing || !disposingDep) return;
    if (!disposalReason.trim()) {
      setDisposalError('Alasan penghapusbukuan / pelepasan aset wajib diisi.');
      return;
    }
    const proceeds = Math.max(0, Number(disposalProceeds) || 0);
    onUpdateItem({
      ...disposing,
      condition: disposalMethod === 'Rusak Total' ? 'Rusak' : disposing.condition,
      disposal: {
        date: disposalDate || todayISO,
        method: disposalMethod,
        proceedsAmount: proceeds,
        bookValueAtDisposal: disposingDep.bookValue,
        reason: disposalReason.trim(),
        disposedBy: actorName,
        recordedAt: new Date().toISOString(),
      },
    });
    setDisposing(null);
  };

  const handleUndoDisposal = (item: ToolMaterialItem) => {
    onUpdateItem({
      ...item,
      disposal: undefined,
    });
  };

  const handleExportExcel = () => {
    const rows = filteredItems.map((item, idx) => {
      const d = daysUntil(item.nextServiceDate);
      const dep = computeAssetDepreciation(item, todayISO);
      const picName = item.assignedEmployeeId
        ? (employeeMap.get(item.assignedEmployeeId)?.name ?? '-')
        : '-';
      const statusServis =
        d === null
          ? 'Belum Dijadwalkan'
          : d < 0
            ? `Terlewat ${Math.abs(d)} hari`
            : d <= 30
              ? `Segera (${d} hari lagi)`
              : `Aman (${d} hari lagi)`;
      return {
        No: idx + 1,
        Kode: item.code || '-',
        'Nama Aset': item.name,
        Tipe: item.type,
        'Serial Number': item.serialNumber || '-',
        Kondisi: item.condition || 'Baik',
        'Status Aset': dep.status,
        'Lokasi / Rak-Bin': formatStructuredLocation(item) || '-',
        'PIC Karyawan': picName,
        'Tanggal Perolehan': item.purchaseDate ? formatDisplayDateID(item.purchaseDate) : '-',
        'Nilai Perolehan (Rp)': dep.totalAcquisitionCost,
        'Umur Ekonomis (Bln)': dep.usefulLifeMonths || '-',
        'Penyusutan/Bln (Rp)': dep.monthlyDepreciation,
        'Akumulasi Penyusutan (Rp)': dep.accumulatedDepreciation,
        'Nilai Buku (Rp)': dep.bookValue,
        'Kalibrasi Terakhir': item.lastCalibrationDate
          ? formatDisplayDateID(item.lastCalibrationDate)
          : '-',
        'Servis Berikutnya': item.nextServiceDate
          ? formatDisplayDateID(item.nextServiceDate)
          : '-',
        'Status Servis': statusServis,
        'Info Disposal': item.disposal
          ? `${item.disposal.method} (${formatDisplayDateID(item.disposal.date)}) - ${item.disposal.reason}`
          : '-',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Aset & Penyusutan');
    XLSX.writeFile(wb, `aset-akuntansi-servis-${todayISO}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Operational KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Aset</span>
            <Wrench className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
            {stats.totalTools}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.goodCount} baik · {stats.disposedCount} dihapusbukukan
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
            <span>Nilai Perolehan</span>
            <Wallet className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#163A6C]">
            {formatRupiah(stats.totalAcquisition)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">Total aset aktif</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-800">
            <span>Akumulasi Penyusutan</span>
            <TrendingDown className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-amber-900">
            {formatRupiah(stats.totalAccumDep)}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700/80">Metode garis lurus</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <span>Nilai Buku Bersih</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-emerald-800">
            {formatRupiah(stats.totalBookValue)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">
            {stats.serviceDueCount > 0
              ? `${stats.serviceDueCount} jatuh tempo servis ≤30 hr`
              : `${stats.attentionCount} perlu servis/rusak`}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, SN, rak/bin, PIC..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={conditionFilter}
            onChange={(e) =>
              setConditionFilter(e.target.value as 'all' | ToolCondition | 'disposed')
            }
            aria-label="Filter kondisi aset"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Kondisi &amp; Status</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                Kondisi: {c}
              </option>
            ))}
            <option value="disposed">Dihapusbukukan / Disposal</option>
          </select>
          <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyTools}
              onChange={(e) => setOnlyTools(e.target.checked)}
              className="accent-[#163A6C]"
            />
            Hanya Alat (Tool)
          </label>
        </div>

        {canExport && (
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Ekspor Excel
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-left text-[11px] font-bold uppercase tracking-wider text-white">
                <th className="border-r border-white/15 px-3 py-3 text-center w-10">No</th>
                <th className="border-r border-white/15 px-3 py-3">Kode / Nama Aset</th>
                <th className="border-r border-white/15 px-3 py-3">Serial Number</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Kondisi</th>
                <th className="border-r border-white/15 px-3 py-3">Lokasi Rak / PIC</th>
                <th className="border-r border-white/15 px-3 py-3 text-right">Perolehan / Nilai Buku</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Jadwal Servis</th>
                <th className="px-3 py-3 text-center w-32">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada aset alat yang sesuai filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => {
                  const effectiveCond: ToolCondition = item.condition || 'Baik';
                  const daysLeft = daysUntil(item.nextServiceDate);
                  const dep = computeAssetDepreciation(item, todayISO);
                  const locText = formatStructuredLocation(item);
                  const pic = item.assignedEmployeeId
                    ? employeeMap.get(item.assignedEmployeeId)
                    : undefined;
                  return (
                    <tr
                      key={item.id}
                      className={`border-t border-slate-200 transition-colors ${
                        item.disposal ? 'bg-slate-50/90 opacity-85' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-semibold ${item.disposal ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                            {item.name}
                          </span>
                          {item.disposal && (
                            <span className="rounded border border-slate-300 bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-700">
                              {item.disposal.method}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                          {item.code && <span className="font-mono">{item.code}</span>}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                            {item.type}
                          </span>
                          {item.purchaseDate && (
                            <span>Beli: {formatDisplayDateID(item.purchaseDate)}</span>
                          )}
                        </div>
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 font-mono text-slate-700">
                        {item.serialUnits && item.serialUnits.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => onOpenSerials?.(item.id)}
                            disabled={!onOpenSerials}
                            className="inline-flex flex-col items-start gap-0.5 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-left text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 disabled:cursor-default cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1">
                              <Hash className="h-3 w-3" />
                              {item.serialUnits.length} SN unit
                            </span>
                            <span className="font-sans text-[9px] font-medium text-slate-600">
                              {item.serialUnits.filter((u) => u.status === 'Tersedia').length} siap ·{' '}
                              {item.serialUnits.filter((u) => u.status === 'Dipinjam').length} pinjam ·{' '}
                              {item.serialUnits.filter((u) => u.status === 'Servis' || u.status === 'Rusak').length} servis/rusak
                            </span>
                          </button>
                        ) : (
                          <div className="flex flex-col items-start gap-0.5">
                            <span>
                              {item.serialNumber || <span className="text-slate-400 italic">Belum diisi</span>}
                            </span>
                            {onOpenSerials && (
                              <button
                                type="button"
                                onClick={() => onOpenSerials(item.id)}
                                className="inline-flex items-center gap-0.5 font-sans text-[10px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                              >
                                <Hash className="h-2.5 w-2.5" />
                                Kelola SN 1/1
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${CONDITION_STYLE[effectiveCond]}`}
                        >
                          {effectiveCond}
                        </span>
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-700">
                        <div>{locText || <span className="text-slate-400">—</span>}</div>
                        {pic && (
                          <div className="mt-0.5 text-[10px] font-semibold text-[#163A6C]">
                            PIC: {pic.name}
                          </div>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-right">
                        <div className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatRupiah(dep.bookValue)}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                          Perolehan: {formatRupiah(dep.totalAcquisitionCost)}
                        </div>
                        {dep.hasAccountingData ? (
                          <div className="mt-1 flex flex-col items-end gap-0.5">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${
                                  dep.depreciatedPercent >= 100
                                    ? 'bg-rose-500'
                                    : dep.depreciatedPercent >= 70
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.min(100, dep.depreciatedPercent)}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500">
                              Susut {dep.depreciatedPercent}% · {dep.elapsedMonths}/{dep.usefulLifeMonths} bln
                            </span>
                            {item.disposal && dep.disposalGainLoss !== undefined && (
                              <span
                                className={`text-[9px] font-bold ${
                                  dep.disposalGainLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                {dep.disposalGainLoss >= 0 ? 'Laba' : 'Rugi'} pelepasan:{' '}
                                {formatRupiah(Math.abs(dep.disposalGainLoss))}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] italic text-slate-400">
                            Umur ekonomis belum diatur
                          </span>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                        {item.nextServiceDate ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-mono font-semibold text-slate-800">
                              {formatDisplayDateID(item.nextServiceDate)}
                            </span>
                            {daysLeft !== null && (
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                  daysLeft < 0
                                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                                    : daysLeft <= 30
                                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {daysLeft < 0
                                  ? `Terlewat ${Math.abs(daysLeft)} hr`
                                  : daysLeft === 0
                                    ? 'Hari ini'
                                    : `${daysLeft} hr lagi`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum dijadwalkan</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {canEdit ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              title="Ubah aset & penyusutan"
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Ubah
                            </button>
                            {item.disposal ? (
                              <button
                                type="button"
                                onClick={() => handleUndoDisposal(item)}
                                title="Batalkan hapus buku"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openDisposalModal(item)}
                                title="Hapus buku / disposal aset"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                              >
                                <ArchiveX className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Lihat</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Asset & Accounting Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Kelola Aset, Penyusutan &amp; Jadwal Servis</h3>
                <p className="text-[11px] text-blue-100">{editing.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 p-5 text-xs max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Serial Number</label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="SN-OTDR-2025-001"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kondisi Alat</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ToolCondition)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 focus:border-[#163A6C] focus:outline-none"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Structured Rack / Bin */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                  Lokasi Terstruktur (Zona / Rak / Bin) &amp; PIC
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Zona / Area</label>
                    <input
                      type="text"
                      value={rackZone}
                      onChange={(e) => setRackZone(e.target.value)}
                      placeholder="Zona A / Lt.1"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Kode Rak</label>
                    <input
                      type="text"
                      value={rackCode}
                      onChange={(e) => setRackCode(e.target.value)}
                      placeholder="RAK-02"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Kode Bin</label>
                    <input
                      type="text"
                      value={binCode}
                      onChange={(e) => setBinCode(e.target.value)}
                      placeholder="BIN-B3"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Catatan Lokasi</label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Mobil NOC 01 / Gudang"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">PIC Karyawan</label>
                    <select
                      value={assignedEmployeeId}
                      onChange={(e) => setAssignedEmployeeId(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                    >
                      <option value="">-- Tanpa PIC tetap --</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Fixed Asset Accounting & Depreciation */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                  Akuntansi Aset Tetap &amp; Penyusutan (Garis Lurus)
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Tanggal Perolehan</label>
                    <input
                      type="date"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Harga Perolehan / Unit (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      placeholder="Mis. 12500000"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Umur Ekonomis (Bulan)</label>
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={usefulLifeMonths}
                      onChange={(e) => setUsefulLifeMonths(e.target.value)}
                      placeholder="Mis. 36, 48, 60"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Nilai Sisa / Residu / Unit (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={residualValue}
                      onChange={(e) => setResidualValue(e.target.value)}
                      placeholder="0"
                      className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                </div>
                {editPreviewDep && editPreviewDep.hasAccountingData && (
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-blue-200 bg-white p-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block">Beban / Bulan</span>
                      <span className="font-mono font-bold text-slate-800">
                        {formatRupiah(editPreviewDep.monthlyDepreciation)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Akum. Susut ({editPreviewDep.elapsedMonths} bln)</span>
                      <span className="font-mono font-bold text-amber-700">
                        {formatRupiah(editPreviewDep.accumulatedDepreciation)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Nilai Buku</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {formatRupiah(editPreviewDep.bookValue)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kalibrasi Terakhir</label>
                  <input
                    type="date"
                    value={lastCalibrationDate}
                    onChange={(e) => setLastCalibrationDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jadwal Servis Berikutnya</label>
                  <input
                    type="date"
                    value={nextServiceDate}
                    onChange={(e) => setNextServiceDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disposal / Hapus Buku Modal */}
      {disposing && disposingDep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-rose-700 px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <ArchiveX className="h-4 w-4" />
                  Hapus Buku / Disposal Aset
                </h3>
                <p className="text-[11px] text-rose-100">{disposing.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setDisposing(null)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmDisposal} className="space-y-3 p-5 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500 block text-[10px]">Nilai Perolehan</span>
                  <span className="font-mono font-bold text-slate-800">
                    {formatRupiah(disposingDep.totalAcquisitionCost)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Nilai Buku Saat Ini</span>
                  <span className="font-mono font-bold text-[#163A6C]">
                    {formatRupiah(disposingDep.bookValue)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal Disposal</label>
                  <input
                    type="date"
                    value={disposalDate}
                    onChange={(e) => setDisposalDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Metode Pelepasan</label>
                  <select
                    value={disposalMethod}
                    onChange={(e) => setDisposalMethod(e.target.value as AssetDisposalMethod)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-rose-600 focus:outline-none"
                  >
                    {DISPOSAL_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nilai Jual / Pemulihan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={disposalProceeds}
                  onChange={(e) => setDisposalProceeds(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-rose-600 focus:outline-none"
                />
                {(() => {
                  const diff = (Number(disposalProceeds) || 0) - disposingDep.bookValue;
                  return (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        diff >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      Estimasi {diff >= 0 ? 'Laba' : 'Rugi'} Pelepasan:{' '}
                      {formatRupiah(Math.abs(diff))}
                    </p>
                  );
                })()}
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Alasan / Berita Acara *</label>
                <textarea
                  rows={2}
                  value={disposalReason}
                  onChange={(e) => setDisposalReason(e.target.value)}
                  placeholder="Mis. Unit rusak permanen akibat petir, tidak ekonomis diperbaiki"
                  className="w-full rounded-lg border border-slate-300 p-2.5 focus:border-rose-600 focus:outline-none"
                />
              </div>
              {disposalError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
                  {disposalError}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setDisposing(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-rose-700 px-4 font-bold text-white hover:bg-rose-800 cursor-pointer"
                >
                  Konfirmasi Hapus Buku
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
