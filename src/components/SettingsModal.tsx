import React, { useEffect, useRef, useState } from 'react';
import { Database, Download, RotateCcw, Send, Upload, X } from 'lucide-react';
import { AppState, TelegramSettings } from '../types';
import { exportStateBackup, parseBackupFile } from '../utils/storage';
import { TelegramSettingsPanel } from './TelegramSettingsPanel';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  initialTab?: 'backup' | 'telegram';
  onImportState: (next: AppState) => void;
  onResetState: () => void;
  onUpdateTelegramSettings?: (next: TelegramSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  state,
  initialTab = 'backup',
  onImportState,
  onResetState,
  onUpdateTelegramSettings,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'backup' | 'telegram'>(initialTab);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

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
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ${
          tab === 'telegram' ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {tab === 'telegram' ? 'Integrasi Telegram Bot' : 'Cadangan & Data Lokal'}
            </h3>
            <p className="text-xs text-slate-500">
              {tab === 'telegram'
                ? 'Atur notifikasi otomatis, grup default, dan routing per divisi.'
                : 'Seluruh perubahan tersimpan otomatis di penyimpanan browser Anda.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              setMessage(null);
              onClose();
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'backup'
                ? 'bg-white text-[#163A6C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Cadangan Data
          </button>
          <button
            type="button"
            onClick={() => setTab('telegram')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'telegram'
                ? 'bg-white text-[#0088cc] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            Integrasi Telegram
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'telegram' && onUpdateTelegramSettings ? (
            <TelegramSettingsPanel
              settings={state.telegramSettings}
              onUpdateSettings={onUpdateTelegramSettings}
              companyName={state.company.name}
              divisions={state.divisions}
            />
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 p-3.5">
                <p className="text-xs font-bold text-slate-900">Export / Import Backup JSON</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Simpan salinan penuh struktur divisi, karyawan, jadwal, cuti, dan absensi.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      exportStateBackup(state);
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

              <div className="rounded-lg border border-red-200 bg-red-50/40 p-3.5">
                <p className="text-xs font-bold text-red-900">Kosongkan Semua Data</p>
                <p className="mt-0.5 text-xs text-red-700/90">
                  Menghapus seluruh data perusahaan, divisi, karyawan, jadwal kerja, hari libur, cuti, dan absensi.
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
          )}
        </div>
      </div>
    </div>
  );
};
