import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShoppingCart,
  TrendingDown,
} from 'lucide-react';
import {
  PurchaseOrder,
  StockMovement,
  Supplier,
  ToolMaterialItem,
  Warehouse,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import {
  computeRestockRecommendations,
  RestockUrgency,
} from '../utils/restockForecast';

interface InventoryRestockPanelProps {
  items: ToolMaterialItem[];
  stockMovements: StockMovement[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  canEdit?: boolean;
  onCreateDraftPo?: (
    po: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'status'>,
  ) => void;
  onGoToPoTab?: () => void;
}

const URGENCY_STYLE: Record<RestockUrgency, string> = {
  Kritis: 'border-rose-300 bg-rose-50 text-rose-800',
  'Segera PO': 'border-amber-300 bg-amber-50 text-amber-900',
  Pantau: 'border-blue-200 bg-blue-50 text-blue-800',
  Aman: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

function getTodayISO(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export const InventoryRestockPanel: React.FC<InventoryRestockPanelProps> = ({
  items,
  stockMovements,
  suppliers,
  warehouses,
  canEdit = true,
  onCreateDraftPo,
  onGoToPoTab,
}) => {
  const [lookbackDays, setLookbackDays] = useState<number>(30);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(7);
  const [targetCoverDays, setTargetCoverDays] = useState<number>(30);
  const [urgencyFilter, setUrgencyFilter] = useState<'attention' | 'all' | RestockUrgency>('attention');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, string>>({});
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [poFeedback, setPoFeedback] = useState('');

  const forecast = useMemo(
    () =>
      computeRestockRecommendations(items, stockMovements, {
        lookbackDays,
        leadTimeDays,
        targetCoverDays,
      }),
    [items, stockMovements, lookbackDays, leadTimeDays, targetCoverDays],
  );

  const counts = useMemo(() => {
    let critical = 0;
    let soon = 0;
    let watch = 0;
    let estTotalCost = 0;
    for (const r of forecast.rows) {
      if (r.urgency === 'Kritis') critical += 1;
      else if (r.urgency === 'Segera PO') soon += 1;
      else if (r.urgency === 'Pantau') watch += 1;
      if (r.urgency === 'Kritis' || r.urgency === 'Segera PO') {
        estTotalCost += r.estimatedOrderCost;
      }
    }
    return { critical, soon, watch, estTotalCost };
  }, [forecast.rows]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forecast.rows.filter((r) => {
      if (urgencyFilter === 'attention' && r.urgency === 'Aman') return false;
      if (
        urgencyFilter !== 'attention' &&
        urgencyFilter !== 'all' &&
        r.urgency !== urgencyFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.item.name.toLowerCase().includes(q) ||
        r.item.code.toLowerCase().includes(q) ||
        r.item.type.toLowerCase().includes(q)
      );
    });
  }, [forecast.rows, urgencyFilter, search]);

  const selectedRows = useMemo(
    () => forecast.rows.filter((r) => selectedIds[r.item.id]),
    [forecast.rows, selectedIds],
  );

  const selectedEstimate = useMemo(
    () =>
      selectedRows.reduce((sum, r) => {
        const qty = Math.max(
          1,
          Number(qtyOverrides[r.item.id] ?? r.recommendedOrderQty) || r.recommendedOrderQty || 1,
        );
        return sum + qty * (Number(r.item.unitPrice) || 0);
      }, 0),
    [selectedRows, qtyOverrides],
  );

  const handleSelectUrgent = () => {
    const next: Record<string, boolean> = {};
    for (const r of forecast.rows) {
      if (r.urgency === 'Kritis' || r.urgency === 'Segera PO') {
        next[r.item.id] = true;
      }
    }
    setSelectedIds(next);
  };

  const handleCreateDraftPo = () => {
    if (!onCreateDraftPo || selectedRows.length === 0) return;
    const sup = suppliers.find((s) => s.id === supplierId) ?? suppliers[0];
    const poItems = selectedRows.map((r) => {
      const rawQty = qtyOverrides[r.item.id];
      const qty = Math.max(
        1,
        Math.ceil(
          rawQty !== undefined && rawQty !== ''
            ? Number(rawQty) || 1
            : r.recommendedOrderQty || 1,
        ),
      );
      return {
        itemId: r.item.id,
        itemCode: r.item.code,
        itemName: r.item.name,
        unit: r.item.unit,
        qty,
        unitPrice: Math.max(0, Number(r.item.unitPrice) || 0),
      };
    });
    const totalAmount = poItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const today = getTodayISO();
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + leadTimeDays);
    const expectedISO = `${expDate.getFullYear()}-${String(expDate.getMonth() + 1).padStart(2, '0')}-${String(expDate.getDate()).padStart(2, '0')}`;

    onCreateDraftPo({
      supplierId: sup?.id ?? '',
      supplierName: sup?.name ?? 'Supplier Umum (Tentukan nanti)',
      warehouseId: warehouseId || undefined,
      date: today,
      expectedDate: expectedISO,
      items: poItems,
      totalAmount,
      note: `Draft otomatis dari rekomendasi restock (lead time ${leadTimeDays} hari, target stok ${targetCoverDays} hari).`,
    });
    setSelectedIds({});
    setPoFeedback(`Draft PO berhasil dibuat untuk ${poItems.length} item (${formatRupiah(totalAmount)}).`);
    onGoToPoTab?.();
  };

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
          <strong className="font-bold text-rose-700 tabular-nums">{counts.critical}</strong> Kritis
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-amber-800 tabular-nums">{counts.soon}</strong> Segera PO
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-blue-800 tabular-nums">{counts.watch}</strong> Pantau
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          Estimasi belanja prioritas:{' '}
          <strong className="font-bold text-[#163A6C] tabular-nums">
            {formatRupiah(counts.estTotalCost)}
          </strong>
        </span>
        <span className="ml-auto text-[11px] text-slate-400">
          Acuan data s/d {formatDisplayDateID(forecast.anchorDate)} ({forecast.windowDays} hari)
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Periode Riwayat</span>
            <select
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
            >
              <option value={30}>30 Hari Terakhir</option>
              <option value={60}>60 Hari Terakhir</option>
              <option value={90}>90 Hari Terakhir</option>
              <option value={0}>Semua Riwayat</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Lead Time (hari)</span>
            <input
              type="number"
              min={1}
              max={120}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(Math.max(1, Number(e.target.value) || 7))}
              className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Target Cover (hari)</span>
            <input
              type="number"
              min={7}
              max={365}
              value={targetCoverDays}
              onChange={(e) => setTargetCoverDays(Math.max(7, Number(e.target.value) || 30))}
              className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Filter Prioritas</span>
            <select
              value={urgencyFilter}
              onChange={(e) =>
                setUrgencyFilter(e.target.value as 'attention' | 'all' | RestockUrgency)
              }
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="attention">Perlu Tindakan</option>
              <option value="Kritis">Kritis</option>
              <option value="Segera PO">Segera PO</option>
              <option value="Pantau">Pantau</option>
              <option value="Aman">Aman</option>
              <option value="all">Semua Item ({items.length})</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[190px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari item..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleSelectUrgent}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Pilih Kritis &amp; Segera PO
          </button>
        </div>
      </div>

      {/* Draft PO action bar */}
      {canEdit && onCreateDraftPo && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#163A6C]/25 bg-[#163A6C]/5 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-[#163A6C]">
              {selectedRows.length} item dipilih · Estimasi {formatRupiah(selectedEstimate)}
            </span>
            {suppliers.length > 0 && (
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    Supplier: {s.name}
                  </option>
                ))}
              </select>
            )}
            {warehouses.length > 0 && (
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800"
              >
                <option value="">Gudang Tujuan (Opsional)</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            type="button"
            onClick={handleCreateDraftPo}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Buat Draft PO ({selectedRows.length})
          </button>
        </div>
      )}

      {poFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{poFeedback}</span>
        </div>
      )}

      {/* Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-white">
                <th className="w-10 border border-slate-200/30 px-2 py-2.5 text-center">
                  <span className="sr-only">Pilih</span>
                </th>
                <th className="border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Item &amp; Status
                </th>
                <th className="w-24 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Stok / Min
                </th>
                <th className="w-28 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Pakai / Hari
                </th>
                <th className="w-28 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Estimasi Habis
                </th>
                <th className="w-28 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Saran Qty PO
                </th>
                <th className="w-36 border border-slate-200/30 px-3 py-2.5 text-right font-bold">
                  Estimasi Biaya
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    <TrendingDown className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">
                      Tidak ada item yang perlu restock pada filter ini.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleRows.map((r) => {
                  const checked = Boolean(selectedIds[r.item.id]);
                  const qtyValue =
                    qtyOverrides[r.item.id] ?? String(r.recommendedOrderQty || 1);
                  const qtyNum = Math.max(0, Number(qtyValue) || 0);
                  const estCost = Math.round(qtyNum * (Number(r.item.unitPrice) || 0));

                  return (
                    <tr
                      key={r.item.id}
                      className={`transition-colors ${
                        checked
                          ? 'bg-blue-50/50'
                          : r.urgency === 'Kritis'
                            ? 'bg-rose-50/35'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [r.item.id]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-[#163A6C] cursor-pointer"
                        />
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{r.item.name}</span>
                          {r.item.code && (
                            <span className="font-mono text-[10px] text-slate-500">
                              {r.item.code}
                            </span>
                          )}
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${URGENCY_STYLE[r.urgency]}`}
                          >
                            {r.urgency}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{r.reason}</p>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <strong
                          className={
                            r.currentStock <= r.minStock ? 'text-rose-700' : 'text-slate-900'
                          }
                        >
                          {r.currentStock}
                        </strong>{' '}
                        <span className="text-slate-400">/ {r.minStock}</span>
                        <div className="text-[10px] font-sans text-slate-400">{r.item.unit}</div>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-700 tabular-nums">
                        {r.avgDailyOut > 0 ? r.avgDailyOut.toFixed(2) : '-'}
                        {r.totalOutInWindow > 0 && (
                          <div className="text-[10px] font-sans text-slate-400">
                            total {r.totalOutInWindow} {r.item.unit}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-semibold tabular-nums">
                        {r.daysUntilStockout !== null ? (
                          <span
                            className={
                              r.daysUntilStockout <= leadTimeDays
                                ? 'text-rose-700'
                                : r.daysUntilStockout <= leadTimeDays * 2
                                  ? 'text-amber-800'
                                  : 'text-slate-700'
                            }
                          >
                            ±{Math.round(r.daysUntilStockout)} hr
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={qtyOverrides[r.item.id] ?? String(r.recommendedOrderQty)}
                          onChange={(e) =>
                            setQtyOverrides((prev) => ({
                              ...prev,
                              [r.item.id]: e.target.value,
                            }))
                          }
                          className="h-8 w-20 rounded-md border border-slate-300 bg-white px-2 text-center font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-right font-mono font-semibold text-[#163A6C] tabular-nums">
                        {estCost > 0 ? formatRupiah(estCost) : <span className="text-slate-400">-</span>}
                      </td>
                    </tr>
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
