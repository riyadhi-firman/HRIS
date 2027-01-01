import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApprovalWorkflowConfig,
  CustomerItem,
  Division,
  Employee,
  ExpenseClaim,
  ExpenseClaimStatus,
  ExpenseClaimType,
  UserRole,
  WorkTask,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import { compressSelfieFile, isSafeImageDataUrl } from '../utils/attendance';
import { ApprovalStepsBadge } from './ApprovalStepsBadge';
import { resolveEffectiveWorkflow } from '../utils/approval';

interface ReimbursementViewProps {
  role: UserRole;
  activeEmployeeId: string;
  employees: Employee[];
  customersCatalog: CustomerItem[];
  workTasks: WorkTask[];
  claims: ExpenseClaim[];
  onAddClaim: (claim: Omit<ExpenseClaim, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateStatus: (id: string, status: ExpenseClaimStatus, reviewerNote?: string) => void;
  onDeleteClaim: (id: string) => void;
  canCreate?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
  approvalWorkflow?: ApprovalWorkflowConfig;
  divisions?: Division[];
}

const CLAIM_TYPES: ExpenseClaimType[] = [
  'BBM',
  'Tol & Parkir',
  'Makan Lembur',
  'Akomodasi',
  'Material Darurat',
  'Kasbon',
  'Lainnya',
];

const STATUS_STYLE: Record<ExpenseClaimStatus, string> = {
  Menunggu: 'border-amber-200 bg-amber-50 text-amber-800',
  Disetujui: 'border-blue-200 bg-blue-50 text-blue-800',
  Dibayar: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Ditolak: 'border-rose-200 bg-rose-50 text-rose-700',
};

export const ReimbursementView: React.FC<ReimbursementViewProps> = ({
  role,
  activeEmployeeId,
  employees,
  customersCatalog,
  workTasks,
  claims,
  onAddClaim,
  onUpdateStatus,
  onDeleteClaim,
  canCreate = true,
  canApprove = false,
  canDelete = false,
  canExport = true,
  approvalWorkflow,
  divisions,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [monthFilter, setMonthFilter] = useState(todayISO.slice(0, 7));
  const [statusFilter, setStatusFilter] = useState<'all' | ExpenseClaimStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ExpenseClaimType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form modal
  const [modalOpen, setModalOpen] = useState(false);
  const [formEmpId, setFormEmpId] = useState(activeEmployeeId || employees[0]?.id || '');
  const [formDate, setFormDate] = useState(todayISO);
  const [formType, setFormType] = useState<ExpenseClaimType>('BBM');
  const [formAmount, setFormAmount] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCustomer, setFormCustomer] = useState('');
  const [formTaskId, setFormTaskId] = useState('');
  const [formReceipt, setFormReceipt] = useState<string | undefined>(undefined);
  const [uploadError, setUploadError] = useState('');

  // Receipt preview modal
  const [previewClaim, setPreviewClaim] = useState<ExpenseClaim | null>(null);

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const scopedClaims = useMemo(() => {
    if (role === 'Karyawan' && activeEmployeeId) {
      return claims.filter((c) => c.employeeId === activeEmployeeId);
    }
    return claims;
  }, [claims, role, activeEmployeeId]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedClaims
      .filter((c) => {
        if (monthFilter && !c.date.startsWith(monthFilter)) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (typeFilter !== 'all' && c.type !== typeFilter) return false;
        if (!q) return true;
        const empName = employeeMap.get(c.employeeId)?.name || '';
        return [empName, c.type, c.description, c.customerName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [scopedClaims, monthFilter, statusFilter, typeFilter, searchQuery, employeeMap]);

  const stats = useMemo(() => {
    const inMonth = scopedClaims.filter((c) => !monthFilter || c.date.startsWith(monthFilter));
    const pendingCount = inMonth.filter((c) => c.status === 'Menunggu').length;
    const approvedTotal = inMonth
      .filter((c) => c.status === 'Disetujui')
      .reduce((acc, c) => acc + c.amount, 0);
    const paidTotal = inMonth
      .filter((c) => c.status === 'Dibayar')
      .reduce((acc, c) => acc + c.amount, 0);
    const monthTotal = inMonth
      .filter((c) => c.status !== 'Ditolak')
      .reduce((acc, c) => acc + c.amount, 0);
    return { pendingCount, approvedTotal, paidTotal, monthTotal };
  }, [scopedClaims, monthFilter]);

  const handleOpenCreate = () => {
    setFormEmpId(
      role === 'Karyawan'
        ? activeEmployeeId
        : activeEmployeeId || employees.find((e) => e.status === 'Aktif')?.id || '',
    );
    setFormDate(todayISO);
    setFormType('BBM');
    setFormAmount('');
    setFormDesc('');
    setFormCustomer('');
    setFormTaskId('');
    setFormReceipt(undefined);
    setUploadError('');
    setModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await compressSelfieFile(file, 900, 0.72);
      setFormReceipt(dataUrl);
    } catch {
      setUploadError('Gagal memproses foto struk. Gunakan gambar JPG/PNG.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount.replace(/[^\d]/g, ''));
    if (!formEmpId || !Number.isFinite(numericAmount) || numericAmount <= 0 || !formDesc.trim()) {
      return;
    }
    onAddClaim({
      employeeId: formEmpId,
      date: formDate,
      type: formType,
      amount: numericAmount,
      description: formDesc.trim(),
      customerName: formCustomer.trim() || undefined,
      taskId: formTaskId || undefined,
      receiptDataUrl: formReceipt,
    });
    setModalOpen(false);
  };

  const handleExportExcel = () => {
    const rows = filteredClaims.map((c, idx) => ({
      No: idx + 1,
      Tanggal: formatDisplayDateID(c.date),
      Karyawan: employeeMap.get(c.employeeId)?.name || c.employeeId,
      Kategori: c.type,
      Nominal: c.amount,
      Keterangan: c.description,
      Pelanggan: c.customerName || '-',
      Status: c.status,
      'Catatan Reviewer': c.reviewerNote || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reimbursement');
    XLSX.writeFile(wb, `reimbursement-${monthFilter || todayISO}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className={`rounded-xl border p-4 shadow-xs ${
            stats.pendingCount > 0 ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Menunggu Persetujuan
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-amber-900 tabular-nums">
            {stats.pendingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700/80">Pengajuan klaim/kasbon</p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
            Siap Dibayar
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-[#163A6C] tabular-nums">
            {formatRupiah(stats.approvedTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-800/80">Status disetujui</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Sudah Dibayar
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-emerald-800 tabular-nums">
            {formatRupiah(stats.paidTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">Selesai dicairkan</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Periode Ini
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(stats.monthTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Di luar pengajuan ditolak</p>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:max-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karyawan, keterangan..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#163A6C] focus:bg-white focus:outline-none"
            />
          </div>
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan klaim"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ExpenseClaimType)}
            aria-label="Filter kategori klaim"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {CLAIM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpenseClaimStatus)}
            aria-label="Filter status klaim"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Dibayar">Dibayar</option>
            <option value="Ditolak">Ditolak</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Ekspor Excel
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajukan Klaim
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-left text-[11px] font-bold uppercase tracking-wider text-white">
                <th className="border-r border-white/15 px-3 py-3">Tanggal</th>
                <th className="border-r border-white/15 px-3 py-3">Karyawan</th>
                <th className="border-r border-white/15 px-3 py-3">Kategori</th>
                <th className="border-r border-white/15 px-3 py-3">Keterangan</th>
                <th className="border-r border-white/15 px-3 py-3 text-right">Nominal</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Struk</th>
                <th className="border-r border-white/15 px-3 py-3 text-center">Status</th>
                <th className="px-3 py-3 text-center w-40">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredClaims.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Belum ada pengajuan reimbursement atau kasbon pada periode ini.
                  </td>
                </tr>
              ) : (
                filteredClaims.map((claim) => {
                  const emp = employeeMap.get(claim.employeeId);
                  return (
                    <tr
                      key={claim.id}
                      className="border-t border-slate-200 hover:bg-slate-50/80"
                    >
                      <td className="border-r border-slate-100 px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {formatDisplayDateID(claim.date)}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{emp?.name || claim.employeeId}</p>
                        {claim.customerName && (
                          <p className="text-[10px] text-slate-500">Site: {claim.customerName}</p>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5">
                        <span className="inline-block rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {claim.type}
                        </span>
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 max-w-[240px]">
                        <p className="text-slate-800 break-words">{claim.description}</p>
                        {claim.reviewerNote && (
                          <p className="mt-0.5 text-[10px] italic text-slate-500">
                            Catatan: {claim.reviewerNote}
                          </p>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(claim.amount)}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                        {isSafeImageDataUrl(claim.receiptDataUrl) ? (
                          <button
                            type="button"
                            onClick={() => setPreviewClaim(claim)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            Lihat
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[claim.status]} ${
                            claim.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                          }`}
                        >
                          {claim.status === 'Menunggu' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                          )}
                          {claim.status}
                        </span>
                        <div className="flex justify-center">
                          <ApprovalStepsBadge
                            steps={claim.approvalSteps}
                            workflow={
                              approvalWorkflow
                                ? resolveEffectiveWorkflow(
                                    approvalWorkflow,
                                    emp?.divisionId,
                                    divisions,
                                  ).workflow
                                : undefined
                            }
                            status={claim.status}
                            rejectionReason={claim.rejectionReason}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          {canApprove && claim.status === 'Menunggu' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(claim.id, 'Disetujui')}
                                title="Setujui"
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(claim.id, 'Ditolak')}
                                title="Tolak"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {canApprove && claim.status === 'Disetujui' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(claim.id, 'Dibayar')}
                              title="Tandai Sudah Dibayar"
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                            >
                              <Wallet className="h-3 w-3" />
                              Bayar
                            </button>
                          )}
                          {(canDelete ||
                            (claim.status === 'Menunggu' &&
                              claim.employeeId === activeEmployeeId)) && (
                            <button
                              type="button"
                              onClick={() => onDeleteClaim(claim.id)}
                              title="Hapus"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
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
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                <h3 className="text-sm font-bold">Ajukan Reimbursement / Kasbon</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 p-5 text-xs">
              {role !== 'Karyawan' && (
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Karyawan</label>
                  <select
                    required
                    value={formEmpId}
                    onChange={(e) => setFormEmpId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Pilih Karyawan --</option>
                    {employees
                      .filter((e) => e.status === 'Aktif')
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as ExpenseClaimType)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    {CLAIM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Contoh: 150000"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono font-bold focus:border-[#163A6C] focus:outline-none"
                />
                {formAmount && (
                  <p className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                    {formatRupiah(Number(formAmount) || 0)}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Keterangan Keperluan</label>
                <textarea
                  rows={2}
                  required
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Mis. BBM mobil operasional kunjungan pelanggan Site A"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Pelanggan / Site (Opsional)
                  </label>
                  <input
                    type="text"
                    list="reimb-customer-list"
                    value={formCustomer}
                    onChange={(e) => setFormCustomer(e.target.value)}
                    placeholder="Nama site"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="reimb-customer-list">
                    {customersCatalog.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Terkait Tugas (Opsional)
                  </label>
                  <select
                    value={formTaskId}
                    onChange={(e) => setFormTaskId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Tidak ada --</option>
                    {workTasks.slice(0, 40).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Foto Struk / Bukti Bayar (Opsional)
                </label>
                <label className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {formReceipt ? 'Ganti Foto Struk' : 'Unggah Foto Struk'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {uploadError && <p className="mt-1 text-[10px] text-rose-600">{uploadError}</p>}
                {isSafeImageDataUrl(formReceipt) && (
                  <img
                    src={formReceipt}
                    alt="Pratinjau struk"
                    className="mt-2 max-h-28 rounded-lg border border-slate-200 object-contain"
                  />
                )}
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
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {previewClaim && isSafeImageDataUrl(previewClaim.receiptDataUrl) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          onClick={() => setPreviewClaim(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-4 py-2.5 text-white">
              <div className="text-xs">
                <p className="font-bold">Bukti Struk — {previewClaim.type}</p>
                <p className="text-blue-100">
                  {employeeMap.get(previewClaim.employeeId)?.name} ·{' '}
                  {formatRupiah(previewClaim.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewClaim(null)}
                className="rounded p-1 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-center bg-slate-100 p-4">
              <img
                src={previewClaim.receiptDataUrl}
                alt="Bukti struk"
                className="max-h-[70vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
