import React, { useMemo, useState } from 'react';
import {
  Download,
  PackageX,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CustomerItem, RmaClaim, RmaStatus } from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';

interface RmaWarrantyViewProps {
  claims: RmaClaim[];
  customersCatalog: CustomerItem[];
  onAddClaim: (c: Omit<RmaClaim, 'id' | 'rmaNumber' | 'createdAt'>) => void;
  onUpdateClaim: (c: RmaClaim) => void;
  onDeleteClaim: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const RMA_STATUSES: RmaStatus[] = [
  'Menunggu Kirim',
  'Diproses Vendor',
  'Diganti / Selesai',
  'Diperbaiki / Selesai',
  'Ditolak',
];

const STATUS_STYLE: Record<RmaStatus, string> = {
  'Menunggu Kirim': 'border-amber-200 bg-amber-50 text-amber-800',
  'Diproses Vendor': 'border-blue-200 bg-blue-50 text-blue-700',
  'Diganti / Selesai': 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Diperbaiki / Selesai': 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Ditolak: 'border-rose-200 bg-rose-50 text-rose-700',
};

export const RmaWarrantyView: React.FC<RmaWarrantyViewProps> = ({
  claims,
  customersCatalog,
  onAddClaim,
  onUpdateClaim,
  onDeleteClaim,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RmaStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RmaClaim | null>(null);
  const [form, setForm] = useState({
    deviceName: '',
    serialNumber: '',
    source: 'Pelanggan (CMDB)' as RmaClaim['source'],
    customerName: '',
    vendorName: '',
    issueDescription: '',
    loanerSerialNumber: '',
    submittedDate: today,
    sentDate: '',
    etaReturnDate: '',
    completedDate: '',
    replacementSerialNumber: '',
    status: 'Menunggu Kirim' as RmaStatus,
    notes: '',
  });
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const waiting = claims.filter((c) => c.status === 'Menunggu Kirim').length;
    const processing = claims.filter((c) => c.status === 'Diproses Vendor').length;
    const completed = claims.filter(
      (c) => c.status === 'Diganti / Selesai' || c.status === 'Diperbaiki / Selesai',
    ).length;
    const loanerActive = claims.filter(
      (c) => Boolean(c.loanerSerialNumber) && !c.completedDate && c.status !== 'Ditolak',
    ).length;
    return { total: claims.length, waiting, processing, completed, loanerActive };
  }, [claims]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...claims]
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        return [
          c.rmaNumber,
          c.deviceName,
          c.serialNumber,
          c.vendorName,
          c.customerName ?? '',
          c.loanerSerialNumber ?? '',
          c.replacementSerialNumber ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.submittedDate.localeCompare(a.submittedDate));
  }, [claims, search, statusFilter]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.deviceName.trim() || !form.serialNumber.trim() || !form.vendorName.trim()) {
      setErr('Nama perangkat, SN, dan vendor tujuan wajib diisi.');
      return;
    }
    const payload = {
      deviceName: form.deviceName.trim(),
      serialNumber: form.serialNumber.trim(),
      source: form.source,
      customerName: form.customerName.trim() || undefined,
      vendorName: form.vendorName.trim(),
      issueDescription: form.issueDescription.trim() || '-',
      loanerSerialNumber: form.loanerSerialNumber.trim() || undefined,
      submittedDate: form.submittedDate || today,
      sentDate: form.sentDate || undefined,
      etaReturnDate: form.etaReturnDate || undefined,
      completedDate: form.completedDate || undefined,
      replacementSerialNumber: form.replacementSerialNumber.trim() || undefined,
      status: form.status,
      notes: form.notes.trim() || undefined,
    };
    if (editing) onUpdateClaim({ ...editing, ...payload });
    else onAddClaim(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span><strong className="font-bold text-slate-900 tabular-nums">{summary.total}</strong> total klaim RMA</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-amber-700 tabular-nums">{summary.waiting}</strong> menunggu kirim</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-[#163A6C] tabular-nums">{summary.processing}</strong> diproses vendor</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-emerald-700 tabular-nums">{summary.completed}</strong> selesai</span>
        {summary.loanerActive > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-slate-800">{summary.loanerActive} unit loaner terpasang</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari No RMA, perangkat, SN, vendor..." className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as RmaStatus | 'all')} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700">
            <option value="all">Semua Status</option>
            {RMA_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`rma-garansi-${today}.csv`, [
                  ['No RMA', 'Perangkat', 'SN Rusak', 'Sumber', 'Pelanggan', 'Vendor', 'SN Loaner', 'SN Pengganti', 'Status', 'Tgl Ajukan'],
                  ...filtered.map((c) => [
                    c.rmaNumber,
                    c.deviceName,
                    c.serialNumber,
                    c.source,
                    c.customerName ?? '-',
                    c.vendorName,
                    c.loanerSerialNumber ?? '-',
                    c.replacementSerialNumber ?? '-',
                    c.status,
                    c.submittedDate,
                  ]),
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({
                  deviceName: '',
                  serialNumber: '',
                  source: 'Pelanggan (CMDB)',
                  customerName: '',
                  vendorName: '',
                  issueDescription: '',
                  loanerSerialNumber: '',
                  submittedDate: today,
                  sentDate: '',
                  etaReturnDate: '',
                  completedDate: '',
                  replacementSerialNumber: '',
                  status: 'Menunggu Kirim',
                  notes: '',
                });
                setErr('');
                setModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajukan RMA
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">No. RMA / Tanggal</th>
                <th className="px-3 py-2.5">Perangkat &amp; SN</th>
                <th className="px-3 py-2.5">Asal / Pelanggan</th>
                <th className="px-3 py-2.5">Vendor &amp; Estimasi</th>
                <th className="px-3 py-2.5">Loaner / Pengganti</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <PackageX className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    Belum ada klaim RMA / garansi vendor.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-[#163A6C]">{c.rmaNumber}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">{formatDisplayDateID(c.submittedDate)}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{c.deviceName}</div>
                      <div className="font-mono text-[11px] text-slate-500">SN: {c.serialNumber}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{c.issueDescription}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-slate-700">{c.source}</div>
                      {c.customerName && <div className="text-[11px] font-medium text-slate-800">{c.customerName}</div>}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800">{c.vendorName}</div>
                      {c.etaReturnDate && <div className="text-[11px] text-slate-500 tabular-nums">ETA: {formatDisplayDateID(c.etaReturnDate)}</div>}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      {c.loanerSerialNumber && <div className="text-amber-700">Loaner: {c.loanerSerialNumber}</div>}
                      {c.replacementSerialNumber && <div className="text-emerald-700">Baru: {c.replacementSerialNumber}</div>}
                      {!c.loanerSerialNumber && !c.replacementSerialNumber && <span className="text-slate-400">-</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`badge-transition inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[c.status]} ${
                          c.status === 'Menunggu Kirim' ? 'badge-pulse-pending' : ''
                        }`}
                      >
                        {c.status === 'Menunggu Kirim' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                        )}
                        {c.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(c);
                              setForm({
                                deviceName: c.deviceName,
                                serialNumber: c.serialNumber,
                                source: c.source,
                                customerName: c.customerName ?? '',
                                vendorName: c.vendorName,
                                issueDescription: c.issueDescription,
                                loanerSerialNumber: c.loanerSerialNumber ?? '',
                                submittedDate: c.submittedDate,
                                sentDate: c.sentDate ?? '',
                                etaReturnDate: c.etaReturnDate ?? '',
                                completedDate: c.completedDate ?? '',
                                replacementSerialNumber: c.replacementSerialNumber ?? '',
                                status: c.status,
                                notes: c.notes ?? '',
                              });
                              setErr('');
                              setModalOpen(true);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => setConfirmDeleteId(c.id)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editing ? `Edit ${editing.rmaNumber}` : 'Ajukan Klaim RMA Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} className="max-h-[80vh] space-y-3 overflow-y-auto p-5 text-xs">
              {err && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{err}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Perangkat *</label>
                  <input value={form.deviceName} onChange={(e) => setForm((p) => ({ ...p, deviceName: e.target.value }))} placeholder="MikroTik RB4011 / ZTE ONT" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Serial Number (Rusak) *</label>
                  <input value={form.serialNumber} onChange={(e) => setForm((p) => ({ ...p, serialNumber: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Sumber Perangkat</label>
                  <select value={form.source} onChange={(e) => setForm((p) => ({ ...p, source: e.target.value as RmaClaim['source'] }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="Pelanggan (CMDB)">Pelanggan (CMDB)</option>
                    <option value="Stok Gudang">Stok Gudang</option>
                    <option value="Infrastruktur POP">Infrastruktur POP</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pelanggan (opsional)</label>
                  <input list="rma-cust-list" value={form.customerName} onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                  <datalist id="rma-cust-list">
                    {customersCatalog.map((c) => <option key={c.id} value={c.name} />)}
                  </datalist>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Vendor / Distributor *</label>
                  <input value={form.vendorName} onChange={(e) => setForm((p) => ({ ...p, vendorName: e.target.value }))} placeholder="Citraweb / Datascrip / dll." className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as RmaStatus }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {RMA_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Deskripsi Kerusakan</label>
                <textarea rows={2} value={form.issueDescription} onChange={(e) => setForm((p) => ({ ...p, issueDescription: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">SN Unit Pengganti Sementara (Loaner)</label>
                  <input value={form.loanerSerialNumber} onChange={(e) => setForm((p) => ({ ...p, loanerSerialNumber: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">SN Unit Baru (Hasil Klaim)</label>
                  <input value={form.replacementSerialNumber} onChange={(e) => setForm((p) => ({ ...p, replacementSerialNumber: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tgl Pengajuan</label>
                  <input type="date" value={form.submittedDate} onChange={(e) => setForm((p) => ({ ...p, submittedDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tgl Kirim Vendor</label>
                  <input type="date" value={form.sentDate} onChange={(e) => setForm((p) => ({ ...p, sentDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Estimasi Kembali</label>
                  <input type="date" value={form.etaReturnDate} onChange={(e) => setForm((p) => ({ ...p, etaReturnDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Klaim RMA?</h3>
            <p className="mt-1 text-xs text-slate-600">Data klaim RMA ini akan dihapus.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button type="button" onClick={() => { onDeleteClaim(confirmDeleteId); setConfirmDeleteId(null); }} className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
