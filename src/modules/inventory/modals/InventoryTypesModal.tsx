import React from 'react';
import { Check, Pencil, Plus, RotateCcw, Tags, Trash2, X } from 'lucide-react';
import { getInventoryTypeStyle } from '../../../utils/inventoryTypes';

interface InventoryTypesModalProps {
  allTypes: string[];
  typeCounts: Map<string, number>;
  newTypeName: string;
  editingTypeOld: string | null;
  editingTypeVal: string;
  onChangeNewTypeName: (val: string) => void;
  onStartEditType: (typeName: string) => void;
  onChangeEditingTypeVal: (val: string) => void;
  onCancelEditType: () => void;
  onAddInventoryType?: (label: string) => void;
  onRenameInventoryType?: (oldLabel: string, newLabel: string) => void;
  onDeleteInventoryType?: (label: string) => void;
  onResetInventoryTypes?: () => void;
  onClose: () => void;
}

export const InventoryTypesModal: React.FC<InventoryTypesModalProps> = ({
  allTypes,
  typeCounts,
  newTypeName,
  editingTypeOld,
  editingTypeVal,
  onChangeNewTypeName,
  onStartEditType,
  onChangeEditingTypeVal,
  onCancelEditType,
  onAddInventoryType,
  onRenameInventoryType,
  onDeleteInventoryType,
  onResetInventoryTypes,
  onClose,
}) => {
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4" />
            <div>
              <h3 className="text-sm font-bold">Kelola Jenis Inventory &amp; Aset</h3>
              <p className="text-[10px] text-white/75">
                Termasuk kategori standar ISP &amp; bebas tambah jenis custom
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

        <div className="space-y-3 overflow-y-auto p-5 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newTypeName.trim();
              if (!clean) return;
              onAddInventoryType?.(clean);
              onChangeNewTypeName('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newTypeName}
              onChange={(e) => onChangeNewTypeName(e.target.value)}
              placeholder="Tambah jenis custom, mis. Tower & Mounting, Server..."
              className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {allTypes.map((typeName) => {
              const used = typeCounts.get(typeName) ?? 0;
              const isEditing = editingTypeOld === typeName;
              return (
                <div
                  key={typeName}
                  className="flex items-center justify-between gap-2 px-3 py-2"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        value={editingTypeVal}
                        onChange={(e) => onChangeEditingTypeVal(e.target.value)}
                        className="h-8 flex-1 rounded border border-[#163A6C] px-2 text-xs focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editingTypeVal.trim()) {
                            onRenameInventoryType?.(typeName, editingTypeVal.trim());
                          }
                          onCancelEditType();
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        title="Simpan perubahan"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEditType}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        title="Batal"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${getInventoryTypeStyle(typeName)}`}
                        >
                          {typeName}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {used} item
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {onRenameInventoryType && (
                          <button
                            type="button"
                            onClick={() => onStartEditType(typeName)}
                            title={`Ubah nama ${typeName}`}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {onDeleteInventoryType && (
                          <button
                            type="button"
                            disabled={used > 0 || allTypes.length <= 1}
                            onClick={() => onDeleteInventoryType(typeName)}
                            title={
                              used > 0
                                ? `Masih dipakai oleh ${used} item`
                                : `Hapus ${typeName}`
                            }
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {onResetInventoryTypes ? (
              <button
                type="button"
                onClick={onResetInventoryTypes}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Pulihkan Default ISP
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
