import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  EyeOff,
  Link2,
  Plus,
  Trash2,
  Unlink2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AccountingPeriodClose,
  BankStatementLine,
  ChartOfAccount,
  JournalEntry,
} from '../../types';
import { downloadCSV, formatDisplayDateID } from '../../utils/date';
import { formatRupiah } from '../../utils/payroll';
import {
  autoMatchBankStatements,
  computeGeneralLedger,
  generateJournalNumber,
  isPeriodLocked,
  parseBankStatementCsv,
  roundMoney,
} from '../../utils/accounting';

interface BankReconTabProps {
  accounts: ChartOfAccount[];
  entries: JournalEntry[];
  statements: BankStatementLine[];
  closedPeriods?: Record<string, AccountingPeriodClose>;
  monthFilter: string;
  actorName: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onImportStatements: (rows: BankStatementLine[]) => void;
  onReplaceStatements: (rows: BankStatementLine[], summary: string) => void;
  onDeleteStatement: (id: string) => void;
  onAddJournal: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const BankReconTab: React.FC<BankReconTabProps> = ({
  accounts,
  entries,
  statements,
  closedPeriods,
  monthFilter,
  actorName,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onImportStatements,
  onReplaceStatements,
  onDeleteStatement,
  onAddJournal,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bankAccounts = useMemo(
    () => accounts.filter((a) => a.category === 'Aset' && (a.code === '1101' || a.code === '1102' || a.name.toLowerCase().includes('bank') || a.name.toLowerCase().includes('kas'))),
    [accounts],
  );
  const [bankCode, setBankCode] = useState('1102');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Belum Cocok' | 'Cocok' | 'Diabaikan'>('all');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Quick journal modal from unmatched bank row
  const [postingRow, setPostingRow] = useState<BankStatementLine | null>(null);
  const [offsetCode, setOffsetCode] = useState('5199');
  const [postMemo, setPostMemo] = useState('');

  // Manual row modal
  const [manualOpen, setManualOpen] = useState(false);
  const [mDate, setMDate] = useState(monthFilter ? `${monthFilter}-01` : new Date().toISOString().slice(0, 10));
  const [mDesc, setMDesc] = useState('');
  const [mRef, setMRef] = useState('');
  const [mType, setMType] = useState<'in' | 'out'>('out');
  const [mAmount, setMAmount] = useState('');

  const activeBankAccount = useMemo(
    () => accounts.find((a) => a.code === bankCode) ?? accounts.find((a) => a.code === '1102') ?? accounts[0],
    [accounts, bankCode],
  );

  const scopedRows = useMemo(
    () =>
      statements
        .filter((s) => s.bankAccountCode === bankCode && (!monthFilter || s.date.startsWith(monthFilter)))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [statements, bankCode, monthFilter],
  );

  const visibleRows = useMemo(
    () => scopedRows.filter((s) => statusFilter === 'all' || s.status === statusFilter),
    [scopedRows, statusFilter],
  );

  const ledgerNet = useMemo(() => {
    if (!activeBankAccount) return 0;
    const range = monthFilter
      ? {
          startDate: `${monthFilter}-01`,
          endDate: `${monthFilter}-${String(new Date(Number(monthFilter.split('-')[0]), Number(monthFilter.split('-')[1]), 0).getDate()).padStart(2, '0')}`,
        }
      : undefined;
    const gl = computeGeneralLedger(activeBankAccount, entries, range);
    return gl.closingBalance;
  }, [activeBankAccount, entries, monthFilter]);

  const stats = useMemo(() => {
    const netMutation = roundMoney(scopedRows.reduce((s, r) => s + r.amount, 0));
    const matched = scopedRows.filter((r) => r.status === 'Cocok').length;
    const unmatched = scopedRows.filter((r) => r.status === 'Belum Cocok').length;
    const ignored = scopedRows.filter((r) => r.status === 'Diabaikan').length;
    const unmatchedAmount = roundMoney(
      scopedRows.filter((r) => r.status === 'Belum Cocok').reduce((s, r) => s + r.amount, 0),
    );
    return { netMutation, matched, unmatched, ignored, unmatchedAmount };
  }, [scopedRows]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBankStatementCsv(text, bankCode);
      if (parsed.error) {
        setNotice({ type: 'err', text: parsed.error });
        return;
      }
      onImportStatements(parsed.rows);
      setNotice({
        type: 'ok',
        text: `Berhasil mengimpor ${parsed.rows.length} baris mutasi bank ke akun ${bankCode}. Klik "Cocokkan Otomatis" untuk mencocokkan dengan Jurnal.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Gagal membaca file CSV. Pastikan format file UTF-8.' });
    }
  };

  const handleAutoMatch = () => {
    const { updated, matchedCount } = autoMatchBankStatements(statements, entries, bankCode, 5);
    if (matchedCount === 0) {
      setNotice({ type: 'ok', text: 'Tidak ada kecocokan baru ditemukan (toleransi nominal sama & selisih tanggal maksimal 5 hari).' });
      return;
    }
    onReplaceStatements(updated, `Auto-match ${matchedCount} mutasi bank (${bankCode})`);
    setNotice({ type: 'ok', text: `Berhasil mencocokkan otomatis ${matchedCount} baris mutasi dengan jurnal.` });
  };

  const handleUnmatch = (row: BankStatementLine) => {
    const updated = statements.map((s) =>
      s.id === row.id
        ? { ...s, status: 'Belum Cocok' as const, matchedJournalId: undefined, matchedEntryNumber: undefined }
        : s,
    );
    onReplaceStatements(updated, `Batal cocokkan mutasi ${row.date}`);
  };

  const handleToggleIgnore = (row: BankStatementLine) => {
    const nextStatus = row.status === 'Diabaikan' ? 'Belum Cocok' : 'Diabaikan';
    const updated = statements.map((s) =>
      s.id === row.id
        ? { ...s, status: nextStatus as BankStatementLine['status'], matchedJournalId: undefined, matchedEntryNumber: undefined }
        : s,
    );
    onReplaceStatements(updated, `Ubah status mutasi ke ${nextStatus}`);
  };

  const handleDownloadTemplate = () => {
    downloadCSV('template-mutasi-bank.csv', [
      ['Tanggal', 'Keterangan', 'Referensi', 'Debit', 'Kredit'],
      ['2027-01-05', 'Biaya Admin Bank Bulanan', 'ADM-01', '25000', '0'],
      ['2027-01-10', 'Transfer Pembayaran Pelanggan PT Contoh', 'TRF-101', '0', '5500000'],
      ['2027-01-15', 'Bunga Rekening', 'INT-01', '0', '18500'],
    ]);
  };

  const handleExport = () => {
    downloadCSV(`rekonsiliasi-bank-${bankCode}-${monthFilter || 'semua'}.csv`, [
      ['Tanggal', 'Akun Bank', 'Uraian', 'Referensi', 'Mutasi', 'Status', 'No Jurnal Cocok'],
      ...visibleRows.map((r) => [
        r.date,
        r.bankAccountCode,
        r.description,
        r.reference ?? '',
        String(r.amount),
        r.status,
        r.matchedEntryNumber ?? '',
      ]),
    ]);
  };

  const openPostJournal = (row: BankStatementLine) => {
    setPostingRow(row);
    setOffsetCode(row.amount >= 0 ? '4102' : '5199');
    setPostMemo(row.description);
  };

  const handleConfirmPostJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postingRow || !activeBankAccount) return;
    if (isPeriodLocked(closedPeriods, postingRow.date)) {
      setNotice({ type: 'err', text: `Periode ${postingRow.date.slice(0, 7)} sudah ditutup / dikunci.` });
      setPostingRow(null);
      return;
    }
    const offsetAcc = accounts.find((a) => a.code === offsetCode);
    if (!offsetAcc) return;
    const amt = roundMoney(Math.abs(postingRow.amount));
    const isInflow = postingRow.amount >= 0;
    const entryNumber = generateJournalNumber(entries, postingRow.date);
    onAddJournal({
      entryNumber,
      date: postingRow.date,
      description: postMemo.trim() || postingRow.description,
      reference: postingRow.reference || `BNK-${postingRow.date.replace(/-/g, '')}`,
      source: 'Rekonsiliasi Bank',
      sourceId: `bnk:${postingRow.id}`,
      status: 'Posted',
      createdBy: actorName,
      lines: isInflow
        ? [
            { id: `jl-b-${Date.now()}-1`, accountId: activeBankAccount.id, accountCode: activeBankAccount.code, accountName: activeBankAccount.name, debit: amt, credit: 0, memo: 'Uang masuk bank' },
            { id: `jl-b-${Date.now()}-2`, accountId: offsetAcc.id, accountCode: offsetAcc.code, accountName: offsetAcc.name, debit: 0, credit: amt, memo: postMemo.trim() || undefined },
          ]
        : [
            { id: `jl-b-${Date.now()}-1`, accountId: offsetAcc.id, accountCode: offsetAcc.code, accountName: offsetAcc.name, debit: amt, credit: 0, memo: postMemo.trim() || undefined },
            { id: `jl-b-${Date.now()}-2`, accountId: activeBankAccount.id, accountCode: activeBankAccount.code, accountName: activeBankAccount.name, debit: 0, credit: amt, memo: 'Uang keluar bank' },
          ],
    });
    const updated = statements.map((s) =>
      s.id === postingRow.id
        ? { ...s, status: 'Cocok' as const, matchedEntryNumber: entryNumber }
        : s,
    );
    onReplaceStatements(updated, `Catat & cocokkan ${entryNumber}`);
    setNotice({ type: 'ok', text: `Mutasi dicatat ke jurnal ${entryNumber} dan otomatis ditandai Cocok.` });
    setPostingRow(null);
  };

  const handleSaveManualRow = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.abs(Number(mAmount) || 0);
    if (!mDate || !mDesc.trim() || num <= 0) return;
    onImportStatements([
      {
        id: `bnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        bankAccountCode: bankCode,
        date: mDate,
        description: mDesc.trim(),
        reference: mRef.trim() || undefined,
        amount: roundMoney(mType === 'in' ? num : -num),
        status: 'Belum Cocok',
        importedAt: new Date().toISOString(),
      },
    ]);
    setMDesc('');
    setMRef('');
    setMAmount('');
    setManualOpen(false);
    setNotice({ type: 'ok', text: 'Baris mutasi bank ditambahkan.' });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Mutasi Bank (Periode)</p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${stats.netMutation >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {formatRupiah(stats.netMutation)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">{scopedRows.length} baris mutasi</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Saldo Buku Besar ({bankCode})</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#163A6C]">{formatRupiah(ledgerNet)}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{activeBankAccount?.name}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sudah Cocok</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-emerald-700">{stats.matched}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{stats.ignored} diabaikan</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Belum Cocok</p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${stats.unmatched > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
            {stats.unmatched}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">Nilai: {formatRupiah(stats.unmatchedAmount)}</p>
        </div>
      </div>

      {notice && (
        <div className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
          notice.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
        }`}>
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            {bankAccounts.map((a) => (
              <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="Belum Cocok">Belum Cocok</option>
            <option value="Cocok">Cocok</option>
            <option value="Diabaikan">Diabaikan</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Template CSV
          </button>
          {canCreate && (
            <>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Impor CSV Bank
              </button>
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Baris
              </button>
            </>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={handleAutoMatch}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Cocokkan Otomatis
            </button>
          )}
          {canExport && visibleRows.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5">Keterangan &amp; Ref</th>
                <th className="px-3 py-2.5 text-right">Mutasi Bank</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Jurnal Terkait</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                    Belum ada mutasi bank pada periode ini. Klik <strong className="text-slate-700">Impor CSV Bank</strong> (format: Tanggal, Keterangan, Debit, Kredit atau Jumlah).
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 tabular-nums">
                      {formatDisplayDateID(row.date)}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900">{row.description}</p>
                      {row.reference && <p className="font-mono text-[10px] text-slate-500">Ref: {row.reference}</p>}
                    </td>
                    <td className={`whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold tabular-nums ${row.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {row.amount >= 0 ? '+' : ''}{formatRupiah(row.amount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                        row.status === 'Cocok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : row.status === 'Diabaikan'
                            ? 'border-slate-200 bg-slate-100 text-slate-600'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] font-semibold text-[#163A6C]">
                      {row.matchedEntryNumber || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canCreate && row.status === 'Belum Cocok' && (
                          <button
                            type="button"
                            onClick={() => openPostJournal(row)}
                            title="Catat mutasi ini ke Jurnal Umum"
                            className="inline-flex items-center gap-1 rounded bg-[#163A6C] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                          >
                            <Link2 className="h-3 w-3" />
                            Jurnal
                          </button>
                        )}
                        {canEdit && row.status === 'Cocok' && (
                          <button
                            type="button"
                            onClick={() => handleUnmatch(row)}
                            title="Batalkan pencocokan"
                            className="rounded p-1 text-slate-500 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                          >
                            <Unlink2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && row.status !== 'Cocok' && (
                          <button
                            type="button"
                            onClick={() => handleToggleIgnore(row)}
                            title={row.status === 'Diabaikan' ? 'Aktifkan kembali' : 'Abaikan baris'}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteStatement(row.id)}
                            title="Hapus baris mutasi"
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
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
        </div>
      </div>

      {/* Modal: Catat Mutasi Bank ke Jurnal */}
      {postingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" onClick={() => setPostingRow(null)}>
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Catat Mutasi ke Jurnal Umum</h3>
              <button type="button" onClick={() => setPostingRow(null)} className="cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleConfirmPostJournal} className="space-y-3 p-5 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-900">{postingRow.description}</p>
                <p className="mt-0.5 text-slate-600">
                  {formatDisplayDateID(postingRow.date)} ·{' '}
                  <strong className={postingRow.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    {postingRow.amount >= 0 ? 'Uang Masuk +' : 'Uang Keluar '}
                    {formatRupiah(Math.abs(postingRow.amount))}
                  </strong>
                </p>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Akun Lawan</span>
                <select
                  value={offsetCode}
                  onChange={(e) => setOffsetCode(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                >
                  {accounts.filter((a) => a.code !== bankCode).map((a) => (
                    <option key={a.id} value={a.code}>{a.code} — {a.name} ({a.category})</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Uraian Jurnal</span>
                <input
                  type="text"
                  value={postMemo}
                  onChange={(e) => setPostMemo(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPostingRow(null)} className="h-8 rounded-lg border border-slate-300 px-3 font-semibold text-slate-700 cursor-pointer">Batal</button>
                <button type="submit" className="h-8 rounded-lg bg-[#163A6C] px-3 font-bold text-white hover:bg-[#0F2A50] cursor-pointer">Posting &amp; Cocokkan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Tambah Baris Mutasi Manual */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" onClick={() => setManualOpen(false)}>
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Tambah Baris Mutasi Bank</h3>
              <button type="button" onClick={() => setManualOpen(false)} className="cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSaveManualRow} className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
                  <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Jenis</span>
                  <select value={mType} onChange={(e) => setMType(e.target.value as 'in' | 'out')} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5">
                    <option value="in">Uang Masuk (Kredit Bank)</option>
                    <option value="out">Uang Keluar (Debit Bank)</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Keterangan</span>
                <input type="text" value={mDesc} onChange={(e) => setMDesc(e.target.value)} required placeholder="Mis. Biaya admin bank" className="h-9 w-full rounded-lg border border-slate-300 px-3" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Nominal (Rp)</span>
                  <input type="number" min="1" value={mAmount} onChange={(e) => setMAmount(e.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Referensi</span>
                  <input type="text" value={mRef} onChange={(e) => setMRef(e.target.value)} placeholder="Opsional" className="h-9 w-full rounded-lg border border-slate-300 px-3" />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setManualOpen(false)} className="h-8 rounded-lg border border-slate-300 px-3 font-semibold text-slate-700 cursor-pointer">Batal</button>
                <button type="submit" className="h-8 rounded-lg bg-[#163A6C] px-3 font-bold text-white hover:bg-[#0F2A50] cursor-pointer">Simpan Baris</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
