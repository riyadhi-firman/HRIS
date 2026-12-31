import React from 'react';
import { FileSpreadsheet, X } from 'lucide-react';
import { StockMovement, StockMovementType, ToolMaterialItem } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { exportStockMovementsToExcel } from '../../../utils/masterExcel';

interface StockCardModalProps {
  items: ToolMaterialItem[];
  totalMovements: number;
  filteredMovements: StockMovement[];
  cardItemId: string;
  cardTypeFilter: 'all' | StockMovementType;
  onChangeItemId: (id: string) => void;
  onChangeTypeFilter: (type: 'all' | StockMovementType) => void;
  onClose: () => void;
}

export const StockCardModal: React.FC<StockCardModalProps> = ({
  items,
  totalMovements,
  filteredMovements,
  cardItemId,
  cardTypeFilter,
  onChangeItemId,
  onChangeTypeFilter,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kartu Stok &amp; Riwayat Mutasi Inventory &amp; Aset
            </h3>
            <p className="text-xs text-slate-500">
              Seluruh transaksi masuk, keluar otomatis dari pekerjaan, pengembalian, dan penyesuaian stok
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filteredMovements.length === 0}
              onClick={() => {
                const label =
                  cardItemId === 'all'
                    ? 'semua-item'
                    : (items.find((i) => i.id === cardItemId)?.name ?? 'item');
                exportStockMovementsToExcel(filteredMovements, label);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs">
          <select
            value={cardItemId}
            onChange={(e) => onChangeItemId(e.target.value)}
            aria-label="Filter item kartu stok"
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Item ({totalMovements})</option>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.code ? `${it.code} - ` : ''}
                {it.name}
              </option>
            ))}
          </select>
          <select
            value={cardTypeFilter}
            onChange={(e) => onChangeTypeFilter(e.target.value as 'all' | StockMovementType)}
            aria-label="Filter tipe mutasi"
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Tipe</option>
            <option value="in">Masuk (+)</option>
            <option value="out">Keluar (−)</option>
            <option value="adjust">Penyesuaian</option>
          </select>
          <span className="ml-auto text-[11px] text-slate-500">
            Menampilkan {filteredMovements.length} catatan
          </span>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <table className="w-full min-w-[700px] border-collapse border border-black text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-center text-[11px] font-bold text-white">
                <th className="w-10 border border-black px-2 py-2 align-middle">No</th>
                <th className="w-28 border border-black px-2 py-2 align-middle">Tanggal</th>
                <th className="border border-black px-2.5 py-2 align-middle">Item</th>
                <th className="w-24 border border-black px-2 py-2 align-middle">Tipe</th>
                <th className="w-24 border border-black px-2 py-2 align-middle">Perubahan</th>
                <th className="w-24 border border-black px-2 py-2 align-middle">Saldo Akhir</th>
                <th className="w-36 border border-black px-2 py-2 align-middle">Sumber</th>
                <th className="border border-black px-2.5 py-2 align-middle">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {filteredMovements.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-black px-3 py-8 text-center text-slate-500 align-middle"
                  >
                    Belum ada riwayat mutasi stok tercatat.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="border border-black px-2 py-2 text-center font-mono text-slate-500 align-middle">
                      {idx + 1}
                    </td>
                    <td className="border border-black px-2 py-2 text-center font-mono text-[11px] align-middle">
                      {formatDisplayDateID(m.date)}
                    </td>
                    <td className="border border-black px-2.5 py-2 align-middle">
                      <p className="font-semibold text-slate-900 break-words whitespace-normal">
                        {m.itemName}
                      </p>
                      {m.itemCode && (
                        <p className="font-mono text-[10px] text-slate-500">{m.itemCode}</p>
                      )}
                    </td>
                    <td className="border border-black px-2 py-2 text-center align-middle">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                          m.type === 'in'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : m.type === 'out'
                              ? 'border-rose-200 bg-rose-50 text-rose-800'
                              : 'border-blue-200 bg-blue-50 text-blue-800'
                        }`}
                      >
                        {m.type === 'in' ? 'Masuk' : m.type === 'out' ? 'Keluar' : 'Koreksi'}
                      </span>
                    </td>
                    <td
                      className={`border border-black px-2 py-2 text-center font-mono font-bold tabular-nums align-middle ${
                        m.qtyChange > 0
                          ? 'text-emerald-700'
                          : m.qtyChange < 0
                            ? 'text-rose-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} {m.unit}
                    </td>
                    <td className="border border-black px-2 py-2 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                      {m.stockAfter} {m.unit}
                    </td>
                    <td className="border border-black px-2 py-2 text-center text-slate-700 break-words whitespace-normal align-middle">
                      {m.source}
                    </td>
                    <td className="border border-black px-2.5 py-2 text-slate-700 break-words whitespace-normal align-middle">
                      {m.note || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
