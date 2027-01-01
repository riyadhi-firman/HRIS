import React, { useMemo, useState } from 'react';
import { AlertTriangle, Layers, Plus, Trash2, X } from 'lucide-react';
import { BatchLotRecord, ToolMaterialItem } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { getDaysUntilISO } from '../../../utils/assetAccounting';

interface ItemBatchesModalProps {
  item: ToolMaterialItem;
  todayISO: string;
  canEdit?: boolean;
  onUpdateItem: (item: ToolMaterialItem) => void;
  onClose: () => void;
}

export const ItemBatchesModal: React.FC<ItemBatchesModalProps> = ({
  item,
  todayISO,
  canEdit = true,
  onUpdateItem,
  onClose,
}) => {
  const batches = useMemo(() => item.batches ?? [], [item.batches]);
  const [batchNumber, setBatchNumber] = useState('');
  const [qty, setQty] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const totalBatchQty = useMemo(
    () => Math.round(batches.reduce((s, b) => s + (Number(b.qty) || 0), 0) * 100) / 100,
    [batches],
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = batchNumber.trim();
    const numQty = Math.round((Number(qty) || 0) * 100) / 100;
    if (!code) {
      setError('Nomor batch / lot wajib diisi.');
      return;
    }
    if (numQty <= 0) {
      setError('Jumlah batch harus lebih dari 0.');
      return;
    }
    const nextBatch: BatchLotRecord = {
      id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      batchNumber: code,
      qty: numQty,
      expiryDate: expiryDate || undefined,
      receivedDate: receivedDate || todayISO,
      note: note.trim() || undefined,
    };
    onUpdateItem({
      ...item,
      batches: [nextBatch, ...batches],
    });
    setBatchNumber('');
    setQty('');
    setExpiryDate('');
    setNote('');
  };

  const handleDelete = (id: string) => {
    onUpdateItem({
      ...item,
      batches: batches.filter((b) => b.id !== id),
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            <div>
              <h3 className="text-sm font-bold">Kelola Batch / Lot &amp; Kedaluwarsa</h3>
              <p className="text-[11px] text-blue-100">
                {item.name} ({item.code}) · Stok Katalog: {item.stock} {item.unit}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-5 space-y-4 text-xs">
          {/* Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <span>
              Total Batch: <strong className="font-mono">{batches.length}</strong> · Qty Terdata:{' '}
              <strong className="font-mono">
                {totalBatchQty} {item.unit}
              </strong>
            </span>
            {totalBatchQty !== item.stock && batches.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                Selisih {Math.round((item.stock - totalBatchQty) * 100) / 100} {item.unit} dari stok katalog
              </span>
            )}
          </div>

          {/* Add Form */}
          {canEdit && (
            <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                Tambah Batch / Lot Baru
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">No. Batch/Lot *</label>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder="LOT-2027-01"
                    className="h-8 w-full rounded-lg border border-slate-300 px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Jumlah ({item.unit}) *</label>
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    placeholder="10"
                    className="h-8 w-full rounded-lg border border-slate-300 px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Tgl Terima</label>
                  <input
                    type="date"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-300 px-2 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Kedaluwarsa</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-300 px-2 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan (opsional, mis. PO atau kondisi kemasan)"
                  className="h-8 flex-1 min-w-[200px] rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#163A6C] px-3 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Batch
                </button>
              </div>
              {error && (
                <p className="text-[11px] font-medium text-rose-700">{error}</p>
              )}
            </form>
          )}

          {/* Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2">Batch / Lot</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2">Tgl Terima</th>
                  <th className="px-3 py-2">Kedaluwarsa</th>
                  <th className="px-3 py-2">Status</th>
                  {canEdit && <th className="px-3 py-2 text-center w-12">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 6 : 5} className="px-3 py-8 text-center text-slate-400">
                      Belum ada catatan batch / lot untuk barang ini.
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => {
                    const days = getDaysUntilISO(b.expiryDate, todayISO);
                    return (
                      <tr key={b.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-slate-900">{b.batchNumber}</div>
                          {(b.sourcePoNumber || b.note) && (
                            <div className="text-[10px] text-slate-500">
                              {[b.sourcePoNumber, b.note].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {b.qty} {item.unit}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {b.receivedDate ? formatDisplayDateID(b.receivedDate) : '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {b.expiryDate ? formatDisplayDateID(b.expiryDate) : 'Tidak ada'}
                        </td>
                        <td className="px-3 py-2">
                          {days === null ? (
                            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Non-expired
                            </span>
                          ) : days < 0 ? (
                            <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              Kedaluwarsa ({Math.abs(days)} hr lalu)
                            </span>
                          ) : days <= 30 ? (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Hampir expired ({days} hr)
                            </span>
                          ) : (
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              Aman ({days} hr)
                            </span>
                          )}
                        </td>
                        {canEdit && (
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleDelete(b.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus batch"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
