import React, { useMemo, useRef, useState } from 'react';
import { Download, HardDrive, RotateCcw, Upload } from 'lucide-react';
import { AppPreferences, AppState } from '../../../types';
import { exportStateBackup, parseBackupFile } from '../../../utils/storage';
import {
  formatStorageBytes,
  getLocalStorageUsageBytes,
  isBackupOverdue,
} from './appPreferencesConfig';

interface BackupDataTabProps {
  state: AppState;
  preferences: AppPreferences;
  onImportState: (next: AppState) => void;
  onResetState: () => void;
  onBackupExported: () => void;
}

const ESTIMATED_QUOTA_BYTES = 5 * 1024 * 1024; // ~5 MB standard browser localStorage quota

export const BackupDataTab: React.FC<BackupDataTabProps> = ({
  state,
  preferences,
  onImportState,
  onResetState,
  onBackupExported,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const usedBytes = useMemo(() => getLocalStorageUsageBytes(), [state]);
  const usedPct = Math.min(100, (usedBytes / ESTIMATED_QUOTA_BYTES) * 100);
  const overdue = isBackupOverdue(preferences);

  const summaryItems = [
    { label: 'Divisi', value: state.divisions.length },
    { label: 'Karyawan', value: state.employees.length },
    { label: 'Jadwal Tugas', value: state.workTasks.length },
    { label: 'Pelanggan', value: state.customersCatalog.length },
    { label: 'Item Inventory', value: state.toolsMaterialsCatalog.length },
    { label: 'PO / Invoice', value: (state.customerPos?.length ?? 0) + (state.projectInvoices?.length ?? 0) },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseBackupFile(String(reader.result ?? ''));
      if (!parsed) {
        setMessage({ type: 'err', text: 'File JSON backup tidak valid.' });
        return;
      }
      onImportState(parsed);
      setMessage({ type: 'ok', text: 'Data backup berhasil dipulihkan.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900">
            <HardDrive className="h-4 w-4 text-[#163A6C]" />
            Penggunaan Penyimpanan Lokal
          </span>
          <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
            {formatStorageBytes(usedBytes)} / ~5 MB ({usedPct.toFixed(1)}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all ${
              usedPct > 80 ? 'bg-rose-600' : usedPct > 55 ? 'bg-amber-500' : 'bg-[#163A6C]'
            }`}
            style={{ width: `${Math.max(2, usedPct)}%` }}
          />
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6">
          {summaryItems.map((it) => (
            <div
              key={it.label}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-center"
            >
              <p className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                {it.value}
              </p>
              <p className="text-[10px] font-medium text-slate-500">{it.label}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-600">
            Backup terakhir:{' '}
            <strong>
              {preferences.lastBackupAt
                ? new Date(preferences.lastBackupAt).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'Belum pernah'}
            </strong>
          </span>
          {overdue && (
            <span className="font-semibold text-amber-700">
              Disarankan mengunduh cadangan baru.
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-bold text-slate-900">Export / Import Backup JSON</p>
        <p className="mt-0.5 text-xs text-slate-500">
          Simpan salinan penuh seluruh data perusahaan, SDM, jadwal, inventory, penjualan, dan pengaturan.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              exportStateBackup(state);
              onBackupExported();
              setMessage({ type: 'ok', text: 'File backup JSON berhasil diunduh.' });
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download Backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Pulihkan JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
        <p className="text-xs font-bold text-red-900">Kosongkan Semua Data</p>
        <p className="mt-0.5 text-xs text-red-700/90">
          Menghapus seluruh data perusahaan, divisi, karyawan, jadwal kerja, hari libur, cuti, absensi, dan modul operasional.
        </p>
        <div className="mt-3 flex items-center gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Hapus Semua Data
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onResetState();
                  setConfirmReset(false);
                  setMessage({ type: 'ok', text: 'Seluruh data berhasil dihapus.' });
                }}
                className="inline-flex h-8 items-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                Ya, Hapus Sekarang
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
            </>
          )}
        </div>
      </div>

      {message && (
        <p
          className={`text-xs font-medium ${
            message.type === 'ok' ? 'text-emerald-700' : 'text-red-600'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};
