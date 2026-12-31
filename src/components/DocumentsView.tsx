import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CustomerItem, DocumentCategory, DocumentRecord } from '../types';
import { formatDisplayDateID } from '../utils/date';
import { isSafeImageDataUrl } from '../utils/attendance';

interface DocumentsViewProps {
  customersCatalog: CustomerItem[];
  documents: DocumentRecord[];
  actorName: string;
  onAddDocument: (doc: Omit<DocumentRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateDocument: (doc: DocumentRecord) => void;
  onDeleteDocument: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

const DOC_CATEGORIES: DocumentCategory[] = [
  'SOP NOC',
  'SOP Lapangan',
  'Form K3',
  'Topologi Jaringan',
  'Panduan Perangkat',
  'Kontrak & SLA Pelanggan',
  'Lainnya',
];

const CAT_STYLE: Record<DocumentCategory, string> = {
  'SOP NOC': 'border-blue-200 bg-blue-50 text-blue-800',
  'SOP Lapangan': 'border-cyan-200 bg-cyan-50 text-cyan-800',
  'Form K3': 'border-amber-200 bg-amber-50 text-amber-800',
  'Topologi Jaringan': 'border-indigo-200 bg-indigo-50 text-indigo-800',
  'Panduan Perangkat': 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Kontrak & SLA Pelanggan': 'border-rose-200 bg-rose-50 text-rose-700',
  Lainnya: 'border-slate-200 bg-slate-100 text-slate-700',
};

const MAX_ATTACHMENT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB for localStorage safety

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  customersCatalog,
  documents,
  actorName,
  onAddDocument,
  onUpdateDocument,
  onDeleteDocument,
  canCreate = true,
  canEdit = true,
  canDelete = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | DocumentCategory>('all');
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentRecord | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<DocumentCategory>('SOP NOC');
  const [formVersion, setFormVersion] = useState('v1.0');
  const [formCustomer, setFormCustomer] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formAttachName, setFormAttachName] = useState<string | undefined>(undefined);
  const [formAttachData, setFormAttachData] = useState<string | undefined>(undefined);
  const [attachError, setAttachError] = useState('');

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents
      .filter((d) => {
        if (catFilter !== 'all' && d.category !== catFilter) return false;
        if (!q) return true;
        return [d.code, d.title, d.category, d.customerName, d.summary, d.content]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [documents, searchQuery, catFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormCode(`DOC-${String(documents.length + 1).padStart(3, '0')}`);
    setFormTitle('');
    setFormCategory('SOP NOC');
    setFormVersion('v1.0');
    setFormCustomer('');
    setFormSummary('');
    setFormContent('');
    setFormUrl('');
    setFormAttachName(undefined);
    setFormAttachData(undefined);
    setAttachError('');
    setModalOpen(true);
  };

  const openEdit = (doc: DocumentRecord) => {
    setEditing(doc);
    setFormCode(doc.code);
    setFormTitle(doc.title);
    setFormCategory(doc.category);
    setFormVersion(doc.version);
    setFormCustomer(doc.customerName || '');
    setFormSummary(doc.summary);
    setFormContent(doc.content);
    setFormUrl(doc.externalUrl || '');
    setFormAttachName(doc.attachmentName);
    setFormAttachData(doc.attachmentDataUrl);
    setAttachError('');
    setModalOpen(true);
  };

  const handleAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError('');
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachError('Ukuran file maksimal 1,5 MB untuk penyimpanan lokal. Gunakan tautan eksternal untuk file lebih besar.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormAttachName(file.name);
        setFormAttachData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const safeUrl = isSafeHttpUrl(formUrl.trim()) ? formUrl.trim() : undefined;
    const payload = {
      code: formCode.trim() || `DOC-${documents.length + 1}`,
      title: formTitle.trim(),
      category: formCategory,
      version: formVersion.trim() || 'v1.0',
      customerName: formCustomer.trim() || undefined,
      summary: formSummary.trim(),
      content: formContent.trim(),
      externalUrl: safeUrl,
      attachmentName: formAttachName,
      attachmentDataUrl: formAttachData,
      updatedBy: actorName || 'Admin',
    };
    if (editing) {
      onUpdateDocument({
        ...editing,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddDocument(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari SOP, kode, pelanggan, isi..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | DocumentCategory)}
            aria-label="Filter kategori dokumen"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Kategori ({documents.length})</option>
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Dokumen
          </button>
        )}
      </div>

      {/* Cards Grid */}
      {filteredDocs.length === 0 ? (
        <div className="no-print rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-xs text-slate-500">
          <FolderOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          Belum ada dokumen tersimpan pada filter ini. Tambahkan SOP NOC/lapangan, form K3, topologi jaringan, atau kontrak SLA pelanggan.
        </div>
      ) : (
        <div className="no-print grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-[#163A6C]/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${CAT_STYLE[doc.category]}`}
                  >
                    {doc.category}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    {doc.code} · {doc.version}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-slate-900 leading-snug">
                  {doc.title}
                </h3>
                {doc.customerName && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[#163A6C]">
                    Pelanggan: {doc.customerName}
                  </p>
                )}
                {doc.summary && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{doc.summary}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-[10px] text-slate-400">
                  Update {formatDisplayDateID(doc.updatedAt.slice(0, 10))}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                  >
                    <FileText className="h-3 w-3" />
                    Buka
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEdit(doc)}
                      title="Ubah"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteDocument(doc.id)}
                      title="Hapus"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editing ? `Edit Dokumen ${editing.code}` : 'Tambah Dokumen / SOP'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto space-y-3 p-5 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kode Dokumen</label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="SOP-NOC-001"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as DocumentCategory)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Versi</label>
                  <input
                    type="text"
                    value={formVersion}
                    onChange={(e) => setFormVersion(e.target.value)}
                    placeholder="v1.0"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Judul Dokumen</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Mis. SOP Penanganan Link Down Core / Topologi Site Jakarta"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Terkait Pelanggan (Opsional)
                  </label>
                  <input
                    type="text"
                    list="doc-customer-list"
                    value={formCustomer}
                    onChange={(e) => setFormCustomer(e.target.value)}
                    placeholder="Kosongkan untuk dokumen internal"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="doc-customer-list">
                    {customersCatalog.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tautan Eksternal (Opsional)
                  </label>
                  <input
                    type="url"
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Ringkasan Singkat</label>
                <input
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Deskripsi singkat isi dokumen"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Isi SOP / Catatan Prosedur
                </label>
                <textarea
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Tuliskan langkah-langkah kerja, eskalasi, atau informasi teknis..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-[11px] focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Lampiran File Kecil (Gambar / PDF &le; 1,5 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
                    <Paperclip className="h-3.5 w-3.5" />
                    {formAttachName ? `Ganti: ${formAttachName}` : 'Pilih File'}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleAttachment}
                      className="hidden"
                    />
                  </label>
                  {formAttachName && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormAttachName(undefined);
                        setFormAttachData(undefined);
                      }}
                      className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Hapus lampiran
                    </button>
                  )}
                </div>
                {attachError && <p className="mt-1 text-[10px] text-rose-600">{attachError}</p>}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  Simpan Dokumen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview / Print Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print:static print:bg-white print:p-0">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl print:max-h-none print:max-w-none print:border-0 print:shadow-none">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <p className="text-sm font-bold">{previewDoc.title}</p>
                <p className="text-[11px] text-blue-100">
                  {previewDoc.code} · {previewDoc.category} · {previewDoc.version}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="border-b-2 border-[#163A6C] pb-3">
                <span
                  className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${CAT_STYLE[previewDoc.category]}`}
                >
                  {previewDoc.category}
                </span>
                <h2 className="mt-2 text-lg font-extrabold text-slate-900">{previewDoc.title}</h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Kode: <strong className="font-mono">{previewDoc.code}</strong> · Versi:{' '}
                  <strong className="font-mono">{previewDoc.version}</strong> · Diperbarui:{' '}
                  {formatDisplayDateID(previewDoc.updatedAt.slice(0, 10))} oleh{' '}
                  {previewDoc.updatedBy}
                </p>
                {previewDoc.customerName && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[#163A6C]">
                    Pelanggan: {previewDoc.customerName}
                  </p>
                )}
              </div>

              {previewDoc.summary && (
                <p className="rounded-lg bg-slate-50 p-3 text-slate-700">{previewDoc.summary}</p>
              )}

              {previewDoc.content && (
                <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 font-sans text-xs leading-relaxed text-slate-800">
                  {previewDoc.content}
                </div>
              )}

              {isSafeHttpUrl(previewDoc.externalUrl) && (
                <a
                  href={previewDoc.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-bold text-[#163A6C] hover:bg-blue-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Tautan Eksternal
                </a>
              )}

              {previewDoc.attachmentDataUrl && isSafeImageDataUrl(previewDoc.attachmentDataUrl) && (
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-slate-600">
                    Lampiran: {previewDoc.attachmentName || 'Gambar'}
                  </p>
                  <img
                    src={previewDoc.attachmentDataUrl}
                    alt={previewDoc.attachmentName || 'Lampiran dokumen'}
                    className="max-h-[500px] rounded-lg border border-slate-200 object-contain"
                  />
                </div>
              )}

              {previewDoc.attachmentDataUrl &&
                previewDoc.attachmentDataUrl.startsWith('data:application/pdf') && (
                  <a
                    href={previewDoc.attachmentDataUrl}
                    download={previewDoc.attachmentName || 'dokumen.pdf'}
                    className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 py-2 font-bold text-white hover:bg-[#102b50]"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Unduh Lampiran PDF ({previewDoc.attachmentName || 'dokumen.pdf'})
                  </a>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
