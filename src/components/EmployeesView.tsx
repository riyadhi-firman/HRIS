import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Download,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  Division,
  Employee,
  EmployeeSalaryOverride,
  LeaveRequest,
  PayrollPeriodArchive,
  PayrollSettings,
} from '../types';
import { downloadCSV } from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';
import { formatRupiah } from '../utils/payroll';
import { isSafeImageDataUrl } from '../utils/attendance';
import { isEmployeeProfileComplete } from '../utils/employeeProfile';
import { EmployeeSalaryModal } from './EmployeeSalaryModal';

interface EmployeesViewProps {
  divisions: Division[];
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  onAddEmployee: (emp: Omit<Employee, 'id'>) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onDeleteEmployee: (employeeId: string) => void;
  onLoadDefaultDivisions?: () => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
  payrollSettings?: PayrollSettings;
  salaryOverrides?: Record<string, EmployeeSalaryOverride>;
  payrollArchives?: Record<string, PayrollPeriodArchive>;
  company?: CompanyProfile;
  canEditPayroll?: boolean;
  canExportPayroll?: boolean;
  onUpdateSalaryOverride?: (
    employeeId: string,
    override: EmployeeSalaryOverride | null,
  ) => void;
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  divisions,
  employees,
  leaveRequests,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onLoadDefaultDivisions,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
  payrollSettings,
  salaryOverrides = {},
  payrollArchives,
  company,
  canEditPayroll = false,
  canExportPayroll = false,
  onUpdateSalaryOverride,
}) => {
  const [salaryTarget, setSalaryTarget] = useState<Employee | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Aktif' | 'Nonaktif'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);

  const [nik, setNik] = useState('');
  const [name, setName] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [position, setPosition] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [joinDate, setJoinDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [shiftPattern, setShiftPattern] = useState<Employee['shiftPattern']>('Reguler');
  const [annualLeaveQuota, setAnnualLeaveQuota] = useState(12);
  const [status, setStatus] = useState<Employee['status']>('Aktif');
  const [highlighted, setHighlighted] = useState(false);
  const [error, setError] = useState('');

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const sortedDivisions = useMemo(
    () => getTreeOrderedDivisions(divisions),
    [divisions],
  );

  // Approved annual leave days used per employee
  const usedLeaveMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const req of leaveRequests) {
      if (req.status === 'Disetujui' && req.type === 'Cuti Tahunan') {
        map.set(req.employeeId, (map.get(req.employeeId) ?? 0) + req.days);
      }
    }
    return map;
  }, [leaveRequests]);

  const filteredEmployees = useMemo(() => {
    const divOrder = new Map<string, number>();
    sortedDivisions.forEach((d, idx) => divOrder.set(d.id, idx));
    const allowedDivIds =
      divisionFilter === 'all' ? null : getDivisionSubtreeIds(divisions, divisionFilter);
    const q = searchQuery.trim().toLowerCase();

    return employees
      .filter((e) => (allowedDivIds ? allowedDivIds.has(e.divisionId) : true))
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .filter((e) =>
        q
          ? e.name.toLowerCase().includes(q) ||
            e.nik.toLowerCase().includes(q) ||
            e.position.toLowerCase().includes(q)
          : true,
      )
      .slice()
      .sort((a, b) => {
        const da = divOrder.get(a.divisionId) ?? 999;
        const db = divOrder.get(b.divisionId) ?? 999;
        if (da !== db) return da - db;
        return a.order - b.order;
      });
  }, [employees, divisions, sortedDivisions, divisionFilter, statusFilter, searchQuery]);

  const openAdd = () => {
    setEditing(null);
    const nextNum = employees.length + 1;
    setNik(`EMP-${String(nextNum).padStart(3, '0')}`);
    setName('');
    setDivisionId(
      sortedDivisions.find((d) => d.level === 3)?.id ?? sortedDivisions[0]?.id ?? '',
    );
    setPosition('Staf Operasional');
    setPhone('');
    setEmail('');
    setJoinDate(new Date().toISOString().slice(0, 10));
    setShiftPattern('Reguler');
    setAnnualLeaveQuota(12);
    setStatus('Aktif');
    setHighlighted(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setNik(emp.nik);
    setName(emp.name);
    setDivisionId(emp.divisionId);
    setPosition(emp.position);
    setPhone(emp.phone);
    setEmail(emp.email);
    setJoinDate(emp.joinDate);
    setShiftPattern(emp.shiftPattern);
    setAnnualLeaveQuota(emp.annualLeaveQuota);
    setStatus(emp.status);
    setHighlighted(emp.highlighted);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    const payload = {
      nik: nik.trim() || `EMP-${String(employees.length + 1).padStart(3, '0')}`,
      name: name.trim().toUpperCase(),
      divisionId,
      position: position.trim() || 'Anggota',
      phone: phone.trim(),
      email: email.trim(),
      joinDate,
      shiftPattern,
      annualLeaveQuota: Math.max(0, Number(annualLeaveQuota) || 0),
      status,
      highlighted,
    };
    if (editing) {
      onUpdateEmployee({ ...editing, ...payload });
    } else {
      const maxOrder = employees.reduce((acc, x) => Math.max(acc, x.order), 0);
      onAddEmployee({ ...payload, order: maxOrder + 1 });
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows: string[][] = [
      ['NO', 'NIK', 'NAMA', 'DIVISI', 'JABATAN', 'POLA SHIFT', 'KUOTA CUTI', 'TERPAKAI', 'SISA CUTI', 'STATUS', 'TELEPON', 'EMAIL'],
    ];
    filteredEmployees.forEach((emp, i) => {
      const used = usedLeaveMap.get(emp.id) ?? 0;
      const remaining = Math.max(0, emp.annualLeaveQuota - used);
      rows.push([
        String(i + 1),
        emp.nik,
        emp.name,
        divisionMap.get(emp.divisionId)?.name ?? '',
        emp.position,
        emp.shiftPattern,
        String(emp.annualLeaveQuota),
        String(used),
        String(remaining),
        emp.status,
        emp.phone,
        emp.email,
      ]);
    });
    downloadCSV('data-karyawan.csv', rows);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIK, jabatan..."
              className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {sortedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(['all', 'Aktif', 'Nonaktif'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'all' ? 'Semua' : s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Karyawan
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="w-12 px-3 py-3 text-center">No</th>
                <th className="w-24 px-3 py-3">NIK</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">Divisi</th>
                <th className="px-4 py-3">Jabatan</th>
                <th className="px-3 py-3">Pola Shift</th>
                <th className="w-28 px-3 py-3 text-right">Sisa Cuti</th>
                {payrollSettings && (
                  <th className="w-36 px-3 py-3 text-right">Gaji Pokok</th>
                )}
                <th className="w-24 px-3 py-3">Status</th>
                <th className="w-36 px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={payrollSettings ? 10 : 9}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {employees.length === 0
                      ? 'Belum ada data karyawan. Klik "Tambah Karyawan" untuk mulai mengisi data.'
                      : 'Tidak ada karyawan yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp, idx) => {
                  const div = divisionMap.get(emp.divisionId);
                  const used = usedLeaveMap.get(emp.id) ?? 0;
                  const rem = Math.max(0, emp.annualLeaveQuota - used);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 text-center font-mono text-xs tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-slate-600">
                        {emp.nik}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {isSafeImageDataUrl(emp.photoDataUrl) ? (
                            <img
                              src={emp.photoDataUrl}
                              alt={`Foto ${emp.name}`}
                              className="h-7 w-7 shrink-0 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
                              {emp.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                              emp.highlighted
                                ? 'bg-[#78B159] text-slate-950'
                                : 'text-slate-900'
                            }`}
                          >
                            {emp.name}
                          </span>
                          <span
                            title={
                              isEmployeeProfileComplete(emp)
                                ? 'Profil & foto selfie lengkap'
                                : 'Profil & foto selfie belum dilengkapi karyawan'
                            }
                            className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                              isEmployeeProfileComplete(emp) ? 'bg-emerald-500' : 'bg-amber-400'
                            }`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-700">
                        {div?.name ?? '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{emp.position}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {emp.shiftPattern}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-slate-800">
                        <span className="font-semibold">{rem}</span>
                        <span className="text-slate-400"> / {emp.annualLeaveQuota}</span>
                      </td>
                      {payrollSettings && (
                        <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-slate-800">
                          <span className="font-semibold">
                            {formatRupiah(
                              salaryOverrides[emp.id]?.baseSalary ??
                                payrollSettings.defaultBaseSalary,
                            )}
                          </span>
                          {salaryOverrides[emp.id] && (
                            <span className="block font-sans text-[9px] font-bold uppercase text-indigo-600">
                              Kustom
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-xs font-semibold">
                        <span
                          className={
                            emp.status === 'Aktif' ? 'text-emerald-700' : 'text-slate-400'
                          }
                        >
                          {emp.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {payrollSettings && onUpdateSalaryOverride && (canEditPayroll || canExportPayroll) && (
                            <button
                              type="button"
                              onClick={() => setSalaryTarget(emp)}
                              title={`Atur gaji & riwayat slip ${emp.name}`}
                              aria-label={`Atur gaji ${emp.name}`}
                              className="rounded-lg p-1.5 text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                            >
                              <Wallet className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(emp)}
                              aria-label={`Edit ${emp.name}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteEmployee(emp.id)}
                              aria-label={`Hapus ${emp.name}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
          <span>
            Menampilkan <strong className="tabular-nums text-slate-800">{filteredEmployees.length}</strong> dari{' '}
            <strong className="tabular-nums text-slate-800">{employees.length}</strong> karyawan
          </span>
          <span>Nama berlatar hijau menandakan sorotan khusus / PIC di tabel Jadwal Kerja.</span>
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">NIK / ID</label>
                  <input
                    type="text"
                    value={nik}
                    onChange={(e) => setNik(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="MIS. BUDI SANTOSO"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm uppercase focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Divisi / Unit
                  </label>
                  <select
                    value={divisionId}
                    onChange={(e) => setDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">— Belum ditempatkan —</option>
                    {sortedDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatDivisionOptionLabel(d)} ({d.code})
                      </option>
                    ))}
                  </select>
                  {sortedDivisions.length === 0 && onLoadDefaultDivisions && (
                    <button
                      type="button"
                      onClick={onLoadDefaultDivisions}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Muat data divisi default
                    </button>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Jabatan</label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Pola Shift
                  </label>
                  <select
                    value={shiftPattern}
                    onChange={(e) =>
                      setShiftPattern(e.target.value as Employee['shiftPattern'])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="Shift 1-2-3">Shift 1-2-3</option>
                    <option value="Shift 2 Tetap">Shift 2 Tetap</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Kuota Cuti / Thn
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={annualLeaveQuota}
                    onChange={(e) => setAnnualLeaveQuota(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Employee['status'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tgl Bergabung
                  </label>
                  <input
                    type="date"
                    value={joinDate}
                    onChange={(e) => setJoinDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Telepon</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08..."
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={highlighted}
                  onChange={(e) => setHighlighted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#4F8A47] focus:ring-[#4F8A47]"
                />
                <span className="inline-block h-3.5 w-4 border border-black bg-[#78B159]" />
                <span>Sorot nama warna hijau pada tabel Jadwal Kerja (Koordinator / PIC)</span>
              </label>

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
                  {editing ? 'Simpan Perubahan' : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payrollSettings && onUpdateSalaryOverride && (
        <EmployeeSalaryModal
          open={Boolean(salaryTarget)}
          target={
            salaryTarget
              ? {
                  employeeId: salaryTarget.id,
                  nik: salaryTarget.nik || '-',
                  name: salaryTarget.name,
                  position: salaryTarget.position,
                  divisionName: divisionMap.get(salaryTarget.divisionId)?.name ?? 'Tanpa Divisi',
                }
              : null
          }
          settings={payrollSettings}
          existingOverride={salaryTarget ? salaryOverrides[salaryTarget.id] : undefined}
          archives={payrollArchives}
          company={company}
          readOnly={!canEditPayroll}
          readOnlyReason="Anda hanya memiliki akses lihat gaji. Hubungi Admin/HR untuk mengubah komponen gaji."
          canExport={canExportPayroll}
          onClose={() => setSalaryTarget(null)}
          onSave={onUpdateSalaryOverride}
        />
      )}
    </div>
  );
};
