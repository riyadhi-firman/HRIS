import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { WorkHourSettings } from '../../../types';
import {
  DEFAULT_PIKET_COLOR,
  DEFAULT_PIKET_SYMBOL,
  PIKET_COLOR_PRESETS,
  getReadableTextColor,
  normalizeHexColor,
  normalizePiketSymbol,
  resolvePiketBadge,
} from '../../../utils/attendance';

interface PiketBadgeTabProps {
  workHourSettings: WorkHourSettings;
  onSave: (next: WorkHourSettings) => void;
}

export const PiketBadgeTab: React.FC<PiketBadgeTabProps> = ({
  workHourSettings,
  onSave,
}) => {
  const resolved = resolvePiketBadge(workHourSettings);
  const [symbol, setSymbol] = useState(resolved.symbol);
  const [label, setLabel] = useState(resolved.label);
  const [color, setColor] = useState(resolved.bgColor);
  const [hexDraft, setHexDraft] = useState(resolved.bgColor);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const next = resolvePiketBadge(workHourSettings);
    setSymbol(next.symbol);
    setLabel(next.label);
    setColor(next.bgColor);
    setHexDraft(next.bgColor);
  }, [workHourSettings]);

  const previewSymbol = normalizePiketSymbol(symbol);
  const previewLabel = label.trim() || 'Piket';
  const previewColor = normalizeHexColor(color, DEFAULT_PIKET_COLOR);
  const previewText = getReadableTextColor(previewColor);

  const handleSelectColor = (hex: string) => {
    const safe = normalizeHexColor(hex, DEFAULT_PIKET_COLOR);
    setColor(safe);
    setHexDraft(safe);
  };

  const handleHexChange = (raw: string) => {
    setHexDraft(raw);
    if (/^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
      setColor(raw.trim().toUpperCase());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextColor = normalizeHexColor(hexDraft, previewColor);
    const nextSymbol = normalizePiketSymbol(symbol);
    const nextLabel = previewLabel.slice(0, 40);
    onSave({
      ...workHourSettings,
      piket: {
        ...workHourSettings.piket,
        label: nextLabel,
        symbol: nextSymbol,
        color: nextColor,
      },
    });
    setSymbol(nextSymbol);
    setLabel(nextLabel);
    setColor(nextColor);
    setHexDraft(nextColor);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    setSymbol(DEFAULT_PIKET_SYMBOL);
    setLabel('Piket');
    setColor(DEFAULT_PIKET_COLOR);
    setHexDraft(DEFAULT_PIKET_COLOR);
    onSave({
      ...workHourSettings,
      piket: {
        ...workHourSettings.piket,
        label: 'Piket',
        symbol: DEFAULT_PIKET_SYMBOL,
        color: DEFAULT_PIKET_COLOR,
      },
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-slate-200 p-4 space-y-4">
        <div>
          <p className="text-xs font-bold text-slate-900">Simbol &amp; Label Tanda Piket</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Mengubah tampilan penanda piket di matriks jadwal, absensi, modal roster NOC, preset rutin, portal karyawan, dan ekspor PDF. Kode internal perhitungan payroll &amp; absensi tetap aman.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">
              Simbol di Sel Jadwal (maks. 4 karakter)
            </span>
            <input
              type="text"
              value={symbol}
              maxLength={4}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="Contoh: M, P, PKT"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">
              Nama / Label Keterangan
            </span>
            <input
              type="text"
              value={label}
              maxLength={40}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Piket, On-Call, Masuk Libur"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Warna Tanda Piket</p>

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
              aria-label="Pilih warna tanda piket"
              className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <span>Hex:</span>
            <input
              type="text"
              value={hexDraft}
              maxLength={7}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder="#4A86E8"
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
        <p className="text-xs font-bold text-slate-800">Pratinjau Tampilan</p>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Sel jadwal:</span>
            <span
              className="inline-flex h-[25px] min-w-[28px] items-center justify-center border border-black px-1 font-mono text-[11px] font-semibold"
              style={{ backgroundColor: previewColor, color: previewText }}
            >
              {previewSymbol}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Badge absensi:</span>
            <span
              className="inline-flex h-6 min-w-8 items-center justify-center rounded px-1.5 font-mono text-[11px] font-bold"
              style={{ backgroundColor: previewColor, color: previewText }}
            >
              {previewSymbol}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Legenda PDF:</span>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-800">
              {previewSymbol} = {previewLabel} ({workHourSettings.piket.start}–{workHourSettings.piket.end})
            </span>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default (M Biru)
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Tanda piket disimpan.
            </span>
          )}
        </div>
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          Simpan Tanda Piket
        </button>
      </div>
    </form>
  );
};
