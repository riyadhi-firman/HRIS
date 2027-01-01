import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { WorkHourSettings } from '../../../types';
import {
  DEFAULT_SHIFT_BADGES,
  PIKET_COLOR_PRESETS,
  SHIFT_DEFAULT_HOURS,
  ShiftBadgeCode,
  getReadableTextColor,
  normalizeHexColor,
  normalizeShiftSymbol,
  resolveShiftBadge,
} from '../../../utils/attendance';

interface PiketBadgeTabProps {
  workHourSettings: WorkHourSettings;
  onSave: (next: WorkHourSettings) => void;
}

type BadgeSlotKey =
  | 'piket'
  | 'piket1'
  | 'piket2'
  | 'piket3'
  | 'shift1'
  | 'shift2'
  | 'shift3';

const BADGE_ITEMS: Array<{
  code: ShiftBadgeCode;
  slotKey: BadgeSlotKey;
  title: string;
  placeholderLabel: string;
  placeholderSymbol: string;
}> = [
  {
    code: 'M',
    slotKey: 'piket',
    title: 'Piket Umum (M)',
    placeholderLabel: 'Piket',
    placeholderSymbol: 'M',
  },
  {
    code: 'M1',
    slotKey: 'piket1',
    title: 'Piket Shift 1 / Pagi (M1)',
    placeholderLabel: 'Piket Shift 1',
    placeholderSymbol: 'M1',
  },
  {
    code: 'M2',
    slotKey: 'piket2',
    title: 'Piket Shift 2 / Siang (M2)',
    placeholderLabel: 'Piket Shift 2',
    placeholderSymbol: 'M2',
  },
  {
    code: 'M3',
    slotKey: 'piket3',
    title: 'Piket Shift 3 / Malam (M3)',
    placeholderLabel: 'Piket Shift 3',
    placeholderSymbol: 'M3',
  },
  {
    code: '1',
    slotKey: 'shift1',
    title: 'Shift 1 / Pagi (1)',
    placeholderLabel: 'Shift 1',
    placeholderSymbol: '1',
  },
  {
    code: '2',
    slotKey: 'shift2',
    title: 'Shift 2 / Siang (2)',
    placeholderLabel: 'Shift 2',
    placeholderSymbol: '2',
  },
  {
    code: '3',
    slotKey: 'shift3',
    title: 'Shift 3 / Malam (3)',
    placeholderLabel: 'Shift 3',
    placeholderSymbol: '3',
  },
];

interface BadgeDraft {
  symbol: string;
  label: string;
  color: string;
  hexDraft: string;
}

function buildInitialDrafts(settings: WorkHourSettings): Record<ShiftBadgeCode, BadgeDraft> {
  const build = (code: ShiftBadgeCode): BadgeDraft => {
    const resolved = resolveShiftBadge(code, settings);
    return {
      symbol: resolved.symbol,
      label: resolved.label,
      color: resolved.bgColor,
      hexDraft: resolved.bgColor,
    };
  };
  return {
    '1': build('1'),
    '2': build('2'),
    '3': build('3'),
    M: build('M'),
    M1: build('M1'),
    M2: build('M2'),
    M3: build('M3'),
  };
}

function getSlotWithFallback(settings: WorkHourSettings, code: ShiftBadgeCode, slotKey: BadgeSlotKey) {
  const existing = settings[slotKey];
  if (existing) return existing;
  const fallbackHours = SHIFT_DEFAULT_HOURS[code];
  const def = DEFAULT_SHIFT_BADGES[code];
  return {
    label: def.label,
    start: fallbackHours?.start ?? '08:00',
    end: fallbackHours?.end ?? '17:00',
    symbol: def.symbol,
    color: def.color,
  };
}

export const PiketBadgeTab: React.FC<PiketBadgeTabProps> = ({
  workHourSettings,
  onSave,
}) => {
  const [selectedCode, setSelectedCode] = useState<ShiftBadgeCode>('M1');
  const [drafts, setDrafts] = useState<Record<ShiftBadgeCode, BadgeDraft>>(() =>
    buildInitialDrafts(workHourSettings),
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDrafts(buildInitialDrafts(workHourSettings));
  }, [workHourSettings]);

  const activeItem = BADGE_ITEMS.find((item) => item.code === selectedCode) ?? BADGE_ITEMS[0];
  const activeDraft = drafts[selectedCode];
  const activeDefault = DEFAULT_SHIFT_BADGES[selectedCode];

  const previewSymbol = normalizeShiftSymbol(activeDraft.symbol, activeDefault.symbol);
  const previewLabel = activeDraft.label.trim() || activeDefault.label;
  const previewColor = normalizeHexColor(activeDraft.color, activeDefault.color);
  const previewText = getReadableTextColor(previewColor);

  const updateActiveDraft = (patch: Partial<BadgeDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [selectedCode]: { ...prev[selectedCode], ...patch },
    }));
  };

  const handleSelectColor = (hex: string) => {
    const safe = normalizeHexColor(hex, activeDefault.color);
    updateActiveDraft({ color: safe, hexDraft: safe });
  };

  const handleHexChange = (raw: string) => {
    if (/^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
      updateActiveDraft({ hexDraft: raw, color: raw.trim().toUpperCase() });
    } else {
      updateActiveDraft({ hexDraft: raw });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizeOne = (code: ShiftBadgeCode, slotKey: BadgeSlotKey) => {
      const def = DEFAULT_SHIFT_BADGES[code];
      const base = getSlotWithFallback(workHourSettings, code, slotKey);
      const d = drafts[code];
      const nextSymbol = normalizeShiftSymbol(d.symbol, def.symbol);
      const nextLabel = (d.label.trim() || def.label).slice(0, 40);
      const nextColor = normalizeHexColor(d.hexDraft, normalizeHexColor(d.color, def.color));
      return {
        ...base,
        symbol: nextSymbol,
        label: nextLabel,
        color: nextColor,
      };
    };

    const nextSettings: WorkHourSettings = {
      ...workHourSettings,
      piket: normalizeOne('M', 'piket'),
      piket1: normalizeOne('M1', 'piket1'),
      piket2: normalizeOne('M2', 'piket2'),
      piket3: normalizeOne('M3', 'piket3'),
      shift1: normalizeOne('1', 'shift1'),
      shift2: normalizeOne('2', 'shift2'),
      shift3: normalizeOne('3', 'shift3'),
    };
    onSave(nextSettings);
    setDrafts(buildInitialDrafts(nextSettings));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResetAll = () => {
    const resetOne = (code: ShiftBadgeCode, slotKey: BadgeSlotKey) => ({
      ...getSlotWithFallback(workHourSettings, code, slotKey),
      label: DEFAULT_SHIFT_BADGES[code].label,
      symbol: DEFAULT_SHIFT_BADGES[code].symbol,
      color: DEFAULT_SHIFT_BADGES[code].color,
    });
    const nextSettings: WorkHourSettings = {
      ...workHourSettings,
      piket: resetOne('M', 'piket'),
      piket1: resetOne('M1', 'piket1'),
      piket2: resetOne('M2', 'piket2'),
      piket3: resetOne('M3', 'piket3'),
      shift1: resetOne('1', 'shift1'),
      shift2: resetOne('2', 'shift2'),
      shift3: resetOne('3', 'shift3'),
    };
    onSave(nextSettings);
    setDrafts(buildInitialDrafts(nextSettings));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Selector for Piket / Piket Shift 1-3 / Shift 1-3 */}
      <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
        <div>
          <p className="text-xs font-bold text-slate-900">
            Pilih Label yang Akan Diatur (Piket, Piket Shift 1–3 &amp; Shift 1–3)
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Kode Piket (`M`, `M1`, `M2`, `M3`) otomatis terhitung sebagai bonus piket hari libur di payroll dan bebas peringatan bentrok libur nasional.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BADGE_ITEMS.map((item) => {
            const d = drafts[item.code];
            const def = DEFAULT_SHIFT_BADGES[item.code];
            const sym = normalizeShiftSymbol(d.symbol, def.symbol);
            const lbl = d.label.trim() || def.label;
            const bg = normalizeHexColor(d.color, def.color);
            const fg = getReadableTextColor(bg);
            const active = selectedCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setSelectedCode(item.code)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#163A6C] bg-[#163A6C]/5 ring-1 ring-[#163A6C]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <span
                  style={{ backgroundColor: bg, color: fg }}
                  className="inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded border border-black/10 px-1 font-mono text-[11px] font-bold"
                >
                  {sym}
                </span>
                <span className="min-w-0 truncate text-[11px] font-semibold text-slate-800">
                  {lbl}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active badge editor */}
      <div className="rounded-xl border border-slate-200 p-4 space-y-4">
        <p className="text-xs font-bold text-slate-900">
          Simbol &amp; Label — {activeItem.title}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">
              Simbol di Sel Jadwal (maks. 4 karakter)
            </span>
            <input
              type="text"
              value={activeDraft.symbol}
              maxLength={4}
              onChange={(e) => updateActiveDraft({ symbol: e.target.value })}
              placeholder={`Contoh: ${activeItem.placeholderSymbol}`}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">
              Nama / Label Keterangan
            </span>
            <input
              type="text"
              value={activeDraft.label}
              maxLength={40}
              onChange={(e) => updateActiveDraft({ label: e.target.value })}
              placeholder={`Contoh: ${activeItem.placeholderLabel}`}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Warna Badge — {activeItem.title}</p>

        <div className="flex flex-wrap gap-2">
          {PIKET_COLOR_PRESETS.map((preset) => {
            const active = previewColor === preset.hex.toUpperCase();
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => handleSelectColor(preset.hex)}
                title={`${preset.label} (${preset.hex})`}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <span
                  className="inline-block h-3.5 w-3.5 rounded-sm border border-black/10"
                  style={{ backgroundColor: preset.hex }}
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span>Warna bebas:</span>
            <input
              type="color"
              value={previewColor}
              onChange={(e) => handleSelectColor(e.target.value)}
              aria-label={`Pilih warna ${activeItem.title}`}
              className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <span>Hex:</span>
            <input
              type="text"
              value={activeDraft.hexDraft}
              maxLength={7}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder={activeDefault.color}
              className="h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <span className="text-[11px] text-slate-500">
            Warna teks (putih/gelap) disesuaikan otomatis agar tetap terbaca jelas.
          </span>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
        <p className="text-xs font-bold text-slate-800">Pratinjau Perbandingan Semua Shift &amp; Piket</p>
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
          {BADGE_ITEMS.map((item) => {
            const d = drafts[item.code];
            const def = DEFAULT_SHIFT_BADGES[item.code];
            const sym = normalizeShiftSymbol(d.symbol, def.symbol);
            const lbl = d.label.trim() || def.label;
            const bg = normalizeHexColor(d.color, def.color);
            const fg = getReadableTextColor(bg);
            const slot = getSlotWithFallback(workHourSettings, item.code, item.slotKey);
            return (
              <span
                key={item.code}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1"
              >
                <span
                  className="inline-flex h-[22px] min-w-[26px] items-center justify-center border border-black px-1 font-mono text-[11px] font-semibold"
                  style={{ backgroundColor: bg, color: fg }}
                >
                  {sym}
                </span>
                <span className="font-mono text-[11px] text-slate-800">
                  {lbl} ({slot.start}–{slot.end})
                </span>
              </span>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-500">
          Aktif: <strong className="text-slate-800">{previewSymbol}</strong> = {previewLabel} · Kontras teks otomatis:{' '}
          <span className="font-mono">{previewText}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Semua Default
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Label &amp; warna shift disimpan.
            </span>
          )}
        </div>
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          Simpan Label &amp; Warna
        </button>
      </div>
    </form>
  );
};
