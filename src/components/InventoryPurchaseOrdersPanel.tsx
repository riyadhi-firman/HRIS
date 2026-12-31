import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileSpreadsheet,
  PackageCheck,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  Supplier,
  ToolMaterialItem,
  Warehouse,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import { exportPurchaseOrdersToExcel } from '../utils/masterExcel';
import { formatRupiah } from '../utils/payroll';
import { exportPurchaseOrderPdf } from '../utils/pdfExport';
import { getMinStockThreshold, isLowStock, isOutOfStock } from '../utils/toolUsage';

interface InventoryPurchaseOrdersPanelProps {
  companyName?: string;
  items: ToolMaterialItem[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  autoPrefillLowStockKey?: number;
  onAddPurchaseOrder: (
    po: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'status'>,
  ) => void;
  onUpdateStatus: (poId: string, status: PurchaseOrderStatus) => void;
  onDeletePurchaseOrder: (poId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const STATUS_BADGE: Record<PurchaseOrderStatus, string> = {
  Draft: 'border-slate-200 bg-slate-100 text-slate-700',
  Dipesan: 'border-blue-200 bg-blue-50 text-blue-800',
  Diterima: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Dibatalkan: 'border-rose-200 bg-rose-50 text-rose-700',
};

function todayISO(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export const InventoryPurchaseOrdersPanel: React.FC<InventoryPurchaseOrdersPanelProps> = ({
  companyName = '',
  items,
  warehouses,
  suppliers,
  purchaseOrders,
  autoPrefillLowStockKey = 0,
  onAddPurchaseOrder,
  onUpdateStatus,
  onDeletePurchaseOrder,
  canEdit = true,
  canExport = true,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [expectedDate, setExpectedDate] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Array<{ itemId: string; qty: string; unitPrice: string }>>([]);
  const [error, setError] = useState('');

  const warehouseMap = useMemo(() => {
    const m = new Map<string, Warehouse>();
    warehouses.forEach((w) => m.set(w.id, w));
    return m;
  }, [warehouses]);

  const supplierMap = useMemo(() => {
    const m = new Map<string, Supplier>();
    suppliers.forEach((s) => m.set(s.id, s));
    return m;
  }, [suppliers]);

  const lowStockItems = useMemo(
    () => items.filter((it) => isOutOfStock(it) || isLowStock(it)),
    [items],
  );

  const filteredPOs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (!q) return true;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.note.toLowerCase().includes(q) ||
        po.items.some((l) => l.itemName.toLowerCase().includes(q))
      );
    });
  }, [purchaseOrders, search, statusFilter]);

  const openModal = (prefillLowStock = false) => {
    setSupplierId(suppliers[0]?.id ?? '');
    setWarehouseId(warehouses[0]?.id ?? '');
    setDate(todayISO());
    setExpectedDate('');
    setNote(prefillLowStock ? 'Restock otomatis item stok menipis / habis' : '');
    if (prefillLowStock && lowStockItems.length > 0) {
      setLines(
        lowStockItems.map((it) => {
          const target = Math.max(getMinStockThreshold(it) * 2, 1);
          const suggested = Math.max(1, Math.ceil(target - it.stock));
          return {
            itemId: it.id,
            qty: String(suggested),
            unitPrice: String(it.unitPrice ?? 0),
          };
        }),
      );
    } else {
      setLines(
        items[0]
          ? [{ itemId: items[0].id, qty: '1', unitPrice: String(items[0].unitPrice ?? 0) }]
          : [],
      );
    }
    setError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoPrefillLowStockKey > 0 && canEdit) {
      openModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrefillLowStockKey]);

  const addLine = () => {
    if (!items[0]) return;
    setLines((prev) => [
      ...prev,
      { itemId: items[0].id, qty: '1', unitPrice: String(items[0].unitPrice ?? 0) },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup) {
      setError('Pilih supplier terlebih dahulu (tambahkan di tab Gudang & Supplier).');
      return;
    }
    const validItems: PurchaseOrderItem[] = [];
    for (const l of lines) {
      const it = items.find((x) => x.id === l.itemId);
      const qty = Math.max(0, Number(l.qty) || 0);
      const unitPrice = Math.max(0, Number(l.unitPrice) || 0);
      if (it && qty > 0) {
        validItems.push({
          itemId: it.id,
          itemCode: it.code,
          itemName: it.name,
          unit: it.unit,
          qty,
          unitPrice,
        });
      }
    }
    if (validItems.length === 0) {
      setError('Tambahkan minimal 1 item dengan jumlah lebih dari 0.');
      return;
    }
    const totalAmount = validItems.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);
    onAddPurchaseOrder({
      supplierId: sup.id,
      supplierName: sup.name,
      warehouseId: warehouseId || undefined,
      date,
      expectedDate: expectedDate || undefined,
      items: validItems,
      totalAmount,
      note: note.trim(),
    });
    setModalOpen(false);
  };

  const summary = useMemo(() => {
    const draft = purchaseOrders.filter((p) => p.status === 'Draft').length;
    const ordered = purchaseOrders.filter((p) => p.status === 'Dipesan').length;
    const received = purchaseOrders.filter((p) => p.status === 'Diterima').length;
    const receivedValue = purchaseOrders
      .filter((p) => p.status === 'Diterima')
      .reduce((acc, p) => acc + p.totalAmount, 0);
    return { draft, ordered, received, receivedValue };
  }, [purchaseOrders]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="text-slate-900">{purchaseOrders.length}</strong> PO
          </span>
          <span className="text-slate-300">·</span>
          <span>Draft: <strong className="text-slate-800">{summary.draft}</strong></span>
          <span className="text-slate-300">·</span>
          <span>Dipesan: <strong className="text-blue-700">{summary.ordered}</strong></span>
          <span className="text-slate-300">·</span>
          <span>Diterima: <strong className="text-emerald-700">{summary.received}</strong> ({formatRupiah(summary.receivedValue)})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExport && filteredPOs.length > 0 && (
            <button
              type="button"
              onClick={() => exportPurchaseOrdersToExcel(filteredPOs, warehouses)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Export Excel
            </button>
          )}
          {canEdit && lowStockItems.length > 0 && (
            <button
              type="button"
              onClick={() => openModal(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              PO Stok Menipis ({lowStockItems.length})
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => openModal(false)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat PO / Barang Masuk
            </button>
          )}
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Purchase Order &amp; Penerimaan Barang
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari no. PO, supplier, item..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseOrderStatus)}
              aria-label="Filter status PO"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="Draft">Draft</option>
              <option value="Dipesan">Dipesan</option>
              <option value="Diterima">Diterima</option>
              <option value="Dibatalkan">Dibatalkan</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse border border-slate-200 text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <th className="border border-slate-200 px-3 py-2">No. PO</th>
                <th className="border border-slate-200 px-3 py-2">Tanggal</th>
                <th className="border border-slate-200 px-3 py-2">Supplier &amp; Gudang</th>
                <th className="border border-slate-200 px-3 py-2">Rincian Barang</th>
                <th className="border border-slate-200 px-3 py-2 text-right">Total</th>
                <th className="border border-slate-200 px-3 py-2 text-center">Status</th>
                <th className="w-48 border border-slate-200 px-2 py-2 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPOs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {purchaseOrders.length === 0
                      ? 'Belum ada Purchase Order. Saat PO berstatus Diterima, stok item otomatis bertambah dan tercatat di Kartu Stok.'
                      : 'Tidak ada PO yang sesuai pencarian atau filter.'}
                  </td>
                </tr>
              ) : (
                filteredPOs.map((po) => {
                  const wh = po.warehouseId ? warehouseMap.get(po.warehouseId) : undefined;
                  const sup = supplierMap.get(po.supplierId);
                  return (
                    <tr key={po.id} className="align-top hover:bg-slate-50">
                      <td className="border border-slate-200 px-3 py-2 font-mono font-bold text-[#163A6C]">
                        {po.poNumber}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-mono text-[11px]">
                        <p>{formatDisplayDateID(po.date)}</p>
                        {po.expectedDate && (
                          <p className="text-slate-500">Tiba: {formatDisplayDateID(po.expectedDate)}</p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2">
                        <p className="font-bold text-slate-900">{po.supplierName}</p>
                        <p className="text-[11px] text-slate-500">
                          {wh ? `${wh.code} · ${wh.name}` : 'Gudang default item'}
                        </p>
                      </td>
                      <td className="border border-slate-200 px-3 py-2">
                        <ul className="space-y-0.5 text-[11px] text-slate-700">
                          {po.items.map((line, i) => (
                            <li key={`${line.itemId}-${i}`}>
                              <strong>{line.itemName}</strong> — {line.qty} {line.unit}
                              {line.unitPrice > 0 ? ` × ${formatRupiah(line.unitPrice)}` : ''}
                            </li>
                          ))}
                        </ul>
                        {po.note && <p className="mt-1 text-[10px] italic text-slate-500">{po.note}</p>}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {formatRupiah(po.totalAmount)}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-center">
                        <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[po.status]}`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center">
                        {confirmDeleteId === po.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePurchaseOrder(po.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-red-600 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-slate-600 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            {canExport && (
                              <button
                                type="button"
                                onClick={() =>
                                  exportPurchaseOrderPdf({
                                    companyName,
                                    po,
                                    supplier: sup,
                                    warehouse: wh,
                                  })
                                }
                                title="Download PDF PO"
                                className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Printer className="h-3 w-3" />
                                PDF
                              </button>
                            )}
                            {canEdit && po.status === 'Draft' && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(po.id, 'Dipesan')}
                                className="rounded bg-blue-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-700 cursor-pointer"
                              >
                                Pesan
                              </button>
                            )}
                            {canEdit && (po.status === 'Draft' || po.status === 'Dipesan') && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(po.id, 'Diterima')}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <PackageCheck className="h-3 w-3" />
                                Terima
                              </button>
                            )}
                            {canEdit && (po.status === 'Draft' || po.status === 'Dipesan') && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(po.id, 'Dibatalkan')}
                                title="Batalkan PO"
                                className="rounded p-1 text-amber-700 hover:bg-amber-50 cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canEdit && po.status !== 'Diterima' && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(po.id)}
                                title="Hapus PO"
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {po.status === 'Diterima' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Stok Masuk
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmit}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Buat Purchase Order (PO) Barang Masuk</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 hover:bg-white/15 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Supplier *</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Pilih Supplier --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Gudang Tujuan</label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} - {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal PO</label>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Estimasi Tiba</label>
                  <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Daftar Barang ({lines.length})</span>
                  <button
                    type="button"
                    onClick={addLine}
                    disabled={items.length === 0}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#163A6C]/30 bg-white px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Tambah Baris
                  </button>
                </div>

                {lines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <select
                      value={line.itemId}
                      onChange={(e) => {
                        const found = items.find((x) => x.id === e.target.value);
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  itemId: e.target.value,
                                  unitPrice: String(found?.unitPrice ?? row.unitPrice),
                                }
                              : row,
                          ),
                        );
                      }}
                      className="col-span-6 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                    >
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.code ? `${it.code} · ` : ''}{it.name} ({it.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={line.qty}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, qty: e.target.value } : row)),
                        )
                      }
                      placeholder="Qty"
                      className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2 text-center font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={line.unitPrice}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, unitPrice: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Harga"
                      className="col-span-3 h-8 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 flex h-8 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex justify-end border-t border-slate-200 pt-2 text-xs">
                  <span className="font-semibold text-slate-600">
                    Total Estimasi:{' '}
                    <strong className="font-mono text-sm text-[#163A6C]">
                      {formatRupiah(
                        lines.reduce(
                          (acc, l) => acc + (Number(l.qty) || 0) * (Number(l.unitPrice) || 0),
                          0,
                        ),
                      )}
                    </strong>
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 focus:border-[#163A6C] focus:outline-none" />
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white cursor-pointer">Simpan PO</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
