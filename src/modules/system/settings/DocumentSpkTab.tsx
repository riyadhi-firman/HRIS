import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { AppPreferences, CompanyProfile } from '../../../types';
import { DEFAULT_APP_PREFERENCES } from './appPreferencesConfig';

interface DocumentSpkTabProps {
  company: CompanyProfile;
  preferences: AppPreferences;
  onSaveCompany: (next: CompanyProfile) => void;
  onSavePreferences: (next: AppPreferences) => void;
}

const DEFAULT_SPK_FORMAT = 'SPK/{SEQ}/{DIV}/{MM}/{YYYY}';

function buildSpkPreview(format: string, seqStart: number): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  const seq = String(Math.max(1, seqStart)).padStart(3, '0');
  return (format || DEFAULT_SPK_FORMAT)
    .replaceAll('{SEQ}', seq)
    .replaceAll('{DIV}', 'FO')
    .replaceAll('{MM}', mm)
    .replaceAll('{YYYY}', yyyy);
}

export const DocumentSpkTab: React.FC<DocumentSpkTabProps> = ({
  company,
  preferences,
  onSaveCompany,
  onSavePreferences,
}) => {
  const [spkFormat, setSpkFormat] = useState(company.spkFormat || DEFAULT_SPK_FORMAT);
  const [spkSeqStart, setSpkSeqStart] = useState(company.spkSeqStart ?? 1);
  const [sig1Title, setSig1Title] = useState(
    company.spkSignatory1Title || 'Koordinator / Pemberi Tugas',
  );
  const [sig1Name, setSig1Name] = useState(company.spkSignatory1Name || '');
  const [sig2Title, setSig2Title] = useState(
    company.spkSignatory2Title || 'Perwakilan Tim / Teknisi',
  );
  const [sig2Name, setSig2Name] = useState(company.spkSignatory2Name || '');
  const [sig3Title, setSig3Title] = useState(company.spkSignatory3Title || 'PIC Pelanggan');
  const [sig3Name, setSig3Name] = useState(company.spkSignatory3Name || '');
  const [spkFooterNote, setSpkFooterNote] = useState(company.spkFooterNote || '');
  const [defaultPpnPercent, setDefaultPpnPercent] = useState(preferences.defaultPpnPercent);
  const [defaultInvoiceDueDays, setDefaultInvoiceDueDays] = useState(
    preferences.defaultInvoiceDueDays,
  );
  const [defaultBankInfo, setDefaultBankInfo] = useState(preferences.defaultBankInfo);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setSpkFormat(company.spkFormat || DEFAULT_SPK_FORMAT);
    setSpkSeqStart(company.spkSeqStart ?? 1);
    setSig1Title(company.spkSignatory1Title || 'Koordinator / Pemberi Tugas');
    setSig1Name(company.spkSignatory1Name || '');
    setSig2Title(company.spkSignatory2Title || 'Perwakilan Tim / Teknisi');
    setSig2Name(company.spkSignatory2Name || '');
    setSig3Title(company.spkSignatory3Title || 'PIC Pelanggan');
    setSig3Name(company.spkSignatory3Name || '');
    setSpkFooterNote(company.spkFooterNote || '');
  }, [company]);

  useEffect(() => {
    setDefaultPpnPercent(preferences.defaultPpnPercent);
    setDefaultInvoiceDueDays(preferences.defaultInvoiceDueDays);
    setDefaultBankInfo(preferences.defaultBankInfo);
  }, [preferences]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCompany({
      ...company,
      spkFormat: spkFormat.trim() || DEFAULT_SPK_FORMAT,
      spkSeqStart: Math.max(1, Math.round(Number(spkSeqStart) || 1)),
      spkSignatory1Title: sig1Title.trim(),
      spkSignatory1Name: sig1Name.trim(),
      spkSignatory2Title: sig2Title.trim(),
      spkSignatory2Name: sig2Name.trim(),
      spkSignatory3Title: sig3Title.trim(),
      spkSignatory3Name: sig3Name.trim(),
      spkFooterNote: spkFooterNote.trim(),
    });
    onSavePreferences({
      ...preferences,
      defaultPpnPercent: Math.max(0, Math.min(100, Number(defaultPpnPercent) || 0)),
      defaultInvoiceDueDays: Math.max(1, Math.min(365, Math.round(Number(defaultInvoiceDueDays) || 14))),
      defaultBankInfo: defaultBankInfo.trim() || DEFAULT_APP_PREFERENCES.defaultBankInfo,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-slate-900">Format Penomoran SPK / Surat Tugas</p>
            <p className="text-[11px] text-slate-500">
              Token tersedia: <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">{'{SEQ}'}</code>{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">{'{DIV}'}</code>{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">{'{MM}'}</code>{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">{'{YYYY}'}</code>
            </p>
          </div>
          <span className="rounded-md border border-[#163A6C]/20 bg-[#163A6C]/5 px-2.5 py-1 font-mono text-[11px] font-bold text-[#163A6C]">
            {buildSpkPreview(spkFormat, spkSeqStart)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-semibold text-slate-700">Template Format Nomor</span>
            <input
              type="text"
              value={spkFormat}
              onChange={(e) => setSpkFormat(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Nomor Urut Awal</span>
            <input
              type="number"
              min={1}
              value={spkSeqStart}
              onChange={(e) => setSpkSeqStart(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Penandatangan Default SPK</p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={sig1Title}
            onChange={(e) => setSig1Title(e.target.value)}
            placeholder="Jabatan Penandatangan 1"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={sig1Name}
            onChange={(e) => setSig1Name(e.target.value)}
            placeholder="Nama default (kosong = otomatis/titik)"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={sig2Title}
            onChange={(e) => setSig2Title(e.target.value)}
            placeholder="Jabatan Penandatangan 2"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={sig2Name}
            onChange={(e) => setSig2Name(e.target.value)}
            placeholder="Nama default (kosong = anggota tim pertama)"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={sig3Title}
            onChange={(e) => setSig3Title(e.target.value)}
            placeholder="Jabatan Penandatangan 3"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={sig3Name}
            onChange={(e) => setSig3Name(e.target.value)}
            placeholder="Nama default (kosong = PIC pelanggan)"
            className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Catatan Kaki SPK (Footer)</span>
          <input
            type="text"
            value={spkFooterNote}
            onChange={(e) => setSpkFooterNote(e.target.value)}
            placeholder="Mis. Harap mengembalikan sisa material ke gudang maksimal H+1."
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Default Penjualan &amp; Invoice Proyek</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Tarif PPN Default (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={defaultPpnPercent}
              onChange={(e) => setDefaultPpnPercent(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#163A6C] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Jatuh Tempo Invoice Default</span>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={365}
                value={defaultInvoiceDueDays}
                onChange={(e) => setDefaultInvoiceDueDays(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 pr-12 text-xs tabular-nums focus:border-[#163A6C] focus:outline-none"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                hari
              </span>
            </div>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Informasi Rekening Bank Default</span>
          <input
            type="text"
            value={defaultBankInfo}
            onChange={(e) => setDefaultBankInfo(e.target.value)}
            placeholder="Bank BCA 1234567890 a/n PT ..."
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        {savedNotice ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Pengaturan dokumen &amp; SPK berhasil disimpan.
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">
            Digunakan otomatis saat membuat SPK atau dokumen tagihan baru.
          </span>
        )}
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          Simpan Dokumen
        </button>
      </div>
    </form>
  );
};
