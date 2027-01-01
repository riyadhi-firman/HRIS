import React, { useEffect, useState } from 'react';
import {
  Building2,
  Database,
  FileText,
  Palette,
  Send,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AppPreferences,
  AppState,
  CompanyProfile,
  TelegramSettings,
  WorkHourSettings,
} from '../types';
import {
  AppPreferencesTab,
  BackupDataTab,
  CompanyProfileTab,
  DocumentSpkTab,
  PiketBadgeTab,
  resolveAppPreferences,
} from '../modules/system';
import { cloneDefaultWorkHourSettings } from '../data/seed';
import { TelegramSettingsPanel } from './TelegramSettingsPanel';

export type SettingsTabId = 'company' | 'documents' | 'preferences' | 'piket' | 'telegram' | 'backup';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  initialTab?: SettingsTabId;
  onImportState: (next: AppState) => void;
  onResetState: () => void;
  onUpdateCompany?: (next: CompanyProfile) => void;
  onUpdateAppPreferences?: (next: AppPreferences) => void;
  onUpdateWorkHourSettings?: (next: WorkHourSettings) => void;
  onUpdateTelegramSettings?: (next: TelegramSettings) => void;
}

const SETTINGS_TABS: Array<{
  id: SettingsTabId;
  label: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'company',
    label: 'Profil Perusahaan',
    title: 'Profil Perusahaan',
    subtitle: 'Identitas, logo, pimpinan, dan kuota cuti tahunan default.',
    icon: Building2,
  },
  {
    id: 'documents',
    label: 'Dokumen & SPK',
    title: 'Dokumen, SPK & Tagihan',
    subtitle: 'Format nomor SPK, penandatangan default, tarif PPN, dan rekening invoice.',
    icon: FileText,
  },
  {
    id: 'preferences',
    label: 'Preferensi',
    title: 'Preferensi Aplikasi',
    subtitle: 'Durasi notifikasi, kerapatan tampilan, dan pengingat cadangan data.',
    icon: SlidersHorizontal,
  },
  {
    id: 'piket',
    label: 'Label Shift & Piket',
    title: 'Simbol, Label & Warna Piket Shift 1–3',
    subtitle: 'Bedakan huruf/simbol, label, dan warna Piket Umum, Piket Shift 1–3, dan Shift 1–3 di jadwal & PDF.',
    icon: Palette,
  },
  {
    id: 'telegram',
    label: 'Integrasi Telegram',
    title: 'Integrasi Telegram Bot',
    subtitle: 'Atur notifikasi otomatis, grup default, dan routing per divisi.',
    icon: Send,
  },
  {
    id: 'backup',
    label: 'Cadangan & Data',
    title: 'Cadangan & Data Lokal',
    subtitle: 'Pantau kapasitas browser, ekspor/impor JSON, atau reset data.',
    icon: Database,
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  state,
  initialTab = 'company',
  onImportState,
  onResetState,
  onUpdateCompany,
  onUpdateAppPreferences,
  onUpdateWorkHourSettings,
  onUpdateTelegramSettings,
}) => {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const preferences = resolveAppPreferences(state.appPreferences);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const activeMeta = SETTINGS_TABS.find((t) => t.id === tab) ?? SETTINGS_TABS[0];

  const handleSaveCompany = (next: CompanyProfile) => {
    onUpdateCompany?.(next);
  };

  const handleSavePreferences = (next: AppPreferences) => {
    onUpdateAppPreferences?.(next);
  };

  const handleBackupExported = () => {
    onUpdateAppPreferences?.({
      ...preferences,
      lastBackupAt: new Date().toISOString(),
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#163A6C] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Settings className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">Pengaturan Aplikasi</h3>
              <p className="text-xs text-white/75">
                {activeMeta.title} — {activeMeta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body with Sidebar Tabs (desktop) / Horizontal Tabs (mobile) */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav
            aria-label="Menu pengaturan"
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 p-2.5 md:w-56 md:flex-col md:overflow-x-visible md:overflow-y-auto md:border-b-0 md:border-r md:p-3"
          >
            {SETTINGS_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer md:w-full ${
                    active
                      ? 'bg-[#163A6C] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {tab === 'company' && (
              <CompanyProfileTab company={state.company} onSave={handleSaveCompany} />
            )}

            {tab === 'documents' && (
              <DocumentSpkTab
                company={state.company}
                preferences={preferences}
                onSaveCompany={handleSaveCompany}
                onSavePreferences={handleSavePreferences}
              />
            )}

            {tab === 'preferences' && (
              <AppPreferencesTab
                preferences={preferences}
                onSave={handleSavePreferences}
              />
            )}

            {tab === 'piket' && onUpdateWorkHourSettings && (
              <PiketBadgeTab
                workHourSettings={state.workHourSettings ?? cloneDefaultWorkHourSettings()}
                onSave={onUpdateWorkHourSettings}
              />
            )}

            {tab === 'telegram' && onUpdateTelegramSettings && (
              <TelegramSettingsPanel
                settings={state.telegramSettings}
                onUpdateSettings={onUpdateTelegramSettings}
                companyName={state.company.name}
                divisions={state.divisions}
              />
            )}

            {tab === 'backup' && (
              <BackupDataTab
                state={state}
                preferences={preferences}
                onImportState={onImportState}
                onResetState={onResetState}
                onBackupExported={handleBackupExported}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
