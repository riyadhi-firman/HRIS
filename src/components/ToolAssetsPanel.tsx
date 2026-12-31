import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Hash,
  Pencil,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { ToolCondition, ToolMaterialItem } from '../types';
import { isAssetServiceType } from '../utils/inventoryTypes';
import { formatDateISO, formatDisplayDateID } from '../utils/date';

interface ToolAssetsPanelProps {
  items: ToolMaterialItem[];
  onUpdateItem: (item: ToolMaterialItem) => void;
  onOpenSerials?: (itemId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const CONDITIONS: ToolCondition[] = ['Baik', 'Perlu Servis', 'Rusak'];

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
  onUpdateItem,
  onOpenSerials,
  canEdit = true,
  canExport = true,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'all' | ToolCondition>('all');
  const [onlyTools, setOnlyTools] = useState(true);

  const [editing, setEditing] = useState<ToolMaterialItem | null>(null);
  const [serialNumber, setSerialNumber] = useState('');
  const [condition, setCondition] = useState<ToolCondition>('Baik');
  const [location, setLocation] = useState('');
  const [lastCalibrationDate, setLastCalibrationDate] = useState('');
  const [nextServiceDate, setNextServiceDate] = useState('');

  const scopedItems = useMemo(
    () => (onlyTools ? items.filter((i) => isAssetServiceType(i.type)) : items),
    [items, onlyTools],
  );

  const stats = useMemo(() => {
    const toolItems = items.filter((i) => isAssetServiceType(i.type));
    const goodCount = toolItems.filter((i) => (i.condition || 'Baik') === 'Baik').length;
    const attentionCount = toolItems.filter(
      (i) => i.condition === 'Perlu Servis' || i.condition === 'Rusak',
    ).length;
    const serviceDueCount = toolItems.filter((i) => {
      const d = daysUntil(i.nextServiceDate);
      return d !== null && d <= 30;
    }).length;
    return {
      totalTools: toolItems.length,
      goodCount,
      attentionCount,
      serviceDueCount,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedItems
      .filter((item) => {
        const effectiveCond: ToolCondition = item.condition || 'Baik';
        if (conditionFilter !== 'all' && effectiveCond !== conditionFilter) return false;
        if (!q) return true;
        return [
          item.code,
          item.name,
          item.serialNumber,
          ...(item.serialUnits ?? []).map((u) => u.serialNumber),
          item.location,
          item.note,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const da = daysUntil(a.nextServiceDate);
        const db = daysUntil(b.nextServiceDate);
        if (da !== null && db !== null) return da - db;
        if (da !== null) return -1;
        if (db !== null) return 1;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [scopedItems, searchQuery, conditionFilter]);

  const openEdit = (item: ToolMaterialItem) => {
    setEditing(item);
    setSerialNumber(item.serialNumber || '');
    setCondition(item.condition || 'Baik');
    setLocation(item.location || '');
    setLastCalibrationDate(item.lastCalibrationDate || '');
    setNextServiceDate(item.nextServiceDate || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    onUpdateItem({
      ...editing,
      serialNumber: serialNumber.trim() || undefined,
      condition,
      location: location.trim() || undefined,
      lastCalibrationDate: lastCalibrationDate || undefined,
      nextServiceDate: nextServiceDate || undefined,
    });
    setEditing(null);
  };

  const handleExportExcel = () => {
    const rows = filteredItems.map((item, idx) => {
      const d = daysUntil(item.nextServiceDate);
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
        'Nama Alat': item.name,
        Tipe: item.type,
        'Serial Number': item.serialNumber || '-',
        Kondisi: item.condition || 'Baik',
        'Lokasi / PIC': item.location || '-',
        'Kalibrasi Terakhir': item.lastCalibrationDate
          ? formatDisplayDateID(item.lastCalibrationDate)
          : '-',
        'Servis Berikutnya': item.nextServiceDate
          ? formatDisplayDateID(item.nextServiceDate)
          : '-',
        'Status Servis': statusServis,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Aset & Servis');
    XLSX.writeFile(wb, `aset-servis-alat-${todayISO}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Alat</span>
            <Wrench className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
            {stats.totalTools}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Item bertipe Tool</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <span>Kondisi Baik</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-800">
            {stats.goodCount}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">Siap digunakan lapangan</p>
        </div>

        <div
          className={`rounded-xl border p-4 shadow-xs ${
            stats.attentionCount > 0
              ? 'border-rose-200 bg-rose-50/50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-rose-700">
            <span>Perlu Servis / Rusak</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-rose-800">
            {stats.attentionCount}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700/80">Butuh pengecekan fisik</p>
        </div>

        <div
          className={`rounded-xl border p-4 shadow-xs ${
            stats.serviceDueCount > 0
              ? 'border-amber-200 bg-amber-50/50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-700">
            <span>Servis &le; 30 Hari</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-amber-800">
            {stats.serviceDueCount}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700/80">Mendekati atau jatuh tempo</p>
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
              placeholder="Cari nama, serial number, lokasi..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value as 'all' | ToolCondition)}
            aria-label="Filter kondisi alat"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Kondisi</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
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
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-left text-[11px] font-bold uppercase tracking-wider text-white">
                <th className="border-r border-white/15 px-3 py-3 text-center w-10">No</th>
                <th className="border-r border-white/15 px-3 py-3">Kode / Nama Aset</th>
                <th className="border-r border-white/15 px-3 py-3">Serial Number</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Kondisi</th>
                <th className="border-r border-white/15 px-3 py-3">Lokasi / PIC</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Kalibrasi Terakhir</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Jadwal Servis</th>
                <th className="px-3 py-3 text-center w-24">Aksi</th>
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
                  return (
                    <tr
                      key={item.id}
                      className="border-t border-slate-200 transition-colors hover:bg-slate-50/80"
                    >
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500">
                          {item.code && <span className="font-mono">{item.code}</span>}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                            {item.type}
                          </span>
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
                              {item.serialUnits.length} SN unit (1/1)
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
                        {item.location || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-mono text-slate-700">
                        {item.lastCalibrationDate
                          ? formatDisplayDateID(item.lastCalibrationDate)
                          : '—'}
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
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            Ubah
                          </button>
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

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Kelola Aset &amp; Jadwal Servis</h3>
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
            <form onSubmit={handleSave} className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Serial Number</label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Contoh: SN-OTDR-2025-001"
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
              <div>
                <label className="mb-1 block font-bold text-slate-700">Lokasi / PIC Penyimpanan</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Contoh: Gudang Pusat / Mobil NOC 01"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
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
    </div>
  );
};
