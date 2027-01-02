import React, { useRef, useState } from 'react';
import { Camera, PenTool, Trash2, Upload, X } from 'lucide-react';
import { EvidencePhotoLabel, TaskEvidencePhoto, WorkTask } from '../types';
import { formatDisplayDateID } from '../utils/date';
import { SignatureCanvas } from './SignatureCanvas';

interface TaskEvidenceModalProps {
  task: WorkTask;
  onClose: () => void;
  onSave: (updated: WorkTask) => void;
}

const PHOTO_LABELS: EvidencePhotoLabel[] = ['Sebelum', 'Proses', 'Sesudah'];

function compressImageFile(file: File, maxWidth = 800, quality = 0.68): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const TaskEvidenceModal: React.FC<TaskEvidenceModalProps> = ({
  task,
  onClose,
  onSave,
}) => {
  const [photos, setPhotos] = useState<TaskEvidencePhoto[]>(() => task.evidencePhotos ?? []);
  const [uploadLabel, setUploadLabel] = useState<EvidencePhotoLabel>('Sebelum');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [techSig, setTechSig] = useState<string | undefined>(task.techSignatureDataUrl);
  const [custSig, setCustSig] = useState<string | undefined>(task.customerSignatureDataUrl);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      if (photos.length >= 6) {
        setUploadError('Maksimal 6 foto bukti per pekerjaan agar penyimpanan tetap ringan.');
        return;
      }
      const dataUrl = await compressImageFile(file);
      const entry: TaskEvidencePhoto = {
        id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: uploadLabel,
        caption: uploadCaption.trim(),
        dataUrl,
        timestamp: new Date().toISOString(),
      };
      setPhotos((prev) => [...prev, entry]);
      setUploadCaption('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memuat foto.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = () => {
    const nowISO = new Date().toISOString();
    const hasAnySig = Boolean(techSig || custSig);
    onSave({
      ...task,
      evidencePhotos: photos,
      techSignatureDataUrl: techSig,
      customerSignatureDataUrl: custSig,
      signedAt: hasAnySig ? (task.signedAt ?? nowISO) : undefined,
      updatedAt: nowISO,
    });
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Camera className="h-4 w-4 text-[#163A6C]" />
              <span>Foto Bukti Lapangan &amp; Tanda Tangan Digital</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {task.title} · {formatDisplayDateID(task.date)}
              {task.customerName ? ` · ${task.customerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="roster-scroll flex-1 space-y-6 overflow-y-auto p-5 text-xs">
          {/* Evidence Photos Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                <Camera className="h-3.5 w-3.5 text-[#163A6C]" />
                Foto Bukti ({photos.length}/6)
              </h4>
              <span className="text-[11px] text-slate-500">
                Otomatis dikompres &amp; tampil di lampiran SPK
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase text-slate-600">
                  Tahap
                </span>
                <select
                  value={uploadLabel}
                  onChange={(e) => setUploadLabel(e.target.value as EvidencePhotoLabel)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  {PHOTO_LABELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block min-w-[180px] flex-1">
                <span className="mb-1 block text-[10px] font-bold uppercase text-slate-600">
                  Keterangan (opsional)
                </span>
                <input
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Contoh: Kondisi panel sebelum perbaikan"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleSelectPhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Unggah Foto
              </button>
            </div>

            {uploadError && (
              <p className="text-[11px] font-semibold text-rose-600">{uploadError}</p>
            )}

            {photos.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50/50 py-5 text-center text-[11px] text-slate-500">
                Belum ada foto bukti lapangan yang dilampirkan.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs"
                  >
                    <img
                      src={ph.dataUrl || ph.path || ''}
                      alt={ph.caption || ph.label}
                      className="h-32 w-full object-cover"
                    />
                    <div className="p-2">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          ph.label === 'Sebelum'
                            ? 'bg-amber-50 text-amber-800'
                            : ph.label === 'Proses'
                              ? 'bg-blue-50 text-blue-800'
                              : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {ph.label}
                      </span>
                      {ph.caption && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-700">
                          {ph.caption}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== ph.id))}
                      title="Hapus foto"
                      className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-rose-600 shadow hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Digital Signatures Section */}
          <section className="space-y-3 border-t border-slate-200 pt-5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <PenTool className="h-3.5 w-3.5 text-[#163A6C]" />
              Tanda Tangan Serah Terima (Tampil Otomatis di SPK)
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SignatureCanvas
                label="Perwakilan Tim / Teknisi"
                initialDataUrl={techSig}
                onChange={setTechSig}
              />
              <SignatureCanvas
                label={`PIC Pelanggan${task.customerPic ? ` (${task.customerPic})` : ''}`}
                initialDataUrl={custSig}
                onChange={setCustSig}
              />
            </div>
          </section>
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
            onClick={handleSave}
            className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            Simpan Bukti &amp; TTD
          </button>
        </div>
      </div>
    </div>
  );
};
