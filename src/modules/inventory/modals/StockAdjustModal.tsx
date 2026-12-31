import React from 'react';
import { X } from 'lucide-react';
import { ToolMaterialItem } from '../../../types';

interface StockAdjustModalProps {
  item: ToolMaterialItem;
  adjustDirection: 'in' | 'out';
  adjustQty: string;
  adjustDate: string;
  adjustSource: string;
  adjustNote: string;
  adjustError: string;
  onChangeDirection: (dir: 'in' | 'out') => void;
  onChangeQty: (val: string) => void;
  onChangeDate: (val: string) => void;
  onChangeSource: (val: string) => void;
  onChangeNote: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({
  item,
  adjustDirection,
  adjustQty,
  adjustDate,
  adjustSource,
  adjustNote,
  adjustError,
  onChangeDirection,
  onChangeQty,
  onChangeDate,
  onChangeSource,
  onChangeNote,
  onSubmit,
  onClose,
}) => {
  const numQty = Math.round((Number(adjustQty) || 0) * 100) / 100;
  const projected = Math.max(
    0,
    Math.round((item.stock + (adjustDirection === 'in' ? numQty : -numQty)) * 100) / 100,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Restock / Penyesuaian Stok
            </h3>
            <p className="text-xs text-slate-500 break-words">
              {item.code ? `${item.code} — ` : ''}
              {item.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3.5 p-5 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-600">Stok saat ini:</span>
            <span className="font-mono font-bold text-slate-900">
              {item.stock} {item.unit}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onChangeDirection('in');
                onChangeSource('Restock');
              }}
              className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                adjustDirection === 'in'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              + Tambah Stok
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeDirection('out');
                onChangeSource('Penyesuaian');
              }}
              className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                adjustDirection === 'out'
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              − Kurangi Stok
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">
                Jumlah ({item.unit})
              </span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={adjustQty}
                onChange={(e) => onChangeQty(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
              <input
                type="date"
                value={adjustDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">Sumber / Jenis</span>
            <input
              type="text"
              value={adjustSource}
              onChange={(e) => onChangeSource(e.target.value)}
              placeholder="Restock / Pembelian / Koreksi Stok"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">Keterangan</span>
            <input
              type="text"
              value={adjustNote}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="Mis. No. nota pembelian atau alasan koreksi"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 flex items-center justify-between">
            <span className="text-blue-800">Proyeksi stok akhir:</span>
            <span className="font-mono font-bold text-blue-900">
              {projected} {item.unit}
            </span>
          </div>
          {adjustError && (
            <p className="text-xs font-semibold text-rose-600">{adjustError}</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              Simpan Mutasi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
