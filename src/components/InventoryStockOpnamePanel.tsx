import React, { useMemo, useState } from 'react';
import { Check, ClipboardCheck, FileSpreadsheet, Hash, History, Printer, QrCode, RotateCcw, Search } from 'lucide-react';
import { StockOpnameEntry, StockOpnameRecord, ToolMaterialItem, Warehouse } from '../types';
import { formatDisplayDateID } from '../utils/date';
import { exportStockOpnameToExcel } from '../utils/masterExcel';
import { formatRupiah } from '../utils/payroll';
import { exportStockOpnamePdf } from '../utils/pdfExport';
import { BarcodeQrScannerModal } from './BarcodeQrScannerModal';

interface InventoryStockOpnamePanelProps {
  companyName?: string;
  items: ToolMaterialItem[];
  warehouses: Warehouse[];
  stockOpnames: StockOpnameRecord[];
  onSubmitOpname: (payload: Omit<StockOpnameRecord, 'id' | 'opnameNumber' | 'createdAt'>) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

function todayISO(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export const InventoryStockOpnamePanel: React.FC<InventoryStockOpnamePanelProps> = ({
  companyName = '',
  items,
  warehouses,
  stockOpnames,
  onSubmitOpname,
  canEdit = true,
  canExport = true,
}) => {
  const [date, setDate] = useState(todayISO());
  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [conductedBy, setConductedBy] = useState('');
  const [opnameNote, setOpnameNote] = useState('');
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedSnItemId, setExpandedSnItemId] = useState<string | null>(null);
  const [snChecks, setSnChecks] = useState<Record<string, Record<string, boolean>>>({});
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastScannedMsg, setLastScannedMsg] = useState('');

  const scopedItems = useMemo(() => {
    if (warehouseFilter === 'all') return items;
    return items.filter((it) => it.warehouseId === warehouseFilter);
  }, [items, warehouseFilter]);

  const previewEntries: StockOpnameEntry[] = useMemo(() => {
    return scopedItems.map((it) => {
      const raw = counts[it.id];
      const physicalStock =
        raw !== undefined && raw !== '' ? Math.max(0, Number(raw) || 0) : it.stock;
      const diff = Math.round((physicalStock - it.stock) * 100) / 100;
      const unitList = it.serialUnits ?? [];
      let verifiedSerials: string[] | undefined;
      let missingSerials: string[] | undefined;
      const itemSnMap = snChecks[it.id];
      if (unitList.length > 0 && itemSnMap) {
        verifiedSerials = unitList
          .filter((u) => itemSnMap[u.serialNumber])
          .map((u) => u.serialNumber);
        missingSerials = unitList
          .filter((u) => !itemSnMap[u.serialNumber])
          .map((u) => u.serialNumber);
      }
      return {
        itemId: it.id,
        itemCode: it.code,
        itemName: it.name,
        unit: it.unit,
        systemStock: it.stock,
        physicalStock,
        diff,
        unitPrice: Number(it.unitPrice) || 0,
        note: notes[it.id] ?? '',
        verifiedSerials,
        missingSerials,
      };
    });
  }, [scopedItems, counts, notes, snChecks]);

  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return previewEntries.filter((entry) => {
      if (onlyDiff && entry.diff === 0) return false;
      if (!q) return true;
      const meta = scopedItems.find((i) => i.id === entry.itemId);
      return (
        entry.itemName.toLowerCase().includes(q) ||
        entry.itemCode.toLowerCase().includes(q) ||
        (meta?.barcode ?? '').toLowerCase().includes(q) ||
        (meta?.serialNumber ?? '').toLowerCase().includes(q) ||
        (meta?.serialUnits ?? []).some((u) => u.serialNumber.toLowerCase().includes(q))
      );
    });
  }, [previewEntries, onlyDiff, search, scopedItems]);

  const diffEntries = useMemo(
    () => previewEntries.filter((e) => e.diff !== 0),
    [previewEntries],
  );
  const totalDiffValue = useMemo(
    () => diffEntries.reduce((sum, e) => sum + e.diff * e.unitPrice, 0),
    [diffEntries],
  );

  const handleResetCounts = () => {
    setCounts({});
    setNotes({});
    setSnChecks({});
    setExpandedSnItemId(null);
    setOnlyDiff(false);
    setLastScannedMsg('');
  };

  const handleOpnameScan = (rawCode: string): { ok: boolean; message: string } => {
    const q = rawCode.trim().toLowerCase();
    if (!q) return { ok: false, message: 'Kode kosong.' };

    // 1. Check exact serial unit match first
    for (const item of scopedItems) {
      const snUnit = (item.serialUnits ?? []).find(
        (u) => u.serialNumber.trim().toLowerCase() === q,
      );
      if (snUnit) {
        const currentMap = snChecks[item.id] ?? {};
        const nextMap = { ...currentMap, [snUnit.serialNumber]: true };
        setSnChecks((prev) => ({ ...prev, [item.id]: nextMap }));
        const checkedTotal = (item.serialUnits ?? []).filter(
          (u) => nextMap[u.serialNumber],
        ).length;
        setCounts((prev) => ({ ...prev, [item.id]: String(checkedTotal) }));
        setExpandedSnItemId(item.id);
        setSearch(item.code || item.name);
        const msg = `SN ${snUnit.serialNumber} terverifikasi (${item.name}: ${checkedTotal}/${item.serialUnits?.length ?? 0}).`;
        setLastScannedMsg(msg);
        return { ok: true, message: msg };
      }
    }

    // 2. Match barcode, code, serialNumber, or name
    const hit = scopedItems.find(
      (it) =>
        (it.barcode ?? '').trim().toLowerCase() === q ||
        it.code.trim().toLowerCase() === q ||
        (it.serialNumber ?? '').trim().toLowerCase() === q ||
        it.name.trim().toLowerCase() === q,
    );
    if (!hit) {
      return { ok: false, message: `Item dengan kode "${rawCode}" tidak ditemukan di gudang ini.` };
    }
    const prevRaw = counts[hit.id];
    const nextCount = prevRaw !== undefined && prevRaw !== '' ? (Number(prevRaw) || 0) + 1 : 1;
    setCounts((prev) => ({ ...prev, [hit.id]: String(nextCount) }));
    setSearch(hit.code || hit.name);
    const msg = `${hit.name}: stok fisik dihitung ${nextCount} ${hit.unit} (sistem: ${hit.stock}).`;
    setLastScannedMsg(msg);
    return { ok: true, message: msg };
  };

  const handleApply = () => {
    if (scopedItems.length === 0) return;
    const whName =
      warehouseFilter === 'all'
        ? 'Semua Gudang'
        : (warehouses.find((w) => w.id === warehouseFilter)?.name ?? 'Gudang');
    onSubmitOpname({
      date,
      warehouseId: warehouseFilter === 'all' ? undefined : warehouseFilter,
      warehouseName: whName,
      conductedBy: conductedBy.trim() || 'Admin / Petugas',
      entries: previewEntries,
      totalDiffItems: diffEntries.length,
      totalDiffValue,
      note: opnameNote.trim(),
    });
    setCounts({});
    setNotes({});
    setSnChecks({});
    setExpandedSnItemId(null);
    setOpnameNote('');
    setOnlyDiff(false);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#163A6C]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sesi Stock Opname Fisik</h3>
              <p className="text-[11px] text-slate-500">
                Masukkan hasil hitung fisik atau cari barcode/SN. Selisih otomatis dihitung dan diterapkan ke stok sistem + Kartu Stok.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={handleResetCounts}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Set Semua = Sistem
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                disabled={scopedItems.length === 0}
                onClick={handleApply}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Simpan &amp; Terapkan ({diffEntries.length} selisih)
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Tanggal Opname</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Lokasi Gudang</label>
            <select value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none">
              <option value="all">Semua Gudang</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} - {w.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Petugas Pemeriksa</label>
            <input value={conductedBy} onChange={(e) => setConductedBy(e.target.value)} placeholder="Nama petugas" className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Catatan Sesi</label>
            <input value={opnameNote} onChange={(e) => setOpnameNote(e.target.value)} placeholder="Mis. Opname akhir bulan" className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Item diperiksa: <strong>{scopedItems.length}</strong></span>
            <span>Item berselisih: <strong className={diffEntries.length > 0 ? 'text-amber-700' : 'text-emerald-700'}>{diffEntries.length}</strong></span>
            <span>Nilai selisih: <strong className={totalDiffValue < 0 ? 'text-red-700' : 'text-emerald-700'}>{formatRupiah(totalDiffValue)}</strong></span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px]">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari / scan barcode, SN..."
                className="h-8 w-full rounded-md border border-slate-200 bg-white pl-7 pr-2 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2.5 text-xs font-bold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" />
                Scan
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDiff}
                onChange={(e) => setOnlyDiff(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#163A6C]"
              />
              Hanya selisih
            </label>
          </div>
        </div>
        {lastScannedMsg && (
          <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
            Scan terakhir: {lastScannedMsg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse border border-slate-200 text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <th className="border border-slate-200 px-3 py-2">Kode</th>
                <th className="border border-slate-200 px-3 py-2">Nama Item</th>
                <th className="border border-slate-200 px-3 py-2 text-center">Stok Sistem</th>
                <th className="w-32 border border-slate-200 px-3 py-2 text-center">Stok Fisik</th>
                <th className="w-24 border border-slate-200 px-3 py-2 text-center">Selisih</th>
                <th className="border border-slate-200 px-3 py-2 text-right">Nilai Selisih</th>
                <th className="border border-slate-200 px-3 py-2">Catatan Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {onlyDiff
                      ? 'Tidak ada item yang berselisih.'
                      : 'Tidak ada item pada gudang atau pencarian yang dipilih.'}
                  </td>
                </tr>
              ) : (
                visibleEntries.map((entry) => {
                  const meta = scopedItems.find((i) => i.id === entry.itemId);
                  const serialUnits = meta?.serialUnits ?? [];
                  const isSnOpen = expandedSnItemId === entry.itemId;
                  const checkedMap = snChecks[entry.itemId] ?? {};
                  const checkedCount = serialUnits.filter((u) => checkedMap[u.serialNumber]).length;
                  const hasCheckedState = !!snChecks[entry.itemId];

                  return (
                    <React.Fragment key={entry.itemId}>
                      <tr className={entry.diff !== 0 ? 'bg-amber-50/40' : 'hover:bg-slate-50'}>
                        <td className="border border-slate-200 px-3 py-2 font-mono text-[11px] text-slate-600">
                          {entry.itemCode || '-'}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-900">
                          <div>
                            {entry.itemName} <span className="font-normal text-slate-400">({entry.unit})</span>
                          </div>
                          {serialUnits.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!snChecks[entry.itemId]) {
                                  const init: Record<string, boolean> = {};
                                  for (const u of serialUnits) {
                                    init[u.serialNumber] = u.status === 'Tersedia';
                                  }
                                  setSnChecks((prev) => ({ ...prev, [entry.itemId]: init }));
                                }
                                setExpandedSnItemId(isSnOpen ? null : entry.itemId);
                              }}
                              className="mt-1 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                            >
                              <Hash className="h-2.5 w-2.5" />
                              {hasCheckedState
                                ? `Verifikasi SN: ${checkedCount}/${serialUnits.length}`
                                : `Cek ${serialUnits.length} SN (1/1)`}
                            </button>
                          )}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center font-mono">
                          {entry.systemStock}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            value={counts[entry.itemId] ?? String(entry.systemStock)}
                            onChange={(e) =>
                              setCounts((prev) => ({ ...prev, [entry.itemId]: e.target.value }))
                            }
                            className="h-8 w-24 rounded-md border border-slate-300 bg-white px-2 text-center font-mono font-bold text-slate-900 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                          />
                        </td>
                        <td
                          className={`border border-slate-200 px-3 py-2 text-center font-mono font-bold ${
                            entry.diff < 0
                              ? 'text-red-700'
                              : entry.diff > 0
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                          }`}
                        >
                          {entry.diff > 0 ? `+${entry.diff}` : entry.diff}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-right font-mono text-[11px]">
                          {entry.diff !== 0 ? formatRupiah(entry.diff * entry.unitPrice) : '-'}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={notes[entry.itemId] ?? ''}
                            onChange={(e) =>
                              setNotes((prev) => ({ ...prev, [entry.itemId]: e.target.value }))
                            }
                            placeholder="Alasan selisih (opsional)"
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] focus:border-[#163A6C] focus:outline-none"
                          />
                        </td>
                      </tr>
                      {isSnOpen && serialUnits.length > 0 && (
                        <tr className="bg-blue-50/30">
                          <td colSpan={7} className="border border-slate-200 px-4 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px]">
                              <span className="font-bold text-[#163A6C]">
                                Checklist Fisik Serial Number — {entry.itemName} ({checkedCount}/{serialUnits.length} hadir)
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCounts((prev) => ({
                                      ...prev,
                                      [entry.itemId]: String(checkedCount),
                                    }))
                                  }
                                  className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  Set Stok Fisik = {checkedCount}
                                </button>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {serialUnits.map((u) => {
                                const isChecked = !!checkedMap[u.serialNumber];
                                return (
                                  <label
                                    key={u.id}
                                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[10px] font-semibold cursor-pointer ${
                                      isChecked
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                        : 'border-rose-200 bg-rose-50/70 text-rose-700'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={!canEdit}
                                      checked={isChecked}
                                      onChange={(e) =>
                                        setSnChecks((prev) => ({
                                          ...prev,
                                          [entry.itemId]: {
                                            ...(prev[entry.itemId] ?? {}),
                                            [u.serialNumber]: e.target.checked,
                                          },
                                        }))
                                      }
                                      className="h-3 w-3 accent-emerald-600"
                                    />
                                    <span>{u.serialNumber}</span>
                                    <span className="font-sans text-[9px] opacity-75">({u.status})</span>
                                  </label>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[#163A6C]" />
          <h3 className="text-sm font-bold text-slate-900">
            Riwayat Stock Opname ({stockOpnames.length})
          </h3>
        </div>
        {stockOpnames.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Belum ada riwayat stock opname yang disimpan.
          </p>
        ) : (
          <div className="space-y-2">
            {stockOpnames.map((rec) => {
              const isOpen = expandedId === rec.id;
              return (
                <div key={rec.id} className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : rec.id)}
                      className="flex flex-1 flex-wrap items-center justify-between gap-2 text-left hover:opacity-80 cursor-pointer"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#163A6C]">{rec.opnameNumber}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="font-semibold text-slate-800">{rec.warehouseName}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="text-slate-600">{formatDisplayDateID(rec.date)}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="text-slate-500">Oleh: {rec.conductedBy}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <span className="font-semibold text-amber-800">{rec.totalDiffItems} selisih</span>
                        <span className={rec.totalDiffValue < 0 ? 'font-bold text-red-700' : 'font-bold text-emerald-700'}>
                          {formatRupiah(rec.totalDiffValue)}
                        </span>
                      </div>
                    </button>
                    {canExport && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportStockOpnameToExcel(rec)}
                          title="Export Excel"
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <FileSpreadsheet className="h-3 w-3 text-emerald-700" />
                          Excel
                        </button>
                        <button
                          type="button"
                          onClick={() => exportStockOpnamePdf({ companyName, record: rec })}
                          title="Download PDF Berita Acara"
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Printer className="h-3 w-3" />
                          PDF
                        </button>
                      </div>
                    )}
                  </div>
                  {isOpen && (
                    <div className="overflow-x-auto border-t border-slate-200 p-3">
                      {rec.note && <p className="mb-2 text-[11px] italic text-slate-600">{rec.note}</p>}
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-2 py-1">Item</th>
                            <th className="px-2 py-1 text-center">Sistem</th>
                            <th className="px-2 py-1 text-center">Fisik</th>
                            <th className="px-2 py-1 text-center">Selisih</th>
                            <th className="px-2 py-1 text-right">Nilai Selisih</th>
                            <th className="px-2 py-1">Catatan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rec.entries.map((e, i) => (
                            <tr key={`${e.itemId}-${i}`}>
                              <td className="px-2 py-1 font-medium">{e.itemName}</td>
                              <td className="px-2 py-1 text-center font-mono">{e.systemStock}</td>
                              <td className="px-2 py-1 text-center font-mono">{e.physicalStock}</td>
                              <td className={`px-2 py-1 text-center font-mono font-bold ${e.diff < 0 ? 'text-red-700' : e.diff > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                {e.diff > 0 ? `+${e.diff}` : e.diff}
                              </td>
                              <td className="px-2 py-1 text-right font-mono">
                                {e.diff !== 0 ? formatRupiah(e.diff * e.unitPrice) : '-'}
                              </td>
                              <td className="px-2 py-1 text-slate-600">
                                <div>{e.note || '-'}</div>
                                {(e.verifiedSerials?.length || e.missingSerials?.length) ? (
                                  <div className="mt-0.5 flex flex-wrap gap-1.5 font-mono text-[9px]">
                                    {e.verifiedSerials && e.verifiedSerials.length > 0 && (
                                      <span className="text-emerald-700" title={e.verifiedSerials.join(', ')}>
                                        SN Hadir: {e.verifiedSerials.length}
                                      </span>
                                    )}
                                    {e.missingSerials && e.missingSerials.length > 0 && (
                                      <span className="font-bold text-rose-700" title={e.missingSerials.join(', ')}>
                                        SN Tidak Ada: {e.missingSerials.join(', ')}
                                      </span>
                                    )}
                                  </div>
                                ) : null}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <BarcodeQrScannerModal
        open={scannerOpen}
        title="Scan Stock Opname"
        subtitle="Scan label barang untuk menghitung (+1 per scan) atau scan Serial Number untuk verifikasi 1/1."
        onClose={() => setScannerOpen(false)}
        onScan={handleOpnameScan}
      />
    </div>
  );
};
