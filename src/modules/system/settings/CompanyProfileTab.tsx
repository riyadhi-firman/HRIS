import React, { useEffect, useRef, useState } from 'react';
import { Building2, Check, ImagePlus, Trash2 } from 'lucide-react';
import { CompanyProfile } from '../../../types';

interface CompanyProfileTabProps {
  company: CompanyProfile;
  onSave: (next: CompanyProfile) => void;
}

const MAX_LOGO_BYTES = 500 * 1024;

export const CompanyProfileTab: React.FC<CompanyProfileTabProps> = ({ company, onSave }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<CompanyProfile>(() => ({ ...company }));
  const [logoError, setLogoError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm({ ...company });
  }, [company]);

  const handleSelectLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith('image/')) {
      setLogoError('Format file harus berupa gambar (PNG, JPG, atau WebP).');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Ukuran logo maksimal 500 KB agar penyimpanan browser tetap ringan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, logoDataUrl: String(reader.result ?? '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...company,
      name: form.name.trim() || company.name,
      unit: form.unit.trim(),
      address: form.address.trim(),
      directorName: form.directorName.trim(),
      directorTitle: form.directorTitle.trim(),
      defaultAnnualLeaveQuota: Math.max(0, Math.min(60, Number(form.defaultAnnualLeaveQuota) || 0)),
      logoDataUrl: form.logoDataUrl,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
            {form.logoDataUrl ? (
              <img
                src={form.logoDataUrl}
                alt={form.name || 'Logo perusahaan'}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <Building2 className="h-7 w-7 text-slate-300" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold text-slate-900">Logo Perusahaan</p>
            <p className="text-[11px] text-slate-500">
              Ditampilkan pada kop SPK, penawaran, invoice, dan laporan cetak. PNG/JPG/WebP maks. 500 KB.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {form.logoDataUrl ? 'Ganti Logo' : 'Upload Logo'}
              </button>
              {form.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: undefined }))}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleSelectLogo}
                className="hidden"
              />
            </div>
            {logoError && (
              <p className="text-[11px] font-medium text-red-600">{logoError}</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Nama Perusahaan *</span>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="PT Nusantara Net Indonesia"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Unit / Cabang / Departemen</span>
          <input
            type="text"
            value={form.unit}
            onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
            placeholder="Operasional & Jaringan"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-700">Alamat Lengkap</span>
        <textarea
          rows={2}
          value={form.address}
          onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
          placeholder="Jl. Raya Utama No. 123, Kota, Provinsi"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Nama Pimpinan / Direktur</span>
          <input
            type="text"
            value={form.directorName}
            onChange={(e) => setForm((prev) => ({ ...prev, directorName: e.target.value }))}
            placeholder="Nama Lengkap"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Jabatan Pimpinan</span>
          <input
            type="text"
            value={form.directorTitle}
            onChange={(e) => setForm((prev) => ({ ...prev, directorTitle: e.target.value }))}
            placeholder="Direktur Utama"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Kuota Cuti Tahunan Default</span>
          <div className="relative">
            <input
              type="number"
              min={0}
              max={60}
              value={form.defaultAnnualLeaveQuota}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  defaultAnnualLeaveQuota: Number(e.target.value),
                }))
              }
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 pr-12 text-xs text-slate-900 tabular-nums focus:border-[#163A6C] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
              hari
            </span>
          </div>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        {savedNotice ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Profil perusahaan berhasil disimpan.
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">
            Perubahan langsung diterapkan ke kop dokumen dan struktur perusahaan.
          </span>
        )}
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          Simpan Profil
        </button>
      </div>
    </form>
  );
};
