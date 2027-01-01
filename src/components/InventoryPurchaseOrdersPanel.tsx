import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileSpreadsheet,
  Hash,
  PackageCheck,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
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
import {
  collectExistingSerialKeys,
  deriveSerialPrefix,
  generateUniqueSerials,
} from '../utils/serial';

interface InventoryPurchaseOrdersPanelProps {
  companyName?: string;
  items: ToolMaterialItem[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  actorName?: string;
  autoPrefillLowStockKey?: number;
  onAddPurchaseOrder: (
    po: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'status'>,
  ) => void;
  onUpdateStatus: (
    poId: string,
    status: PurchaseOrderStatus,
    receivedSerials?: Record<number, string[]>,
  ) => void;
  onReceivePartial?: (payload: {
    poId: string;
    date: string;
    deliveryNoteNo?: string;
    note?: string;
    lines: Array<{
      lineIndex: number;
      qtyReceived: number;
      serialNumbers?: string[];
      batchNumber?: string;
      expiryDate?: string;
    }>;
  }) => void;
  onReturnPurchaseOrder?: (payload: {
    poId: string;
    date: string;
    note?: string;
    lines: Array<{
      lineIndex: number;
      qtyReturned: number;
      serialNumbers?: string[];
      reason: string;
    }>;
  }) => void;
  onDeletePurchaseOrder: (poId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const STATUS_BADGE: Record<PurchaseOrderStatus, string> = {
  Draft: 'border-slate-200 bg-slate-100 text-slate-700',
  Dipesan: 'border-blue-200 bg-blue-50 text-blue-800',
  'Diterima Sebagian': 'border-amber-200 bg-amber-50 text-amber-800',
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
  actorName = 'Admin Gudang',
  autoPrefillLowStockKey = 0,
  onAddPurchaseOrder,
  onUpdateStatus,
  onReceivePartial,
  onReturnPurchaseOrder,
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

  // Receive PO & Serial Number (1/1) modal state
  const [receivingPo, setReceivingPo] = useState<PurchaseOrder | null>(null);
  const [receiveSerials, setReceiveSerials] = useState<Record<number, string[]>>({});
  const [receiveExpanded, setReceiveExpanded] = useState<Record<number, boolean>>({});
  const [receiveBatchLine, setReceiveBatchLine] = useState<number | null>(null);
  const [receiveBatchText, setReceiveBatchText] = useState('');
  const [receiveError, setReceiveError] = useState('');
  const [receiveDate, setReceiveDate] = useState(todayISO());
  const [receiveDeliveryNoteNo, setReceiveDeliveryNoteNo] = useState('');
  const [receiveNote, setReceiveNote] = useState('');
  const [receiveQtys, setReceiveQtys] = useState<Record<number, string>>({});
  const [receiveBatchCodes, setReceiveBatchCodes] = useState<Record<number, string>>({});
  const [receiveExpiryDates, setReceiveExpiryDates] = useState<Record<number, string>>({});

  // Supplier Purchase Return modal state
  const [returningPo, setReturningPo] = useState<PurchaseOrder | null>(null);
  const [returnDate, setReturnDate] = useState(todayISO());
  const [returnNote, setReturnNote] = useState('');
  const [returnQtys, setReturnQtys] = useState<Record<number, string>>({});
  const [returnReasons, setReturnReasons] = useState<Record<number, string>>({});
  const [returnSerials, setReturnSerials] = useState<Record<number, string[]>>({});
  const [returnError, setReturnError] = useState('');

  const existingCatalogSnMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const it of items) {
      if (it.serialUnits) {
        for (const u of it.serialUnits) {
          map.set(u.serialNumber.trim().toUpperCase(), `${it.name} (${it.code})`);
        }
      } else if (it.serialNumber?.trim()) {
        map.set(it.serialNumber.trim().toUpperCase(), `${it.name} (${it.code})`);
      }
    }
    return map;
  }, [items]);

  const openReceiveModal = (po: PurchaseOrder) => {
    const initialSerials: Record<number, string[]> = {};
    const initialExpanded: Record<number, boolean> = {};
    const initialQtys: Record<number, string> = {};
    po.items.forEach((line, idx) => {
      const already = Number(line.receivedQty ?? (po.status === 'Diterima' ? line.qty : 0)) || 0;
      const remaining = Math.max(0, Math.round((Number(line.qty) - already) * 100) / 100);
      initialQtys[idx] = String(remaining);
      const slotCount = Math.min(Math.max(0, Math.floor(remaining)), 200);
      initialSerials[idx] = Array.from({ length: slotCount }, () => '');
      initialExpanded[idx] = false;
    });
    setReceivingPo(po);
    setReceiveDate(todayISO());
    setReceiveDeliveryNoteNo('');
    setReceiveNote('');
    setReceiveQtys(initialQtys);
    setReceiveBatchCodes({});
    setReceiveExpiryDates({});
    setReceiveSerials(initialSerials);
    setReceiveExpanded(initialExpanded);
    setReceiveBatchLine(null);
    setReceiveBatchText('');
    setReceiveError('');
  };

  const openReturnModal = (po: PurchaseOrder) => {
    const initialQtys: Record<number, string> = {};
    const initialReasons: Record<number, string> = {};
    po.items.forEach((_line, idx) => {
      initialQtys[idx] = '0';
      initialReasons[idx] = 'Rusak / Cacat';
    });
    setReturningPo(po);
    setReturnDate(todayISO());
    setReturnNote('');
    setReturnQtys(initialQtys);
    setReturnReasons(initialReasons);
    setReturnSerials({});
    setReturnError('');
  };

  const applyBatchToReceiveLine = (lineIdx: number, slotCount: number) => {
    const tokens = receiveBatchText
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) {
      setReceiveBatchLine(null);
      setReceiveBatchText('');
      return;
    }
    setReceiveSerials((prev) => {
      const current = prev[lineIdx] ? [...prev[lineIdx]] : Array.from({ length: slotCount }, () => '');
      const limit = Math.min(tokens.length, slotCount);
      for (let i = 0; i < limit; i += 1) {
        current[i] = tokens[i];
      }
      return { ...prev, [lineIdx]: current };
    });
    setReceiveExpanded((prev) => ({ ...prev, [lineIdx]: true }));
    setReceiveBatchLine(null);
    setReceiveBatchText('');
    setReceiveError('');
  };

  const handleGenerateReceiveLine = (
    lineIdx: number,
    slotCount: number,
    lineItemCode: string,
    lineItemName: string,
  ) => {
    const usedKeys = collectExistingSerialKeys(items);
    Object.values(receiveSerials).forEach((arr) => {
      for (const raw of arr) {
        const k = raw.trim().toUpperCase();
        if (k) usedKeys.add(k);
      }
    });
    const current = receiveSerials[lineIdx]
      ? [...receiveSerials[lineIdx]]
      : Array.from({ length: slotCount }, () => '');
    const emptyIndices: number[] = [];
    for (let i = 0; i < slotCount; i += 1) {
      if (!(current[i] ?? '').trim()) emptyIndices.push(i);
    }
    if (emptyIndices.length === 0) {
      setReceiveExpanded((prev) => ({ ...prev, [lineIdx]: true }));
      return;
    }
    const generated = generateUniqueSerials({
      prefix: deriveSerialPrefix(lineItemCode, lineItemName),
      count: emptyIndices.length,
      existingKeys: usedKeys,
    });
    emptyIndices.forEach((slotIdx, gIdx) => {
      if (generated[gIdx]) current[slotIdx] = generated[gIdx];
    });
    setReceiveSerials((prev) => ({ ...prev, [lineIdx]: current }));
    setReceiveExpanded((prev) => ({ ...prev, [lineIdx]: true }));
    setReceiveError('');
  };

  const handleConfirmReceive = () => {
    if (!receivingPo) return;
    setReceiveError('');
    const seen = new Set<string>();
    const cleanedMap: Record<number, string[]> = {};
    const partialLines: Array<{
      lineIndex: number;
      qtyReceived: number;
      serialNumbers?: string[];
      batchNumber?: string;
      expiryDate?: string;
    }> = [];

    for (let lineIdx = 0; lineIdx < receivingPo.items.length; lineIdx += 1) {
      const line = receivingPo.items[lineIdx];
      const already = Number(line.receivedQty ?? 0) || 0;
      const remaining = Math.max(0, Math.round((Number(line.qty) - already) * 100) / 100);
      const rawQty = receiveQtys[lineIdx];
      const qtyRec =
        rawQty !== undefined && rawQty !== ''
          ? Math.max(0, Math.round((Number(rawQty) || 0) * 100) / 100)
          : remaining;
      if (qtyRec > remaining + 0.0001) {
        setReceiveError(
          `Qty diterima untuk "${line.itemName}" (${qtyRec}) melebihi sisa PO (${remaining} ${line.unit}).`,
        );
        return;
      }
      if (qtyRec <= 0) continue;

      const arr = receiveSerials[lineIdx] ?? [];
      const cleaned: string[] = [];
      for (const raw of arr.slice(0, Math.ceil(qtyRec))) {
        const sn = raw.trim();
        if (!sn) continue;
        const key = sn.toUpperCase();
        if (seen.has(key)) {
          setReceiveError(`Serial number duplikat terdeteksi pada form penerimaan: "${sn}".`);
          return;
        }
        const conflict = existingCatalogSnMap.get(key);
        if (conflict) {
          setReceiveError(`Serial number "${sn}" sudah terdaftar pada ${conflict}.`);
          return;
        }
        seen.add(key);
        cleaned.push(sn);
      }
      if (cleaned.length > 0) cleanedMap[lineIdx] = cleaned;
      partialLines.push({
        lineIndex: lineIdx,
        qtyReceived: qtyRec,
        serialNumbers: cleaned.length > 0 ? cleaned : undefined,
        batchNumber: (receiveBatchCodes[lineIdx] ?? '').trim() || undefined,
        expiryDate: (receiveExpiryDates[lineIdx] ?? '').trim() || undefined,
      });
    }

    if (partialLines.length === 0) {
      setReceiveError('Masukkan minimal 1 baris dengan Qty diterima > 0.');
      return;
    }

    if (onReceivePartial) {
      onReceivePartial({
        poId: receivingPo.id,
        date: receiveDate || todayISO(),
        deliveryNoteNo: receiveDeliveryNoteNo.trim() || undefined,
        note: receiveNote.trim() || undefined,
        lines: partialLines,
      });
    } else {
      onUpdateStatus(receivingPo.id, 'Diterima', cleanedMap);
    }
    setReceivingPo(null);
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningPo || !onReturnPurchaseOrder) return;
    setReturnError('');
    const linesToReturn: Array<{
      lineIndex: number;
      qtyReturned: number;
      serialNumbers?: string[];
      reason: string;
    }> = [];

    for (let i = 0; i < returningPo.items.length; i += 1) {
      const line = returningPo.items[i];
      const recQty = Number(line.receivedQty ?? (returningPo.status === 'Diterima' ? line.qty : 0)) || 0;
      const retAlready = Number(line.returnedQty ?? 0) || 0;
      const maxReturn = Math.max(0, Math.round((recQty - retAlready) * 100) / 100);
      const sns = returnSerials[i] ?? [];
      const qtyRet =
        sns.length > 0
          ? sns.length
          : Math.max(0, Math.round((Number(returnQtys[i]) || 0) * 100) / 100);
      if (qtyRet <= 0) continue;
      if (qtyRet > maxReturn + 0.0001) {
        setReturnError(
          `Qty retur untuk "${line.itemName}" (${qtyRet}) melebihi batas yang dapat diretur (${maxReturn} ${line.unit}).`,
        );
        return;
      }
      linesToReturn.push({
        lineIndex: i,
        qtyReturned: qtyRet,
        serialNumbers: sns.length > 0 ? sns : undefined,
        reason: (returnReasons[i] ?? 'Rusak / Cacat').trim() || 'Rusak / Cacat',
      });
    }

    if (linesToReturn.length === 0) {
      setReturnError('Pilih minimal 1 barang dengan jumlah retur > 0.');
      return;
    }

    onReturnPurchaseOrder({
      poId: returningPo.id,
      date: returnDate || todayISO(),
      note: returnNote.trim() || `Diretur oleh ${actorName}`,
      lines: linesToReturn,
    });
    setReturningPo(null);
  };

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
              <option value="Diterima Sebagian">Diterima Sebagian</option>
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
                          {po.items.map((line, i) => {
                            const isUnlinked = !line.itemId || line.itemCode === 'PR-ITEM';
                            const recQty = Number(line.receivedQty ?? (po.status === 'Diterima' ? line.qty : 0)) || 0;
                            const retQty = Number(line.returnedQty ?? 0) || 0;
                            return (
                              <li key={`${line.itemId || line.itemName}-${i}`}>
                                <strong>{line.itemName}</strong> — {line.qty} {line.unit}
                                {line.unitPrice > 0 ? ` × ${formatRupiah(line.unitPrice)}` : ''}
                                {recQty > 0 && (
                                  <span className="ml-1.5 inline-block rounded border border-emerald-200 bg-emerald-50 px-1 py-0 font-mono text-[9px] font-bold text-emerald-700">
                                    Diterima {recQty}/{line.qty}
                                  </span>
                                )}
                                {retQty > 0 && (
                                  <span className="ml-1 inline-block rounded border border-rose-200 bg-rose-50 px-1 py-0 font-mono text-[9px] font-bold text-rose-700">
                                    Retur {retQty}
                                  </span>
                                )}
                                {isUnlinked && po.status !== 'Diterima' && po.status !== 'Dibatalkan' && (
                                  <span className="ml-1.5 inline-block rounded border border-amber-200 bg-amber-50 px-1 py-0 text-[9px] font-semibold text-amber-800">
                                    Auto-masuk Inventory saat Diterima
                                  </span>
                                )}
                                {line.serialNumbers && line.serialNumbers.length > 0 && (
                                  <p
                                    className="mt-0.5 font-mono text-[10px] text-[#163A6C]"
                                    title={line.serialNumbers.join(', ')}
                                  >
                                    SN ({line.serialNumbers.length}):{' '}
                                    {line.serialNumbers.slice(0, 3).join(', ')}
                                    {line.serialNumbers.length > 3
                                      ? ` +${line.serialNumbers.length - 3} lagi`
                                      : ''}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        {((po.receipts && po.receipts.length > 0) || (po.returns && po.returns.length > 0)) && (
                          <div className="mt-1.5 flex flex-wrap gap-1 text-[9px]">
                            {(po.receipts ?? []).map((r) => (
                              <span
                                key={r.id}
                                title={`Tgl ${formatDisplayDateID(r.date)}${r.deliveryNoteNo ? ` · SJ: ${r.deliveryNoteNo}` : ''}`}
                                className="rounded border border-emerald-200 bg-emerald-50/70 px-1.5 py-0.5 font-mono text-emerald-800"
                              >
                                {r.grnNumber} ({formatDisplayDateID(r.date)})
                              </span>
                            ))}
                            {(po.returns ?? []).map((rt) => (
                              <span
                                key={rt.id}
                                title={`Tgl ${formatDisplayDateID(rt.date)} · Refund ${formatRupiah(rt.totalRefundAmount)}`}
                                className="rounded border border-rose-200 bg-rose-50/70 px-1.5 py-0.5 font-mono text-rose-800"
                              >
                                {rt.returnNumber} (-{formatRupiah(rt.totalRefundAmount)})
                              </span>
                            ))}
                          </div>
                        )}
                        {po.note && <p className="mt-1 text-[10px] italic text-slate-500">{po.note}</p>}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {formatRupiah(po.totalAmount)}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-center">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[po.status]} ${
                            po.status === 'Draft' || po.status === 'Diterima Sebagian'
                              ? 'badge-pulse-pending'
                              : ''
                          }`}
                        >
                          {(po.status === 'Draft' || po.status === 'Diterima Sebagian') && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                          )}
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
                            {canEdit &&
                              (po.status === 'Draft' ||
                                po.status === 'Dipesan' ||
                                po.status === 'Diterima Sebagian') && (
                                <button
                                  type="button"
                                  onClick={() => openReceiveModal(po)}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  <PackageCheck className="h-3 w-3" />
                                  {po.status === 'Diterima Sebagian' ? 'Terima Sisa' : 'Terima'}
                                </button>
                              )}
                            {canEdit &&
                              onReturnPurchaseOrder &&
                              (po.status === 'Diterima Sebagian' || po.status === 'Diterima') && (
                                <button
                                  type="button"
                                  onClick={() => openReturnModal(po)}
                                  title="Retur barang ke supplier"
                                  className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Retur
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
                            {canEdit &&
                              po.status !== 'Diterima' &&
                              po.status !== 'Diterima Sebagian' && (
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

      {receivingPo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setReceivingPo(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Terima Barang &amp; Input Serial Number (1/1)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-[#163A6C]">
                    {receivingPo.poNumber}
                  </span>{' '}
                  · {receivingPo.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Tgl Penerimaan (GRN)</label>
                  <input
                    type="date"
                    value={receiveDate}
                    onChange={(e) => setReceiveDate(e.target.value)}
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">No. Surat Jalan Supplier</label>
                  <input
                    type="text"
                    value={receiveDeliveryNoteNo}
                    onChange={(e) => setReceiveDeliveryNoteNo(e.target.value)}
                    placeholder="SJ-2027-001 (opsional)"
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Catatan GRN</label>
                  <input
                    type="text"
                    value={receiveNote}
                    onChange={(e) => setReceiveNote(e.target.value)}
                    placeholder="Pengiriman tahap 1, kondisi baik..."
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] text-[#163A6C]">
                Mendukung <strong>penerimaan bertahap (GRN)</strong>. Ubah jumlah diterima per baris jika barang tiba sebagian. Batch/Lot, kedaluwarsa, dan serial number per unit bersifat opsional.
              </div>

              {receiveError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{receiveError}</span>
                </div>
              )}

              {receivingPo.items.map((line, lineIdx) => {
                const alreadyRec = Number(line.receivedQty ?? 0) || 0;
                const remainingQty = Math.max(0, Math.round((Number(line.qty) - alreadyRec) * 100) / 100);
                const curQty = Math.max(0, Math.min(remainingQty, Number(receiveQtys[lineIdx] ?? remainingQty) || 0));
                const slotCount = Math.min(Math.max(0, Math.floor(curQty)), 200);
                const snArr = receiveSerials[lineIdx] ?? [];
                const filledCount = snArr.slice(0, slotCount).filter((s) => s.trim().length > 0).length;
                const expanded = !!receiveExpanded[lineIdx];
                const isUnlinked = !line.itemId || line.itemCode === 'PR-ITEM';

                return (
                  <div
                    key={`${line.itemId || line.itemName}-${lineIdx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{line.itemName}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                          <span>
                            PO: <strong className="font-mono">{line.qty}</strong> · Sudah diterima:{' '}
                            <strong className="font-mono text-emerald-700">{alreadyRec}</strong> · Sisa:{' '}
                            <strong className="font-mono text-[#163A6C]">{remainingQty}</strong> {line.unit}
                          </span>
                          {isUnlinked && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Item baru → otomatis dibuat di Inventory
                            </span>
                          )}
                          {filledCount > 0 && (
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                              {filledCount}/{slotCount} SN terisi
                            </span>
                          )}
                        </div>
                        {remainingQty > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <label className="text-[10px] font-bold text-slate-600">
                              Terima sekarang:
                              <input
                                type="number"
                                min={0}
                                max={remainingQty}
                                step="any"
                                value={receiveQtys[lineIdx] ?? String(remainingQty)}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setReceiveQtys((prev) => ({ ...prev, [lineIdx]: v }));
                                  const n = Math.min(Math.max(0, Math.floor(Number(v) || 0)), 200);
                                  setReceiveSerials((prev) => {
                                    const old = prev[lineIdx] ?? [];
                                    if (old.length >= n) return prev;
                                    return {
                                      ...prev,
                                      [lineIdx]: [...old, ...Array.from({ length: n - old.length }, () => '')],
                                    };
                                  });
                                }}
                                className="ml-1.5 h-7 w-20 rounded border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                              />
                            </label>
                            <input
                              type="text"
                              value={receiveBatchCodes[lineIdx] ?? ''}
                              onChange={(e) =>
                                setReceiveBatchCodes((prev) => ({ ...prev, [lineIdx]: e.target.value }))
                              }
                              placeholder="Batch/Lot (ops.)"
                              className="h-7 w-28 rounded border border-slate-300 bg-white px-2 font-mono text-[11px] focus:border-[#163A6C] focus:outline-none"
                            />
                            <input
                              type="date"
                              title="Tanggal kedaluwarsa (opsional)"
                              value={receiveExpiryDates[lineIdx] ?? ''}
                              onChange={(e) =>
                                setReceiveExpiryDates((prev) => ({ ...prev, [lineIdx]: e.target.value }))
                              }
                              className="h-7 rounded border border-slate-300 bg-white px-1.5 text-[11px] focus:border-[#163A6C] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                      {slotCount > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleGenerateReceiveLine(
                                lineIdx,
                                slotCount,
                                line.itemCode,
                                line.itemName,
                              )
                            }
                            title="Isi otomatis semua slot SN yang kosong dengan kode unik"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" />
                            Generate SN
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReceiveBatchLine(receiveBatchLine === lineIdx ? null : lineIdx);
                              setReceiveBatchText('');
                            }}
                            className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Tempel Massal
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReceiveExpanded((prev) => ({
                                ...prev,
                                [lineIdx]: !prev[lineIdx],
                              }))
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#163A6C]/30 bg-white px-2.5 text-[10px] font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                          >
                            <Hash className="h-3 w-3" />
                            {expanded ? 'Tutup SN 1/1' : `Input SN 1/1 (${slotCount})`}
                          </button>
                        </div>
                      )}
                    </div>

                    {receiveBatchLine === lineIdx && (
                      <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
                        <textarea
                          rows={3}
                          value={receiveBatchText}
                          onChange={(e) => setReceiveBatchText(e.target.value)}
                          placeholder="Tempel 1 SN per baris atau pisahkan dengan koma..."
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReceiveBatchLine(null);
                              setReceiveBatchText('');
                            }}
                            className="h-7 rounded border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => applyBatchToReceiveLine(lineIdx, slotCount)}
                            className="h-7 rounded bg-[#163A6C] px-2.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Isi Otomatis ke Slot 1/{slotCount}
                          </button>
                        </div>
                      </div>
                    )}

                    {expanded && slotCount > 0 && (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {Array.from({ length: slotCount }).map((_, unitIdx) => (
                          <div key={unitIdx} className="flex items-center gap-1.5">
                            <span className="w-11 shrink-0 text-right font-mono text-[10px] font-semibold text-slate-500">
                              {unitIdx + 1}/{slotCount}
                            </span>
                            <input
                              type="text"
                              value={snArr[unitIdx] ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setReceiveSerials((prev) => {
                                  const nextArr = prev[lineIdx]
                                    ? [...prev[lineIdx]]
                                    : Array.from({ length: slotCount }, () => '');
                                  nextArr[unitIdx] = val;
                                  return { ...prev, [lineIdx]: nextArr };
                                });
                              }}
                              placeholder={`SN unit ${unitIdx + 1}`}
                              className="h-8 flex-1 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    {Number(line.qty) > 200 && (
                      <p className="text-[10px] text-slate-500">
                        Qty besar ({line.qty} {line.unit}): slot input SN dibatasi maksimal 200 unit per baris.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReceive}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <PackageCheck className="h-4 w-4" />
                Terima &amp; Masukkan ke Inventory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supplier Purchase Return Modal */}
      {returningPo && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmReturn}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-rose-700 px-5 py-3.5 text-white">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Retur Pembelian ke Supplier
                </h3>
                <p className="text-[11px] text-rose-100">
                  {returningPo.poNumber} · {returningPo.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturningPo(null)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal Retur</label>
                  <input
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Catatan Umum</label>
                  <input
                    type="text"
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    placeholder="No. surat retur / ekspedisi..."
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-rose-600 focus:outline-none"
                  />
                </div>
              </div>

              {returnError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
                  {returnError}
                </div>
              )}

              {returningPo.items.map((line, i) => {
                const recQty = Number(line.receivedQty ?? (returningPo.status === 'Diterima' ? line.qty : 0)) || 0;
                const retAlready = Number(line.returnedQty ?? 0) || 0;
                const maxRet = Math.max(0, Math.round((recQty - retAlready) * 100) / 100);
                if (maxRet <= 0) return null;
                const availableSns = (line.serialNumbers ?? []).filter(
                  (sn) => !(returningPo.returns ?? []).some((rt) =>
                    rt.lines.some((rl) => rl.serialNumbers?.includes(sn)),
                  ),
                );
                const pickedSns = returnSerials[i] ?? [];
                return (
                  <div key={`${line.itemId || line.itemName}-ret-${i}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{line.itemName}</p>
                        <p className="text-[11px] text-slate-600">
                          Diterima: {recQty} · Sudah diretur: {retAlready} · Bisa diretur:{' '}
                          <strong className="font-mono text-rose-700">{maxRet} {line.unit}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={maxRet}
                          step="any"
                          disabled={pickedSns.length > 0}
                          value={pickedSns.length > 0 ? String(pickedSns.length) : (returnQtys[i] ?? '0')}
                          onChange={(e) => setReturnQtys((prev) => ({ ...prev, [i]: e.target.value }))}
                          className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono text-xs disabled:bg-slate-100"
                        />
                        <input
                          type="text"
                          value={returnReasons[i] ?? 'Rusak / Cacat'}
                          onChange={(e) => setReturnReasons((prev) => ({ ...prev, [i]: e.target.value }))}
                          placeholder="Alasan retur"
                          className="h-8 w-40 rounded border border-slate-300 bg-white px-2 text-xs"
                        />
                      </div>
                    </div>
                    {availableSns.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {availableSns.map((sn) => {
                          const checked = pickedSns.includes(sn);
                          return (
                            <label
                              key={sn}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] cursor-pointer ${
                                checked
                                  ? 'border-rose-600 bg-rose-100 font-bold text-rose-800'
                                  : 'border-slate-200 bg-white text-slate-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setReturnSerials((prev) => {
                                    const cur = prev[i] ?? [];
                                    return {
                                      ...prev,
                                      [i]: cur.includes(sn)
                                        ? cur.filter((x) => x !== sn)
                                        : [...cur, sn],
                                    };
                                  })
                                }
                                className="accent-rose-600"
                              />
                              {sn}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setReturningPo(null)}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Proses Retur &amp; Kurangi Stok
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
