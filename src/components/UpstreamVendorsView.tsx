import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Globe,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  UpstreamOutage,
  UpstreamServiceType,
  UpstreamStatus,
  UpstreamVendor,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';
import { formatRupiah } from '../utils/payroll';
import { diffDaysISO } from '../utils/sales';

interface UpstreamVendorsViewProps {
  vendors: UpstreamVendor[];
  outages: UpstreamOutage[];
  onAddVendor: (v: Omit<UpstreamVendor, 'id' | 'createdAt'>) => void;
  onUpdateVendor: (v: UpstreamVendor) => void;
  onDeleteVendor: (id: string) => void;
  onAddOutage: (o: Omit<UpstreamOutage, 'id' | 'createdAt'>) => void;
  onDeleteOutage: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const SERVICE_TYPES: UpstreamServiceType[] = [
  'IP Transit',
  'IIX / OpenIXP',
  'Metro / Leased Line',
  'Colocation',
  'Backup Link',
];
const STATUSES: UpstreamStatus[] = ['Aktif', 'Akan Berakhir', 'Suspend', 'Nonaktif'];

const STATUS_STYLE: Record<UpstreamStatus, string> = {
  Aktif: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Akan Berakhir': 'border-amber-200 bg-amber-50 text-amber-800',
  Suspend: 'border-rose-200 bg-rose-50 text-rose-700',
  Nonaktif: 'border-slate-200 bg-slate-100 text-slate-600',
};

export const UpstreamVendorsView: React.FC<UpstreamVendorsViewProps> = ({
  vendors,
  outages,
  onAddVendor,
  onUpdateVendor,
  onDeleteVendor,
  onAddOutage,
  onDeleteOutage,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [subTab, setSubTab] = useState<'vendors' | 'outages'>('vendors');
  const [search, setSearch] = useState('');
  const [vModalOpen, setVModalOpen] = useState(false);
  const [editingV, setEditingV] = useState<UpstreamVendor | null>(null);
  const [vForm, setVForm] = useState({
    name: '',
    serviceType: 'IP Transit' as UpstreamServiceType,
    capacity: '',
    contractNumber: '',
    contractEndDate: '',
    monthlyCost: '',
    slaTargetPercent: '99.5',
    nocContact: '',
    nocPhone: '',
    status: 'Aktif' as UpstreamStatus,
    notes: '',
  });
  const [vErr, setVErr] = useState('');

  const [oModalOpen, setOModalOpen] = useState(false);
  const [oForm, setOForm] = useState({
    vendorId: '',
    date: today,
    durationMinutes: '30',
    vendorTicketNo: '',
    impact: '',
    resolution: '',
  });
  const [oErr, setOErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'v' | 'o'; id: string } | null>(null);

  const vendorMap = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);

  const summary = useMemo(() => {
    const activeCost = vendors
      .filter((v) => v.status === 'Aktif' || v.status === 'Akan Berakhir')
      .reduce((s, v) => s + v.monthlyCost, 0);
    const expiring = vendors.filter(
      (v) => v.contractEndDate && diffDaysISO(today, v.contractEndDate) <= 30,
    ).length;
    const monthDowntime = outages
      .filter((o) => o.date.startsWith(today.slice(0, 7)))
      .reduce((s, o) => s + o.durationMinutes, 0);
    return { total: vendors.length, activeCost, expiring, monthDowntime };
  }, [vendors, outages, today]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) =>
      !q
        ? true
        : [v.name, v.serviceType, v.capacity, v.contractNumber ?? '', v.nocContact ?? '']
            .join(' ')
            .toLowerCase()
            .includes(q),
    );
  }, [vendors, search]);

  const filteredOutages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...outages]
      .filter((o) => {
        if (!q) return true;
        const vName = vendorMap.get(o.vendorId)?.name ?? '';
        return [vName, o.vendorTicketNo ?? '', o.impact, o.resolution ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [outages, search, vendorMap]);

  const submitVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vForm.name.trim() || !vForm.capacity.trim()) {
      setVErr('Nama provider dan kapasitas bandwidth wajib diisi.');
      return;
    }
    const payload = {
      name: vForm.name.trim(),
      serviceType: vForm.serviceType,
      capacity: vForm.capacity.trim(),
      contractNumber: vForm.contractNumber.trim() || undefined,
      contractEndDate: vForm.contractEndDate || undefined,
      monthlyCost: Math.max(0, Number(vForm.monthlyCost) || 0),
      slaTargetPercent: Math.min(100, Math.max(0, Number(vForm.slaTargetPercent) || 99.5)),
      nocContact: vForm.nocContact.trim() || undefined,
      nocPhone: vForm.nocPhone.trim() || undefined,
      status: vForm.status,
      notes: vForm.notes.trim() || undefined,
    };
    if (editingV) onUpdateVendor({ ...editingV, ...payload });
    else onAddVendor(payload);
    setVModalOpen(false);
  };

  const submitOutage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oForm.vendorId || !oForm.impact.trim()) {
      setOErr('Pilih vendor dan isi dampak gangguan.');
      return;
    }
    onAddOutage({
      vendorId: oForm.vendorId,
      date: oForm.date || today,
      durationMinutes: Math.max(0, Number(oForm.durationMinutes) || 0),
      vendorTicketNo: oForm.vendorTicketNo.trim() || undefined,
      impact: oForm.impact.trim(),
      resolution: oForm.resolution.trim() || undefined,
    });
    setOModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span><strong className="font-bold text-slate-900 tabular-nums">{summary.total}</strong> kontrak link upstream</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>Biaya sewa/bln: <strong className="font-semibold text-[#163A6C] tabular-nums">{formatRupiah(summary.activeCost)}</strong></span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>Downtime bulan ini: <strong className="font-semibold text-slate-800 tabular-nums">{summary.monthDowntime} menit</strong></span>
        {summary.expiring > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700">{summary.expiring} kontrak ≤30 hari</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button type="button" onClick={() => setSubTab('vendors')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'vendors' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              <Globe className="h-3.5 w-3.5" />
              Provider &amp; Kontrak ({vendors.length})
            </button>
            <button type="button" onClick={() => setSubTab('outages')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'outages' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              Log Gangguan ({outages.length})
            </button>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari provider, layanan, tiket vendor..." className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`vendor-upstream-${today}.csv`, [
                  ['Provider', 'Layanan', 'Kapasitas', 'No Kontrak', 'Akhir Kontrak', 'Biaya/bln', 'Target SLA %', 'Status'],
                  ...filteredVendors.map((v) => [
                    v.name,
                    v.serviceType,
                    v.capacity,
                    v.contractNumber ?? '-',
                    v.contractEndDate ?? '-',
                    String(v.monthlyCost),
                    String(v.slaTargetPercent),
                    v.status,
                  ]),
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && subTab === 'vendors' && (
            <button
              type="button"
              onClick={() => {
                setEditingV(null);
                setVForm({ name: '', serviceType: 'IP Transit', capacity: '', contractNumber: '', contractEndDate: '', monthlyCost: '', slaTargetPercent: '99.5', nocContact: '', nocPhone: '', status: 'Aktif', notes: '' });
                setVErr('');
                setVModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Vendor
            </button>
          )}
          {canCreate && subTab === 'outages' && (
            <button
              type="button"
              disabled={vendors.length === 0}
              onClick={() => {
                setOForm({ vendorId: vendors[0]?.id ?? '', date: today, durationMinutes: '30', vendorTicketNo: '', impact: '', resolution: '' });
                setOErr('');
                setOModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Gangguan
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {subTab === 'vendors' ? (
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Provider &amp; Layanan</th>
                  <th className="px-3 py-2.5">Kapasitas</th>
                  <th className="px-3 py-2.5">Kontrak &amp; Jatuh Tempo</th>
                  <th className="px-3 py-2.5">Kontak NOC</th>
                  <th className="px-3 py-2.5 text-right">Biaya / Bln &amp; SLA</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <Globe className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada vendor upstream / sewa link yang dicatat.
                    </td>
                  </tr>
                ) : (
                  filteredVendors.map((v) => {
                    const days = v.contractEndDate ? diffDaysISO(today, v.contractEndDate) : null;
                    return (
                      <tr key={v.id} className="align-top hover:bg-slate-50/60">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{v.name}</div>
                          <div className="text-[11px] text-slate-500">{v.serviceType}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#163A6C]">{v.capacity}</td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <div className="font-mono text-[11px] text-slate-700">{v.contractNumber || '-'}</div>
                          {v.contractEndDate && (
                            <div className={`flex items-center gap-1 text-[11px] ${days !== null && days <= 30 ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
                              {days !== null && days <= 30 && <AlertTriangle className="h-3 w-3" />}
                              s/d {formatDisplayDateID(v.contractEndDate)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div>{v.nocContact || '-'}</div>
                          {v.nocPhone && <div className="font-mono text-[11px] text-slate-500">{v.nocPhone}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-slate-900">{formatRupiah(v.monthlyCost)}</div>
                          <div className="text-[10px] text-emerald-700">SLA {v.slaTargetPercent}%</div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[v.status]}`}>{v.status}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingV(v);
                                  setVForm({
                                    name: v.name,
                                    serviceType: v.serviceType,
                                    capacity: v.capacity,
                                    contractNumber: v.contractNumber ?? '',
                                    contractEndDate: v.contractEndDate ?? '',
                                    monthlyCost: String(v.monthlyCost),
                                    slaTargetPercent: String(v.slaTargetPercent),
                                    nocContact: v.nocContact ?? '',
                                    nocPhone: v.nocPhone ?? '',
                                    status: v.status,
                                    notes: v.notes ?? '',
                                  });
                                  setVErr('');
                                  setVModalOpen(true);
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" onClick={() => setConfirmDelete({ kind: 'v', id: v.id })} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Provider</th>
                  <th className="px-3 py-2.5">No. Tiket Vendor</th>
                  <th className="px-3 py-2.5 text-right">Durasi</th>
                  <th className="px-3 py-2.5">Dampak &amp; Resolusi</th>
                  <th className="w-16 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOutages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      Belum ada catatan gangguan link upstream.
                    </td>
                  </tr>
                ) : (
                  filteredOutages.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">{formatDisplayDateID(o.date)}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{vendorMap.get(o.vendorId)?.name ?? '-'}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#163A6C]">{o.vendorTicketNo || '-'}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-700 tabular-nums">{o.durationMinutes} mnt</td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-800">{o.impact}</div>
                        {o.resolution && <div className="text-[11px] text-slate-500">{o.resolution}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {canDelete && (
                          <button type="button" onClick={() => setConfirmDelete({ kind: 'o', id: o.id })} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {vModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editingV ? 'Edit Vendor Upstream' : 'Tambah Vendor Upstream'}</h3>
              <button type="button" onClick={() => setVModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitVendor} className="space-y-3 p-5 text-xs">
              {vErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{vErr}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Provider *</label>
                  <input value={vForm.name} onChange={(e) => setVForm((p) => ({ ...p, name: e.target.value }))} placeholder="Telin / Indosat / Biznet" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis Layanan</label>
                  <select value={vForm.serviceType} onChange={(e) => setVForm((p) => ({ ...p, serviceType: e.target.value as UpstreamServiceType }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kapasitas *</label>
                  <input value={vForm.capacity} onChange={(e) => setVForm((p) => ({ ...p, capacity: e.target.value }))} placeholder="10 Gbps" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Biaya / Bln (Rp)</label>
                  <input type="number" value={vForm.monthlyCost} onChange={(e) => setVForm((p) => ({ ...p, monthlyCost: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Target SLA (%)</label>
                  <input type="number" step="0.1" value={vForm.slaTargetPercent} onChange={(e) => setVForm((p) => ({ ...p, slaTargetPercent: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">No. Kontrak</label>
                  <input value={vForm.contractNumber} onChange={(e) => setVForm((p) => ({ ...p, contractNumber: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Akhir Kontrak</label>
                  <input type="date" value={vForm.contractEndDate} onChange={(e) => setVForm((p) => ({ ...p, contractEndDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select value={vForm.status} onChange={(e) => setVForm((p) => ({ ...p, status: e.target.value as UpstreamStatus }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kontak / Email NOC</label>
                  <input value={vForm.nocContact} onChange={(e) => setVForm((p) => ({ ...p, nocContact: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">No. Telepon / WA NOC</label>
                  <input value={vForm.nocPhone} onChange={(e) => setVForm((p) => ({ ...p, nocPhone: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setVModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {oModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Catat Gangguan Upstream</h3>
              <button type="button" onClick={() => setOModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitOutage} className="space-y-3 p-5 text-xs">
              {oErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{oErr}</div>}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Provider *</label>
                <select value={oForm.vendorId} onChange={(e) => setOForm((p) => ({ ...p, vendorId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.serviceType})</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input type="date" value={oForm.date} onChange={(e) => setOForm((p) => ({ ...p, date: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Durasi (Menit)</label>
                  <input type="number" value={oForm.durationMinutes} onChange={(e) => setOForm((p) => ({ ...p, durationMinutes: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">No. Tiket Vendor</label>
                <input value={oForm.vendorTicketNo} onChange={(e) => setOForm((p) => ({ ...p, vendorTicketNo: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Dampak Gangguan *</label>
                <textarea rows={2} value={oForm.impact} onChange={(e) => setOForm((p) => ({ ...p, impact: e.target.value }))} placeholder="Mis. Traffic IX turun / latency tinggi ke SG" className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Penyebab / Resolusi</label>
                <input value={oForm.resolution} onChange={(e) => setOForm((p) => ({ ...p, resolution: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setOModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Data?</h3>
            <p className="mt-1 text-xs text-slate-600">Data yang dipilih akan dihapus.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button type="button" onClick={() => { if (confirmDelete.kind === 'v') onDeleteVendor(confirmDelete.id); else onDeleteOutage(confirmDelete.id); setConfirmDelete(null); }} className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
