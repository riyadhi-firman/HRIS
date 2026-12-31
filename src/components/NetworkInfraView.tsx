import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  RadioTower,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  NetworkInfraNode,
  NetworkNodeStatus,
  NetworkNodeType,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';
import { resolveGoogleMapsUrl } from '../utils/maps';
import { formatRupiah } from '../utils/payroll';
import { diffDaysISO } from '../utils/sales';

interface NetworkInfraViewProps {
  nodes: NetworkInfraNode[];
  onAddNode: (node: Omit<NetworkInfraNode, 'id' | 'createdAt'>) => void;
  onUpdateNode: (node: NetworkInfraNode) => void;
  onDeleteNode: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const NODE_TYPES: NetworkNodeType[] = ['POP', 'ODC', 'ODP', 'Tower', 'Repeater'];
const NODE_STATUSES: NetworkNodeStatus[] = ['Aktif', 'Penuh', 'Pemeliharaan', 'Nonaktif'];

const STATUS_STYLE: Record<NetworkNodeStatus, string> = {
  Aktif: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Penuh: 'border-amber-200 bg-amber-50 text-amber-800',
  Pemeliharaan: 'border-blue-200 bg-blue-50 text-blue-700',
  Nonaktif: 'border-slate-200 bg-slate-100 text-slate-600',
};

export const NetworkInfraView: React.FC<NetworkInfraViewProps> = ({
  nodes,
  onAddNode,
  onUpdateNode,
  onDeleteNode,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<NetworkNodeType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<NetworkNodeStatus | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NetworkInfraNode | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'ODP' as NetworkNodeType,
    status: 'Aktif' as NetworkNodeStatus,
    location: '',
    mapsUrl: '',
    parentNodeId: '',
    totalPorts: '8',
    usedPorts: '0',
    powerSource: 'Pasif (Tanpa Listrik)',
    leaseDueDate: '',
    leaseCostMonthly: '',
    lastMaintenanceDate: '',
    notes: '',
  });
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const summary = useMemo(() => {
    const totalPorts = nodes.reduce((s, n) => s + n.totalPorts, 0);
    const usedPorts = nodes.reduce((s, n) => s + n.usedPorts, 0);
    const nearFull = nodes.filter((n) => n.totalPorts > 0 && n.usedPorts / n.totalPorts >= 0.85).length;
    const leaseAlerts = nodes.filter((n) => n.leaseDueDate && diffDaysISO(today, n.leaseDueDate) <= 30).length;
    const util = totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 100) : 0;
    return { total: nodes.length, totalPorts, usedPorts, util, nearFull, leaseAlerts };
  }, [nodes, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nodes.filter((n) => {
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      if (statusFilter !== 'all' && n.status !== statusFilter) return false;
      if (!q) return true;
      return [n.code, n.name, n.type, n.location, n.notes ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [nodes, search, typeFilter, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      type: 'ODP',
      status: 'Aktif',
      location: '',
      mapsUrl: '',
      parentNodeId: '',
      totalPorts: '8',
      usedPorts: '0',
      powerSource: 'Pasif (Tanpa Listrik)',
      leaseDueDate: '',
      leaseCostMonthly: '',
      lastMaintenanceDate: today,
      notes: '',
    });
    setErr('');
    setModalOpen(true);
  };

  const openEdit = (n: NetworkInfraNode) => {
    setEditing(n);
    setForm({
      code: n.code,
      name: n.name,
      type: n.type,
      status: n.status,
      location: n.location,
      mapsUrl: n.mapsUrl ?? '',
      parentNodeId: n.parentNodeId ?? '',
      totalPorts: String(n.totalPorts),
      usedPorts: String(n.usedPorts),
      powerSource: n.powerSource ?? '',
      leaseDueDate: n.leaseDueDate ?? '',
      leaseCostMonthly: n.leaseCostMonthly ? String(n.leaseCostMonthly) : '',
      lastMaintenanceDate: n.lastMaintenanceDate ?? '',
      notes: n.notes ?? '',
    });
    setErr('');
    setModalOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      setErr('Kode dan nama node wajib diisi.');
      return;
    }
    const totalPorts = Math.max(0, Number(form.totalPorts) || 0);
    const usedPorts = Math.max(0, Math.min(totalPorts || Number(form.usedPorts) || 0, Number(form.usedPorts) || 0));
    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      type: form.type,
      status: form.status,
      location: form.location.trim() || '-',
      mapsUrl: form.mapsUrl.trim() || undefined,
      parentNodeId: form.parentNodeId || undefined,
      totalPorts,
      usedPorts,
      powerSource: form.powerSource.trim() || undefined,
      leaseDueDate: form.leaseDueDate || undefined,
      leaseCostMonthly: form.leaseCostMonthly ? Number(form.leaseCostMonthly) : undefined,
      lastMaintenanceDate: form.lastMaintenanceDate || undefined,
      notes: form.notes.trim() || undefined,
    };
    if (editing) onUpdateNode({ ...editing, ...payload });
    else onAddNode(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span><strong className="font-bold text-slate-900 tabular-nums">{summary.total}</strong> node jaringan</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          Port terpakai: <strong className="font-semibold text-[#163A6C] tabular-nums">{summary.usedPorts}/{summary.totalPorts} ({summary.util}%)</strong>
        </span>
        {summary.nearFull > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700 tabular-nums">{summary.nearFull} node ≥85% penuh</span>
          </>
        )}
        {summary.leaseAlerts > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-rose-700 tabular-nums">{summary.leaseAlerts} sewa lokasi ≤30 hari</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode POP/ODP, nama, lokasi..."
              className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as NetworkNodeType | 'all')} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700">
            <option value="all">Semua Tipe</option>
            {NODE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as NetworkNodeStatus | 'all')} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700">
            <option value="all">Semua Status</option>
            {NODE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`infrastruktur-jaringan-${today}.csv`, [
                  ['Kode', 'Nama', 'Tipe', 'Status', 'Lokasi', 'Port Terpakai', 'Total Port', 'Listrik', 'Akhir Sewa', 'Biaya Sewa/bln'],
                  ...filtered.map((n) => [
                    n.code,
                    n.name,
                    n.type,
                    n.status,
                    n.location,
                    String(n.usedPorts),
                    String(n.totalPorts),
                    n.powerSource ?? '-',
                    n.leaseDueDate ?? '-',
                    String(n.leaseCostMonthly ?? 0),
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
              onClick={openAdd}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Node
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Kode &amp; Nama Node</th>
                <th className="px-3 py-2.5">Tipe &amp; Induk</th>
                <th className="px-3 py-2.5">Lokasi / Daya</th>
                <th className="px-3 py-2.5">Kapasitas Port</th>
                <th className="px-3 py-2.5">Sewa &amp; PM Terakhir</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <RadioTower className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    Belum ada aset infrastruktur jaringan (POP, ODC, ODP, Tower) yang dicatat.
                  </td>
                </tr>
              ) : (
                filtered.map((n) => {
                  const pct = n.totalPorts > 0 ? Math.min(100, Math.round((n.usedPorts / n.totalPorts) * 100)) : 0;
                  const mapsHref = resolveGoogleMapsUrl(n.mapsUrl);
                  const leaseDays = n.leaseDueDate ? diffDaysISO(today, n.leaseDueDate) : null;
                  return (
                    <tr key={n.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[#163A6C]">{n.code}</div>
                        <div className="font-medium text-slate-900">{n.name}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          {n.type}
                        </span>
                        {n.parentNodeId && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Induk: {nodeMap.get(n.parentNodeId)?.code ?? '-'}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1 text-slate-800">
                          <span>{n.location}</span>
                          {mapsHref && (
                            <a href={mapsHref} target="_blank" rel="noreferrer" className="text-[#163A6C] hover:underline">
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        {n.powerSource && <div className="text-[11px] text-slate-500">{n.powerSource}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                          <span>{n.usedPorts}/{n.totalPorts} port</span>
                          <span className={pct >= 85 ? 'font-bold text-amber-700' : 'text-slate-500'}>{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full ${pct >= 95 ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-[#163A6C]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="space-y-0.5 px-3 py-2.5 tabular-nums">
                        {n.leaseDueDate ? (
                          <div className={`flex items-center gap-1 text-[11px] ${leaseDays !== null && leaseDays <= 30 ? 'font-semibold text-rose-700' : 'text-slate-600'}`}>
                            {leaseDays !== null && leaseDays <= 30 && <AlertTriangle className="h-3 w-3" />}
                            Sewa s/d {formatDisplayDateID(n.leaseDueDate)}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400">Tanpa sewa</div>
                        )}
                        {n.leaseCostMonthly ? (
                          <div className="text-[10px] text-slate-500">{formatRupiah(n.leaseCostMonthly)}/bln</div>
                        ) : null}
                        {n.lastMaintenanceDate && (
                          <div className="text-[10px] text-slate-500">PM: {formatDisplayDateID(n.lastMaintenanceDate)}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[n.status]}`}>
                          {n.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button type="button" onClick={() => openEdit(n)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => setConfirmDeleteId(n.id)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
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
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editing ? 'Edit Node Infrastruktur' : 'Tambah Node Infrastruktur'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submit} className="max-h-[80vh] space-y-3 overflow-y-auto p-5 text-xs">
              {err && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{err}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kode Node *</label>
                  <input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="POP-BDG-01 / ODP-KBN-04" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono uppercase" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Node *</label>
                  <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="ODP Jl. Merdeka" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tipe</label>
                  <select value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as NetworkNodeType }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {NODE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as NetworkNodeStatus }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {NODE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Node Induk</label>
                  <select value={form.parentNodeId} onChange={(e) => setForm((p) => ({ ...p, parentNodeId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="">-- Tidak Ada --</option>
                    {nodes.filter((x) => x.id !== editing?.id).map((x) => (
                      <option key={x.id} value={x.id}>{x.code} ({x.type})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Lokasi / Alamat</label>
                  <input value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Link Google Maps / Koordinat</label>
                  <input value={form.mapsUrl} onChange={(e) => setForm((p) => ({ ...p, mapsUrl: e.target.value }))} placeholder="-6.2000, 106.8166 atau link" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Total Port</label>
                  <input type="number" value={form.totalPorts} onChange={(e) => setForm((p) => ({ ...p, totalPorts: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Port Terpakai</label>
                  <input type="number" value={form.usedPorts} onChange={(e) => setForm((p) => ({ ...p, usedPorts: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Sumber Listrik</label>
                  <input value={form.powerSource} onChange={(e) => setForm((p) => ({ ...p, powerSource: e.target.value }))} placeholder="PLN + UPS / Pasif" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Akhir Sewa Lokasi</label>
                  <input type="date" value={form.leaseDueDate} onChange={(e) => setForm((p) => ({ ...p, leaseDueDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Biaya Sewa / Bln (Rp)</label>
                  <input type="number" value={form.leaseCostMonthly} onChange={(e) => setForm((p) => ({ ...p, leaseCostMonthly: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">PM Terakhir</label>
                  <input type="date" value={form.lastMaintenanceDate} onChange={(e) => setForm((p) => ({ ...p, lastMaintenanceDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan / Daftar Splitter / Pelanggan</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Node?</h3>
            <p className="mt-1 text-xs text-slate-600">Node infrastruktur ini akan dihapus dari daftar.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button type="button" onClick={() => { onDeleteNode(confirmDeleteId); setConfirmDeleteId(null); }} className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
