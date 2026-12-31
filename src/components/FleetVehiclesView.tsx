import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Download,
  Fuel,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Division,
  Employee,
  FleetFuelLog,
  FleetVehicle,
  VehicleStatus,
  VehicleType,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';
import { formatRupiah } from '../utils/payroll';
import { diffDaysISO } from '../utils/sales';

interface FleetVehiclesViewProps {
  vehicles: FleetVehicle[];
  logs: FleetFuelLog[];
  employees: Employee[];
  divisions: Division[];
  onAddVehicle: (v: Omit<FleetVehicle, 'id' | 'createdAt'>) => void;
  onUpdateVehicle: (v: FleetVehicle) => void;
  onDeleteVehicle: (id: string) => void;
  onAddLog: (log: Omit<FleetFuelLog, 'id' | 'createdAt'>) => void;
  onDeleteLog: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const VEHICLE_TYPES: VehicleType[] = [
  'Motor',
  'Mobil Operasional',
  'Pickup / Box',
  'Truk Tangga',
];
const VEHICLE_STATUSES: VehicleStatus[] = ['Aktif', 'Servis', 'Tidak Aktif'];

const STATUS_STYLE: Record<VehicleStatus, string> = {
  Aktif: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Servis: 'border-amber-200 bg-amber-50 text-amber-800',
  'Tidak Aktif': 'border-slate-200 bg-slate-100 text-slate-600',
};

export const FleetVehiclesView: React.FC<FleetVehiclesViewProps> = ({
  vehicles,
  logs,
  employees,
  divisions,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onAddLog,
  onDeleteLog,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [subTab, setSubTab] = useState<'vehicles' | 'logs'>('vehicles');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VehicleStatus | 'all'>('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');

  const [vModalOpen, setVModalOpen] = useState(false);
  const [editingV, setEditingV] = useState<FleetVehicle | null>(null);
  const [vForm, setVForm] = useState({
    plateNumber: '',
    name: '',
    type: 'Motor' as VehicleType,
    year: String(new Date().getFullYear()),
    odometerKm: '0',
    status: 'Aktif' as VehicleStatus,
    assignedEmployeeId: '',
    divisionId: '',
    stnkDueDate: '',
    kirDueDate: '',
    nextServiceDate: '',
    nextServiceKm: '',
    notes: '',
  });
  const [vError, setVError] = useState('');

  const [lModalOpen, setLModalOpen] = useState(false);
  const [lForm, setLForm] = useState({
    vehicleId: '',
    date: today,
    employeeId: '',
    driverName: '',
    purpose: '',
    odometerStart: '',
    odometerEnd: '',
    fuelLiters: '',
    fuelCost: '',
    notes: '',
  });
  const [lError, setLError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'v' | 'l'; id: string } | null>(null);

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const divMap = useMemo(() => new Map(divisions.map((d) => [d.id, d])), [divisions]);
  const vehMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const summary = useMemo(() => {
    let active = 0;
    let alerts = 0;
    for (const v of vehicles) {
      if (v.status === 'Aktif') active += 1;
      const dates = [v.stnkDueDate, v.kirDueDate, v.nextServiceDate].filter(Boolean) as string[];
      const hasAlert = dates.some((d) => diffDaysISO(today, d) <= 30);
      if (hasAlert || (v.nextServiceKm && v.odometerKm >= v.nextServiceKm)) alerts += 1;
    }
    const thisMonth = today.slice(0, 7);
    const monthLogs = logs.filter((l) => l.date.startsWith(thisMonth));
    const totalCost = monthLogs.reduce((s, l) => s + l.fuelCost, 0);
    const totalLiters = monthLogs.reduce((s, l) => s + l.fuelLiters, 0);
    const totalKm = monthLogs.reduce((s, l) => s + Math.max(0, l.odometerEnd - l.odometerStart), 0);
    const avgKmPerLiter = totalLiters > 0 ? totalKm / totalLiters : 0;
    return { total: vehicles.length, active, alerts, totalCost, totalLiters, avgKmPerLiter };
  }, [vehicles, logs, today]);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return [
        v.plateNumber,
        v.name,
        v.type,
        empMap.get(v.assignedEmployeeId ?? '')?.name ?? '',
        divMap.get(v.divisionId ?? '')?.name ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [vehicles, search, statusFilter, empMap, divMap]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...logs]
      .filter((l) => {
        if (vehicleFilter !== 'all' && l.vehicleId !== vehicleFilter) return false;
        if (!q) return true;
        const veh = vehMap.get(l.vehicleId);
        return [veh?.plateNumber ?? '', veh?.name ?? '', l.driverName, l.purpose, l.notes ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [logs, search, vehicleFilter, vehMap]);

  const openAddVehicle = () => {
    setEditingV(null);
    setVForm({
      plateNumber: '',
      name: '',
      type: 'Motor',
      year: String(new Date().getFullYear()),
      odometerKm: '0',
      status: 'Aktif',
      assignedEmployeeId: '',
      divisionId: divisions[0]?.id ?? '',
      stnkDueDate: '',
      kirDueDate: '',
      nextServiceDate: '',
      nextServiceKm: '',
      notes: '',
    });
    setVError('');
    setVModalOpen(true);
  };

  const openEditVehicle = (v: FleetVehicle) => {
    setEditingV(v);
    setVForm({
      plateNumber: v.plateNumber,
      name: v.name,
      type: v.type,
      year: v.year ? String(v.year) : '',
      odometerKm: String(v.odometerKm),
      status: v.status,
      assignedEmployeeId: v.assignedEmployeeId ?? '',
      divisionId: v.divisionId ?? '',
      stnkDueDate: v.stnkDueDate ?? '',
      kirDueDate: v.kirDueDate ?? '',
      nextServiceDate: v.nextServiceDate ?? '',
      nextServiceKm: v.nextServiceKm ? String(v.nextServiceKm) : '',
      notes: v.notes ?? '',
    });
    setVError('');
    setVModalOpen(true);
  };

  const submitVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vForm.plateNumber.trim() || !vForm.name.trim()) {
      setVError('Plat nomor dan nama kendaraan wajib diisi.');
      return;
    }
    const payload = {
      plateNumber: vForm.plateNumber.trim().toUpperCase(),
      name: vForm.name.trim(),
      type: vForm.type,
      year: vForm.year ? Number(vForm.year) : undefined,
      odometerKm: Math.max(0, Number(vForm.odometerKm) || 0),
      status: vForm.status,
      assignedEmployeeId: vForm.assignedEmployeeId || undefined,
      divisionId: vForm.divisionId || undefined,
      stnkDueDate: vForm.stnkDueDate || undefined,
      kirDueDate: vForm.kirDueDate || undefined,
      nextServiceDate: vForm.nextServiceDate || undefined,
      nextServiceKm: vForm.nextServiceKm ? Number(vForm.nextServiceKm) : undefined,
      notes: vForm.notes.trim() || undefined,
    };
    if (editingV) {
      onUpdateVehicle({ ...editingV, ...payload });
    } else {
      onAddVehicle(payload);
    }
    setVModalOpen(false);
  };

  const openAddLog = () => {
    const firstVeh = vehicles[0];
    setLForm({
      vehicleId: firstVeh?.id ?? '',
      date: today,
      employeeId: firstVeh?.assignedEmployeeId ?? '',
      driverName: empMap.get(firstVeh?.assignedEmployeeId ?? '')?.name ?? '',
      purpose: '',
      odometerStart: firstVeh ? String(firstVeh.odometerKm) : '0',
      odometerEnd: firstVeh ? String(firstVeh.odometerKm) : '0',
      fuelLiters: '',
      fuelCost: '',
      notes: '',
    });
    setLError('');
    setLModalOpen(true);
  };

  const submitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lForm.vehicleId) {
      setLError('Pilih kendaraan terlebih dahulu.');
      return;
    }
    if (!lForm.driverName.trim()) {
      setLError('Nama pengemudi / teknisi wajib diisi.');
      return;
    }
    const start = Math.max(0, Number(lForm.odometerStart) || 0);
    const end = Math.max(start, Number(lForm.odometerEnd) || start);
    onAddLog({
      vehicleId: lForm.vehicleId,
      date: lForm.date || today,
      employeeId: lForm.employeeId || undefined,
      driverName: lForm.driverName.trim(),
      purpose: lForm.purpose.trim() || 'Operasional lapangan',
      odometerStart: start,
      odometerEnd: end,
      fuelLiters: Math.max(0, Number(lForm.fuelLiters) || 0),
      fuelCost: Math.max(0, Number(lForm.fuelCost) || 0),
      notes: lForm.notes.trim() || undefined,
    });
    setLModalOpen(false);
  };

  const handleExport = () => {
    if (subTab === 'vehicles') {
      downloadCSV(`armada-kendaraan-${today}.csv`, [
        ['Plat', 'Kendaraan', 'Jenis', 'Status', 'Odometer (km)', 'PJ', 'STNK', 'KIR', 'Servis Berikutnya'],
        ...filteredVehicles.map((v) => [
          v.plateNumber,
          v.name,
          v.type,
          v.status,
          String(v.odometerKm),
          empMap.get(v.assignedEmployeeId ?? '')?.name ?? '-',
          v.stnkDueDate ?? '-',
          v.kirDueDate ?? '-',
          v.nextServiceDate ?? '-',
        ]),
      ]);
    } else {
      downloadCSV(`log-bbm-armada-${today}.csv`, [
        ['Tanggal', 'Plat', 'Pengemudi', 'Keperluan', 'KM Awal', 'KM Akhir', 'Jarak (km)', 'Liter', 'Biaya BBM'],
        ...filteredLogs.map((l) => [
          l.date,
          vehMap.get(l.vehicleId)?.plateNumber ?? '-',
          l.driverName,
          l.purpose,
          String(l.odometerStart),
          String(l.odometerEnd),
          String(Math.max(0, l.odometerEnd - l.odometerStart)),
          String(l.fuelLiters),
          String(l.fuelCost),
        ]),
      ]);
    }
  };

  const renderDueBadge = (label: string, date?: string) => {
    if (!date) return null;
    const days = diffDaysISO(today, date);
    const tone =
      days < 0
        ? 'text-rose-700 font-semibold'
        : days <= 30
          ? 'text-amber-700 font-semibold'
          : 'text-slate-600';
    return (
      <div className={`flex items-center gap-1 text-[11px] tabular-nums ${tone}`}>
        {days <= 30 && <AlertTriangle className="h-3 w-3 shrink-0" />}
        <span>
          {label}: {formatDisplayDateID(date)}
          {days < 0 ? ' (Lewat)' : days <= 30 ? ` (${days} hr)` : ''}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{summary.total}</strong> unit armada ({summary.active} aktif)
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          BBM bulan ini: <strong className="font-semibold text-[#163A6C] tabular-nums">{formatRupiah(summary.totalCost)}</strong> ({summary.totalLiters.toFixed(1)} L)
        </span>
        {summary.avgKmPerLiter > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              Efisiensi rata-rata: <strong className="font-semibold text-emerald-700 tabular-nums">{summary.avgKmPerLiter.toFixed(1)} km/L</strong>
            </span>
          </>
        )}
        {summary.alerts > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700 tabular-nums">
              {summary.alerts} perlu perhatian STNK/KIR/Servis
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setSubTab('vehicles')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                subTab === 'vehicles' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              Unit Armada ({vehicles.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('logs')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                subTab === 'logs' ? 'bg-white text-[#163A6C] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Fuel className="h-3.5 w-3.5" />
              Logbook &amp; BBM ({logs.length})
            </button>
          </div>
          <div className="relative min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari plat, kendaraan, pengemudi..."
              className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          {subTab === 'vehicles' ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as VehicleStatus | 'all')}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">Semua Status</option>
              {VEHICLE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : (
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">Semua Kendaraan</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} — {v.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && subTab === 'vehicles' && (
            <button
              type="button"
              onClick={openAddVehicle}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Kendaraan
            </button>
          )}
          {canCreate && subTab === 'logs' && (
            <button
              type="button"
              disabled={vehicles.length === 0}
              onClick={openAddLog}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Log / BBM
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {subTab === 'vehicles' ? (
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Plat / Kendaraan</th>
                  <th className="px-3 py-2.5">Jenis &amp; Tahun</th>
                  <th className="px-3 py-2.5">PJ / Divisi</th>
                  <th className="px-3 py-2.5 text-right">Odometer</th>
                  <th className="px-3 py-2.5">STNK / KIR / Servis</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <Car className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada data kendaraan operasional.
                    </td>
                  </tr>
                ) : (
                  filteredVehicles.map((v) => (
                    <tr key={v.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[#163A6C]">{v.plateNumber}</div>
                        <div className="font-medium text-slate-800">{v.name}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div>{v.type}</div>
                        {v.year && <div className="text-[11px] text-slate-500">Tahun {v.year}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-800">{empMap.get(v.assignedEmployeeId ?? '')?.name ?? '-'}</div>
                        <div className="text-[11px] text-slate-500">{divMap.get(v.divisionId ?? '')?.name ?? '-'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900">{v.odometerKm.toLocaleString('id-ID')} km</div>
                        {v.nextServiceKm && (
                          <div className={`text-[10px] ${v.odometerKm >= v.nextServiceKm ? 'font-bold text-rose-600' : 'text-slate-500'}`}>
                            Servis: {v.nextServiceKm.toLocaleString('id-ID')} km
                          </div>
                        )}
                      </td>
                      <td className="space-y-0.5 px-3 py-2.5">
                        {renderDueBadge('STNK', v.stnkDueDate)}
                        {renderDueBadge('KIR', v.kirDueDate)}
                        {renderDueBadge('Servis', v.nextServiceDate)}
                        {!v.stnkDueDate && !v.kirDueDate && !v.nextServiceDate && (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[v.status]}`}>
                          {v.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditVehicle(v)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'v', id: v.id })}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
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
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Kendaraan</th>
                  <th className="px-3 py-2.5">Pengemudi &amp; Keperluan</th>
                  <th className="px-3 py-2.5 text-right">Jarak (KM)</th>
                  <th className="px-3 py-2.5 text-right">BBM (L)</th>
                  <th className="px-3 py-2.5 text-right">Rasio</th>
                  <th className="px-3 py-2.5 text-right">Biaya</th>
                  <th className="w-16 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      <Fuel className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada catatan logbook &amp; pengisian BBM.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => {
                    const veh = vehMap.get(l.vehicleId);
                    const dist = Math.max(0, l.odometerEnd - l.odometerStart);
                    const ratio = l.fuelLiters > 0 ? dist / l.fuelLiters : 0;
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">{formatDisplayDateID(l.date)}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-bold text-[#163A6C]">{veh?.plateNumber ?? '-'}</div>
                          <div className="text-[11px] text-slate-500">{veh?.name ?? '-'}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{l.driverName}</div>
                          <div className="text-[11px] text-slate-500">{l.purpose}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div>{dist.toLocaleString('id-ID')} km</div>
                          <div className="text-[10px] text-slate-400">{l.odometerStart} → {l.odometerEnd}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{l.fuelLiters.toFixed(1)} L</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                          {ratio > 0 ? `${ratio.toFixed(1)} km/L` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">{formatRupiah(l.fuelCost)}</td>
                        <td className="px-3 py-2.5 text-center">
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'l', id: l.id })}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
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

      {/* Vehicle Modal */}
      {vModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{editingV ? 'Edit Kendaraan' : 'Tambah Kendaraan'}</h3>
              <button type="button" onClick={() => setVModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitVehicle} className="max-h-[80vh] space-y-3 overflow-y-auto p-5 text-xs">
              {vError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{vError}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Plat Nomor *</label>
                  <input value={vForm.plateNumber} onChange={(e) => setVForm((p) => ({ ...p, plateNumber: e.target.value }))} placeholder="B 1234 XYZ" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono uppercase" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama / Model *</label>
                  <input value={vForm.name} onChange={(e) => setVForm((p) => ({ ...p, name: e.target.value }))} placeholder="Toyota Avanza / Honda Beat" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis</label>
                  <select value={vForm.type} onChange={(e) => setVForm((p) => ({ ...p, type: e.target.value as VehicleType }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tahun</label>
                  <input type="number" value={vForm.year} onChange={(e) => setVForm((p) => ({ ...p, year: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select value={vForm.status} onChange={(e) => setVForm((p) => ({ ...p, status: e.target.value as VehicleStatus }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Penanggung Jawab</label>
                  <select value={vForm.assignedEmployeeId} onChange={(e) => setVForm((p) => ({ ...p, assignedEmployeeId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="">-- Pool / Umum --</option>
                    {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Divisi</label>
                  <select value={vForm.divisionId} onChange={(e) => setVForm((p) => ({ ...p, divisionId: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="">-- Semua --</option>
                    {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Odometer Saat Ini (km)</label>
                  <input type="number" value={vForm.odometerKm} onChange={(e) => setVForm((p) => ({ ...p, odometerKm: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Target Servis (km)</label>
                  <input type="number" value={vForm.nextServiceKm} onChange={(e) => setVForm((p) => ({ ...p, nextServiceKm: e.target.value }))} placeholder="Mis. 45000" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jatuh Tempo STNK</label>
                  <input type="date" value={vForm.stnkDueDate} onChange={(e) => setVForm((p) => ({ ...p, stnkDueDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jatuh Tempo KIR</label>
                  <input type="date" value={vForm.kirDueDate} onChange={(e) => setVForm((p) => ({ ...p, kirDueDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jadwal Servis</label>
                  <input type="date" value={vForm.nextServiceDate} onChange={(e) => setVForm((p) => ({ ...p, nextServiceDate: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                <textarea rows={2} value={vForm.notes} onChange={(e) => setVForm((p) => ({ ...p, notes: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setVModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fuel Log Modal */}
      {lModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Catat Log Pemakaian &amp; BBM</h3>
              <button type="button" onClick={() => setLModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitLog} className="space-y-3 p-5 text-xs">
              {lError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{lError}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kendaraan *</label>
                  <select
                    value={lForm.vehicleId}
                    onChange={(e) => {
                      const v = vehMap.get(e.target.value);
                      setLForm((p) => ({
                        ...p,
                        vehicleId: e.target.value,
                        odometerStart: v ? String(v.odometerKm) : p.odometerStart,
                        odometerEnd: v ? String(v.odometerKm) : p.odometerEnd,
                      }));
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2"
                  >
                    {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plateNumber} — {v.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input type="date" value={lForm.date} onChange={(e) => setLForm((p) => ({ ...p, date: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pengemudi / Teknisi *</label>
                  <input list="fleet-emp-list" value={lForm.driverName} onChange={(e) => setLForm((p) => ({ ...p, driverName: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                  <datalist id="fleet-emp-list">
                    {employees.map((emp) => <option key={emp.id} value={emp.name} />)}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Keperluan</label>
                  <input value={lForm.purpose} onChange={(e) => setLForm((p) => ({ ...p, purpose: e.target.value }))} placeholder="Mis. Maintenance POP Utara" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Odometer Awal (km)</label>
                  <input type="number" value={lForm.odometerStart} onChange={(e) => setLForm((p) => ({ ...p, odometerStart: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Odometer Akhir (km)</label>
                  <input type="number" value={lForm.odometerEnd} onChange={(e) => setLForm((p) => ({ ...p, odometerEnd: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pengisian BBM (Liter)</label>
                  <input type="number" step="0.1" value={lForm.fuelLiters} onChange={(e) => setLForm((p) => ({ ...p, fuelLiters: e.target.value }))} placeholder="Mis. 25" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Biaya BBM (Rp)</label>
                  <input type="number" value={lForm.fuelCost} onChange={(e) => setLForm((p) => ({ ...p, fuelCost: e.target.value }))} placeholder="Mis. 250000" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setLModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer">Simpan Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Data?</h3>
            <p className="mt-1 text-xs text-slate-600">Data yang dipilih akan dihapus permanen dari browser ini.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.kind === 'v') onDeleteVehicle(confirmDelete.id);
                  else onDeleteLog(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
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
