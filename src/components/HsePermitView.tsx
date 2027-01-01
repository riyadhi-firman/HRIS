import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardHat,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Division,
  HseIncident,
  HsePermitStatus,
  HseRiskLevel,
  HseWorkPermit,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';

interface HsePermitViewProps {
  permits: HseWorkPermit[];
  incidents: HseIncident[];
  divisions: Division[];
  actorName: string;
  onAddPermit: (p: Omit<HseWorkPermit, 'id' | 'permitNumber' | 'createdAt'>) => void;
  onUpdatePermitStatus: (id: string, status: HsePermitStatus) => void;
  onDeletePermit: (id: string) => void;
  onAddIncident: (inc: Omit<HseIncident, 'id' | 'createdAt'>) => void;
  onUpdateIncidentStatus: (id: string, status: HseIncident['status']) => void;
  onDeleteIncident: (id: string) => void;
  canCreate?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const WORK_TYPES = [
  'Panjat Tower / Ketinggian',
  'Kelistrikan AC / DC / UPS',
  'Galian / Penarikan FO',
  'Ruang Terbatas / Manhole',
  'Pekerjaan Tepi Jalan Raya',
  'Lainnya',
];
const PPE_OPTIONS = [
  'Helm Safety',
  'Full Body Harness',
  'Sarung Tangan Isolasi',
  'Sepatu Safety',
  'Rompi Reflektif',
  'Kacamata Pelindung',
  'Rambu / Traffic Cone',
];
const RISK_STYLE: Record<HseRiskLevel, string> = {
  Rendah: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Sedang: 'border-blue-200 bg-blue-50 text-blue-700',
  Tinggi: 'border-amber-200 bg-amber-50 text-amber-800',
  Kritis: 'border-rose-200 bg-rose-50 text-rose-700',
};
const PERMIT_STYLE: Record<HsePermitStatus, string> = {
  Diajukan: 'border-amber-200 bg-amber-50 text-amber-800',
  Disetujui: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Selesai: 'border-slate-200 bg-slate-100 text-slate-700',
  Ditolak: 'border-rose-200 bg-rose-50 text-rose-700',
};

export const HsePermitView: React.FC<HsePermitViewProps> = ({
  permits,
  incidents,
  divisions,
  actorName,
  onAddPermit,
  onUpdatePermitStatus,
  onDeletePermit,
  onAddIncident,
  onUpdateIncidentStatus,
  onDeleteIncident,
  canCreate = true,
  canApprove = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [subTab, setSubTab] = useState<'permits' | 'incidents'>('permits');
  const [search, setSearch] = useState('');

  const [pModalOpen, setPModalOpen] = useState(false);
  const [pForm, setPForm] = useState({
    title: '',
    location: '',
    riskLevel: 'Tinggi' as HseRiskLevel,
    workType: WORK_TYPES[0],
    startDate: today,
    endDate: today,
    divisionId: divisions[0]?.id ?? '',
    supervisorName: actorName,
    workerNames: '',
    requiredPpe: ['Helm Safety', 'Sepatu Safety'] as string[],
    precautions: '',
  });
  const [pErr, setPErr] = useState('');

  const [iModalOpen, setIModalOpen] = useState(false);
  const [iForm, setIForm] = useState({
    date: today,
    location: '',
    severity: 'Near-Miss' as HseIncident['severity'],
    reportedBy: actorName,
    description: '',
    correctiveAction: '',
  });
  const [iErr, setIErr] = useState('');

  const divMap = useMemo(() => new Map(divisions.map((d) => [d.id, d])), [divisions]);

  const filteredPermits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...permits]
      .filter((p) =>
        !q
          ? true
          : [p.permitNumber, p.title, p.location, p.workType, p.workerNames, p.supervisorName]
              .join(' ')
              .toLowerCase()
              .includes(q),
      )
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [permits, search]);

  const filteredIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...incidents]
      .filter((i) =>
        !q
          ? true
          : [i.location, i.reportedBy, i.description, i.correctiveAction]
              .join(' ')
              .toLowerCase()
              .includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [incidents, search]);

  const togglePpe = (item: string) => {
    setPForm((prev) => ({
      ...prev,
      requiredPpe: prev.requiredPpe.includes(item)
        ? prev.requiredPpe.filter((x) => x !== item)
        : [...prev.requiredPpe, item],
    }));
  };

  const submitPermit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pForm.title.trim() || !pForm.location.trim() || !pForm.workerNames.trim()) {
      setPErr('Judul pekerjaan, lokasi, dan daftar pekerja wajib diisi.');
      return;
    }
    onAddPermit({
      title: pForm.title.trim(),
      location: pForm.location.trim(),
      riskLevel: pForm.riskLevel,
      workType: pForm.workType,
      startDate: pForm.startDate || today,
      endDate: pForm.endDate || pForm.startDate || today,
      divisionId: pForm.divisionId || undefined,
      supervisorName: pForm.supervisorName.trim() || actorName,
      workerNames: pForm.workerNames.trim(),
      requiredPpe: pForm.requiredPpe,
      precautions: pForm.precautions.trim() || '-',
      status: 'Diajukan',
    });
    setPModalOpen(false);
  };

  const submitIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!iForm.location.trim() || !iForm.description.trim()) {
      setIErr('Lokasi dan deskripsi kejadian wajib diisi.');
      return;
    }
    onAddIncident({
      date: iForm.date || today,
      location: iForm.location.trim(),
      severity: iForm.severity,
      reportedBy: iForm.reportedBy.trim() || actorName,
      description: iForm.description.trim(),
      correctiveAction: iForm.correctiveAction.trim() || '-',
      status: 'Terbuka',
    });
    setIModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span><strong className="font-bold text-slate-900 tabular-nums">{permits.length}</strong> izin kerja K3</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-amber-700 tabular-nums">{permits.filter((p) => p.status === 'Diajukan').length}</strong> menunggu persetujuan</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-emerald-700 tabular-nums">{permits.filter((p) => p.status === 'Disetujui').length}</strong> izin aktif</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span><strong className="font-semibold text-rose-700 tabular-nums">{incidents.filter((i) => i.status !== 'Ditutup').length}</strong> insiden/near-miss terbuka</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button type="button" onClick={() => setSubTab('permits')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'permits' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              <HardHat className="h-3.5 w-3.5" />
              Izin Kerja / Permit ({permits.length})
            </button>
            <button type="button" onClick={() => setSubTab('incidents')} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${subTab === 'incidents' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'}`}>
              Log Insiden ({incidents.length})
            </button>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari izin, lokasi, pekerja..." className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`izin-kerja-k3-${today}.csv`, [
                  ['No Permit', 'Judul', 'Jenis', 'Risiko', 'Lokasi', 'Mulai', 'Selesai', 'APD', 'Status'],
                  ...filteredPermits.map((p) => [
                    p.permitNumber,
                    p.title,
                    p.workType,
                    p.riskLevel,
                    p.location,
                    p.startDate,
                    p.endDate,
                    p.requiredPpe.join('; '),
                    p.status,
                  ]),
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && subTab === 'permits' && (
            <button
              type="button"
              onClick={() => {
                setPForm({
                  title: '',
                  location: '',
                  riskLevel: 'Tinggi',
                  workType: WORK_TYPES[0],
                  startDate: today,
                  endDate: today,
                  divisionId: divisions[0]?.id ?? '',
                  supervisorName: actorName,
                  workerNames: '',
                  requiredPpe: ['Helm Safety', 'Sepatu Safety'],
                  precautions: '',
                });
                setPErr('');
                setPModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajukan Izin Kerja
            </button>
          )}
          {canCreate && subTab === 'incidents' && (
            <button
              type="button"
              onClick={() => {
                setIForm({ date: today, location: '', severity: 'Near-Miss', reportedBy: actorName, description: '', correctiveAction: '' });
                setIErr('');
                setIModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Laporkan Insiden
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {subTab === 'permits' ? (
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">No. Izin &amp; Pekerjaan</th>
                  <th className="px-3 py-2.5">Jenis &amp; Risiko</th>
                  <th className="px-3 py-2.5">Lokasi &amp; Periode</th>
                  <th className="px-3 py-2.5">Tim &amp; Pengawas</th>
                  <th className="px-3 py-2.5">APD Wajib</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="w-28 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPermits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <HardHat className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada izin kerja K3 (Work Permit) yang diajukan.
                    </td>
                  </tr>
                ) : (
                  filteredPermits.map((p) => (
                    <tr key={p.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[#163A6C]">{p.permitNumber}</div>
                        <div className="font-medium text-slate-900">{p.title}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-700">{p.workType}</div>
                        <span
                          className={`badge-transition mt-0.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${RISK_STYLE[p.riskLevel]} ${
                            p.status !== 'Selesai' && p.status !== 'Ditolak'
                              ? p.riskLevel === 'Kritis'
                                ? 'badge-pulse-critical'
                                : p.riskLevel === 'Tinggi'
                                  ? 'badge-pulse-high'
                                  : ''
                              : ''
                          }`}
                        >
                          {p.status !== 'Selesai' && p.status !== 'Ditolak' && (p.riskLevel === 'Kritis' || p.riskLevel === 'Tinggi') && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full animate-pulse ${p.riskLevel === 'Kritis' ? 'bg-rose-500' : 'bg-orange-500'}`}
                              aria-hidden="true"
                            />
                          )}
                          {p.riskLevel}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        <div className="text-slate-800">{p.location}</div>
                        <div className="text-[11px] text-slate-500">{formatDisplayDateID(p.startDate)} – {formatDisplayDateID(p.endDate)}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-800">{p.workerNames}</div>
                        <div className="text-[11px] text-slate-500">
                          Pengawas: {p.supervisorName}
                          {p.divisionId && divMap.get(p.divisionId) ? ` (${divMap.get(p.divisionId)!.name})` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {p.requiredPpe.map((item) => (
                            <span key={item} className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-700">
                              {item}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${PERMIT_STYLE[p.status]} ${
                            p.status === 'Diajukan' ? 'badge-pulse-pending' : ''
                          }`}
                        >
                          {p.status === 'Diajukan' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                          )}
                          {p.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          {canApprove && p.status === 'Diajukan' && (
                            <>
                              <button type="button" title="Setujui izin kerja" onClick={() => onUpdatePermitStatus(p.id, 'Disetujui')} className="inline-flex h-7 w-7 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" title="Tolak izin kerja" onClick={() => onUpdatePermitStatus(p.id, 'Ditolak')} className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer">
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {canApprove && p.status === 'Disetujui' && (
                            <button type="button" onClick={() => onUpdatePermitStatus(p.id, 'Selesai')} className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                              Selesai
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => onDeletePermit(p.id)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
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
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Tingkat</th>
                  <th className="px-3 py-2.5">Lokasi &amp; Pelapor</th>
                  <th className="px-3 py-2.5">Kejadian &amp; Tindak Lanjut</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="w-16 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIncidents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">Belum ada laporan insiden atau near-miss K3.</td>
                  </tr>
                ) : (
                  filteredIncidents.map((inc) => (
                    <tr key={inc.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">{formatDisplayDateID(inc.date)}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            inc.severity === 'Berat'
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : inc.severity === 'Sedang'
                                ? 'border-orange-200 bg-orange-50 text-orange-800'
                                : inc.severity === 'Ringan'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                          } ${
                            inc.status !== 'Ditutup'
                              ? inc.severity === 'Berat'
                                ? 'badge-pulse-critical'
                                : inc.severity === 'Sedang'
                                  ? 'badge-pulse-high'
                                  : ''
                              : ''
                          }`}
                        >
                          {inc.status !== 'Ditutup' && (inc.severity === 'Berat' || inc.severity === 'Sedang') && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full animate-pulse ${inc.severity === 'Berat' ? 'bg-rose-500' : 'bg-orange-500'}`}
                              aria-hidden="true"
                            />
                          )}
                          {inc.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-900">{inc.location}</div>
                        <div className="text-[11px] text-slate-500">Oleh: {inc.reportedBy}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-800">{inc.description}</div>
                        <div className="text-[11px] text-slate-500">Tindakan: {inc.correctiveAction}</div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <select
                          value={inc.status}
                          onChange={(e) => onUpdateIncidentStatus(inc.id, e.target.value as HseIncident['status'])}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <option value="Terbuka">Terbuka</option>
                          <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                          <option value="Ditutup">Ditutup</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {canDelete && (
                          <button type="button" onClick={() => onDeleteIncident(inc.id)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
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

      {pModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Ajukan Izin Kerja K3 (Work Permit)</h3>
              <button type="button" onClick={() => setPModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitPermit} className="max-h-[80vh] space-y-3 overflow-y-auto p-5 text-xs">
              {pErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{pErr}</div>}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Judul Pekerjaan *</label>
                <input value={pForm.title} onChange={(e) => setPForm((p) => ({ ...p, title: e.target.value }))} placeholder="Mis. Penggantian Radio Sektoral Tower Utara" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis Risiko Kerja</label>
                  <select value={pForm.workType} onChange={(e) => setPForm((p) => ({ ...p, workType: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {WORK_TYPES.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tingkat Risiko</label>
                  <select value={pForm.riskLevel} onChange={(e) => setPForm((p) => ({ ...p, riskLevel: e.target.value as HseRiskLevel }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Kritis">Kritis</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="mb-1 block font-semibold text-slate-700">Mulai</label>
                  <input type="date" value={pForm.startDate} onChange={(e) => setPForm((p) => ({ ...p, startDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block font-semibold text-slate-700">Selesai</label>
                  <input type="date" value={pForm.endDate} onChange={(e) => setPForm((p) => ({ ...p, endDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Divisi</label>
                  <select value={pForm.divisionId} onChange={(e) => setPForm((p) => ({ ...p, divisionId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Lokasi *</label>
                  <input value={pForm.location} onChange={(e) => setPForm((p) => ({ ...p, location: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Pengawas K3</label>
                  <input value={pForm.supervisorName} onChange={(e) => setPForm((p) => ({ ...p, supervisorName: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Daftar Nama Teknisi / Pekerja *</label>
                <input value={pForm.workerNames} onChange={(e) => setPForm((p) => ({ ...p, workerNames: e.target.value }))} placeholder="Pisahkan dengan koma" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-700">Checklist APD Wajib</label>
                <div className="flex flex-wrap gap-2">
                  {PPE_OPTIONS.map((item) => {
                    const checked = pForm.requiredPpe.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => togglePpe(item)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          checked ? 'border-[#163A6C] bg-[#163A6C]/10 text-[#163A6C]' : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Langkah Pengamanan / Mitigasi</label>
                <textarea rows={2} value={pForm.precautions} onChange={(e) => setPForm((p) => ({ ...p, precautions: e.target.value }))} placeholder="Mis. Cek cuaca, matikan MCB sebelum instalasi, pasang cone..." className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setPModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Ajukan Izin</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {iModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Laporkan Insiden / Near-Miss K3</h3>
              <button type="button" onClick={() => setIModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitIncident} className="space-y-3 p-5 text-xs">
              {iErr && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{iErr}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input type="date" value={iForm.date} onChange={(e) => setIForm((p) => ({ ...p, date: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tingkat Kejadian</label>
                  <select value={iForm.severity} onChange={(e) => setIForm((p) => ({ ...p, severity: e.target.value as HseIncident['severity'] }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="Near-Miss">Near-Miss (Hampir Celaka)</option>
                    <option value="Ringan">Ringan</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Berat">Berat</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Lokasi *</label>
                <input value={iForm.location} onChange={(e) => setIForm((p) => ({ ...p, location: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Deskripsi Kejadian *</label>
                <textarea rows={2} value={iForm.description} onChange={(e) => setIForm((p) => ({ ...p, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Tindakan Perbaikan</label>
                <textarea rows={2} value={iForm.correctiveAction} onChange={(e) => setIForm((p) => ({ ...p, correctiveAction: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setIModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Kirim Laporan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
