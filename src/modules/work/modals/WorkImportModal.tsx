import React from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { Division } from '../../../types';
import { downloadWorkTasksTemplate, ParsedExcelRow } from '../../../utils/workTaskExcel';

interface WorkImportModalProps {
  importInputRef: React.RefObject<HTMLInputElement | null>;
  importFileName: string;
  importLoading: boolean;
  importError: string;
  importRows: ParsedExcelRow[];
  importSkipped: number;
  importMode: 'append' | 'replace';
  divisionMap: Map<string, Division>;
  onSelectExcelFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeMode: (mode: 'append' | 'replace') => void;
  onConfirmImport: () => void;
  onClose: () => void;
  renderTeam: (assigneeIds: string[]) => React.ReactNode;
  renderToolsMaterials: (toolsText: string) => React.ReactNode;
}

export const WorkImportModal: React.FC<WorkImportModalProps> = ({
  importInputRef,
  importFileName,
  importLoading,
  importError,
  importRows,
  importSkipped,
  importMode,
  divisionMap,
  onSelectExcelFile,
  onChangeMode,
  onConfirmImport,
  onClose,
  renderTeam,
  renderToolsMaterials,
}) => {
  const unmatchedTeam = Array.from(
    new Set(importRows.flatMap((r) => r.unmatchedTeamNames)),
  );
  const unmatchedDivs = Array.from(
    new Set(importRows.map((r) => r.unmatchedDivisionText).filter(Boolean)),
  );

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Import Jadwal Pekerjaan dari Excel
            </h3>
            <p className="text-xs text-slate-500">
              Unggah file <strong>.xlsx</strong>, <strong>.xls</strong>, atau <strong>.csv</strong>. Gunakan template resmi agar seluruh kolom langsung cocok.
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

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-slate-800">
                {importFileName ? `File dipilih: ${importFileName}` : 'Pilih file Excel untuk diimpor'}
              </p>
              <p className="text-[11px] text-slate-500">
                Kolom wajib: <strong>Pekerjaan</strong>. Kolom Tim otomatis dicocokkan dengan nama di Data Karyawan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadWorkTasksTemplate}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Unduh Template Excel
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={onSelectExcelFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                {importFileName ? 'Ganti File' : 'Pilih File Excel'}
              </button>
            </div>
          </div>

          {importLoading && (
            <p className="py-4 text-center text-xs font-medium text-slate-600">
              Membaca isi file Excel...
            </p>
          )}

          {importError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {importError}
            </p>
          )}

          {importRows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                  <span>
                    <strong className="font-bold text-emerald-700 tabular-nums">
                      {importRows.length}
                    </strong>{' '}
                    baris siap diimpor
                  </span>
                  {importSkipped > 0 && (
                    <span className="text-amber-700 tabular-nums">
                      · {importSkipped} baris dilewati (Pekerjaan kosong)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => onChangeMode('append')}
                      className="text-[#163A6C]"
                    />
                    Tambahkan ke data ada
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => onChangeMode('replace')}
                      className="text-[#163A6C]"
                    />
                    Ganti seluruh data
                  </label>
                </div>
              </div>

              {(unmatchedTeam.length > 0 || unmatchedDivs.length > 0) && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900 space-y-1">
                  {unmatchedTeam.length > 0 && (
                    <p>
                      <strong>Nama karyawan di kolom Tim tidak ditemukan:</strong>{' '}
                      {unmatchedTeam.join(', ')} (dilewati — tambahkan dulu di Data Karyawan jika ingin terhubung).
                    </p>
                  )}
                  {unmatchedDivs.length > 0 && (
                    <p>
                      <strong>Divisi tidak ditemukan:</strong>{' '}
                      {unmatchedDivs.join(', ')} (dibiarkan kosong).
                    </p>
                  )}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse border border-black text-left text-[11px] text-black">
                  <thead>
                    <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase tracking-wide text-slate-800">
                      <th className="w-9 border border-black px-2 py-2 text-center">No</th>
                      <th className="w-[100px] border border-black px-2 py-2 text-center">Tanggal</th>
                      <th className="border border-black px-2.5 py-2">Kategori &amp; Pekerjaan</th>
                      <th className="border border-black px-2.5 py-2">Pelanggan</th>
                      <th className="border border-black px-2.5 py-2">Divisi</th>
                      <th className="border border-black px-2.5 py-2">Tim</th>
                      <th className="border border-black px-2.5 py-2">Tool / Material</th>
                      <th className="border border-black px-2 py-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.slice(0, 50).map((row, idx) => {
                      const t = row.task;
                      const div = divisionMap.get(t.divisionId);
                      return (
                        <tr key={idx} className="align-middle">
                          <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                            {t.date}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                            {t.category && (
                              <p className="text-[10px] font-bold uppercase text-[#163A6C]">
                                {t.category}
                              </p>
                            )}
                            <p className="font-semibold">{t.title}</p>
                          </td>
                          <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                            {t.customerName || '-'}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                            {div ? div.code : '-'}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                            {renderTeam(t.assigneeIds)}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 break-words whitespace-normal">
                            {renderToolsMaterials(t.toolsMaterials)}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">
                            {t.status}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {importRows.length > 50 && (
                  <p className="mt-1.5 text-center text-[11px] text-slate-500">
                    Menampilkan 50 baris pertama dari total {importRows.length} baris.
                  </p>
                )}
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
            disabled={importRows.length === 0}
            onClick={onConfirmImport}
            className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
          >
            Import {importRows.length > 0 ? `${importRows.length} Pekerjaan` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
