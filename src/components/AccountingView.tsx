import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  Landmark,
  Layers,
  Lock,
  LockOpen,
  Pencil,
  PieChart,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AccountCategory,
  AppState,
  BankStatementLine,
  ChartOfAccount,
  JournalEntry,
  JournalLine,
  JournalSource,
  JournalStatus,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import { getLocalTodayISO } from '../modules/shared';
import {
  ACCOUNT_CATEGORIES,
  buildSyncedJournalEntries,
  computeBalanceSheet,
  computeGeneralLedger,
  computeIncomeStatement,
  computeTrialBalance,
  defaultNormalBalance,
  generateJournalNumber,
  getJournalTotals,
  isPeriodLocked,
  resolveAccounts,
  roundMoney,
} from '../utils/accounting';
import { BankReconTab } from './accounting/BankReconTab';
import { BudgetTab } from './accounting/BudgetTab';
import { TaxSummaryTab } from './accounting/TaxSummaryTab';

type AccountingTab =
  | 'jurnal'
  | 'coa'
  | 'buku_besar'
  | 'neraca_saldo'
  | 'laporan'
  | 'rekonsiliasi'
  | 'anggaran'
  | 'pajak'
  | 'tutup_buku';

interface AccountingViewProps {
  state: AppState;
  actorName: string;
  onAddAccount: (acc: Omit<ChartOfAccount, 'id'>) => void;
  onUpdateAccount: (acc: ChartOfAccount) => void;
  onDeleteAccount: (id: string) => void;
  onAddJournal: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateJournal: (entry: JournalEntry) => void;
  onDeleteJournal: (id: string) => void;
  onSyncJournals: (entries: JournalEntry[], summaryText: string) => void;
  onClosePeriod: (monthKey: string, note?: string, closedBy?: string) => void;
  onReopenPeriod: (monthKey: string) => void;
  onImportBankStatements: (rows: BankStatementLine[]) => void;
  onReplaceBankStatements: (rows: BankStatementLine[], summary: string) => void;
  onDeleteBankStatement: (id: string) => void;
  onSaveMonthBudget: (monthKey: string, values: Record<string, number>) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canExport?: boolean;
}

const CATEGORY_BADGE: Record<AccountCategory, string> = {
  Aset: 'bg-sky-50 text-sky-700 border-sky-200',
  Liabilitas: 'bg-amber-50 text-amber-700 border-amber-200',
  Ekuitas: 'bg-violet-50 text-violet-700 border-violet-200',
  Pendapatan: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Beban: 'bg-rose-50 text-rose-700 border-rose-200',
};

const SOURCE_OPTIONS: Array<JournalSource | 'all'> = [
  'all',
  'Manual',
  'Kas Operasional',
  'Invoice Proyek',
  'Reimbursement',
  'Payroll',
  'Penyusutan Aset',
  'Pembelian (PO)',
  'Pemakaian Stok (HPP)',
  'Rekonsiliasi Bank',
  'Setoran Pajak',
  'Tutup Buku',
];

function getMonthBounds(monthKey: string): { startDate?: string; endDate?: string } {
  if (!monthKey) return {};
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return {};
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${monthKey}-01`,
    endDate: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
  };
}

interface DraftLine {
  id: string;
  accountCode: string;
  debit: string;
  credit: string;
  memo: string;
}

function makeDraftLine(accountCode = '1102'): DraftLine {
  return {
    id: `dl-${Math.random().toString(36).slice(2, 8)}`,
    accountCode,
    debit: '',
    credit: '',
    memo: '',
  };
}

export const AccountingView: React.FC<AccountingViewProps> = ({
  state,
  actorName,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onAddJournal,
  onUpdateJournal,
  onDeleteJournal,
  onSyncJournals,
  onClosePeriod,
  onReopenPeriod,
  onImportBankStatements,
  onReplaceBankStatements,
  onDeleteBankStatement,
  onSaveMonthBudget,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canApprove = true,
  canExport = true,
}) => {
  const today = useMemo(() => getLocalTodayISO(), []);
  const [tab, setTab] = useState<AccountingTab>('jurnal');
  const [monthFilter, setMonthFilter] = useState(today.slice(0, 7));
  const [sourceFilter, setSourceFilter] = useState<JournalSource | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<JournalStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteJrnId, setConfirmDeleteJrnId] = useState<string | null>(null);

  // Buku besar state
  const accounts = useMemo(
    () => resolveAccounts(state.accountingAccounts),
    [state.accountingAccounts],
  );
  const entries = useMemo(() => state.journalEntries ?? [], [state.journalEntries]);
  const [selectedLedgerCode, setSelectedLedgerCode] = useState('1102');

  // Journal modal
  const [jrnModalOpen, setJrnModalOpen] = useState(false);
  const [editingJournal, setEditingJournal] = useState<JournalEntry | null>(null);
  const [jrnDate, setJrnDate] = useState(today);
  const [jrnDesc, setJrnDesc] = useState('');
  const [jrnRef, setJrnRef] = useState('');
  const [jrnStatus, setJrnStatus] = useState<JournalStatus>('Posted');
  const [jrnLines, setJrnLines] = useState<DraftLine[]>([
    makeDraftLine('5199'),
    makeDraftLine('1102'),
  ]);
  const [jrnErr, setJrnErr] = useState('');

  // Account modal
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<ChartOfAccount | null>(null);
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accCategory, setAccCategory] = useState<AccountCategory>('Beban');
  const [accNormal, setAccNormal] = useState<'Debit' | 'Kredit'>('Debit');
  const [accDesc, setAccDesc] = useState('');
  const [accErr, setAccErr] = useState('');
  const [coaSearch, setCoaSearch] = useState('');

  // Sync feedback banner
  const [syncNotice, setSyncNotice] = useState('');

  // Period close state
  const closedPeriods = useMemo(
    () => state.accountingClosedPeriods ?? {},
    [state.accountingClosedPeriods],
  );
  const [closeMonth, setCloseMonth] = useState(today.slice(0, 7));
  const [closeNote, setCloseNote] = useState('');
  const [confirmReopenMonth, setConfirmReopenMonth] = useState<string | null>(null);
  const activeClosedInfo = monthFilter ? closedPeriods[monthFilter] : undefined;
  const closedPeriodList = useMemo(
    () => Object.values(closedPeriods).sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    [closedPeriods],
  );

  const range = useMemo(() => getMonthBounds(monthFilter), [monthFilter]);

  const closePeriodPreview = useMemo(() => {
    const bounds = getMonthBounds(closeMonth);
    const inc = computeIncomeStatement(accounts, entries, bounds);
    const draftCount = entries.filter(
      (e) => e.status === 'Draft' && e.date.startsWith(closeMonth),
    ).length;
    return {
      ...inc,
      draftCount,
      isClosed: Boolean(closedPeriods[closeMonth]),
      closedInfo: closedPeriods[closeMonth],
    };
  }, [accounts, entries, closeMonth, closedPeriods]);

  const trialBalance = useMemo(
    () => computeTrialBalance(accounts, entries, range),
    [accounts, entries, range],
  );

  const incomeStatement = useMemo(
    () => computeIncomeStatement(accounts, entries, range),
    [accounts, entries, range],
  );

  const balanceSheet = useMemo(
    () => computeBalanceSheet(accounts, entries, range.endDate),
    [accounts, entries, range.endDate],
  );

  const selectedLedgerAccount = useMemo(
    () => accounts.find((a) => a.code === selectedLedgerCode) ?? accounts[0],
    [accounts, selectedLedgerCode],
  );

  const generalLedger = useMemo(() => {
    if (!selectedLedgerAccount) return null;
    return computeGeneralLedger(selectedLedgerAccount, entries, range);
  }, [selectedLedgerAccount, entries, range]);

  const accountBalanceByCode = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of trialBalance.rows) {
      map.set(r.account.code, r.endingSignedBalance);
    }
    return map;
  }, [trialBalance.rows]);

  const pendingSyncPreview = useMemo(
    () =>
      buildSyncedJournalEntries(
        state,
        accounts,
        entries,
        actorName,
        monthFilter || today.slice(0, 7),
      ),
    [state, accounts, entries, actorName, monthFilter, today],
  );

  const filteredJournals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .filter((e) => {
        if (monthFilter && !e.date.startsWith(monthFilter)) return false;
        if (sourceFilter !== 'all' && e.source !== sourceFilter) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        if (!q) return true;
        return [
          e.entryNumber,
          e.description,
          e.reference ?? '',
          e.source,
          e.createdBy,
          ...e.lines.map((l) => `${l.accountCode} ${l.accountName}`),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.entryNumber.localeCompare(a.entryNumber));
  }, [entries, monthFilter, sourceFilter, statusFilter, search]);

  const filteredAccounts = useMemo(() => {
    const q = coaSearch.trim().toLowerCase();
    return accounts.filter((a) => {
      if (!q) return true;
      return `${a.code} ${a.name} ${a.category} ${a.description ?? ''}`.toLowerCase().includes(q);
    });
  }, [accounts, coaSearch]);

  const openNewJournal = () => {
    setEditingJournal(null);
    setJrnDate(monthFilter && monthFilter !== today.slice(0, 7) ? `${monthFilter}-01` : today);
    setJrnDesc('');
    setJrnRef('');
    setJrnStatus('Posted');
    setJrnLines([makeDraftLine('5199'), makeDraftLine('1102')]);
    setJrnErr('');
    setJrnModalOpen(true);
  };

  const openEditJournal = (entry: JournalEntry) => {
    setEditingJournal(entry);
    setJrnDate(entry.date);
    setJrnDesc(entry.description);
    setJrnRef(entry.reference ?? '');
    setJrnStatus(entry.status);
    setJrnLines(
      entry.lines.map((l) => ({
        id: l.id,
        accountCode: l.accountCode,
        debit: l.debit > 0 ? String(l.debit) : '',
        credit: l.credit > 0 ? String(l.credit) : '',
        memo: l.memo ?? '',
      })),
    );
    setJrnErr('');
    setJrnModalOpen(true);
  };

  const parsedDraftLines: JournalLine[] = useMemo(
    () =>
      jrnLines.map((dl) => {
        const acc = accounts.find((a) => a.code === dl.accountCode);
        return {
          id: dl.id,
          accountId: acc?.id ?? `acc-${dl.accountCode}`,
          accountCode: dl.accountCode,
          accountName: acc?.name ?? dl.accountCode,
          debit: roundMoney(Number(dl.debit) || 0),
          credit: roundMoney(Number(dl.credit) || 0),
          memo: dl.memo.trim() || undefined,
        };
      }),
    [jrnLines, accounts],
  );

  const draftTotals = useMemo(() => getJournalTotals(parsedDraftLines), [parsedDraftLines]);

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    setJrnErr('');
    if (!jrnDate) {
      setJrnErr('Tanggal jurnal wajib diisi.');
      return;
    }
    if (isPeriodLocked(closedPeriods, jrnDate)) {
      setJrnErr(`Periode ${jrnDate.slice(0, 7)} sudah ditutup / dikunci. Buka kembali periode tersebut terlebih dahulu.`);
      return;
    }
    if (!jrnDesc.trim()) {
      setJrnErr('Uraian / deskripsi transaksi wajib diisi.');
      return;
    }
    const nonZeroLines = parsedDraftLines.filter((l) => l.debit > 0 || l.credit > 0);
    if (nonZeroLines.length < 2) {
      setJrnErr('Jurnal minimal harus memiliki 2 baris akun (Debit dan Kredit).');
      return;
    }
    const totals = getJournalTotals(nonZeroLines);
    if (!totals.isBalanced) {
      setJrnErr(
        `Jurnal belum seimbang. Selisih ${formatRupiah(Math.abs(totals.diff))} (Debit ${formatRupiah(totals.totalDebit)} vs Kredit ${formatRupiah(totals.totalCredit)}).`,
      );
      return;
    }

    if (editingJournal) {
      onUpdateJournal({
        ...editingJournal,
        date: jrnDate,
        description: jrnDesc.trim(),
        reference: jrnRef.trim() || undefined,
        status: jrnStatus,
        lines: nonZeroLines,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddJournal({
        entryNumber: generateJournalNumber(entries, jrnDate),
        date: jrnDate,
        description: jrnDesc.trim(),
        reference: jrnRef.trim() || undefined,
        source: 'Manual',
        lines: nonZeroLines,
        status: jrnStatus,
        createdBy: actorName,
      });
    }
    setJrnModalOpen(false);
  };

  const handleRunAutoSync = () => {
    if (pendingSyncPreview.entries.length === 0) {
      const lockedMsg =
        pendingSyncPreview.skippedLockedCount > 0
          ? ` (${pendingSyncPreview.skippedLockedCount} transaksi di periode terkunci dilewati).`
          : '.';
      setSyncNotice(
        `Semua transaksi dari Kas, Invoice, Reimbursement, Payroll, Penyusutan Aset, PO, dan HPP Stok sudah tersinkron${lockedMsg}`,
      );
      return;
    }
    const parts = Object.entries(pendingSyncPreview.breakdown)
      .filter(([, count]) => count > 0)
      .map(([src, count]) => `${src}: ${count}`);
    const summaryText = parts.join(', ');
    onSyncJournals(pendingSyncPreview.entries, summaryText);
    const lockedNote =
      pendingSyncPreview.skippedLockedCount > 0
        ? ` · ${pendingSyncPreview.skippedLockedCount} transaksi periode terkunci dilewati.`
        : '';
    setSyncNotice(
      `Berhasil memposting ${pendingSyncPreview.entries.length} jurnal baru (${summaryText})${lockedNote}`,
    );
  };

  const openNewAccount = () => {
    setEditingAccount(null);
    setAccCode('');
    setAccName('');
    setAccCategory('Beban');
    setAccNormal('Debit');
    setAccDesc('');
    setAccErr('');
    setAccModalOpen(true);
  };

  const openEditAccount = (acc: ChartOfAccount) => {
    setEditingAccount(acc);
    setAccCode(acc.code);
    setAccName(acc.name);
    setAccCategory(acc.category);
    setAccNormal(acc.normalBalance);
    setAccDesc(acc.description ?? '');
    setAccErr('');
    setAccModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setAccErr('');
    const code = accCode.trim();
    const name = accName.trim();
    if (!/^\d{4,6}$/.test(code)) {
      setAccErr('Kode akun harus 4-6 digit angka (mis. 5201).');
      return;
    }
    if (!name) {
      setAccErr('Nama akun wajib diisi.');
      return;
    }
    const dup = accounts.find((a) => a.code === code && a.id !== editingAccount?.id);
    if (dup) {
      setAccErr(`Kode akun ${code} sudah dipakai oleh "${dup.name}".`);
      return;
    }

    if (editingAccount) {
      onUpdateAccount({
        ...editingAccount,
        code,
        name,
        category: accCategory,
        normalBalance: accNormal,
        description: accDesc.trim() || undefined,
      });
    } else {
      onAddAccount({
        code,
        name,
        category: accCategory,
        normalBalance: accNormal,
        description: accDesc.trim() || undefined,
        isSystem: false,
        active: true,
      });
    }
    setAccModalOpen(false);
  };

  const handleExportCsv = () => {
    const label = monthFilter || 'semua';
    if (tab === 'jurnal') {
      const rows: string[][] = [];
      for (const e of filteredJournals) {
        for (const l of e.lines) {
          rows.push([
            e.entryNumber,
            e.date,
            e.source,
            e.status,
            e.reference ?? '',
            e.description,
            l.accountCode,
            l.accountName,
            String(l.debit),
            String(l.credit),
            l.memo ?? '',
          ]);
        }
      }
      downloadCSV(`jurnal-umum-${label}.csv`, [
        ['No Jurnal', 'Tanggal', 'Sumber', 'Status', 'Referensi', 'Deskripsi', 'Kode Akun', 'Nama Akun', 'Debit', 'Kredit', 'Memo'],
        ...rows,
      ]);
      return;
    }
    if (tab === 'coa') {
      downloadCSV(`daftar-akun-coa-${label}.csv`, [
        ['Kode', 'Nama Akun', 'Kategori', 'Saldo Normal', 'Status', 'Saldo Akhir', 'Keterangan'],
        ...filteredAccounts.map((a) => [
          a.code,
          a.name,
          a.category,
          a.normalBalance,
          a.active ? 'Aktif' : 'Nonaktif',
          String(accountBalanceByCode.get(a.code) ?? 0),
          a.description ?? '',
        ]),
      ]);
      return;
    }
    if (tab === 'buku_besar' && generalLedger && selectedLedgerAccount) {
      downloadCSV(`buku-besar-${selectedLedgerAccount.code}-${label}.csv`, [
        ['Tanggal', 'No Jurnal', 'Sumber', 'Referensi', 'Uraian', 'Debit', 'Kredit', 'Saldo'],
        ['', 'SALDO AWAL', '', '', '', '', '', String(generalLedger.openingBalance)],
        ...generalLedger.lines.map((l) => [
          l.date,
          l.entryNumber,
          l.source,
          l.reference ?? '',
          l.memo ? `${l.description} (${l.memo})` : l.description,
          String(l.debit),
          String(l.credit),
          String(l.balance),
        ]),
      ]);
      return;
    }
    if (tab === 'neraca_saldo') {
      downloadCSV(`neraca-saldo-${label}.csv`, [
        ['Kode', 'Nama Akun', 'Kategori', 'Saldo Awal', 'Mutasi Debit', 'Mutasi Kredit', 'Saldo Akhir Debit', 'Saldo Akhir Kredit'],
        ...trialBalance.rows.map((r) => [
          r.account.code,
          r.account.name,
          r.account.category,
          String(r.openingBalance),
          String(r.periodDebit),
          String(r.periodCredit),
          String(r.endingDebit),
          String(r.endingCredit),
        ]),
      ]);
      return;
    }
    if (tab === 'laporan') {
      downloadCSV(`laporan-keuangan-${label}.csv`, [
        ['Laporan', 'Kode', 'Akun', 'Jumlah'],
        ...incomeStatement.revenues.map((r) => ['Laba Rugi - Pendapatan', r.account.code, r.account.name, String(r.amount)]),
        ['Laba Rugi - Pendapatan', '', 'Total Pendapatan', String(incomeStatement.totalRevenue)],
        ...incomeStatement.expenses.map((e) => ['Laba Rugi - Beban', e.account.code, e.account.name, String(e.amount)]),
        ['Laba Rugi - Beban', '', 'Total Beban', String(incomeStatement.totalExpense)],
        ['Laba Rugi', '', 'Laba / (Rugi) Bersih', String(incomeStatement.netIncome)],
        ...balanceSheet.assets.map((a) => ['Neraca - Aset', a.account.code, a.account.name, String(a.amount)]),
        ['Neraca - Aset', '', 'Total Aset', String(balanceSheet.totalAssets)],
        ...balanceSheet.liabilities.map((l) => ['Neraca - Liabilitas', l.account.code, l.account.name, String(l.amount)]),
        ['Neraca - Liabilitas', '', 'Total Liabilitas', String(balanceSheet.totalLiabilities)],
        ...balanceSheet.equities.map((eq) => ['Neraca - Ekuitas', eq.account.code, eq.account.name, String(eq.amount)]),
        ['Neraca - Ekuitas', '', 'Laba / (Rugi) Berjalan', String(balanceSheet.currentEarnings)],
        ['Neraca - Ekuitas', '', 'Total Liabilitas & Ekuitas', String(balanceSheet.totalLiabilitiesAndEquity)],
      ]);
    }
  };

  const trialBalanced =
    Math.abs(trialBalance.totalEndingDebit - trialBalance.totalEndingCredit) < 1;

  const tabs: Array<{ id: AccountingTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'jurnal', label: 'Jurnal Umum', icon: BookOpen },
    { id: 'coa', label: 'Daftar Akun (COA)', icon: Layers },
    { id: 'buku_besar', label: 'Buku Besar', icon: FileSpreadsheet },
    { id: 'neraca_saldo', label: 'Neraca Saldo', icon: Scale },
    { id: 'laporan', label: 'Laba Rugi & Neraca', icon: TrendingUp },
    { id: 'rekonsiliasi', label: 'Rekonsiliasi Bank', icon: GitCompareArrows },
    { id: 'anggaran', label: 'Anggaran', icon: PieChart },
    { id: 'pajak', label: 'Pajak (PPN/PPh)', icon: Landmark },
    { id: 'tutup_buku', label: 'Tutup Buku', icon: Lock },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Aset
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#163A6C]">
            {formatRupiah(balanceSheet.totalAssets)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            s.d. {range.endDate ? formatDisplayDateID(range.endDate) : 'semua tanggal'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Liabilitas &amp; Ekuitas
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-slate-900">
            {formatRupiah(balanceSheet.totalLiabilitiesAndEquity)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Liab {formatRupiah(balanceSheet.totalLiabilities)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Laba / (Rugi) Periode
          </p>
          <p
            className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${
              incomeStatement.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(incomeStatement.netIncome)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Pendapatan {formatRupiah(incomeStatement.totalRevenue)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Status Neraca
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            {balanceSheet.isBalanced ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span className="text-base font-extrabold text-emerald-700">Seimbang</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-rose-600" />
                <span className="text-base font-extrabold text-rose-700">Tidak Seimbang</span>
              </>
            )}
          </div>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {entries.filter((e) => e.status === 'Posted').length} jurnal posted ·{' '}
            {entries.filter((e) => e.status === 'Draft').length} draft
          </p>
        </div>
      </div>

      {/* Closed Period Lock Banner */}
      {activeClosedInfo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 no-print">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Periode <strong>{activeClosedInfo.monthKey}</strong> telah{' '}
              <strong>Ditutup &amp; Dikunci</strong> oleh {activeClosedInfo.closedBy} (
              {formatDisplayDateID(activeClosedInfo.closedAt.slice(0, 10))}). Penambahan, perubahan,
              penghapusan, dan sinkron jurnal ke periode ini dinonaktifkan.
            </span>
          </div>
          {canApprove && (
            <button
              type="button"
              onClick={() => setConfirmReopenMonth(activeClosedInfo.monthKey)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <LockOpen className="h-3.5 w-3.5" />
              Buka Kembali
            </button>
          )}
        </div>
      )}

      {/* Sync Banner */}
      {syncNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{syncNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Toolbar & Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Semua Periode
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <button
                type="button"
                onClick={handleRunAutoSync}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#163A6C]/30 bg-[#163A6C]/5 px-3 text-xs font-bold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
                title="Tarik otomatis transaksi Kas, Invoice, Reimbursement, Payroll, Penyusutan Aset, PO, dan HPP Stok"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sinkron Otomatis
                {pendingSyncPreview.entries.length > 0 && (
                  <span className="rounded bg-[#163A6C] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {pendingSyncPreview.entries.length}
                  </span>
                )}
              </button>
            )}
            {canExport && !['rekonsiliasi', 'anggaran', 'pajak', 'tutup_buku'].includes(tab) && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            )}
            {tab === 'laporan' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </button>
            )}
            {canCreate && tab === 'coa' ? (
              <button
                type="button"
                onClick={openNewAccount}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Akun
              </button>
            ) : (
              canCreate && !['tutup_buku', 'rekonsiliasi', 'anggaran', 'pajak'].includes(tab) && (
                <button
                  type="button"
                  onClick={openNewJournal}
                  disabled={Boolean(activeClosedInfo)}
                  title={
                    activeClosedInfo
                      ? `Periode ${activeClosedInfo.monthKey} sudah dikunci`
                      : 'Tambah jurnal manual'
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Jurnal Manual
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex overflow-x-auto px-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#163A6C] text-[#163A6C]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: JURNAL UMUM */}
      {tab === 'jurnal' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor jurnal, deskripsi, akun, atau referensi..."
                className="h-8 w-full rounded-lg border border-slate-300 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as JournalSource | 'all')}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              {SOURCE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? 'Semua Sumber' : s}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as JournalStatus | 'all')}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="Posted">Posted</option>
              <option value="Draft">Draft</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-8 px-3 py-2.5" />
                    <th className="px-3 py-2.5">No. Jurnal</th>
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">Uraian &amp; Referensi</th>
                    <th className="px-3 py-2.5">Sumber</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Debit</th>
                    <th className="px-3 py-2.5 text-right">Kredit</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredJournals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada jurnal pada periode ini. Klik{' '}
                        <strong className="text-slate-700">Sinkron Otomatis</strong> untuk menarik
                        data dari Kas, Invoice, Reimbursement, Payroll, Penyusutan Aset, PO &amp; HPP
                        Stok, atau tambah <strong className="text-slate-700">Jurnal Manual</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredJournals.map((entry) => {
                      const totals = getJournalTotals(entry.lines);
                      const isExpanded = expandedId === entry.id;
                      return (
                        <React.Fragment key={entry.id}>
                          <tr className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                                className="rounded p-0.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
                                aria-label="Detail baris jurnal"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-[#163A6C]">
                              {entry.entryNumber}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 tabular-nums">
                              {formatDisplayDateID(entry.date)}
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-slate-900">{entry.description}</p>
                              {entry.reference && (
                                <p className="font-mono text-[10px] text-slate-500">
                                  Ref: {entry.reference}
                                </p>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                {entry.source}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                                  entry.status === 'Posted'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-700'
                                }`}
                              >
                                {entry.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">
                              {formatRupiah(totals.totalDebit)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">
                              {formatRupiah(totals.totalCredit)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right">
                              {isPeriodLocked(closedPeriods, entry.date) ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                                  title={`Periode ${entry.date.slice(0, 7)} terkunci`}
                                >
                                  <Lock className="h-3 w-3" />
                                  Terkunci
                                </span>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {canEdit && entry.source === 'Manual' && (
                                    <button
                                      type="button"
                                      onClick={() => openEditJournal(entry)}
                                      title="Ubah jurnal"
                                      className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-[#163A6C] cursor-pointer"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {canEdit && entry.status === 'Draft' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateJournal({
                                          ...entry,
                                          status: 'Posted',
                                          updatedAt: new Date().toISOString(),
                                        })
                                      }
                                      title="Post jurnal"
                                      className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                    >
                                      Post
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteJrnId(entry.id)}
                                      title="Hapus jurnal"
                                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan={9} className="px-8 py-3">
                                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                  <table className="w-full text-xs">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                                      <tr>
                                        <th className="px-3 py-1.5 text-left">Kode</th>
                                        <th className="px-3 py-1.5 text-left">Nama Akun</th>
                                        <th className="px-3 py-1.5 text-left">Memo</th>
                                        <th className="px-3 py-1.5 text-right">Debit</th>
                                        <th className="px-3 py-1.5 text-right">Kredit</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {entry.lines.map((l) => (
                                        <tr key={l.id}>
                                          <td className="px-3 py-1.5 font-mono font-semibold text-slate-600">
                                            {l.accountCode}
                                          </td>
                                          <td
                                            className={`px-3 py-1.5 font-medium text-slate-900 ${
                                              l.credit > 0 && l.debit === 0 ? 'pl-8' : ''
                                            }`}
                                          >
                                            {l.accountName}
                                          </td>
                                          <td className="px-3 py-1.5 text-slate-500">
                                            {l.memo || '-'}
                                          </td>
                                          <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-800">
                                            {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                                          </td>
                                          <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-800">
                                            {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DAFTAR AKUN (COA) */}
      {tab === 'coa' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={coaSearch}
                onChange={(e) => setCoaSearch(e.target.value)}
                placeholder="Cari kode, nama akun, atau kategori..."
                className="h-8 w-full rounded-lg border border-slate-300 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {ACCOUNT_CATEGORIES.map((category) => {
              const items = filteredAccounts.filter((a) => a.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-bold ${CATEGORY_BADGE[category]}`}
                    >
                      {category}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {items.length} akun
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-2">Kode</th>
                          <th className="px-4 py-2">Nama Akun</th>
                          <th className="px-4 py-2">Saldo Normal</th>
                          <th className="px-4 py-2">Keterangan</th>
                          <th className="px-4 py-2 text-right">Saldo Akhir</th>
                          <th className="px-4 py-2 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((acc) => {
                          const bal = accountBalanceByCode.get(acc.code) ?? 0;
                          return (
                            <tr key={acc.id} className="hover:bg-slate-50/70">
                              <td className="whitespace-nowrap px-4 py-2 font-mono font-bold text-[#163A6C]">
                                {acc.code}
                              </td>
                              <td className="px-4 py-2 font-semibold text-slate-900">
                                {acc.name}
                                {acc.isSystem && (
                                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                                    Sistem
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-slate-600">
                                {acc.normalBalance}
                              </td>
                              <td className="px-4 py-2 text-slate-500">
                                {acc.description || '-'}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-semibold tabular-nums text-slate-800">
                                {formatRupiah(bal)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedLedgerCode(acc.code);
                                      setTab('buku_besar');
                                    }}
                                    title="Lihat buku besar"
                                    className="rounded px-2 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
                                  >
                                    Mutasi
                                  </button>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => openEditAccount(acc)}
                                      title="Ubah akun"
                                      className="rounded p-1 text-slate-500 hover:bg-slate-200 cursor-pointer"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {canDelete && !acc.isSystem && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteAccount(acc.id)}
                                      title="Hapus akun kustom"
                                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: BUKU BESAR */}
      {tab === 'buku_besar' && selectedLedgerAccount && generalLedger && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Pilih Akun:</label>
              <select
                value={selectedLedgerAccount.code}
                onChange={(e) => setSelectedLedgerCode(e.target.value)}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 focus:border-[#163A6C] focus:outline-none"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.code}>
                    {a.code} — {a.name} ({a.category})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span>
                Saldo Normal:{' '}
                <strong className="text-slate-900">{selectedLedgerAccount.normalBalance}</strong>
              </span>
              <span>
                Saldo Akhir:{' '}
                <strong className="font-mono tabular-nums text-[#163A6C]">
                  {formatRupiah(generalLedger.closingBalance)}
                </strong>
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Tanggal</th>
                    <th className="px-4 py-2.5">No. Jurnal</th>
                    <th className="px-4 py-2.5">Sumber</th>
                    <th className="px-4 py-2.5">Uraian</th>
                    <th className="px-4 py-2.5 text-right">Debit</th>
                    <th className="px-4 py-2.5 text-right">Kredit</th>
                    <th className="px-4 py-2.5 text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/70 font-semibold text-slate-700">
                    <td colSpan={6} className="px-4 py-2">
                      Saldo Awal Periode
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">
                      {formatRupiah(generalLedger.openingBalance)}
                    </td>
                  </tr>
                  {generalLedger.lines.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Tidak ada mutasi jurnal posted untuk akun ini pada periode terpilih.
                      </td>
                    </tr>
                  ) : (
                    generalLedger.lines.map((l, idx) => (
                      <tr key={`${l.entryId}-${idx}`} className="hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-2 text-slate-600 tabular-nums">
                          {formatDisplayDateID(l.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono font-semibold text-[#163A6C]">
                          {l.entryNumber}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-slate-600">{l.source}</td>
                        <td className="px-4 py-2 text-slate-800">
                          {l.description}
                          {l.memo && <span className="ml-1 text-slate-500">({l.memo})</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                          {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                          {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatRupiah(l.balance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                  <tr>
                    <td colSpan={4} className="px-4 py-2.5">
                      Total Mutasi &amp; Saldo Akhir
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(generalLedger.totalDebit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(generalLedger.totalCredit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#163A6C]">
                      {formatRupiah(generalLedger.closingBalance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: NERACA SALDO */}
      {tab === 'neraca_saldo' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Neraca Saldo (Trial Balance)</h3>
              <p className="text-[11px] text-slate-500">
                Periode: {monthFilter || 'Semua Periode'} · Hanya menghitung jurnal berstatus Posted
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-bold ${
                trialBalanced
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {trialBalanced ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {trialBalanced ? 'Debit & Kredit Seimbang' : 'Ada Selisih'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Kode</th>
                  <th className="px-4 py-2.5">Nama Akun</th>
                  <th className="px-4 py-2.5">Kategori</th>
                  <th className="px-4 py-2.5 text-right">Mutasi Debit</th>
                  <th className="px-4 py-2.5 text-right">Mutasi Kredit</th>
                  <th className="px-4 py-2.5 text-right">Saldo Akhir Debit</th>
                  <th className="px-4 py-2.5 text-right">Saldo Akhir Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialBalance.rows.map((r) => {
                  const hasActivity =
                    r.periodDebit > 0 ||
                    r.periodCredit > 0 ||
                    r.endingDebit > 0 ||
                    r.endingCredit > 0;
                  return (
                    <tr
                      key={r.account.id}
                      className={hasActivity ? 'hover:bg-slate-50/70' : 'text-slate-400'}
                    >
                      <td className="px-4 py-2 font-mono font-semibold">{r.account.code}</td>
                      <td className="px-4 py-2 font-medium">{r.account.name}</td>
                      <td className="px-4 py-2">{r.account.category}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {r.periodDebit > 0 ? formatRupiah(r.periodDebit) : '-'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {r.periodCredit > 0 ? formatRupiah(r.periodCredit) : '-'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">
                        {r.endingDebit > 0 ? formatRupiah(r.endingDebit) : '-'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">
                        {r.endingCredit > 0 ? formatRupiah(r.endingCredit) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-extrabold text-slate-900">
                <tr>
                  <td colSpan={3} className="px-4 py-2.5">
                    TOTAL
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(trialBalance.totalPeriodDebit)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(trialBalance.totalPeriodCredit)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#163A6C]">
                    {formatRupiah(trialBalance.totalEndingDebit)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#163A6C]">
                    {formatRupiah(trialBalance.totalEndingCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: LAPORAN LABA RUGI & NERACA */}
      {tab === 'laporan' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Laba Rugi */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Laporan Laba Rugi</h3>
              <p className="text-[11px] text-white/80">
                {state.company.name} · Periode {monthFilter || 'Semua Periode'}
              </p>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                  Pendapatan
                </h4>
                <div className="divide-y divide-slate-100 border-y border-slate-200">
                  {incomeStatement.revenues.length === 0 ? (
                    <p className="py-2.5 text-slate-400">Belum ada pendapatan tercatat.</p>
                  ) : (
                    incomeStatement.revenues.map((r) => (
                      <div key={r.account.id} className="flex items-center justify-between py-2">
                        <span>
                          <span className="mr-2 font-mono text-slate-500">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatRupiah(r.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 font-bold text-slate-900">
                  <span>Total Pendapatan</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    {formatRupiah(incomeStatement.totalRevenue)}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-rose-700">
                  Beban Operasional &amp; HPP
                </h4>
                <div className="divide-y divide-slate-100 border-y border-slate-200">
                  {incomeStatement.expenses.length === 0 ? (
                    <p className="py-2.5 text-slate-400">Belum ada beban tercatat.</p>
                  ) : (
                    incomeStatement.expenses.map((e) => (
                      <div key={e.account.id} className="flex items-center justify-between py-2">
                        <span>
                          <span className="mr-2 font-mono text-slate-500">{e.account.code}</span>
                          {e.account.name}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatRupiah(e.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 font-bold text-slate-900">
                  <span>Total Beban</span>
                  <span className="font-mono tabular-nums text-rose-700">
                    {formatRupiah(incomeStatement.totalExpense)}
                  </span>
                </div>
              </div>

              <div
                className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm font-extrabold ${
                  incomeStatement.netIncome >= 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <span>{incomeStatement.netIncome >= 0 ? 'Laba Bersih' : 'Rugi Bersih'}</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(incomeStatement.netIncome)}
                </span>
              </div>
            </div>
          </div>

          {/* Neraca */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Neraca (Balance Sheet)</h3>
                <p className="text-[11px] text-white/80">
                  Per {range.endDate ? formatDisplayDateID(range.endDate) : 'Hari Ini'}
                </p>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  balanceSheet.isBalanced
                    ? 'bg-emerald-500/20 text-emerald-100'
                    : 'bg-rose-500/30 text-rose-100'
                }`}
              >
                {balanceSheet.isBalanced ? 'Seimbang' : 'Selisih'}
              </span>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-sky-700">
                  Aset
                </h4>
                <div className="divide-y divide-slate-100 border-y border-slate-200">
                  {balanceSheet.assets.length === 0 ? (
                    <p className="py-2.5 text-slate-400">Belum ada saldo aset tercatat.</p>
                  ) : (
                    balanceSheet.assets.map((a) => (
                      <div key={a.account.id} className="flex items-center justify-between py-2">
                        <span>
                          <span className="mr-2 font-mono text-slate-500">{a.account.code}</span>
                          {a.account.name}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            a.amount < 0 ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {formatRupiah(a.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 font-bold text-[#163A6C]">
                  <span>Total Aset</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(balanceSheet.totalAssets)}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                  Liabilitas
                </h4>
                <div className="divide-y divide-slate-100 border-y border-slate-200">
                  {balanceSheet.liabilities.length === 0 ? (
                    <p className="py-2.5 text-slate-400">Tidak ada liabilitas tercatat.</p>
                  ) : (
                    balanceSheet.liabilities.map((l) => (
                      <div key={l.account.id} className="flex items-center justify-between py-2">
                        <span>
                          <span className="mr-2 font-mono text-slate-500">{l.account.code}</span>
                          {l.account.name}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatRupiah(l.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 font-bold text-slate-900">
                  <span>Total Liabilitas</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(balanceSheet.totalLiabilities)}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-violet-700">
                  Ekuitas
                </h4>
                <div className="divide-y divide-slate-100 border-y border-slate-200">
                  {balanceSheet.equities.map((eq) => (
                    <div key={eq.account.id} className="flex items-center justify-between py-2">
                      <span>
                        <span className="mr-2 font-mono text-slate-500">{eq.account.code}</span>
                        {eq.account.name}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatRupiah(eq.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-2 font-medium text-slate-700">
                    <span>Laba / (Rugi) Periode Berjalan</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        balanceSheet.currentEarnings >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatRupiah(balanceSheet.currentEarnings)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 font-bold text-slate-900">
                  <span>Total Ekuitas</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(balanceSheet.totalEquity)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-extrabold text-slate-900">
                <span>Total Liabilitas &amp; Ekuitas</span>
                <span className="font-mono tabular-nums text-[#163A6C]">
                  {formatRupiah(balanceSheet.totalLiabilitiesAndEquity)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: TUTUP BUKU & KUNCI PERIODE */}
      {tab === 'tutup_buku' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#163A6C]" />
              <h3 className="text-sm font-bold text-slate-900">Tutup Buku &amp; Kunci Periode</h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Menutup buku akan membuat jurnal penutup otomatis untuk memindahkan saldo{' '}
              <strong>Pendapatan (4xxx)</strong> dan <strong>Beban (5xxx)</strong> bulan tersebut ke{' '}
              <strong>Laba Ditahan (3201)</strong>, sekaligus mengunci periode dari perubahan.
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Pilih Periode Bulan</span>
                <input
                  type="month"
                  value={closeMonth}
                  onChange={(e) => setCloseMonth(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Total Pendapatan ({closeMonth})</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-700">
                    {formatRupiah(closePeriodPreview.totalRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Total Beban ({closeMonth})</span>
                  <span className="font-mono font-bold tabular-nums text-rose-700">
                    {formatRupiah(closePeriodPreview.totalExpense)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 font-extrabold">
                  <span className="text-slate-800">Laba / (Rugi) ke Laba Ditahan</span>
                  <span
                    className={`font-mono tabular-nums ${
                      closePeriodPreview.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatRupiah(closePeriodPreview.netIncome)}
                  </span>
                </div>
              </div>

              {closePeriodPreview.draftCount > 0 && !closePeriodPreview.isClosed && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Ada <strong>{closePeriodPreview.draftCount} jurnal Draft</strong> pada{' '}
                    {closeMonth}. Jurnal Draft tidak ikut dihitung ke jurnal penutup—sebaiknya Post
                    atau hapus terlebih dahulu.
                  </span>
                </div>
              )}

              {closePeriodPreview.isClosed ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800">
                  <p className="font-bold">Periode {closeMonth} sudah ditutup &amp; dikunci.</p>
                  <p className="mt-0.5">
                    Oleh {closePeriodPreview.closedInfo?.closedBy} · Ref:{' '}
                    <span className="font-mono">
                      {closePeriodPreview.closedInfo?.closingEntryNumber || '—'}
                    </span>
                  </p>
                  {canApprove && (
                    <button
                      type="button"
                      onClick={() => setConfirmReopenMonth(closeMonth)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50 cursor-pointer"
                    >
                      <LockOpen className="h-3.5 w-3.5" />
                      Buka Kembali Periode
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Catatan Penutupan (opsional)
                    </span>
                    <input
                      type="text"
                      value={closeNote}
                      onChange={(e) => setCloseNote(e.target.value)}
                      placeholder="Mis. Sudah rekonsiliasi bank & pajak"
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                    />
                  </label>
                  {canApprove ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClosePeriod(closeMonth, closeNote, actorName);
                        setCloseNote('');
                      }}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Tutup Buku &amp; Kunci Periode {closeMonth}
                    </button>
                  ) : (
                    <p className="text-[11px] font-medium text-slate-500">
                      Hanya peran dengan izin <strong>Setujui</strong> pada modul Akuntansi (Admin
                      atau Finance) yang dapat menutup atau membuka periode.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">Riwayat Periode Terkunci</h3>
              <p className="text-[11px] text-slate-500">
                Daftar bulan yang sudah ditutup buku beserta jurnal penutupnya.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Periode</th>
                    <th className="px-4 py-2.5">Ditutup Oleh</th>
                    <th className="px-4 py-2.5">No. Jurnal Penutup</th>
                    <th className="px-4 py-2.5 text-right">Laba / (Rugi)</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {closedPeriodList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada periode yang ditutup.
                      </td>
                    </tr>
                  ) : (
                    closedPeriodList.map((cp) => (
                      <tr key={cp.monthKey} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono font-bold text-[#163A6C]">
                          {cp.monthKey}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-800">{cp.closedBy}</p>
                          <p className="text-[10px] text-slate-500">
                            {formatDisplayDateID(cp.closedAt.slice(0, 10))}
                          </p>
                          {cp.note && (
                            <p className="mt-0.5 text-[10px] text-slate-600">{cp.note}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-700">
                          {cp.closingEntryNumber || '—'}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                            cp.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(cp.netIncome)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          {canApprove ? (
                            <button
                              type="button"
                              onClick={() => setConfirmReopenMonth(cp.monthKey)}
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                            >
                              <LockOpen className="h-3 w-3" />
                              Buka Kembali
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">Terkunci</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REKONSILIASI BANK */}
      {tab === 'rekonsiliasi' && (
        <BankReconTab
          accounts={accounts}
          entries={entries}
          statements={state.accountingBankStatements ?? []}
          closedPeriods={closedPeriods}
          monthFilter={monthFilter}
          actorName={actorName}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          canExport={canExport}
          onImportStatements={onImportBankStatements}
          onReplaceStatements={onReplaceBankStatements}
          onDeleteStatement={onDeleteBankStatement}
          onAddJournal={onAddJournal}
        />
      )}

      {/* TAB: ANGGARAN VS REALISASI */}
      {tab === 'anggaran' && (
        <BudgetTab
          accounts={accounts}
          entries={entries}
          budgets={state.accountingBudgets}
          defaultMonth={monthFilter || today.slice(0, 7)}
          canEdit={canEdit}
          canExport={canExport}
          onSaveMonthBudget={onSaveMonthBudget}
        />
      )}

      {/* TAB: REKAP PAJAK (PPN & PPh 21) */}
      {tab === 'pajak' && (
        <TaxSummaryTab
          state={state}
          accounts={accounts}
          entries={entries}
          closedPeriods={closedPeriods}
          monthFilter={monthFilter}
          actorName={actorName}
          canCreate={canCreate}
          canExport={canExport}
          onAddJournal={onAddJournal}
        />
      )}

      {/* MODAL: KONFIRMASI BUKA KEMBALI PERIODE */}
      {confirmReopenMonth && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setConfirmReopenMonth(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-slate-900">
              Buka Kembali Periode {confirmReopenMonth}?
            </h3>
            <p className="mt-1.5 text-xs text-slate-600">
              Jurnal penutup otomatis untuk periode <strong>{confirmReopenMonth}</strong> akan
              dihapus, saldo Laba Ditahan disesuaikan kembali, dan transaksi pada bulan ini bisa
              diedit atau disinkronkan lagi.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReopenMonth(null)}
                className="h-8 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onReopenPeriod(confirmReopenMonth);
                  setConfirmReopenMonth(null);
                }}
                className="h-8 rounded-lg bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                Ya, Buka Kembali
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH / UBAH JURNAL MANUAL */}
      {jrnModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setJrnModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editingJournal ? `Ubah Jurnal ${editingJournal.entryNumber}` : 'Tambah Jurnal Manual'}
              </h3>
              <button
                type="button"
                onClick={() => setJrnModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveJournal} className="min-h-0 flex-1 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
                  <input
                    type="date"
                    value={jrnDate}
                    onChange={(e) => setJrnDate(e.target.value)}
                    required
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Referensi (opsional)</span>
                  <input
                    type="text"
                    value={jrnRef}
                    onChange={(e) => setJrnRef(e.target.value)}
                    placeholder="Mis. BKK-001"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Status</span>
                  <select
                    value={jrnStatus}
                    onChange={(e) => setJrnStatus(e.target.value as JournalStatus)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="Posted">Posted (Langsung masuk laporan)</option>
                    <option value="Draft">Draft (Belum masuk laporan)</option>
                  </select>
                </label>
              </div>

              <label className="mt-3 block">
                <span className="mb-1 block font-semibold text-slate-700">Uraian Transaksi</span>
                <input
                  type="text"
                  value={jrnDesc}
                  onChange={(e) => setJrnDesc(e.target.value)}
                  placeholder="Mis. Setoran modal awal atau pembayaran sewa POP..."
                  required
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Baris Akun (Debit &amp; Kredit)</span>
                  <button
                    type="button"
                    onClick={() => setJrnLines((prev) => [...prev, makeDraftLine('1102')])}
                    className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Tambah Baris
                  </button>
                </div>
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  {jrnLines.map((line, idx) => (
                    <div
                      key={line.id}
                      className="grid grid-cols-12 items-center gap-2 rounded-md bg-white p-2 border border-slate-200"
                    >
                      <select
                        value={line.accountCode}
                        onChange={(e) =>
                          setJrnLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, accountCode: e.target.value } : x,
                            ),
                          )
                        }
                        className="col-span-12 h-8 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold sm:col-span-5"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.code}>
                            {a.code} — {a.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={line.debit}
                        onChange={(e) =>
                          setJrnLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, debit: e.target.value, credit: e.target.value ? '' : x.credit } : x,
                            ),
                          )
                        }
                        placeholder="Debit"
                        className="col-span-5 h-8 rounded border border-slate-300 px-2 text-right font-mono text-[11px] tabular-nums sm:col-span-3"
                      />
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={line.credit}
                        onChange={(e) =>
                          setJrnLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, credit: e.target.value, debit: e.target.value ? '' : x.debit } : x,
                            ),
                          )
                        }
                        placeholder="Kredit"
                        className="col-span-5 h-8 rounded border border-slate-300 px-2 text-right font-mono text-[11px] tabular-nums sm:col-span-3"
                      />
                      <button
                        type="button"
                        disabled={jrnLines.length <= 2}
                        onClick={() =>
                          setJrnLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-2 flex h-8 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 sm:col-span-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="text"
                        value={line.memo}
                        onChange={(e) =>
                          setJrnLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, memo: e.target.value } : x)),
                          )
                        }
                        placeholder="Memo baris (opsional)"
                        className="col-span-12 h-7 rounded border border-slate-200 px-2 text-[11px] text-slate-600"
                      />
                    </div>
                  ))}
                </div>

                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 font-bold ${
                    draftTotals.isBalanced
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <span>
                    {draftTotals.isBalanced
                      ? 'Seimbang — Siap disimpan'
                      : `Selisih: ${formatRupiah(Math.abs(draftTotals.diff))}`}
                  </span>
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span>Dr: {formatRupiah(draftTotals.totalDebit)}</span>
                    <span>Cr: {formatRupiah(draftTotals.totalCredit)}</span>
                  </div>
                </div>
              </div>

              {jrnErr && (
                <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                  {jrnErr}
                </p>
              )}

              <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setJrnModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Jurnal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH / UBAH AKUN COA */}
      {accModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setAccModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editingAccount ? `Ubah Akun ${editingAccount.code}` : 'Tambah Akun Baru (COA)'}
              </h3>
              <button
                type="button"
                onClick={() => setAccModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Kode Akun</span>
                  <input
                    type="text"
                    value={accCode}
                    disabled={Boolean(editingAccount?.isSystem)}
                    onChange={(e) => setAccCode(e.target.value)}
                    placeholder="5201"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono disabled:bg-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Kategori</span>
                  <select
                    value={accCategory}
                    disabled={Boolean(editingAccount?.isSystem)}
                    onChange={(e) => {
                      const cat = e.target.value as AccountCategory;
                      setAccCategory(cat);
                      setAccNormal(defaultNormalBalance(cat));
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 disabled:bg-slate-100"
                  >
                    {ACCOUNT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nama Akun</span>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Mis. Beban Pemasaran"
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Saldo Normal</span>
                <select
                  value={accNormal}
                  onChange={(e) => setAccNormal(e.target.value as 'Debit' | 'Kredit')}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                >
                  <option value="Debit">Debit</option>
                  <option value="Kredit">Kredit</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Keterangan</span>
                <textarea
                  rows={2}
                  value={accDesc}
                  onChange={(e) => setAccDesc(e.target.value)}
                  placeholder="Deskripsi fungsi akun..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </label>
              {accErr && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                  {accErr}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setAccModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: KONFIRMASI HAPUS JURNAL */}
      {confirmDeleteJrnId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setConfirmDeleteJrnId(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-slate-900">Hapus Jurnal?</h3>
            <p className="mt-1 text-xs text-slate-600">
              Buku besar, neraca saldo, laba rugi, dan neraca akan otomatis dihitung ulang.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteJrnId(null)}
                className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteJournal(confirmDeleteJrnId);
                  setConfirmDeleteJrnId(null);
                }}
                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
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
