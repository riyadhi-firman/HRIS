import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomerItem,
  IpAllocation,
  IpAllocationStatus,
  IpSubnet,
  IpSubnetKind,
} from '../types';
import { downloadCSV } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';

interface IpamViewProps {
  subnets: IpSubnet[];
  allocations: IpAllocation[];
  customersCatalog: CustomerItem[];
  onAddSubnet: (s: Omit<IpSubnet, 'id' | 'createdAt'>) => void;
  onUpdateSubnet: (s: IpSubnet) => void;
  onDeleteSubnet: (id: string) => void;
  onAddAllocation: (a: Omit<IpAllocation, 'id' | 'createdAt'>) => void;
  onUpdateAllocation: (a: IpAllocation) => void;
  onDeleteAllocation: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const SUBNET_KINDS: IpSubnetKind[] = ['Publik', 'Privat', 'Point-to-Point', 'Manajemen'];
const ALLOC_STATUSES: IpAllocationStatus[] = ['Terpakai', 'Reservasi', 'Nonaktif'];

const ALLOC_STYLE: Record<IpAllocationStatus, string> = {
  Terpakai: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Reservasi: 'border-amber-200 bg-amber-50 text-amber-800',
  Nonaktif: 'border-slate-200 bg-slate-100 text-slate-600',
};

function usableHostsFromCidr(cidr: string): number {
  const m = cidr.match(/\/(\d{1,2})$/);
  if (!m) return 0;
  const prefix = Number(m[1]);
  if (prefix < 16 || prefix > 32) return 0;
  if (prefix === 32) return 1;
  if (prefix === 31) return 2;
  return Math.max(0, Math.pow(2, 32 - prefix) - 2);
}

export const IpamView: React.FC<IpamViewProps> = ({
  subnets,
  allocations,
  customersCatalog,
  onAddSubnet,
  onUpdateSubnet,
  onDeleteSubnet,
  onAddAllocation,
  onUpdateAllocation,
  onDeleteAllocation,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [subTab, setSubTab] = useState<'allocations' | 'subnets'>('allocations');
  const [selectedSubnetId, setSelectedSubnetId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [sModalOpen, setSModalOpen] = useState(false);
  const [editingS, setEditingS] = useState<IpSubnet | null>(null);
  const [sForm, setSForm] = useState({
    name: '',
    cidr: '',
    kind: 'Privat' as IpSubnetKind,
    vlanId: '',
    gateway: '',
    nodeName: '',
    notes: '',
  });
  const [sErr, setSErr] = useState('');

  const [aModalOpen, setAModalOpen] = useState(false);
  const [editingA, setEditingA] = useState<IpAllocation | null>(null);
  const [aForm, setAForm] = useState({
    subnetId: '',
    ipAddress: '',
    vlanId: '',
    assignedTo: '',
    deviceRole: 'Router / CPE',
    status: 'Terpakai' as IpAllocationStatus,
    notes: '',
  });
  const [aErr, setAErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 's' | 'a'; id: string } | null>(null);

  const subnetMap = useMemo(() => new Map(subnets.map((s) => [s.id, s])), [subnets]);

  // Detect duplicate active/reserved IP addresses
  const duplicateIps = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of allocations) {
      if (a.status === 'Nonaktif') continue;
      const key = a.ipAddress.trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [ip, c] of counts) {
      if (c > 1) dups.add(ip);
    }
    return dups;
  }, [allocations]);

  const filteredAllocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allocations.filter((a) => {
      if (selectedSubnetId !== 'all' && a.subnetId !== selectedSubnetId) return false;
      if (!q) return true;
      const s = subnetMap.get(a.subnetId);
      return [a.ipAddress, a.assignedTo, a.vlanId ?? '', a.deviceRole ?? '', s?.cidr ?? '', s?.name ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allocations, selectedSubnetId, search, subnetMap]);

  const filteredSubnets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subnets.filter((s) => {
      if (!q) return true;
      return [s.name, s.cidr, s.vlanId ?? '', s.gateway ?? '', s.nodeName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [subnets, search]);

  const submitSubnet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sForm.name.trim() || !sForm.cidr.trim()) {
      setSErr('Nama dan blok CIDR wajib diisi.');
      return;
    }
    const payload = {
      name: sForm.name.trim(),
      cidr: sForm.cidr.trim(),
      kind: sForm.kind,
      vlanId: sForm.vlanId.trim() || undefined,
      gateway: sForm.gateway.trim() || undefined,
      nodeName: sForm.nodeName.trim() || undefined,
      notes: sForm.notes.trim() || undefined,
    };
    if (editingS) onUpdateSubnet({ ...editingS, ...payload });
    else onAddSubnet(payload);
    setSModalOpen(false);
  };

  const submitAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aForm.subnetId || !aForm.ipAddress.trim() || !aForm.assignedTo.trim()) {
      setAErr('Subnet, alamat IP, dan peruntukan (pelanggan/node) wajib diisi.');
      return;
    }
    const ip = aForm.ipAddress.trim();
    const conflict = allocations.find(
      (x) =>
        x.id !== editingA?.id &&
        x.status !== 'Nonaktif' &&
        x.ipAddress.trim() === ip,
    );
    if (conflict && aForm.status !== 'Nonaktif') {
      setAErr(`Konflik IP! Alamat ${ip} sudah dipakai oleh "${conflict.assignedTo}".`);
      return;
    }
    const payload = {
      subnetId: aForm.subnetId,
      ipAddress: ip,
      vlanId: aForm.vlanId.trim() || undefined,
      assignedTo: aForm.assignedTo.trim(),
      deviceRole: aForm.deviceRole.trim() || undefined,
      status: aForm.status,
      notes: aForm.notes.trim() || undefined,
    };
    if (editingA) onUpdateAllocation({ ...editingA, ...payload });
    else onAddAllocation(payload);
    setAModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span><strong className="font-bold text-slate-900 tabular-nums">{subnets.length}</strong> subnet / prefix</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-[#163A6C] tabular-nums">{allocations.filter((a) => a.status === 'Terpakai').length}</strong> IP terpakai</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-amber-700 tabular-nums">{allocations.filter((a) => a.status === 'Reservasi').length}</strong> reservasi</span>
        {duplicateIps.size > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {duplicateIps.size} konflik IP terdeteksi
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button type="button" onClick={() => setSubTab('allocations')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'allocations' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              Alokasi IP ({allocations.length})
            </button>
            <button type="button" onClick={() => setSubTab('subnets')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'subnets' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              Blok Subnet ({subnets.length})
            </button>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari IP, VLAN, subnet, pelanggan..." className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none" />
          </div>
          {subTab === 'allocations' && (
            <select value={selectedSubnetId} onChange={(e) => setSelectedSubnetId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700">
              <option value="all">Semua Subnet</option>
              {subnets.map((s) => <option key={s.id} value={s.id}>{s.cidr} — {s.name}</option>)}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`ipam-alokasi-${today}.csv`, [
                  ['IP Address', 'Subnet', 'VLAN', 'Peruntukan', 'Peran Perangkat', 'Status', 'Catatan'],
                  ...filteredAllocations.map((a) => [
                    a.ipAddress,
                    subnetMap.get(a.subnetId)?.cidr ?? '-',
                    a.vlanId ?? '-',
                    a.assignedTo,
                    a.deviceRole ?? '-',
                    a.status,
                    a.notes ?? '-',
                  ]),
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && subTab === 'subnets' && (
            <button
              type="button"
              onClick={() => {
                setEditingS(null);
                setSForm({ name: '', cidr: '', kind: 'Privat', vlanId: '', gateway: '', nodeName: '', notes: '' });
                setSErr('');
                setSModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Subnet
            </button>
          )}
          {canCreate && subTab === 'allocations' && (
            <button
              type="button"
              disabled={subnets.length === 0}
              onClick={() => {
                setEditingA(null);
                setAForm({
                  subnetId: subnets[0]?.id ?? '',
                  ipAddress: '',
                  vlanId: subnets[0]?.vlanId ?? '',
                  assignedTo: '',
                  deviceRole: 'Router / CPE',
                  status: 'Terpakai',
                  notes: '',
                });
                setAErr('');
                setAModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Alokasi IP
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {subTab === 'subnets' ? (
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Blok CIDR &amp; Nama</th>
                  <th className="px-3 py-2.5">Jenis</th>
                  <th className="px-3 py-2.5">VLAN / Gateway</th>
                  <th className="px-3 py-2.5">Node / Core Router</th>
                  <th className="px-3 py-2.5">Utilisasi</th>
                  <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubnets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      <Network className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada blok subnet. Tambahkan subnet terlebih dahulu sebelum mengalokasikan IP.
                    </td>
                  </tr>
                ) : (
                  filteredSubnets.map((s) => {
                    const used = allocations.filter((a) => a.subnetId === s.id && a.status !== 'Nonaktif').length;
                    const cap = usableHostsFromCidr(s.cidr);
                    const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-bold text-[#163A6C]">{s.cidr}</div>
                          <div className="text-slate-700">{s.name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">{s.kind}</span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div>VLAN: {s.vlanId || '-'}</div>
                          <div className="text-slate-500">GW: {s.gateway || '-'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{s.nodeName || '-'}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[11px] tabular-nums">{used}{cap > 0 ? ` / ${cap}` : ''} IP</div>
                          {cap > 0 && (
                            <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                              <div className={`h-full ${pct >= 85 ? 'bg-amber-500' : 'bg-[#163A6C]'}`} style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <button type="button" onClick={() => { setEditingS(s); setSForm({ name: s.name, cidr: s.cidr, kind: s.kind, vlanId: s.vlanId ?? '', gateway: s.gateway ?? '', nodeName: s.nodeName ?? '', notes: s.notes ?? '' }); setSErr(''); setSModalOpen(true); }} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" onClick={() => setConfirmDelete({ kind: 's', id: s.id })} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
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
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Alamat IP</th>
                  <th className="px-3 py-2.5">Subnet / VLAN</th>
                  <th className="px-3 py-2.5">Peruntukan (Pelanggan / Node)</th>
                  <th className="px-3 py-2.5">Peran</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      <Network className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      {subnets.length === 0
                        ? 'Buat blok subnet di tab Blok Subnet terlebih dahulu.'
                        : 'Belum ada alokasi alamat IP.'}
                    </td>
                  </tr>
                ) : (
                  filteredAllocations.map((a) => {
                    const isDup = duplicateIps.has(a.ipAddress.trim()) && a.status !== 'Nonaktif';
                    const s = subnetMap.get(a.subnetId);
                    return (
                      <tr key={a.id} className={`hover:bg-slate-50/60 ${isDup ? 'bg-rose-50/40' : ''}`}>
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                          <div className="flex items-center gap-1.5">
                            <span>{a.ipAddress}</span>
                            {isDup && <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div className="text-[#163A6C]">{s?.cidr ?? '-'}</div>
                          <div className="text-slate-500">VLAN {a.vlanId || s?.vlanId || '-'}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{a.assignedTo}</div>
                          {a.notes && <div className="text-[11px] text-slate-500">{a.notes}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{a.deviceRole || '-'}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ALLOC_STYLE[a.status]}`}>{a.status}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <button type="button" onClick={() => { setEditingA(a); setAForm({ subnetId: a.subnetId, ipAddress: a.ipAddress, vlanId: a.vlanId ?? '', assignedTo: a.assignedTo, deviceRole: a.deviceRole ?? '', status: a.status, notes: a.notes ?? '' }); setAErr(''); setAModalOpen(true); }} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" onClick={() => setConfirmDelete({ kind: 'a', id: a.id })} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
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
          )}
        </div>
      </div>

      {/* Subnet Modal */}
      {sModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editingS ? 'Edit Subnet' : 'Tambah Blok Subnet'}</h3>
              <button type="button" onClick={() => setSModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitSubnet} className="space-y-3 p-5 text-xs">
              {sErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{sErr}</div>}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Nama Subnet *</label>
                <input value={sForm.name} onChange={(e) => setSForm((p) => ({ ...p, name: e.target.value }))} placeholder="Mis. Pool Pelanggan Corporate" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">CIDR *</label>
                  <input value={sForm.cidr} onChange={(e) => setSForm((p) => ({ ...p, cidr: e.target.value }))} placeholder="103.100.10.0/24" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis</label>
                  <select value={sForm.kind} onChange={(e) => setSForm((p) => ({ ...p, kind: e.target.value as IpSubnetKind }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {SUBNET_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">VLAN ID</label>
                  <input value={sForm.vlanId} onChange={(e) => setSForm((p) => ({ ...p, vlanId: e.target.value }))} placeholder="100" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Gateway</label>
                  <input value={sForm.gateway} onChange={(e) => setSForm((p) => ({ ...p, gateway: e.target.value }))} placeholder="103.100.10.1" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Node / Core Router</label>
                <input value={sForm.nodeName} onChange={(e) => setSForm((p) => ({ ...p, nodeName: e.target.value }))} placeholder="CCR-Core-01" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setSModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocation Modal */}
      {aModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editingA ? 'Edit Alokasi IP' : 'Alokasi IP Baru'}</h3>
              <button type="button" onClick={() => setAModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitAllocation} className="space-y-3 p-5 text-xs">
              {aErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{aErr}</div>}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Blok Subnet *</label>
                <select value={aForm.subnetId} onChange={(e) => setAForm((p) => ({ ...p, subnetId: e.target.value, vlanId: subnetMap.get(e.target.value)?.vlanId ?? p.vlanId }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                  {subnets.map((s) => <option key={s.id} value={s.id}>{s.cidr} — {s.name}</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Alamat IP *</label>
                  <input value={aForm.ipAddress} onChange={(e) => setAForm((p) => ({ ...p, ipAddress: e.target.value }))} placeholder="103.100.10.25" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">VLAN ID</label>
                  <input value={aForm.vlanId} onChange={(e) => setAForm((p) => ({ ...p, vlanId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Peruntukan (Pelanggan / Node) *</label>
                <input list="ipam-cust-list" value={aForm.assignedTo} onChange={(e) => setAForm((p) => ({ ...p, assignedTo: e.target.value }))} placeholder="Nama pelanggan atau hostname" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                <datalist id="ipam-cust-list">
                  {customersCatalog.map((c) => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Peran Perangkat</label>
                  <input value={aForm.deviceRole} onChange={(e) => setAForm((p) => ({ ...p, deviceRole: e.target.value }))} placeholder="Router / OLT / Radio" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select value={aForm.status} onChange={(e) => setAForm((p) => ({ ...p, status: e.target.value as IpAllocationStatus }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {ALLOC_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan (jangan simpan password plaintext)</label>
                <textarea rows={2} value={aForm.notes} onChange={(e) => setAForm((p) => ({ ...p, notes: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setAModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Data?</h3>
            <p className="mt-1 text-xs text-slate-600">
              {confirmDelete.kind === 's' ? 'Subnet beserta alokasi IP terkait akan dihapus.' : 'Alokasi IP ini akan dihapus.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.kind === 's') onDeleteSubnet(confirmDelete.id);
                  else onDeleteAllocation(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
