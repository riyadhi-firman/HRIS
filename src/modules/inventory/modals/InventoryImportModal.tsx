import React from 'react';
import { Download, Upload, X } from 'lucide-react';
import { ToolMaterialItem } from '../../../types';
import { downloadToolsTemplate } from '../../../utils/masterExcel';

interface InventoryImportModalProps {
  importInputRef: React.RefObject<HTMLInputElement | null>;
  importFileName: string;
  importError: string;
  importItems: Array<Omit<ToolMaterialItem, 'id'>>;
  importSkipped: number;
  importMode: 'append' | 'replace';
  onSelectExcelFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeMode: (mode: 'append' | 'replace') => void;
  onConfirmImport: () => void;
  onClose: () => void;
}

export const InventoryImportModal: React.FC<InventoryImportModalProps> = ({
  importInputRef,
  importFileName,
  importError,
  importItems,
  importSkipped,
  importMode,
  onSelectExcelFile,
  onChangeMode,
  onConfirmImport,
  onClose,
}) => {
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Import Excel Inventory &amp; Aset
            </h3>
            <p className="text-xs text-slate-500">
              Unggah file .xlsx / .xls sesuai template (mendukung barcode, SN, gudang, batas min, dan harga satuan).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
            <div className="flex items-center gap-2">
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={onSelectExcelFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Pilih File Excel
              </button>
              {importFileName && (
                <span className="break-words text-xs font-medium text-slate-700">
                  {importFileName}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={downloadToolsTemplate}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Template
            </button>
          </div>

          {importError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {importError}
            </p>
          )}

          {importItems.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-800">
                  {importItems.length} item siap diimpor
                  {importSkipped > 0 ? ` (${importSkipped} baris kosong dilewati)` : ''}
                </span>
                <div className="inline-flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={importMode === 'append'}
                      onChange={() => onChangeMode('append')}
                    />
                    <span>Tambahkan</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={importMode === 'replace'}
                      onChange={() => onChangeMode('replace')}
                    />
                    <span className="text-red-700">Ganti semua</span>
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse border border-black text-left text-[11px] text-black">
                  <thead>
                    <tr className="bg-slate-100 text-center font-bold uppercase text-slate-800">
                      <th className="border border-black px-2 py-1.5">Kode</th>
                      <th className="border border-black px-2 py-1.5">Nama</th>
                      <th className="border border-black px-2 py-1.5">Jenis</th>
                      <th className="border border-black px-2 py-1.5">Satuan</th>
                      <th className="border border-black px-2 py-1.5">Stok</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importItems.map((it, i) => (
                      <tr key={`${it.name}-${i}`} className="align-middle">
                        <td className="border border-black px-2 py-1 text-center font-mono">
                          {it.code || '-'}
                        </td>
                        <td className="border border-black px-2 py-1 break-words font-semibold">
                          {it.name}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {it.type}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {it.unit}
                        </td>
                        <td className="border border-black px-2 py-1 text-center font-mono tabular-nums">
                          {it.stock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={importItems.length === 0}
            onClick={onConfirmImport}
            className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
          >
            Impor {importItems.length > 0 ? `${importItems.length} Item` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
