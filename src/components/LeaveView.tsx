import React, { useMemo, useState } from 'react';
import { Plus, Check, X, Trash2, Search } from 'lucide-react';
import { ApprovalWorkflowConfig, Division, Employee, LeaveRequest, LeaveStatus, LeaveType } from '../types';
import { countDaysInclusive, formatDisplayDateID } from '../utils/date';
import { ApprovalStepsBadge } from './ApprovalStepsBadge';
import { resolveEffectiveWorkflow } from '../utils/approval';

interface LeaveViewProps {
  divisions: Division[];
  allDivisions?: Division[];
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  onAddLeave: (req: Omit<LeaveRequest, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateLeaveStatus: (leaveId: string, status: LeaveStatus) => void;
  onDeleteLeave: (leaveId: string) => void;
  canCreate?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  approvalWorkflow?: ApprovalWorkflowConfig;
}

type LeaveTab = 'all' | LeaveStatus | 'saldo';

export const LeaveView: React.FC<LeaveViewProps> = ({
  divisions,
  allDivisions,
  employees,
  leaveRequests,
  onAddLeave,
  onUpdateLeaveStatus,
  onDeleteLeave,
  canCreate = true,
  canApprove = true,
  canDelete = true,
  approvalWorkflow,
}) => {
  const [activeTab, setActiveTab] = useState<LeaveTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? '');
  const [type, setType] = useState<LeaveType>('Cuti Tahunan');
  const getTodayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [startDate, setStartDate] = useState(() => getTodayISO());
  const [endDate, setEndDate] = useState(() => getTodayISO());
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [employees]);

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const metrics = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let totalDaysApproved = 0;
    for (const r of leaveRequests) {
      if (r.status === 'Menunggu') pending++;
      else if (r.status === 'Disetujui') {
        approved++;
        totalDaysApproved += r.days;
      } else if (r.status === 'Ditolak') rejected++;
    }
    return { pending, approved, rejected, totalDaysApproved };
  }, [leaveRequests]);

  const usedAnnualMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of leaveRequests) {
      if (r.status === 'Disetujui' && r.type === 'Cuti Tahunan') {
        map.set(r.employeeId, (map.get(r.employeeId) ?? 0) + r.days);
      }
    }
    return map;
  }, [leaveRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveRequests
      .filter((r) => {
        if (activeTab === 'all' || activeTab === 'saldo') return true;
        return r.status === activeTab;
      })
      .filter((r) => {
        if (!q) return true;
        const emp = employeeMap.get(r.employeeId);
        return (
          (emp?.name.toLowerCase().includes(q) ?? false) ||
          r.type.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [leaveRequests, activeTab, searchQuery, employeeMap]);

  const balanceRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((e) => e.status === 'Aktif')
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true))
      .slice()
      .sort((a, b) => a.order - b.order);
  }, [employees, searchQuery]);

  const openModal = () => {
    setEmployeeId(employees.find((e) => e.status === 'Aktif')?.id ?? '');
    setType('Cuti Tahunan');
    const today = getTodayISO();
    setStartDate(today);
    setEndDate(today);
    setReason('');
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) {
      setError('Pilih karyawan terlebih dahulu.');
      return;
    }
    const days = countDaysInclusive(startDate, endDate);
    if (days <= 0) {
      setError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    if (!reason.trim()) {
      setError('Alasan pengajuan wajib diisi.');
      return;
    }
    onAddLeave({
      employeeId,
      type,
      startDate,
      endDate,
      days,
      reason: reason.trim(),
    });
    setModalOpen(false);
  };

  const computedDays = countDaysInclusive(startDate, endDate);

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Menunggu Persetujuan</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600">
            {metrics.pending}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Disetujui</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {metrics.approved}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Total Hari Disetujui</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#163A6C]">
            {metrics.totalDaysApproved}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Ditolak</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-600">
            {metrics.rejected}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'Menunggu', label: 'Menunggu' },
                { id: 'Disetujui', label: 'Disetujui' },
                { id: 'Ditolak', label: 'Ditolak' },
                { id: 'saldo', label: 'Saldo Cuti' },
              ] as Array<{ id: LeaveTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karyawan / alasan..."
              className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-[#163A6C] focus:outline-none"
            />
          </div>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajukan Cuti / Izin
          </button>
        )}
      </div>

      {/* Main Content Table */}
      {activeTab === 'saldo' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-4 py-3">Divisi</th>
                  <th className="w-28 px-4 py-3 text-right">Kuota / Thn</th>
                  <th className="w-28 px-4 py-3 text-right">Terpakai</th>
                  <th className="w-28 px-4 py-3 text-right">Sisa Kuota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balanceRows.map((emp, idx) => {
                  const used = usedAnnualMap.get(emp.id) ?? 0;
                  const rem = Math.max(0, emp.annualLeaveQuota - used);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 text-center font-mono text-xs tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-bold text-slate-900">
                        {emp.name}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {divisionMap.get(emp.divisionId)?.name ?? '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {emp.annualLeaveQuota} hari
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-amber-700">
                        {used} hari
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums text-emerald-700">
                        {rem} hari
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Rentang Tanggal</th>
                  <th className="w-20 px-3 py-3 text-right">Durasi</th>
                  <th className="px-4 py-3">Alasan</th>
                  <th className="w-28 px-3 py-3">Status</th>
                  <th className="w-40 px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                      Belum ada pengajuan cuti atau izin pada kategori ini.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const emp = employeeMap.get(req.employeeId);
                    const div = emp ? divisionMap.get(emp.divisionId) : undefined;
                    const statusBadgeClass =
                      req.status === 'Disetujui'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : req.status === 'Ditolak'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800 badge-pulse-pending';

                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="text-xs font-bold text-slate-900">
                            {emp?.name ?? 'Karyawan dihapus'}
                          </p>
                          <p className="text-[11px] text-slate-500">{div?.name ?? '-'}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {req.type}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">
                          {formatDisplayDateID(req.startDate)}
                          {req.startDate !== req.endDate && (
                            <>
                              {' — '}
                              {formatDisplayDateID(req.endDate)}
                            </>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {req.days} hr
                        </td>
                        <td className="max-w-xs break-words whitespace-normal px-4 py-3 text-xs leading-snug text-slate-600" title={req.reason}>
                          {req.reason}
                        </td>
                        <td className="px-3 py-3 text-xs font-bold">
                          <span
                            className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}
                          >
                            {req.status === 'Menunggu' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                            )}
                            {req.status}
                          </span>
                          <ApprovalStepsBadge
                            steps={req.approvalSteps}
                            workflow={
                              approvalWorkflow
                                ? resolveEffectiveWorkflow(
                                    approvalWorkflow,
                                    emp?.divisionId,
                                    allDivisions ?? divisions,
                                  ).workflow
                                : undefined
                            }
                            status={req.status}
                            rejectionReason={req.rejectionReason}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canApprove && req.status === 'Menunggu' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onUpdateLeaveStatus(req.id, 'Disetujui')}
                                  title="Setujui & sinkron ke Jadwal Kerja"
                                  className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  <Check className="h-3 w-3" />
                                  Setuju
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateLeaveStatus(req.id, 'Ditolak')}
                                  title="Tolak pengajuan"
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                  Tolak
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteLeave(req.id)}
                                aria-label="Hapus pengajuan"
                                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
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
          <div className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
            Pengajuan yang disetujui otomatis mengisi kode <strong>C</strong> (Cuti), <strong>S</strong> (Sakit), atau <strong>I</strong> (Izin) pada matriks Jadwal Kerja.
          </div>
        </div>
      )}

      {/* New Leave Request Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Ajukan Cuti / Izin</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Karyawan
                </label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  {employees
                    .filter((e) => e.status === 'Aktif')
                    .sort((a, b) => a.order - b.order)
                    .map((e) => {
                      const rem = Math.max(
                        0,
                        e.annualLeaveQuota - (usedAnnualMap.get(e.id) ?? 0),
                      );
                      return (
                        <option key={e.id} value={e.id}>
                          {e.name} (Sisa cuti: {rem} hari)
                        </option>
                      );
                    })}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Jenis Pengajuan
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as LeaveType)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="Cuti Tahunan">Cuti Tahunan (Kode C)</option>
                  <option value="Sakit">Sakit (Kode S)</option>
                  <option value="Izin Khusus">Izin Khusus (Kode I)</option>
                  <option value="Cuti Penting">Cuti Penting (Kode C)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value > endDate) setEndDate(e.target.value);
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Total durasi:{' '}
                <strong className="font-mono font-bold tabular-nums text-slate-900">
                  {computedDays > 0 ? `${computedDays} hari` : '-'}
                </strong>
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Alasan</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  placeholder="Tuliskan keterangan singkat..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              {error && <p className="text-xs font-medium text-red-600">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
