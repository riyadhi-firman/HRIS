import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as XLSX from 'xlsx';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
  Wallet,
} from 'lucide-react';
import { PurchaseOrder, StockMovement, TaskToolRequest, ToolMaterialItem } from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import {
  buildItemCostLayers,
  computeEndingInventoryValue,
  consumeFromCostPool,
  CostLayer,
  getMovingAverageUnitCost,
  VALUATION_METHOD_LABELS,
  ValuationMethod,
} from '../utils/inventoryValuation';

interface InventoryCostReportPanelProps {
  requests: TaskToolRequest[];
  catalog: ToolMaterialItem[];
  purchaseOrders?: PurchaseOrder[];
  stockMovements?: StockMovement[];
  canExport?: boolean;
}

interface CostLineDetail {
  requestId: string;
  requestNumber: string;
  date: string;
  taskTitle: string;
  itemCode: string;
  itemName: string;
  returnType: 'kembali' | 'habis_pakai';
  unit: string;
  qtyIssued: number;
  qtyReturned: number;
  qtyNetUsed: number;
  unitPrice: number;
  subtotal: number;
  hasPrice: boolean;
}

interface CustomerCostGroup {
  key: string;
  customerName: string;
  requestCount: number;
  taskCount: number;
  totalNetQty: number;
  totalCost: number;
  missingPriceCount: number;
  lines: CostLineDetail[];
}

export const InventoryCostReportPanel: React.FC<InventoryCostReportPanelProps> = ({
  requests,
  catalog,
  purchaseOrders = [],
  stockMovements = [],
  canExport = true,
}) => {
  const [scope, setScope] = useState<'habis_pakai' | 'all' | 'kembali'>('habis_pakai');
  const [valuationMethod, setValuationMethod] = useState<ValuationMethod>('moving_avg');
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const catalogMap = useMemo(() => {
    const m = new Map<string, ToolMaterialItem>();
    catalog.forEach((c) => m.set(c.id, c));
    return m;
  }, [catalog]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const r of requests) {
      const refDate = r.issuedDate || r.taskDate;
      if (refDate && /^\d{4}-\d{2}/.test(refDate)) {
        set.add(refDate.slice(0, 7));
      }
    }
    return Array.from(set).sort().reverse();
  }, [requests]);

  const endingInventoryValue = useMemo(
    () =>
      catalog.reduce(
        (sum, item) =>
          sum + computeEndingInventoryValue(item, valuationMethod, purchaseOrders, stockMovements),
        0,
      ),
    [catalog, valuationMethod, purchaseOrders, stockMovements],
  );

  const groups = useMemo<CustomerCostGroup[]>(() => {
    const map = new Map<string, CustomerCostGroup & { taskIds: Set<string>; reqIds: Set<string> }>();
    const q = search.trim().toLowerCase();

    // Prepare mutable cost pools per catalog item so FIFO/LIFO consume layers chronologically
    const poolMap = new Map<string, CostLayer[]>();
    const avgMap = new Map<string, number>();
    for (const item of catalog) {
      poolMap.set(
        item.id,
        buildItemCostLayers(item, purchaseOrders, stockMovements).map((l) => ({ ...l })),
      );
      avgMap.set(item.id, getMovingAverageUnitCost(item, purchaseOrders, stockMovements));
    }

    const chronologicalRequests = [...requests].sort((a, b) =>
      (a.issuedDate || a.taskDate || '').localeCompare(b.issuedDate || b.taskDate || ''),
    );

    for (const req of chronologicalRequests) {
      const refDate = req.issuedDate || req.taskDate;
      const inSelectedMonth = selectedMonth === 'all' || refDate.startsWith(selectedMonth);
      const customerLabel = (req.customerName || '').trim() || `Tanpa Pelanggan (${req.taskTitle})`;

      for (const line of req.items) {
        if (line.qtyIssued <= 0) continue;
        if (scope === 'habis_pakai' && line.returnType !== 'habis_pakai') continue;
        if (scope === 'kembali' && line.returnType !== 'kembali') continue;

        const qtyNetUsed = Math.max(
          0,
          Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100,
        );
        if (qtyNetUsed <= 0) continue;

        const catItem = line.itemId ? catalogMap.get(line.itemId) : undefined;
        const fallbackPrice = Math.max(0, Number(catItem?.unitPrice) || 0);
        const avgPrice = catItem ? (avgMap.get(catItem.id) ?? fallbackPrice) : fallbackPrice;
        const pool = catItem ? (poolMap.get(catItem.id) ?? []) : [];

        // Always consume cost pool chronologically so month-filtered FIFO/LIFO stays accurate
        const valued = consumeFromCostPool(
          qtyNetUsed,
          valuationMethod,
          fallbackPrice,
          avgPrice,
          pool,
        );

        if (!inSelectedMonth) continue;

        if (q) {
          const hay = `${customerLabel} ${req.taskTitle} ${req.requestNumber} ${line.itemName} ${line.itemCode}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }

        const unitPrice = valued.unitCost;
        const subtotal = valued.totalCost;

        const existing = map.get(customerLabel) ?? {
          key: customerLabel,
          customerName: customerLabel,
          requestCount: 0,
          taskCount: 0,
          totalNetQty: 0,
          totalCost: 0,
          missingPriceCount: 0,
          lines: [],
          taskIds: new Set<string>(),
          reqIds: new Set<string>(),
        };

        existing.taskIds.add(req.taskId);
        existing.reqIds.add(req.id);
        existing.requestCount = existing.reqIds.size;
        existing.taskCount = existing.taskIds.size;
        existing.totalNetQty = Math.round((existing.totalNetQty + qtyNetUsed) * 100) / 100;
        existing.totalCost += subtotal;
        if (unitPrice <= 0) existing.missingPriceCount += 1;
        existing.lines.push({
          requestId: req.id,
          requestNumber: req.requestNumber,
          date: refDate,
          taskTitle: req.taskTitle,
          itemCode: line.itemCode || catItem?.code || '-',
          itemName: line.itemName,
          returnType: line.returnType,
          unit: line.unit,
          qtyIssued: line.qtyIssued,
          qtyReturned: line.qtyReturned,
          qtyNetUsed,
          unitPrice,
          subtotal,
          hasPrice: unitPrice > 0,
        });

        map.set(customerLabel, existing);
      }
    }

    return Array.from(map.values())
      .map(({ taskIds: _t, reqIds: _r, ...rest }) => rest)
      .sort((a, b) => b.totalCost - a.totalCost || b.totalNetQty - a.totalNetQty);
  }, [requests, catalog, catalogMap, purchaseOrders, stockMovements, valuationMethod, scope, search, selectedMonth]);

  const totals = useMemo(() => {
    const cost = groups.reduce((s, g) => s + g.totalCost, 0);
    const lines = groups.reduce((s, g) => s + g.lines.length, 0);
    const missing = groups.reduce((s, g) => s + g.missingPriceCount, 0);
    return {
      customers: groups.length,
      cost,
      lines,
      missing,
    };
  }, [groups]);

  const chartData = useMemo(() => {
    return groups.slice(0, 8).map((g) => ({
      name: g.customerName.length > 18 ? `${g.customerName.slice(0, 17)}…` : g.customerName,
      fullName: g.customerName,
      biaya: g.totalCost,
    }));
  }, [groups]);

  const handleExportExcel = () => {
    const summaryRows = groups.map((g, idx) => ({
      No: idx + 1,
      'Pelanggan / Proyek': g.customerName,
      'Jumlah Tugas': g.taskCount,
      'Jumlah Permintaan': g.requestCount,
      'Total Qty Terpakai': g.totalNetQty,
      'Total Biaya (Rp)': g.totalCost,
    }));
    const detailRows = groups.flatMap((g) =>
      g.lines.map((l) => ({
        'Pelanggan / Proyek': g.customerName,
        Tanggal: l.date,
        'No. Permintaan': l.requestNumber,
        Pekerjaan: l.taskTitle,
        Kode: l.itemCode,
        'Nama Item': l.itemName,
        Jenis: l.returnType === 'kembali' ? 'Wajib Kembali' : 'Habis Pakai',
        'Qty Keluar': l.qtyIssued,
        'Qty Kembali': l.qtyReturned,
        'Qty Terpakai': l.qtyNetUsed,
        Satuan: l.unit,
        'Harga Satuan (Rp)': l.unitPrice,
        'Subtotal (Rp)': l.subtotal,
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Ringkasan HPP');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'Rincian Item');
    XLSX.writeFile(wb, `laporan-biaya-proyek-${selectedMonth === 'all' ? 'semua' : selectedMonth}.xlsx`);
  };

  const handleExportCsv = () => {
    const rows = [
      ['Pelanggan / Proyek', 'Tanggal', 'No. Permintaan', 'Pekerjaan', 'Item', 'Qty Terpakai', 'Satuan', 'Harga Satuan', 'Subtotal'],
      ...groups.flatMap((g) =>
        g.lines.map((l) => [
          g.customerName,
          l.date,
          l.requestNumber,
          l.taskTitle,
          l.itemName,
          String(l.qtyNetUsed),
          l.unit,
          String(l.unitPrice),
          String(l.subtotal),
        ]),
      ),
    ];
    downloadCSV(
      `laporan-biaya-proyek-${selectedMonth === 'all' ? 'semua' : selectedMonth}.csv`,
      rows,
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI summary */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-[#163A6C] tabular-nums">{formatRupiah(totals.cost)}</strong>{' '}
          HPP material ({VALUATION_METHOD_LABELS[valuationMethod]})
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-emerald-700 tabular-nums">{formatRupiah(endingInventoryValue)}</strong>{' '}
          nilai persediaan akhir
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{totals.customers}</strong>{' '}
          pelanggan / proyek
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{totals.lines}</strong>{' '}
          baris pemakaian
        </span>
        {totals.missing > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700">
              {totals.missing} baris belum memiliki harga satuan
            </span>
          </>
        )}
      </div>

      {/* Filters & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'habis_pakai', label: 'Habis Pakai (Material)' },
                { id: 'all', label: 'Semua Item' },
                { id: 'kembali', label: 'Belum Kembali (Alat)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scope === opt.id
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={valuationMethod}
            onChange={(e) => setValuationMethod(e.target.value as ValuationMethod)}
            aria-label="Metode valuasi stok"
            className="h-9 rounded-lg border border-blue-200 bg-blue-50/50 px-2.5 text-xs font-bold text-[#163A6C] focus:border-[#163A6C] focus:outline-none"
          >
            {(Object.keys(VALUATION_METHOD_LABELS) as ValuationMethod[]).map((m) => (
              <option key={m} value={m}>
                {VALUATION_METHOD_LABELS[m]}
              </option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Bulan</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                Bulan {m}
              </option>
            ))}
          </select>

          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pelanggan, tugas, atau item..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>
        </div>

        {canExport && groups.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        )}
      </div>

      {/* Bar chart */}
      {chartData.length > 0 && totals.cost > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Top Pelanggan / Proyek Berdasarkan Biaya Material
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}jt`
                      : v >= 1_000
                        ? `${Math.round(v / 1_000)}rb`
                        : String(v)
                  }
                />
                <Tooltip
                  formatter={(value) => [formatRupiah(Number(value) || 0), 'Biaya Material']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName ?? ''
                  }
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="biaya" fill="#163A6C" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-white">
                <th className="w-9 border border-slate-200/30 px-2 py-2.5 text-center" />
                <th className="border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Pelanggan / Proyek
                </th>
                <th className="w-28 border border-slate-200/30 px-3 py-2.5 text-center font-bold">
                  Tugas / Req
                </th>
                <th className="w-28 border border-slate-200/30 px-3 py-2.5 text-center font-bold">
                  Qty Bersih
                </th>
                <th className="w-40 border border-slate-200/30 px-3 py-2.5 text-right font-bold">
                  Total Biaya (HPP)
                </th>
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    <Wallet className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">
                      Belum ada data biaya material yang tercatat.
                    </p>
                    <p className="mt-1 text-[11px]">
                      Catat <strong>Barang Keluar</strong> di tab Permintaan Gudang &amp; pastikan harga satuan terisi di Katalog.
                    </p>
                  </td>
                </tr>
              ) : (
                groups.map((g) => {
                  const isOpen = expandedKey === g.key;
                  return (
                    <React.Fragment key={g.key}>
                      <tr
                        onClick={() => setExpandedKey(isOpen ? null : g.key)}
                        className="cursor-pointer transition-colors hover:bg-slate-50"
                      >
                        <td className="border border-slate-200 px-2 py-2.5 text-center text-slate-500">
                          {isOpen ? (
                            <ChevronDown className="mx-auto h-4 w-4 text-[#163A6C]" />
                          ) : (
                            <ChevronRight className="mx-auto h-4 w-4" />
                          )}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                          {g.customerName}
                          {g.missingPriceCount > 0 && (
                            <span className="ml-2 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                              {g.missingPriceCount} tanpa harga
                            </span>
                          )}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-center font-mono text-slate-600 tabular-nums">
                          {g.taskCount} / {g.requestCount}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-center font-mono font-semibold text-slate-800 tabular-nums">
                          {g.totalNetQty}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-mono font-bold text-[#163A6C] tabular-nums">
                          {formatRupiah(g.totalCost)}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={5} className="border border-slate-200 p-3">
                            <table className="w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-600">
                                  <th className="px-2 py-1.5 text-left">Tanggal</th>
                                  <th className="px-2 py-1.5 text-left">Pekerjaan &amp; Req</th>
                                  <th className="px-2 py-1.5 text-left">Item</th>
                                  <th className="px-2 py-1.5 text-center">Keluar</th>
                                  <th className="px-2 py-1.5 text-center">Kembali</th>
                                  <th className="px-2 py-1.5 text-center">Bersih</th>
                                  <th className="px-2 py-1.5 text-right">Harga Satuan</th>
                                  <th className="px-2 py-1.5 text-right">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70">
                                {g.lines.map((l, idx) => (
                                  <tr key={`${l.requestId}-${l.itemName}-${idx}`}>
                                    <td className="px-2 py-1.5 font-mono text-slate-600">
                                      {formatDisplayDateID(l.date)}
                                    </td>
                                    <td className="px-2 py-1.5">
                                      <span className="font-semibold text-slate-800">{l.taskTitle}</span>
                                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                                        {l.requestNumber}
                                      </span>
                                    </td>
                                    <td className="px-2 py-1.5 font-medium text-slate-900">
                                      {l.itemName}
                                      <span className="ml-1 text-[10px] text-slate-400">
                                        ({l.returnType === 'kembali' ? 'Alat' : 'Material'})
                                      </span>
                                    </td>
                                    <td className="px-2 py-1.5 text-center font-mono">
                                      {l.qtyIssued} {l.unit}
                                    </td>
                                    <td className="px-2 py-1.5 text-center font-mono text-emerald-700">
                                      {l.qtyReturned} {l.unit}
                                    </td>
                                    <td className="px-2 py-1.5 text-center font-mono font-bold text-slate-900">
                                      {l.qtyNetUsed} {l.unit}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono text-slate-600">
                                      {l.hasPrice ? formatRupiah(l.unitPrice) : <span className="text-amber-700">Belum diisi</span>}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono font-bold text-[#163A6C]">
                                      {formatRupiah(l.subtotal)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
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
    </div>
  );
};
