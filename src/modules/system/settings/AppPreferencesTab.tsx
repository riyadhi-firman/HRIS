import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { AppPreferences } from '../../../types';
import { DEFAULT_APP_PREFERENCES } from './appPreferencesConfig';

interface AppPreferencesTabProps {
  preferences: AppPreferences;
  onSave: (next: AppPreferences) => void;
}

export const AppPreferencesTab: React.FC<AppPreferencesTabProps> = ({
  preferences,
  onSave,
}) => {
  const [form, setForm] = useState<AppPreferences>(() => ({ ...preferences }));
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm({ ...preferences });
  }, [preferences]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      toastDurationMs: Math.max(1500, Math.min(10000, Number(form.toastDurationMs) || 3000)),
      backupReminderDays: Math.max(1, Math.min(90, Math.round(Number(form.backupReminderDays) || 7))),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    const next: AppPreferences = {
      ...DEFAULT_APP_PREFERENCES,
      lastBackupAt: form.lastBackupAt,
    };
    setForm(next);
    onSave(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Tampilan &amp; Notifikasi</p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Durasi Notifikasi Toast</span>
            <select
              value={form.toastDurationMs}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, toastDurationMs: Number(e.target.value) }))
              }
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            >
              <option value={2000}>Cepat (2 detik)</option>
              <option value={3000}>Standar (3 detik)</option>
              <option value={5000}>Lama (5 detik)</option>
              <option value={8000}>Sangat lama (8 detik)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Kerapatan Antarmuka</span>
            <select
              value={form.compactDensity ? 'compact' : 'normal'}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, compactDensity: e.target.value === 'compact' }))
              }
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="normal">Normal (Nyaman dibaca)</option>
              <option value="compact">Ringkas (Lebih banyak data per layar)</option>
            </select>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Pengingat Cadangan Data Lokal</p>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showBackupReminder}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, showBackupReminder: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
          />
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Tampilkan peringatan jika data belum di-backup
            </p>
            <p className="text-[11px] text-slate-500">
              Membantu mencegah kehilangan data karena seluruh penyimpanan berada di browser ini.
            </p>
          </div>
        </label>

        {form.showBackupReminder && (
          <label className="block max-w-xs space-y-1">
            <span className="text-xs font-semibold text-slate-700">Interval Pengingat</span>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={90}
                value={form.backupReminderDays}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    backupReminderDays: Number(e.target.value),
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 pr-12 text-xs tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                hari
              </span>
            </div>
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Preferensi disimpan.
            </span>
          )}
        </div>
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          Simpan Preferensi
        </button>
      </div>
    </form>
  );
};
