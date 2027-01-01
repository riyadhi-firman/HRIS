import React from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { ToolMaterialItem, Warehouse } from '../../../types';

interface WarehouseTransferModalProps {
  item: ToolMaterialItem;
  warehouses: Warehouse[];
  warehouseMap: Map<string, Warehouse>;
  transferTargetWhId: string;
  transferQty: string;
  transferDate: string;
  transferNote: string;
  transferError: string;
  selectedSerials?: string[];
  onToggleSerial?: (sn: string) => void;
  onChangeTargetWhId: (id: string) => void;
  onChangeQty: (val: string) => void;
  onChangeDate: (val: string) => void;
  onChangeNote: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const WarehouseTransferModal: React.FC<WarehouseTransferModalProps> = ({
  item,
  warehouses,
  warehouseMap,
  transferTargetWhId,
  transferQty,
  transferDate,
  transferNote,
  transferError,
  selectedSerials = [],
  onToggleSerial,
  onChangeTargetWhId,
  onChangeQty,
  onChangeDate,
  onChangeNote,
  onSubmit,
  onClose,
}) => {
  const transferableSerials = (item.serialUnits ?? []).filter(
    (u) => u.status === 'Tersedia',
  );
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4" />
            <h3 className="text-sm font-bold">Transfer Stok Antar Gudang</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-5 text-xs max-h-[80vh] overflow-y-auto">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-bold text-slate-900">{item.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Gudang asal:{' '}
              <strong>
                {item.warehouseId
                  ? (warehouseMap.get(item.warehouseId)?.name ?? 'Tidak diketahui')
                  : 'Belum ditetapkan'}
              </strong>{' '}
              · Stok tersedia:{' '}
              <strong className="font-mono">
                {item.stock} {item.unit}
              </strong>
            </p>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Gudang Tujuan *</label>
            <select
              value={transferTargetWhId}
              onChange={(e) => onChangeTargetWhId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="">-- Pilih Gudang Tujuan --</option>
              {warehouses
                .filter((w) => w.id !== item.warehouseId)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {w.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Jumlah ({item.unit})
              </label>
              <input
                type="number"
                min={item.stock > 0 ? 1 : 0}
                max={item.stock}
                step="any"
                value={transferQty}
                onChange={(e) => onChangeQty(e.target.value)}
                disabled={selectedSerials.length > 0}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
              />
              <p className="mt-0.5 text-[10px] text-slate-500">
                {selectedSerials.length > 0
                  ? `Mengikuti ${selectedSerials.length} SN terpilih.`
                  : 'Isi penuh untuk pindah seluruh stok.'}
              </p>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
              <input
                type="date"
                value={transferDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none"
              />
            </div>
          </div>
          {transferableSerials.length > 0 && onToggleSerial && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#163A6C]">
                  Pilih Serial Number (Opsional · {selectedSerials.length}/{transferableSerials.length})
                </span>
                <span className="text-[10px] text-slate-500">Status Tersedia</span>
              </div>
              <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-1.5">
                {transferableSerials.map((u) => {
                  const checked = selectedSerials.includes(u.serialNumber);
                  return (
                    <label
                      key={u.id}
                      className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[10px] cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#163A6C] bg-[#163A6C]/10 font-bold text-[#163A6C]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleSerial(u.serialNumber)}
                        className="accent-[#163A6C]"
                      />
                      <span className="truncate">{u.serialNumber}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
            <input
              type="text"
              value={transferNote}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="Mis. Pengiriman untuk tim cabang barat"
              className="h-9 w-full rounded-lg border border-slate-200 px-3 focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          {transferError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
              {transferError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white cursor-pointer"
            >
              Transfer Sekarang
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
