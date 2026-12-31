import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { Employee, ToolLoan, ToolMaterialItem, WorkTask } from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { isAssetServiceType } from '../utils/inventoryTypes';

interface ToolLoansPanelProps {
  tools: ToolMaterialItem[];
  employees: Employee[];
  workTasks: WorkTask[];
  loans: ToolLoan[];
  onBorrowTool: (loan: Omit<ToolLoan, 'id' | 'status' | 'createdAt'>) => void;
  onReturnTool: (loanId: string, returnDate: string, conditionNote: string) => void;
}

export const ToolLoansPanel: React.FC<ToolLoansPanelProps> = ({
  tools,
  employees,
  workTasks,
  loans,
  onBorrowTool,
  onReturnTool,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const toolItems = useMemo(
    () =>
      tools
        .filter((t) => isAssetServiceType(t.type))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [tools],
  );
  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.status === 'Aktif')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const [filterStatus, setFilterStatus] = useState<'all' | 'Dipinjam' | 'Dikembalikan'>('Dipinjam');
  const [modalOpen, setModalOpen] = useState(false);
  const [itemId, setItemId] = useState('');
  const [selectedSerials, setSelectedSerials] = useState<string[]>([]);
  const [qty, setQty] = useState('1');
  const [borrowerId, setBorrowerId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [borrowDate, setBorrowDate] = useState(todayISO);
  const [dueDate, setDueDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const [returningLoan, setReturningLoan] = useState<ToolLoan | null>(null);
  const [returnDate, setReturnDate] = useState(todayISO);
  const [returnNote, setReturnNote] = useState('');

  const selectedBorrowItem = useMemo(
    () => toolItems.find((t) => t.id === itemId),
    [toolItems, itemId],
  );
  const availableSerialUnits = useMemo(
    () => (selectedBorrowItem?.serialUnits ?? []).filter((u) => u.status === 'Tersedia'),
    [selectedBorrowItem],
  );

  const openBorrow = () => {
    setItemId(toolItems.find((t) => t.stock > 0)?.id ?? toolItems[0]?.id ?? '');
    setSelectedSerials([]);
    setQty('1');
    setBorrowerId(activeEmployees[0]?.id ?? '');
    setTaskId('');
    setBorrowDate(todayISO);
    setDueDate(todayISO);
    setNote('');
    setError('');
    setModalOpen(true);
  };

  const handleBorrowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const item = toolItems.find((t) => t.id === itemId);
    const emp = activeEmployees.find((em) => em.id === borrowerId);
    const numQty = Math.max(1, Math.round(Number(qty) || 1));

    if (!item) {
      setError('Pilih alat (Tool) yang ingin dipinjam.');
      return;
    }
    if (!emp) {
      setError('Pilih karyawan peminjam.');
      return;
    }
    if (numQty > item.stock) {
      setError(`Stok tersedia hanya ${item.stock} ${item.unit}.`);
      return;
    }
    if (dueDate < borrowDate) {
      setError('Tanggal kembali tidak boleh sebelum tanggal pinjam.');
      return;
    }

    if (selectedSerials.length > 0 && selectedSerials.length !== numQty) {
      setError(
        `Jumlah unit (${numQty}) harus sama dengan jumlah SN yang dipilih (${selectedSerials.length}).`,
      );
      return;
    }

    const task = workTasks.find((t) => t.id === taskId);
    onBorrowTool({
      itemId: item.id,
      itemName: item.name,
      itemCode: item.code,
      unit: item.unit,
      qty: numQty,
      serialNumbers: selectedSerials.length > 0 ? selectedSerials : undefined,
      borrowerEmployeeId: emp.id,
      borrowerName: emp.name,
      taskId: task?.id,
      taskTitle: task?.title,
      borrowDate,
      dueDate,
      conditionNote: note.trim(),
    });
    setModalOpen(false);
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningLoan) return;
    onReturnTool(returningLoan.id, returnDate || todayISO, returnNote.trim());
    setReturningLoan(null);
  };

  const filteredLoans = useMemo(() => {
    return loans
      .filter((l) => filterStatus === 'all' || l.status === filterStatus)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Dipinjam' ? -1 : 1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [loans, filterStatus]);

  const activeCount = loans.filter((l) => l.status === 'Dipinjam').length;
  const overdueCount = loans.filter(
    (l) => l.status === 'Dipinjam' && l.dueDate < todayISO,
  ).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'Dipinjam', label: `Sedang Dipinjam (${activeCount})` },
                { id: 'Dikembalikan', label: 'Sudah Kembali' },
                { id: 'all', label: 'Semua' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterStatus(opt.id)}
                className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filterStatus === opt.id
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {overdueCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overdueCount} terlambat kembali
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={openBorrow}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Catat Peminjaman
        </button>
      </div>

      {/* Loans Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-white">
                <th className="w-10 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  No
                </th>
                <th className="border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Alat (Tool)
                </th>
                <th className="border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Jumlah
                </th>
                <th className="border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Peminjam / Tugas
                </th>
                <th className="border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Pinjam / Batas
                </th>
                <th className="border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Status
                </th>
                <th className="border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Catatan Kondisi
                </th>
                <th className="no-print w-28 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    <Wrench className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">
                      Belum ada catatan peminjaman alat pada filter ini.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredLoans.map((loan, idx) => {
                  const isOverdue = loan.status === 'Dipinjam' && loan.dueDate < todayISO;
                  return (
                    <tr
                      key={loan.id}
                      className={isOverdue ? 'bg-rose-50/40' : 'hover:bg-slate-50'}
                    >
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <p className="font-bold text-slate-900">{loan.itemName}</p>
                        {loan.itemCode && (
                          <p className="font-mono text-[10px] text-slate-500">{loan.itemCode}</p>
                        )}
                        {loan.serialNumbers && loan.serialNumbers.length > 0 && (
                          <p
                            className="mt-0.5 font-mono text-[10px] font-semibold text-[#163A6C]"
                            title={loan.serialNumbers.join(', ')}
                          >
                            SN: {loan.serialNumbers.slice(0, 2).join(', ')}
                            {loan.serialNumbers.length > 2 ? ` +${loan.serialNumbers.length - 2}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-bold tabular-nums">
                        {loan.qty} {loan.unit}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{loan.borrowerName}</p>
                        {loan.taskTitle && (
                          <p className="text-[11px] text-slate-500">{loan.taskTitle}</p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-[11px] tabular-nums">
                        <p>{formatDisplayDateID(loan.borrowDate)}</p>
                        <p
                          className={`font-semibold ${
                            isOverdue ? 'text-rose-700' : 'text-slate-500'
                          }`}
                        >
                          s/d {formatDisplayDateID(loan.dueDate)}
                        </p>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                            loan.status === 'Dikembalikan'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : isOverdue
                                ? 'border-rose-300 bg-rose-100 text-rose-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {loan.status === 'Dikembalikan'
                            ? 'Kembali'
                            : isOverdue
                              ? 'Terlambat'
                              : 'Dipinjam'}
                        </span>
                        {loan.returnDate && (
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {formatDisplayDateID(loan.returnDate)}
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-slate-600">
                        {loan.conditionNote || <span className="text-slate-400">-</span>}
                      </td>
                      <td className="no-print border border-slate-200 px-2 py-2 text-center">
                        {loan.status === 'Dipinjam' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReturningLoan(loan);
                              setReturnDate(todayISO);
                              setReturnNote(loan.conditionNote || 'Baik / lengkap');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                          >
                            <ArrowDownLeft className="h-3 w-3" />
                            Kembalikan
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Selesai</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Borrow Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Catat Peminjaman Alat</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleBorrowSubmit} className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Pilih Alat (Jenis: Tool)
                </span>
                <select
                  value={itemId}
                  onChange={(e) => {
                    setItemId(e.target.value);
                    setSelectedSerials([]);
                  }}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  required
                >
                  <option value="">-- Pilih alat --</option>
                  {toolItems.map((t) => (
                    <option key={t.id} value={t.id} disabled={t.stock <= 0}>
                      {t.name} (Stok: {t.stock} {t.unit})
                    </option>
                  ))}
                </select>
              </label>

              {availableSerialUnits.length > 0 && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#163A6C]">
                      Pilih Serial Number Unit (1/1)
                    </span>
                    <span className="font-mono text-slate-600">
                      {selectedSerials.length} dipilih
                    </span>
                  </div>
                  <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                    {availableSerialUnits.map((u) => {
                      const active = selectedSerials.includes(u.serialNumber);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? selectedSerials.filter((s) => s !== u.serialNumber)
                              : [...selectedSerials, u.serialNumber];
                            setSelectedSerials(next);
                            if (next.length > 0) setQty(String(next.length));
                          }}
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'border-[#163A6C] bg-[#163A6C] text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-[#163A6C]'
                          }`}
                        >
                          {u.serialNumber}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Status SN terpilih otomatis berubah menjadi <strong>Dipinjam</strong> dan kembali <strong>Tersedia</strong> saat dikembalikan.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Jumlah</span>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Peminjam</span>
                  <select
                    value={borrowerId}
                    onChange={(e) => setBorrowerId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    required
                  >
                    <option value="">-- Pilih karyawan --</option>
                    {activeEmployees.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Terkait Pekerjaan (opsional)
                </span>
                <select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="">Tidak terkait tugas tertentu</option>
                  {workTasks
                    .filter((t) => t.status !== 'Selesai')
                    .slice(0, 30)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.date} — {t.title}
                      </option>
                    ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tgl Pinjam</span>
                  <input
                    type="date"
                    value={borrowDate}
                    onChange={(e) => setBorrowDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Batas Kembali</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Catatan Kondisi</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Mis. Lengkap dengan charger & tas"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Peminjaman
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {returningLoan && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pengembalian Alat</h3>
                <p className="text-xs text-slate-500">
                  {returningLoan.itemName} ({returningLoan.qty} {returningLoan.unit}) —{' '}
                  {returningLoan.borrowerName}
                </p>
                {returningLoan.serialNumbers && returningLoan.serialNumbers.length > 0 && (
                  <p className="mt-0.5 font-mono text-[10px] font-semibold text-[#163A6C]">
                    SN: {returningLoan.serialNumbers.join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReturningLoan(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleReturnSubmit} className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Tanggal Dikembalikan
                </span>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Kondisi Saat Kembali
                </span>
                <input
                  type="text"
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Baik / perlu servis / catatan..."
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setReturningLoan(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-emerald-600 px-4 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Konfirmasi Kembali
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
