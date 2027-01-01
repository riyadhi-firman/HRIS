import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ApprovalWorkflowConfig,
  Division,
  Employee,
  OvertimeRequest,
  RequestApprovalStatus,
  ScheduleMap,
  ShiftCode,
  ShiftSwapRequest,
  UserRole,
  WorkHourSettings,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { getShiftDisplayName } from '../utils/attendance';
import { ApprovalStepsBadge } from './ApprovalStepsBadge';
import { resolveEffectiveWorkflow } from '../utils/approval';

interface OvertimeSwapViewProps {
  role: UserRole;
  activeEmployeeId: string;
  divisions: Division[];
  allDivisions?: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  workHourSettings?: WorkHourSettings;
  overtimeRequests: OvertimeRequest[];
  shiftSwapRequests: ShiftSwapRequest[];
  onAddOvertime: (req: Omit<OvertimeRequest, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateOvertimeStatus: (id: string, status: RequestApprovalStatus) => void;
  onDeleteOvertime: (id: string) => void;
  onAddShiftSwap: (req: Omit<ShiftSwapRequest, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateShiftSwapStatus: (id: string, status: RequestApprovalStatus) => void;
  onDeleteShiftSwap: (id: string) => void;
  canCreateOverride?: boolean;
  canApproveOverride?: boolean;
  canDeleteOverride?: boolean;
  overtimeWorkflow?: ApprovalWorkflowConfig;
  shiftSwapWorkflow?: ApprovalWorkflowConfig;
}

const SHIFT_NAMES: Record<ShiftCode, string> = {
  '': 'Reguler',
  '1': 'Shift 1 (Pagi)',
  '2': 'Shift 2 (Siang)',
  '3': 'Shift 3 (Malam)',
  L: 'Libur',
  M: 'Piket Libur',
  M1: 'Piket Shift 1',
  M2: 'Piket Shift 2',
  M3: 'Piket Shift 3',
  C: 'Cuti',
  S: 'Sakit',
  I: 'Izin',
};

const STATUS_BADGE: Record<RequestApprovalStatus, string> = {
  Menunggu: 'border-amber-200 bg-amber-50 text-amber-800',
  Disetujui: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Ditolak: 'border-rose-200 bg-rose-50 text-rose-700',
};

export const OvertimeSwapView: React.FC<OvertimeSwapViewProps> = ({
  role,
  activeEmployeeId,
  divisions,
  allDivisions,
  employees,
  schedules,
  workHourSettings,
  overtimeRequests,
  shiftSwapRequests,
  onAddOvertime,
  onUpdateOvertimeStatus,
  onDeleteOvertime,
  onAddShiftSwap,
  onUpdateShiftSwapStatus,
  onDeleteShiftSwap,
  canCreateOverride,
  canApproveOverride,
  canDeleteOverride,
  overtimeWorkflow,
  shiftSwapWorkflow,
}) => {
  const canCreate = canCreateOverride ?? true;
  const canApprove = canApproveOverride ?? (role === 'Admin' || role === 'Supervisor');
  const canDelete = canDeleteOverride ?? true;
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.status === 'Aktif')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const empMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const divMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const [tab, setTab] = useState<'overtime' | 'swap'>('overtime');

  // Overtime form
  const defaultEmpId =
    (role === 'Karyawan' && activeEmployeeId) || activeEmployees[0]?.id || '';
  const [otEmpId, setOtEmpId] = useState(defaultEmpId);
  const [otDate, setOtDate] = useState(todayISO);
  const [otHours, setOtHours] = useState('2');
  const [otReason, setOtReason] = useState('');
  const [otError, setOtError] = useState('');

  // Shift swap form
  const [swReqId, setSwReqId] = useState(defaultEmpId);
  const [swTargetId, setSwTargetId] = useState(activeEmployees[1]?.id ?? '');
  const [swDate, setSwDate] = useState(todayISO);
  const [swReason, setSwReason] = useState('');
  const [swError, setSwError] = useState('');

  const getShiftOnDate = (empId: string, dateISO: string): ShiftCode => {
    if (!empId || !dateISO) return '';
    const mk = dateISO.slice(0, 7);
    const dayKey = String(Number(dateISO.slice(8, 10)));
    return schedules[mk]?.[empId]?.[dayKey] ?? '';
  };

  const handleOtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedEmp = role === 'Karyawan' && activeEmployeeId ? activeEmployeeId : otEmpId;
    const numHours = Math.round((Number(otHours) || 0) * 100) / 100;
    if (!resolvedEmp) {
      setOtError('Pilih karyawan.');
      return;
    }
    if (numHours <= 0 || numHours > 16) {
      setOtError('Durasi lembur harus antara 0.5 hingga 16 jam.');
      return;
    }
    if (!otReason.trim()) {
      setOtError('Alasan / pekerjaan lembur wajib diisi.');
      return;
    }
    onAddOvertime({
      employeeId: resolvedEmp,
      date: otDate,
      hours: numHours,
      reason: otReason.trim(),
    });
    setOtReason('');
    setOtError('');
  };

  const handleSwapSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedReq = role === 'Karyawan' && activeEmployeeId ? activeEmployeeId : swReqId;
    if (!resolvedReq || !swTargetId) {
      setSwError('Pilih kedua karyawan yang akan bertukar shift.');
      return;
    }
    if (resolvedReq === swTargetId) {
      setSwError('Karyawan pemohon dan pengganti tidak boleh sama.');
      return;
    }
    if (!swReason.trim()) {
      setSwError('Alasan tukar shift wajib diisi.');
      return;
    }
    onAddShiftSwap({
      requesterId: resolvedReq,
      targetEmployeeId: swTargetId,
      date: swDate,
      requesterShift: getShiftOnDate(resolvedReq, swDate),
      targetShift: getShiftOnDate(swTargetId, swDate),
      reason: swReason.trim(),
    });
    setSwReason('');
    setSwError('');
  };

  const visibleOvertime = useMemo(() => {
    return overtimeRequests
      .filter((r) => role !== 'Karyawan' || !activeEmployeeId || r.employeeId === activeEmployeeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [overtimeRequests, role, activeEmployeeId]);

  const visibleSwaps = useMemo(() => {
    return shiftSwapRequests
      .filter(
        (r) =>
          role !== 'Karyawan' ||
          !activeEmployeeId ||
          r.requesterId === activeEmployeeId ||
          r.targetEmployeeId === activeEmployeeId,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [shiftSwapRequests, role, activeEmployeeId]);

  const pendingOtCount = overtimeRequests.filter((r) => r.status === 'Menunggu').length;
  const pendingSwapCount = shiftSwapRequests.filter((r) => r.status === 'Menunggu').length;

  const previewReqShift = getShiftOnDate(
    role === 'Karyawan' && activeEmployeeId ? activeEmployeeId : swReqId,
    swDate,
  );
  const previewTargetShift = getShiftOnDate(swTargetId, swDate);

  return (
    <div className="space-y-5">
      {/* Mode tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab('overtime')}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'overtime'
              ? 'bg-[#163A6C] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Pengajuan Lembur ({pendingOtCount})
        </button>
        <button
          type="button"
          onClick={() => setTab('swap')}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'swap'
              ? 'bg-[#163A6C] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Tukar Shift ({pendingSwapCount})
        </button>
      </div>

      {tab === 'overtime' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Submit Overtime */}
          {canCreate && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-[#163A6C]" />
              Ajukan Lembur Baru
            </h3>
            <form onSubmit={handleOtSubmit} className="space-y-3 text-xs">
              {role !== 'Karyawan' && (
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Karyawan</span>
                  <select
                    value={otEmpId}
                    onChange={(e) => setOtEmpId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    required
                  >
                    <option value="">-- Pilih karyawan --</option>
                    {activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
                  <input
                    type="date"
                    value={otDate}
                    onChange={(e) => setOtDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Durasi (Jam)</span>
                  <input
                    type="number"
                    min="0.5"
                    max="16"
                    step="0.5"
                    value={otHours}
                    onChange={(e) => setOtHours(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                    required
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Alasan / Detail Tugas Lembur
                </span>
                <textarea
                  rows={3}
                  value={otReason}
                  onChange={(e) => setOtReason(e.target.value)}
                  placeholder="Mis. Penyelesaian instalasi server pelanggan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </label>
              {otError && <p className="font-semibold text-rose-600">{otError}</p>}
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                Kirim Pengajuan Lembur
              </button>
              <p className="text-[11px] text-slate-500">
                Lembur yang <strong>Disetujui</strong> otomatis ditambahkan ke perhitungan jam lembur di <strong>Rekap Payroll</strong>.
              </p>
            </form>
          </section>
          )}

          {/* Overtime List */}
          <section className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${canCreate ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Daftar Pengajuan Lembur</h3>
            </div>
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                      Karyawan
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Tanggal
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Durasi
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                      Alasan
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Status
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOvertime.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Belum ada pengajuan lembur.
                      </td>
                    </tr>
                  ) : (
                    visibleOvertime.map((req) => {
                      const emp = empMap.get(req.employeeId);
                      const div = emp ? divMap.get(emp.divisionId) : undefined;
                      return (
                        <tr key={req.id} className="hover:bg-slate-50">
                          <td className="border border-slate-200 px-3 py-2.5">
                            <p className="font-bold text-slate-900">
                              {emp?.name ?? 'Karyawan'}
                            </p>
                            {div && (
                              <p className="text-[10px] text-slate-500">{div.name}</p>
                            )}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums">
                            {formatDisplayDateID(req.date)}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center font-mono font-bold tabular-nums text-blue-800">
                            {req.hours} jam
                          </td>
                          <td className="border border-slate-200 px-3 py-2.5 text-slate-700">
                            {req.reason}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center">
                            <span
                              className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[req.status]} ${
                                req.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                              }`}
                            >
                              {req.status === 'Menunggu' && (
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                              )}
                              {req.status}
                            </span>
                            <div className="flex justify-center">
                              <ApprovalStepsBadge
                                steps={req.approvalSteps}
                                workflow={
                                  overtimeWorkflow
                                    ? resolveEffectiveWorkflow(
                                        overtimeWorkflow,
                                        emp?.divisionId,
                                        allDivisions ?? divisions,
                                      ).workflow
                                    : undefined
                                }
                                status={req.status}
                                rejectionReason={req.rejectionReason}
                              />
                            </div>
                          </td>
                          <td className="border border-slate-200 px-2 py-2 text-center">
                            <div className="inline-flex items-center gap-1">
                              {canApprove && req.status === 'Menunggu' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateOvertimeStatus(req.id, 'Disetujui')}
                                    title="Setujui lembur"
                                    className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateOvertimeStatus(req.id, 'Ditolak')}
                                    title="Tolak lembur"
                                    className="rounded bg-rose-600 p-1 text-white hover:bg-rose-700 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteOvertime(req.id)}
                                  title="Hapus"
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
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
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Submit Shift Swap */}
          {canCreate && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <ArrowLeftRight className="h-4 w-4 text-[#163A6C]" />
              Ajukan Tukar Shift
            </h3>
            <form onSubmit={handleSwapSubmit} className="space-y-3 text-xs">
              {role !== 'Karyawan' && (
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Pemohon</span>
                  <select
                    value={swReqId}
                    onChange={(e) => setSwReqId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    required
                  >
                    <option value="">-- Pilih pemohon --</option>
                    {activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Rekan Tujuan Tukar
                </span>
                <select
                  value={swTargetId}
                  onChange={(e) => setSwTargetId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  required
                >
                  <option value="">-- Pilih rekan --</option>
                  {activeEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Tanggal Shift</span>
                <input
                  type="date"
                  value={swDate}
                  onChange={(e) => setSwDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </label>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center text-[11px]">
                <div>
                  <p className="font-semibold text-slate-500">Shift Pemohon</p>
                  <p className="mt-0.5 font-bold text-[#163A6C]">
                    {getShiftDisplayName(previewReqShift, workHourSettings)}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Shift Rekan</p>
                  <p className="mt-0.5 font-bold text-indigo-700">
                    {getShiftDisplayName(previewTargetShift, workHourSettings)}
                  </p>
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Alasan</span>
                <textarea
                  rows={2}
                  value={swReason}
                  onChange={(e) => setSwReason(e.target.value)}
                  placeholder="Mis. Keperluan keluarga pagi hari..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </label>
              {swError && <p className="font-semibold text-rose-600">{swError}</p>}
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                Kirim Pengajuan Tukar Shift
              </button>
              <p className="text-[11px] text-slate-500">
                Saat <strong>Disetujui</strong>, shift kedua karyawan otomatis tertukar di matriks <strong>Jadwal Kerja</strong>.
              </p>
            </form>
          </section>
          )}

          {/* Shift Swap List */}
          <section className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${canCreate ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Daftar Pengajuan Tukar Shift</h3>
            </div>
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                      Pemohon ↔ Rekan
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Tanggal
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Pertukaran Shift
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                      Alasan
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Status
                    </th>
                    <th className="border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSwaps.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Belum ada pengajuan tukar shift.
                      </td>
                    </tr>
                  ) : (
                    visibleSwaps.map((sw) => {
                      const reqEmp = empMap.get(sw.requesterId);
                      const tgtEmp = empMap.get(sw.targetEmployeeId);
                      return (
                        <tr key={sw.id} className="hover:bg-slate-50">
                          <td className="border border-slate-200 px-3 py-2.5">
                            <p className="font-bold text-slate-900">
                              {reqEmp?.name ?? 'Pemohon'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              ↔ {tgtEmp?.name ?? 'Rekan'}
                            </p>
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums">
                            {formatDisplayDateID(sw.date)}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center text-[11px] font-semibold">
                            <span>{getShiftDisplayName(sw.requesterShift, workHourSettings)}</span>
                            <span className="mx-1 text-slate-400">↔</span>
                            <span className="text-indigo-700">
                              {getShiftDisplayName(sw.targetShift, workHourSettings)}
                            </span>
                          </td>
                          <td className="border border-slate-200 px-3 py-2.5 text-slate-700">
                            {sw.reason}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 text-center">
                            <span
                              className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[sw.status]} ${
                                sw.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                              }`}
                            >
                              {sw.status === 'Menunggu' && (
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                              )}
                              {sw.status}
                            </span>
                            <div className="flex justify-center">
                              <ApprovalStepsBadge
                                steps={sw.approvalSteps}
                                workflow={
                                  shiftSwapWorkflow
                                    ? resolveEffectiveWorkflow(
                                        shiftSwapWorkflow,
                                        reqEmp?.divisionId,
                                        allDivisions ?? divisions,
                                      ).workflow
                                    : undefined
                                }
                                status={sw.status}
                                rejectionReason={sw.rejectionReason}
                              />
                            </div>
                          </td>
                          <td className="border border-slate-200 px-2 py-2 text-center">
                            <div className="inline-flex items-center gap-1">
                              {canApprove && sw.status === 'Menunggu' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateShiftSwapStatus(sw.id, 'Disetujui')}
                                    title="Setujui & tukar otomatis di Jadwal"
                                    className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateShiftSwapStatus(sw.id, 'Ditolak')}
                                    title="Tolak"
                                    className="rounded bg-rose-600 p-1 text-white hover:bg-rose-700 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteShiftSwap(sw.id)}
                                  title="Hapus"
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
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
          </section>
        </div>
      )}
    </div>
  );
};
