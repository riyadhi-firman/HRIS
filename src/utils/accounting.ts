import type {
  AccountCategory,
  AccountingBudgets,
  AccountingPeriodClose,
  AppState,
  BankStatementLine,
  ChartOfAccount,
  JournalEntry,
  JournalLine,
  JournalSource,
} from '../types';
import { computeAssetDepreciation } from './assetAccounting';

export const ACCOUNT_CATEGORIES: AccountCategory[] = [
  'Aset',
  'Liabilitas',
  'Ekuitas',
  'Pendapatan',
  'Beban',
];

export const DEFAULT_CHART_OF_ACCOUNTS: ChartOfAccount[] = [
  // Aset (1xxx)
  { id: 'acc-1101', code: '1101', name: 'Kas Kecil / Tunai', category: 'Aset', normalBalance: 'Debit', description: 'Kas tunai operasional dan kas kecil kantor', isSystem: true, active: true },
  { id: 'acc-1102', code: '1102', name: 'Bank / Rekening Perusahaan', category: 'Aset', normalBalance: 'Debit', description: 'Saldo bank, transfer, QRIS, dan kartu perusahaan', isSystem: true, active: true },
  { id: 'acc-1103', code: '1103', name: 'Piutang Usaha', category: 'Aset', normalBalance: 'Debit', description: 'Tagihan invoice pelanggan yang belum dibayar', isSystem: true, active: true },
  { id: 'acc-1104', code: '1104', name: 'Persediaan Material & Perangkat', category: 'Aset', normalBalance: 'Debit', description: 'Stok kabel, router, ONU, ODP, dan material instalasi', isSystem: true, active: true },
  { id: 'acc-1105', code: '1105', name: 'Uang Muka / Kasbon Karyawan', category: 'Aset', normalBalance: 'Debit', description: 'Kasbon dan uang muka operasional karyawan', isSystem: true, active: true },
  { id: 'acc-1106', code: '1106', name: 'PPN Masukan', category: 'Aset', normalBalance: 'Debit', description: 'Pajak Pertambahan Nilai atas pembelian perangkat/jasa yang dapat dikreditkan', isSystem: true, active: true },
  { id: 'acc-1201', code: '1201', name: 'Peralatan & Aset Tetap', category: 'Aset', normalBalance: 'Debit', description: 'Aset tetap, alat ukur, splicer, server, dan kendaraan', isSystem: true, active: true },
  { id: 'acc-1202', code: '1202', name: 'Akumulasi Penyusutan Aset Tetap', category: 'Aset', normalBalance: 'Kredit', description: 'Akun kontra aset untuk akumulasi depresiasi garis lurus', isSystem: true, active: true },

  // Liabilitas (2xxx)
  { id: 'acc-2101', code: '2101', name: 'Utang Usaha / Supplier', category: 'Liabilitas', normalBalance: 'Kredit', description: 'Tagihan pembelian perangkat atau jasa vendor', isSystem: true, active: true },
  { id: 'acc-2102', code: '2102', name: 'PPN Keluaran', category: 'Liabilitas', normalBalance: 'Kredit', description: 'Pajak Pertambahan Nilai atas invoice penjualan', isSystem: true, active: true },
  { id: 'acc-2103', code: '2103', name: 'Utang Gaji & Payroll', category: 'Liabilitas', normalBalance: 'Kredit', description: 'Kewajiban gaji bersih karyawan yang belum dibayar', isSystem: true, active: true },
  { id: 'acc-2104', code: '2104', name: 'Utang BPJS', category: 'Liabilitas', normalBalance: 'Kredit', description: 'Iuran BPJS Kesehatan & Ketenagakerjaan terutang', isSystem: true, active: true },
  { id: 'acc-2105', code: '2105', name: 'Utang PPh 21', category: 'Liabilitas', normalBalance: 'Kredit', description: 'Potongan pajak penghasilan karyawan terutang', isSystem: true, active: true },

  // Ekuitas (3xxx)
  { id: 'acc-3101', code: '3101', name: 'Modal Disetor', category: 'Ekuitas', normalBalance: 'Kredit', description: 'Modal awal dan tambahan setoran pemilik', isSystem: true, active: true },
  { id: 'acc-3201', code: '3201', name: 'Laba Ditahan', category: 'Ekuitas', normalBalance: 'Kredit', description: 'Akumulasi laba bersih periode sebelumnya', isSystem: true, active: true },

  // Pendapatan (4xxx)
  { id: 'acc-4101', code: '4101', name: 'Pendapatan Proyek & Instalasi', category: 'Pendapatan', normalBalance: 'Kredit', description: 'Pendapatan dari invoice proyek, BoQ, dan instalasi ISP', isSystem: true, active: true },
  { id: 'acc-4102', code: '4102', name: 'Pendapatan Layanan & Lainnya', category: 'Pendapatan', normalBalance: 'Kredit', description: 'Pembayaran pelanggan tunai dan pendapatan lain-lain', isSystem: true, active: true },

  // Beban (5xxx)
  { id: 'acc-5101', code: '5101', name: 'HPP / Material & Perangkat', category: 'Beban', normalBalance: 'Debit', description: 'Pembelian supplier/PO dan harga pokok material', isSystem: true, active: true },
  { id: 'acc-5102', code: '5102', name: 'Beban Sewa Link Upstream', category: 'Beban', normalBalance: 'Debit', description: 'Biaya bandwidth, IP Transit, IIX, dan colocation', isSystem: true, active: true },
  { id: 'acc-5103', code: '5103', name: 'Beban Listrik, Air & Utilitas', category: 'Beban', normalBalance: 'Debit', description: 'Listrik kantor, POP, air, dan internet kantor', isSystem: true, active: true },
  { id: 'acc-5104', code: '5104', name: 'Beban Sewa Kantor & POP', category: 'Beban', normalBalance: 'Debit', description: 'Biaya sewa lokasi kantor, gudang, dan POP', isSystem: true, active: true },
  { id: 'acc-5105', code: '5105', name: 'Beban BBM & Operasional Armada', category: 'Beban', normalBalance: 'Debit', description: 'BBM, servis kendaraan, tol, dan parkir operasional', isSystem: true, active: true },
  { id: 'acc-5106', code: '5106', name: 'Beban Gaji & Tunjangan', category: 'Beban', normalBalance: 'Debit', description: 'Gaji pokok, lembur, piket, bonus, dan tunjangan', isSystem: true, active: true },
  { id: 'acc-5107', code: '5107', name: 'Beban BPJS Perusahaan', category: 'Beban', normalBalance: 'Debit', description: 'Bagian iuran BPJS yang ditanggung perusahaan', isSystem: true, active: true },
  { id: 'acc-5108', code: '5108', name: 'Beban Reimbursement & Lapangan', category: 'Beban', normalBalance: 'Debit', description: 'Klaim makan lembur, akomodasi, dan biaya lapangan', isSystem: true, active: true },
  { id: 'acc-5109', code: '5109', name: 'Beban Penyusutan Aset Tetap', category: 'Beban', normalBalance: 'Debit', description: 'Depresiasi periodik peralatan dan aset tetap', isSystem: true, active: true },
  { id: 'acc-5199', code: '5199', name: 'Beban Operasional Lainnya', category: 'Beban', normalBalance: 'Debit', description: 'Konsumsi, ATK, tools kecil, dan pengeluaran umum lainnya', isSystem: true, active: true },
];

export function resolveAccounts(saved?: ChartOfAccount[]): ChartOfAccount[] {
  if (!saved || saved.length === 0) {
    return DEFAULT_CHART_OF_ACCOUNTS.map((a) => ({ ...a }));
  }
  const byCode = new Map(saved.map((a) => [a.code, a]));
  const merged: ChartOfAccount[] = saved.map((a) => ({ ...a }));
  for (const def of DEFAULT_CHART_OF_ACCOUNTS) {
    if (!byCode.has(def.code)) merged.push({ ...def });
  }
  return merged.sort((a, b) => a.code.localeCompare(b.code));
}

export function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function getJournalTotals(lines: JournalLine[]): {
  totalDebit: number;
  totalCredit: number;
  diff: number;
  isBalanced: boolean;
} {
  const totalDebit = roundMoney(lines.reduce((s, l) => s + Math.max(0, Number(l.debit) || 0), 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + Math.max(0, Number(l.credit) || 0), 0));
  const diff = roundMoney(totalDebit - totalCredit);
  return {
    totalDebit,
    totalCredit,
    diff,
    isBalanced: totalDebit > 0 && Math.abs(diff) < 0.01,
  };
}

export function generateJournalNumber(entries: JournalEntry[], dateISO: string): string {
  const ym = (dateISO || '').slice(0, 7).replace('-', '') || '000000';
  const prefix = `JRN-${ym}-`;
  let maxSeq = 0;
  for (const e of entries) {
    if (e.entryNumber.startsWith(prefix)) {
      const seq = Number(e.entryNumber.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function defaultNormalBalance(category: AccountCategory): 'Debit' | 'Kredit' {
  return category === 'Aset' || category === 'Beban' ? 'Debit' : 'Kredit';
}

function makeLine(
  account: ChartOfAccount,
  debit: number,
  credit: number,
  memo?: string,
  suffix = '',
): JournalLine {
  return {
    id: `jl-${account.code}-${suffix || Math.random().toString(36).slice(2, 7)}`,
    accountId: account.id,
    accountCode: account.code,
    accountName: account.name,
    debit: roundMoney(Math.max(0, debit)),
    credit: roundMoney(Math.max(0, credit)),
    ...(memo ? { memo } : {}),
  };
}

export interface TrialBalanceRow {
  account: ChartOfAccount;
  openingBalance: number; // signed according to normalBalance
  periodDebit: number;
  periodCredit: number;
  endingDebit: number;
  endingCredit: number;
  endingSignedBalance: number; // signed according to normalBalance
}

export function computeTrialBalance(
  accounts: ChartOfAccount[],
  entries: JournalEntry[],
  range?: { startDate?: string; endDate?: string },
): {
  rows: TrialBalanceRow[];
  totalPeriodDebit: number;
  totalPeriodCredit: number;
  totalEndingDebit: number;
  totalEndingCredit: number;
} {
  const posted = entries.filter((e) => e.status === 'Posted');
  const start = range?.startDate || '';
  const end = range?.endDate || '';

  const openMap = new Map<string, { debit: number; credit: number }>();
  const periodMap = new Map<string, { debit: number; credit: number }>();

  for (const e of posted) {
    if (end && e.date > end) continue;
    const isBefore = Boolean(start && e.date < start);
    const target = isBefore ? openMap : periodMap;
    for (const l of e.lines) {
      const cur = target.get(l.accountCode) ?? { debit: 0, credit: 0 };
      cur.debit += Math.max(0, Number(l.debit) || 0);
      cur.credit += Math.max(0, Number(l.credit) || 0);
      target.set(l.accountCode, cur);
    }
  }

  let totalPeriodDebit = 0;
  let totalPeriodCredit = 0;
  let totalEndingDebit = 0;
  let totalEndingCredit = 0;

  const rows: TrialBalanceRow[] = accounts
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((account) => {
      const op = openMap.get(account.code) ?? { debit: 0, credit: 0 };
      const pr = periodMap.get(account.code) ?? { debit: 0, credit: 0 };
      const openingBalance =
        account.normalBalance === 'Debit'
          ? roundMoney(op.debit - op.credit)
          : roundMoney(op.credit - op.debit);

      const totDr = op.debit + pr.debit;
      const totCr = op.credit + pr.credit;
      const netDr = roundMoney(totDr - totCr);

      const endingDebit = netDr > 0 ? netDr : 0;
      const endingCredit = netDr < 0 ? Math.abs(netDr) : 0;
      const endingSignedBalance =
        account.normalBalance === 'Debit' ? netDr : roundMoney(totCr - totDr);

      totalPeriodDebit += pr.debit;
      totalPeriodCredit += pr.credit;
      totalEndingDebit += endingDebit;
      totalEndingCredit += endingCredit;

      return {
        account,
        openingBalance,
        periodDebit: roundMoney(pr.debit),
        periodCredit: roundMoney(pr.credit),
        endingDebit,
        endingCredit,
        endingSignedBalance,
      };
    });

  return {
    rows,
    totalPeriodDebit: roundMoney(totalPeriodDebit),
    totalPeriodCredit: roundMoney(totalPeriodCredit),
    totalEndingDebit: roundMoney(totalEndingDebit),
    totalEndingCredit: roundMoney(totalEndingCredit),
  };
}

export interface GeneralLedgerLine {
  entryId: string;
  entryNumber: string;
  date: string;
  source: JournalSource;
  description: string;
  reference?: string;
  memo?: string;
  debit: number;
  credit: number;
  balance: number;
}

export function computeGeneralLedger(
  account: ChartOfAccount,
  entries: JournalEntry[],
  range?: { startDate?: string; endDate?: string },
): {
  openingBalance: number;
  lines: GeneralLedgerLine[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
} {
  const start = range?.startDate || '';
  const end = range?.endDate || '';
  const posted = entries
    .filter((e) => e.status === 'Posted')
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.entryNumber.localeCompare(b.entryNumber));

  let openingBalance = 0;
  let running = 0;
  const lines: GeneralLedgerLine[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const e of posted) {
    if (end && e.date > end) continue;
    for (const l of e.lines) {
      if (l.accountCode !== account.code) continue;
      const dr = Math.max(0, Number(l.debit) || 0);
      const cr = Math.max(0, Number(l.credit) || 0);
      const delta = account.normalBalance === 'Debit' ? dr - cr : cr - dr;
      if (start && e.date < start) {
        openingBalance = roundMoney(openingBalance + delta);
        running = openingBalance;
      } else {
        running = roundMoney(running + delta);
        totalDebit = roundMoney(totalDebit + dr);
        totalCredit = roundMoney(totalCredit + cr);
        lines.push({
          entryId: e.id,
          entryNumber: e.entryNumber,
          date: e.date,
          source: e.source,
          description: e.description,
          reference: e.reference,
          memo: l.memo,
          debit: roundMoney(dr),
          credit: roundMoney(cr),
          balance: running,
        });
      }
    }
  }

  return {
    openingBalance,
    lines,
    totalDebit,
    totalCredit,
    closingBalance: running,
  };
}

export interface StatementLine {
  account: ChartOfAccount;
  amount: number;
}

export function computeIncomeStatement(
  accounts: ChartOfAccount[],
  entries: JournalEntry[],
  range?: { startDate?: string; endDate?: string },
): {
  revenues: StatementLine[];
  expenses: StatementLine[];
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
} {
  const start = range?.startDate || '';
  const end = range?.endDate || '';
  const posted = entries.filter((e) => {
    if (e.status !== 'Posted') return false;
    if (e.source === 'Tutup Buku') return false;
    if (start && e.date < start) return false;
    if (end && e.date > end) return false;
    return true;
  });

  const sumByCode = new Map<string, { debit: number; credit: number }>();
  for (const e of posted) {
    for (const l of e.lines) {
      const cur = sumByCode.get(l.accountCode) ?? { debit: 0, credit: 0 };
      cur.debit += Math.max(0, Number(l.debit) || 0);
      cur.credit += Math.max(0, Number(l.credit) || 0);
      sumByCode.set(l.accountCode, cur);
    }
  }

  const revenues: StatementLine[] = [];
  const expenses: StatementLine[] = [];

  for (const account of accounts.slice().sort((a, b) => a.code.localeCompare(b.code))) {
    const s = sumByCode.get(account.code);
    if (!s) continue;
    if (account.category === 'Pendapatan') {
      const amount =
        account.normalBalance === 'Kredit'
          ? roundMoney(s.credit - s.debit)
          : roundMoney(s.debit - s.credit);
      if (Math.abs(amount) >= 0.01) revenues.push({ account, amount });
    } else if (account.category === 'Beban') {
      const amount =
        account.normalBalance === 'Debit'
          ? roundMoney(s.debit - s.credit)
          : roundMoney(s.credit - s.debit);
      if (Math.abs(amount) >= 0.01) expenses.push({ account, amount });
    }
  }

  const totalRevenue = roundMoney(revenues.reduce((s, r) => s + r.amount, 0));
  const totalExpense = roundMoney(expenses.reduce((s, e) => s + e.amount, 0));
  return {
    revenues,
    expenses,
    totalRevenue,
    totalExpense,
    netIncome: roundMoney(totalRevenue - totalExpense),
  };
}

export function computeBalanceSheet(
  accounts: ChartOfAccount[],
  entries: JournalEntry[],
  asOfDate?: string,
): {
  assets: StatementLine[];
  liabilities: StatementLine[];
  equities: StatementLine[];
  currentEarnings: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
} {
  const tb = computeTrialBalance(accounts, entries, { endDate: asOfDate });

  // Unclosed current earnings: sum all posted 4xxx/5xxx entries INCLUDING 'Tutup Buku'
  // so closed periods (transferred into 3201 Laba Ditahan) are never double-counted.
  const end = asOfDate || '';
  const sumPL = new Map<string, { debit: number; credit: number }>();
  for (const e of entries) {
    if (e.status !== 'Posted') continue;
    if (end && e.date > end) continue;
    for (const l of e.lines) {
      const cur = sumPL.get(l.accountCode) ?? { debit: 0, credit: 0 };
      cur.debit += Math.max(0, Number(l.debit) || 0);
      cur.credit += Math.max(0, Number(l.credit) || 0);
      sumPL.set(l.accountCode, cur);
    }
  }
  let unclosedRevenue = 0;
  let unclosedExpense = 0;
  for (const account of accounts) {
    const s = sumPL.get(account.code);
    if (!s) continue;
    if (account.category === 'Pendapatan') {
      unclosedRevenue += account.normalBalance === 'Kredit' ? s.credit - s.debit : s.debit - s.credit;
    } else if (account.category === 'Beban') {
      unclosedExpense += account.normalBalance === 'Debit' ? s.debit - s.credit : s.credit - s.debit;
    }
  }
  const currentEarnings = roundMoney(unclosedRevenue - unclosedExpense);

  const assets: StatementLine[] = [];
  const liabilities: StatementLine[] = [];
  const equities: StatementLine[] = [];

  for (const row of tb.rows) {
    const { account, endingDebit, endingCredit } = row;
    if (account.category === 'Aset') {
      // Asset contribution = Debit - Credit (so contra-asset Akum. Penyusutan reduces Total Aset!)
      const net = roundMoney(endingDebit - endingCredit);
      if (Math.abs(net) >= 0.01) assets.push({ account, amount: net });
    } else if (account.category === 'Liabilitas') {
      const net = roundMoney(endingCredit - endingDebit);
      if (Math.abs(net) >= 0.01) liabilities.push({ account, amount: net });
    } else if (account.category === 'Ekuitas') {
      const net = roundMoney(endingCredit - endingDebit);
      if (Math.abs(net) >= 0.01) equities.push({ account, amount: net });
    }
  }

  const totalAssets = roundMoney(assets.reduce((s, x) => s + x.amount, 0));
  const totalLiabilities = roundMoney(liabilities.reduce((s, x) => s + x.amount, 0));
  const baseEquity = roundMoney(equities.reduce((s, x) => s + x.amount, 0));
  const totalEquity = roundMoney(baseEquity + currentEarnings);
  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquity);

  return {
    assets,
    liabilities,
    equities,
    currentEarnings,
    totalAssets,
    totalLiabilities,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 1,
  };
}

function mapCashCategoryToExpenseCode(category: string): string {
  const c = category.toLowerCase();
  if (c.includes('upstream')) return '5102';
  if (c.includes('listrik') || c.includes('air') || c.includes('utilitas')) return '5103';
  if (c.includes('sewa kantor') || c.includes('pop')) return '5104';
  if (c.includes('bbm') || c.includes('armada')) return '5105';
  if (c.includes('reimbursement') || c.includes('kasbon')) return '5108';
  if (c.includes('supplier') || c.includes('po')) return '5101';
  return '5199';
}

function mapCashMethodToAccountCode(method: string): string {
  return method === 'Tunai' ? '1101' : '1102';
}

export function isPeriodLocked(
  closedPeriods: Record<string, AccountingPeriodClose> | undefined,
  dateOrMonth: string | undefined,
): boolean {
  if (!closedPeriods || !dateOrMonth) return false;
  const monthKey = dateOrMonth.slice(0, 7);
  return Boolean(closedPeriods[monthKey]);
}

export function getMonthLastDate(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || 1;
  const lastDay = new Date(y, m, 0).getDate();
  return `${monthKey}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Menghasilkan jurnal penutup otomatis untuk memindahkan saldo Pendapatan (4xxx)
 * dan Beban (5xxx) periode tertentu ke Laba Ditahan (3201).
 */
export function buildClosingJournalEntry(
  accounts: ChartOfAccount[],
  entries: JournalEntry[],
  monthKey: string,
  actorName: string,
): {
  entry: JournalEntry | null;
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
} {
  const startDate = `${monthKey}-01`;
  const endDate = getMonthLastDate(monthKey);
  const income = computeIncomeStatement(accounts, entries, { startDate, endDate });
  const retainedAcc =
    accounts.find((a) => a.code === '3201') ??
    DEFAULT_CHART_OF_ACCOUNTS.find((a) => a.code === '3201')!;

  const lines: JournalLine[] = [];
  for (const r of income.revenues) {
    if (r.amount > 0) {
      lines.push(makeLine(r.account, r.amount, 0, `Tutup pendapatan ${monthKey}`, `cr-${r.account.code}`));
    } else if (r.amount < 0) {
      lines.push(makeLine(r.account, 0, Math.abs(r.amount), `Tutup koreksi pendapatan ${monthKey}`, `dr-${r.account.code}`));
    }
  }
  for (const ex of income.expenses) {
    if (ex.amount > 0) {
      lines.push(makeLine(ex.account, 0, ex.amount, `Tutup beban ${monthKey}`, `ce-${ex.account.code}`));
    } else if (ex.amount < 0) {
      lines.push(makeLine(ex.account, Math.abs(ex.amount), 0, `Tutup koreksi beban ${monthKey}`, `de-${ex.account.code}`));
    }
  }

  if (income.netIncome > 0) {
    lines.push(makeLine(retainedAcc, 0, income.netIncome, `Laba bersih ${monthKey} ke Laba Ditahan`, 'ret'));
  } else if (income.netIncome < 0) {
    lines.push(makeLine(retainedAcc, Math.abs(income.netIncome), 0, `Rugi bersih ${monthKey} ke Laba Ditahan`, 'ret'));
  }

  if (lines.length < 2) {
    return {
      entry: null,
      totalRevenue: income.totalRevenue,
      totalExpense: income.totalExpense,
      netIncome: income.netIncome,
    };
  }

  const nowIso = new Date().toISOString();
  const entry: JournalEntry = {
    id: `jrn-close-${monthKey}-${Date.now()}`,
    entryNumber: generateJournalNumber(entries, endDate),
    date: endDate,
    description: `Jurnal Penutup Periode ${monthKey} (Laba/Rugi ke Laba Ditahan)`,
    reference: `CLOSE-${monthKey.replace('-', '')}`,
    source: 'Tutup Buku',
    sourceId: `close:${monthKey}`,
    lines,
    status: 'Posted',
    createdBy: actorName,
    createdAt: nowIso,
  };

  return {
    entry,
    totalRevenue: income.totalRevenue,
    totalExpense: income.totalExpense,
    netIncome: income.netIncome,
  };
}

/**
 * Menghasilkan jurnal otomatis dari data modul operasional (Kas, Invoice Proyek,
 * Reimbursement Dibayar, Arsip Payroll, Penyusutan Aset Tetap, Pembelian/PO, dan HPP Stok).
 * Menggunakan kombinasi (source + sourceId) agar sinkronisasi bersifat idempoten (tidak duplikat).
 * Melewati transaksi yang berada di periode yang sudah ditutup / dikunci.
 */
export function buildSyncedJournalEntries(
  state: AppState,
  accounts: ChartOfAccount[],
  existingEntries: JournalEntry[],
  actorName: string,
  periodMonth?: string, // YYYY-MM optional filter for depreciation entry
): {
  entries: JournalEntry[];
  breakdown: Record<JournalSource, number>;
  skippedLockedCount: number;
} {
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const acc = (code: string) => byCode.get(code) ?? DEFAULT_CHART_OF_ACCOUNTS.find((d) => d.code === code)!;
  const closedPeriods = state.accountingClosedPeriods;

  const existingKeys = new Set(
    existingEntries
      .filter((e) => e.sourceId)
      .map((e) => `${e.source}::${e.sourceId}`),
  );

  const combinedEntries = [...existingEntries];
  const created: JournalEntry[] = [];
  let skippedLockedCount = 0;
  const breakdown: Record<JournalSource, number> = {
    Manual: 0,
    'Kas Operasional': 0,
    'Invoice Proyek': 0,
    Reimbursement: 0,
    Payroll: 0,
    'Penyusutan Aset': 0,
    'Pembelian (PO)': 0,
    'Pemakaian Stok (HPP)': 0,
    'Tutup Buku': 0,
    'Rekonsiliasi Bank': 0,
    'Setoran Pajak': 0,
  };

  const pushEntry = (params: {
    date: string;
    description: string;
    reference?: string;
    source: JournalSource;
    sourceId: string;
    lines: JournalLine[];
  }) => {
    const key = `${params.source}::${params.sourceId}`;
    if (existingKeys.has(key)) return;
    if (isPeriodLocked(closedPeriods, params.date)) {
      skippedLockedCount += 1;
      return;
    }
    const validLines = params.lines.filter((l) => l.debit > 0 || l.credit > 0);
    const totals = getJournalTotals(validLines);
    if (!totals.isBalanced) return;

    const entryNumber = generateJournalNumber(combinedEntries, params.date);
    const entry: JournalEntry = {
      id: `jrn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entryNumber,
      date: params.date,
      description: params.description,
      reference: params.reference,
      source: params.source,
      sourceId: params.sourceId,
      lines: validLines,
      status: 'Posted',
      createdBy: actorName,
      createdAt: new Date().toISOString(),
    };
    combinedEntries.push(entry);
    created.push(entry);
    existingKeys.add(key);
    breakdown[params.source] += 1;
  };

  // 1. Kas Operasional
  for (const tx of state.cashTransactions ?? []) {
    const amt = roundMoney(Number(tx.amount) || 0);
    if (amt <= 0) continue;
    const cashAcc = acc(mapCashMethodToAccountCode(tx.paymentMethod));
    if (tx.type === 'Masuk') {
      const creditCode = tx.category.toLowerCase().includes('kas kecil') ? '3101' : '4102';
      const creditAcc = acc(creditCode);
      pushEntry({
        date: tx.date,
        description: tx.description || `Kas masuk — ${tx.category}`,
        reference: tx.reference || `KAS-${tx.id.slice(-6)}`,
        source: 'Kas Operasional',
        sourceId: tx.id,
        lines: [
          makeLine(cashAcc, amt, 0, tx.paymentMethod, 'dr'),
          makeLine(creditAcc, 0, amt, tx.category, 'cr'),
        ],
      });
    } else {
      const expenseAcc = acc(mapCashCategoryToExpenseCode(tx.category));
      pushEntry({
        date: tx.date,
        description: tx.description || `Kas keluar — ${tx.category}`,
        reference: tx.reference || `KAS-${tx.id.slice(-6)}`,
        source: 'Kas Operasional',
        sourceId: tx.id,
        lines: [
          makeLine(expenseAcc, amt, 0, tx.category, 'dr'),
          makeLine(cashAcc, 0, amt, tx.paymentMethod, 'cr'),
        ],
      });
    }
  }

  // 2. Invoice Proyek (Terbit / Jatuh Tempo / Lunas)
  for (const inv of state.projectInvoices ?? []) {
    if (inv.status === 'Draft') continue;
    const dpp = roundMoney(Number(inv.amount) || 0);
    const ppn = roundMoney(Number(inv.ppnAmount) || 0);
    const total = roundMoney(Number(inv.totalAmount) || dpp + ppn);
    if (total <= 0) continue;

    // 2a. Pengakuan piutang & pendapatan saat invoice terbit
    const revLines: JournalLine[] = [
      makeLine(acc('1103'), total, 0, `Piutang ${inv.customerName}`, 'ar'),
      makeLine(acc('4101'), 0, roundMoney(total - ppn), `${inv.type} ${inv.title}`, 'rev'),
    ];
    if (ppn > 0) {
      revLines.push(makeLine(acc('2102'), 0, ppn, `PPN ${inv.ppnPercent}%`, 'ppn'));
    }
    pushEntry({
      date: inv.issueDate,
      description: `Invoice ${inv.invoiceNumber} — ${inv.customerName} (${inv.title})`,
      reference: inv.invoiceNumber,
      source: 'Invoice Proyek',
      sourceId: `${inv.id}:issue`,
      lines: revLines,
    });

    // 2b. Pelunasan invoice
    if (inv.status === 'Lunas') {
      pushEntry({
        date: inv.paidDate || inv.issueDate,
        description: `Pelunasan Invoice ${inv.invoiceNumber} — ${inv.customerName}`,
        reference: inv.invoiceNumber,
        source: 'Invoice Proyek',
        sourceId: `${inv.id}:paid`,
        lines: [
          makeLine(acc('1102'), total, 0, 'Penerimaan bank', 'bank'),
          makeLine(acc('1103'), 0, total, `Pelunasan ${inv.invoiceNumber}`, 'ar'),
        ],
      });
    }
  }

  // 3. Reimbursement & Kasbon yang sudah Dibayar
  for (const claim of state.expenseClaims ?? []) {
    if (claim.status !== 'Dibayar') continue;
    const amt = roundMoney(Number(claim.amount) || 0);
    if (amt <= 0) continue;
    const debitCode =
      claim.type === 'Kasbon'
        ? '1105'
        : claim.type === 'BBM' || claim.type === 'Tol & Parkir'
          ? '5105'
          : '5108';
    const empName =
      state.employees.find((e) => e.id === claim.employeeId)?.name || 'Karyawan';
    pushEntry({
      date: (claim.paidAt || claim.date).slice(0, 10),
      description: `${claim.type} — ${empName}: ${claim.description}`,
      reference: `RMB-${claim.id.slice(-6)}`,
      source: 'Reimbursement',
      sourceId: claim.id,
      lines: [
        makeLine(acc(debitCode), amt, 0, claim.type, 'dr'),
        makeLine(acc('1102'), 0, amt, 'Pembayaran transfer', 'cr'),
      ],
    });
  }

  // 4. Payroll Archives (Final / Dibayar)
  for (const [monthKey, archive] of Object.entries(state.payrollArchives ?? {})) {
    if (!archive || archive.status === 'Draft') continue;
    const slips = Object.values(archive.slips ?? {});
    if (slips.length === 0) continue;

    let grossTotal = 0;
    let bpjsCompTotal = 0;
    let bpjsEmpTotal = 0;
    let pph21Total = 0;
    let lateAlphaCashAdv = 0;
    let netPayTotal = 0;

    for (const slip of slips) {
      const r = slip.row;
      grossTotal += Math.max(0, Number(r.grossPay) || 0);
      bpjsCompTotal += Math.max(0, Number(r.bpjsCompanyTotal) || 0);
      bpjsEmpTotal += Math.max(0, Number(r.bpjsEmployeeTotal) || 0);
      pph21Total += Math.max(0, Number(r.pph21Amount) || 0);
      lateAlphaCashAdv += Math.max(
        0,
        (Number(r.lateDeduction) || 0) +
          (Number(r.alphaDeduction) || 0) +
          (Number(r.cashAdvanceDeduction) || 0) +
          (Number(r.otherDeduction) || 0) +
          (r.extraDeductions ?? []).reduce((s, d) => s + (Number(d.amount) || 0), 0),
      );
      netPayTotal += Math.max(0, Number(r.netPay) || 0);
    }

    const totalDr = roundMoney(grossTotal + bpjsCompTotal);
    const totalBpjsLiab = roundMoney(bpjsCompTotal + bpjsEmpTotal);
    const netCreditCode = archive.status === 'Dibayar' ? '1102' : '2103';

    // Reconcile any rounding difference against salary expense cleanly
    const adjustedSalaryDr = roundMoney(
      Math.max(0, totalBpjsLiab + pph21Total + lateAlphaCashAdv + netPayTotal - bpjsCompTotal),
    );
    if (totalDr <= 0 || adjustedSalaryDr <= 0) continue;

    const lines: JournalLine[] = [
      makeLine(acc('5106'), adjustedSalaryDr, 0, `Gaji bruto ${monthKey}`, 'sal'),
    ];
    if (bpjsCompTotal > 0) {
      lines.push(makeLine(acc('5107'), roundMoney(bpjsCompTotal), 0, `BPJS perusahaan ${monthKey}`, 'bpjsc'));
    }
    if (totalBpjsLiab > 0) {
      lines.push(makeLine(acc('2104'), 0, totalBpjsLiab, `BPJS terutang ${monthKey}`, 'bpjsl'));
    }
    if (pph21Total > 0) {
      lines.push(makeLine(acc('2105'), 0, roundMoney(pph21Total), `PPh 21 ${monthKey}`, 'pph'));
    }
    if (lateAlphaCashAdv > 0) {
      lines.push(makeLine(acc('1105'), 0, roundMoney(lateAlphaCashAdv), `Potongan & kasbon ${monthKey}`, 'ded'));
    }
    if (netPayTotal > 0) {
      lines.push(
        makeLine(
          acc(netCreditCode),
          0,
          roundMoney(netPayTotal),
          archive.status === 'Dibayar' ? `Bayar gaji ${monthKey}` : `Utang gaji ${monthKey}`,
          'net',
        ),
      );
    }

    const [yStr, mStr] = monthKey.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const m = Number(mStr) || 1;
    const lastDay = new Date(y, m, 0).getDate();
    const entryDate = `${monthKey}-${String(lastDay).padStart(2, '0')}`;

    pushEntry({
      date: entryDate,
      description: `Beban Payroll Periode ${monthKey} (${slips.length} karyawan · ${archive.status})`,
      reference: `PAY-${monthKey.replace('-', '')}`,
      source: 'Payroll',
      sourceId: `${monthKey}:${archive.status}`,
      lines,
    });
  }

  // 5. Penyusutan Aset Tetap Bulanan
  const depMonth = periodMonth || new Date().toISOString().slice(0, 7);
  const [dy, dm] = depMonth.split('-').map(Number);
  const depDate = `${depMonth}-${String(new Date(dy || 2026, dm || 1, 0).getDate()).padStart(2, '0')}`;
  let monthlyDepTotal = 0;
  for (const item of state.toolsMaterialsCatalog ?? []) {
    const dep = computeAssetDepreciation(item, depDate);
    if (dep.hasAccountingData && !dep.isDisposed && dep.status === 'Aktif' && dep.monthlyDepreciation > 0) {
      monthlyDepTotal += dep.monthlyDepreciation;
    }
  }
  monthlyDepTotal = roundMoney(monthlyDepTotal);
  if (monthlyDepTotal > 0) {
    pushEntry({
      date: depDate,
      description: `Penyusutan Aset Tetap Periode ${depMonth}`,
      reference: `DEP-${depMonth.replace('-', '')}`,
      source: 'Penyusutan Aset',
      sourceId: `dep:${depMonth}`,
      lines: [
        makeLine(acc('5109'), monthlyDepTotal, 0, `Depresiasi ${depMonth}`, 'dr'),
        makeLine(acc('1202'), 0, monthlyDepTotal, `Akum. penyusutan ${depMonth}`, 'cr'),
      ],
    });
  }

  // 6. Pembelian / Purchase Orders (GRN diterima & Retur Pembelian)
  for (const po of state.purchaseOrders ?? []) {
    if (po.status === 'Draft' || po.status === 'Dibatalkan') continue;
    if (po.receipts && po.receipts.length > 0) {
      for (const grn of po.receipts) {
        const amt = roundMoney(
          grn.lines.reduce(
            (sum, line) => sum + Math.max(0, Number(line.qtyReceived) || 0) * Math.max(0, Number(line.unitPrice) || 0),
            0,
          ),
        );
        if (amt <= 0) continue;
        pushEntry({
          date: grn.date || po.date,
          description: `Penerimaan PO ${po.poNumber} (${grn.grnNumber}) — ${po.supplierName}`,
          reference: grn.grnNumber || po.poNumber,
          source: 'Pembelian (PO)',
          sourceId: `po-grn:${po.id}:${grn.id}`,
          lines: [
            makeLine(acc('1104'), amt, 0, `Persediaan masuk ${po.poNumber}`, 'inv'),
            makeLine(acc('2101'), 0, amt, `Utang ${po.supplierName}`, 'ap'),
          ],
        });
      }
    } else if (po.status === 'Diterima' || po.status === 'Diterima Sebagian') {
      const amt =
        po.status === 'Diterima'
          ? roundMoney(Number(po.totalAmount) || 0)
          : roundMoney(
              po.items.reduce(
                (sum, item) =>
                  sum + Math.max(0, Number(item.receivedQty) || 0) * Math.max(0, Number(item.unitPrice) || 0),
                0,
              ),
            );
      if (amt > 0) {
        pushEntry({
          date: (po.receivedAt || po.date).slice(0, 10),
          description: `Penerimaan PO ${po.poNumber} (${po.status}) — ${po.supplierName}`,
          reference: po.poNumber,
          source: 'Pembelian (PO)',
          sourceId: `po-recv:${po.id}:${po.status}`,
          lines: [
            makeLine(acc('1104'), amt, 0, `Persediaan masuk ${po.poNumber}`, 'inv'),
            makeLine(acc('2101'), 0, amt, `Utang ${po.supplierName}`, 'ap'),
          ],
        });
      }
    }

    for (const ret of po.returns ?? []) {
      const retAmt = roundMoney(
        Number(ret.totalRefundAmount) ||
          ret.lines.reduce(
            (sum, line) => sum + Math.max(0, Number(line.qtyReturned) || 0) * Math.max(0, Number(line.unitPrice) || 0),
            0,
          ),
      );
      if (retAmt <= 0) continue;
      pushEntry({
        date: ret.date || po.date,
        description: `Retur Pembelian ${ret.returnNumber} (${po.poNumber}) — ${po.supplierName}`,
        reference: ret.returnNumber,
        source: 'Pembelian (PO)',
        sourceId: `po-ret:${po.id}:${ret.id}`,
        lines: [
          makeLine(acc('2101'), retAmt, 0, `Pengurangan utang ${po.supplierName}`, 'ap'),
          makeLine(acc('1104'), 0, retAmt, `Retur stok ${po.poNumber}`, 'inv'),
        ],
      });
    }
  }

  // 7. Pemakaian Stok (HPP) & Penyesuaian Opname
  const catalogUnitCost = new Map<string, number>();
  for (const item of state.toolsMaterialsCatalog ?? []) {
    catalogUnitCost.set(item.id, Math.max(0, Number(item.unitPrice) || Number(item.purchasePrice) || 0));
  }
  for (const mov of state.stockMovements ?? []) {
    if (!mov.qtyChange || mov.qtyChange === 0) continue;
    const srcLower = (mov.source || '').toLowerCase();
    // Hindari duplikasi dengan mutasi transfer antar gudang, retur PO, atau stok awal
    if (
      srcLower.includes('transfer') ||
      srcLower.includes('retur pembelian') ||
      srcLower.includes('stok awal') ||
      srcLower.includes('restock')
    ) {
      continue;
    }
    const unitCost = Math.max(0, Number(mov.unitCost) || catalogUnitCost.get(mov.itemId) || 0);
    const totalCost = roundMoney(Math.abs(mov.qtyChange) * unitCost);
    if (totalCost <= 0) continue;

    if (mov.type === 'out' && mov.qtyChange < 0) {
      pushEntry({
        date: mov.date,
        description: `HPP ${mov.source} — ${mov.itemName} (${Math.abs(mov.qtyChange)} ${mov.unit})`,
        reference: mov.itemCode,
        source: 'Pemakaian Stok (HPP)',
        sourceId: `mov:${mov.id}`,
        lines: [
          makeLine(acc('5101'), totalCost, 0, mov.note || mov.source, 'cogs'),
          makeLine(acc('1104'), 0, totalCost, `Stok keluar ${mov.itemCode}`, 'inv'),
        ],
      });
    } else if (mov.type === 'adjust') {
      const isShortage = mov.qtyChange < 0;
      pushEntry({
        date: mov.date,
        description: `Penyesuaian Stok (${isShortage ? 'Selisih Kurang' : 'Selisih Lebih'}) — ${mov.itemName}`,
        reference: mov.itemCode,
        source: 'Pemakaian Stok (HPP)',
        sourceId: `mov:${mov.id}`,
        lines: isShortage
          ? [
              makeLine(acc('5101'), totalCost, 0, mov.note || 'Selisih opname kurang', 'adj'),
              makeLine(acc('1104'), 0, totalCost, `Penyesuaian ${mov.itemCode}`, 'inv'),
            ]
          : [
              makeLine(acc('1104'), totalCost, 0, `Penyesuaian ${mov.itemCode}`, 'inv'),
              makeLine(acc('5101'), 0, totalCost, mov.note || 'Selisih opname lebih', 'adj'),
            ],
      });
    }
  }

  return { entries: created, breakdown, skippedLockedCount };
}

// =====================================================================
// Rekonsiliasi Bank (CSV Parser & Auto-Matcher)
// =====================================================================

function parseFlexibleDate(raw: string): string {
  const s = raw.trim().replace(/"/g, '');
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dmyShort = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
  if (dmyShort) {
    const [, d, m, y] = dmyShort;
    return `20${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
}

function parseFlexibleNumber(raw: string): number {
  let s = (raw || '').trim().replace(/"/g, '').replace(/[Rp\s]/gi, '');
  if (!s || s === '-') return 0;
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  } else if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // IDR format: 1.500.000,50
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,500,000.50
      s = s.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    // Only comma: if 3 digits after comma -> thousand separator, else decimal
    const parts = s.split(',');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      s = s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
  } else if (lastDot > -1) {
    const parts = s.split('.');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      s = s.replace(/\./g, '');
    }
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return negative ? -Math.abs(n) : n;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseBankStatementCsv(
  csvText: string,
  bankAccountCode: string,
): { rows: BankStatementLine[]; error?: string } {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { rows: [], error: 'File CSV minimal harus memiliki 1 baris header dan 1 baris transaksi.' };
  }

  const headerLine = lines[0];
  const delimiter = headerLine.includes(';')
    ? ';'
    : headerLine.includes('\t')
      ? '\t'
      : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

  const findIdx = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateIdx = findIdx(['tanggal', 'date', 'tgl']);
  const descIdx = findIdx(['keterangan', 'uraian', 'deskripsi', 'description', 'remark', 'memo']);
  const refIdx = findIdx(['referensi', 'ref', 'no.', 'nomor']);
  const debitIdx = findIdx(['debit', 'keluar', 'db', 'tarik']);
  const creditIdx = findIdx(['kredit', 'credit', 'masuk', 'cr', 'setor']);
  const amountIdx = findIdx(['nominal', 'jumlah', 'amount', 'mutasi']);
  const typeIdx = findIdx(['tipe', 'type', 'dk', 'd/k']);

  if (dateIdx < 0) {
    return { rows: [], error: 'Kolom tanggal tidak ditemukan. Gunakan header seperti: Tanggal,Keterangan,Debit,Kredit atau Tanggal,Keterangan,Jumlah.' };
  }
  if (debitIdx < 0 && creditIdx < 0 && amountIdx < 0) {
    return { rows: [], error: 'Kolom nominal tidak ditemukan. Gunakan kolom Debit/Kredit atau Jumlah/Nominal.' };
  }

  const nowIso = new Date().toISOString();
  const rows: BankStatementLine[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const date = parseFlexibleDate(cols[dateIdx] ?? '');
    if (!date) continue;
    const description = (descIdx >= 0 ? cols[descIdx] : cols[1])?.replace(/^"|"$/g, '').trim() || 'Mutasi bank';
    const reference = refIdx >= 0 ? cols[refIdx]?.replace(/^"|"$/g, '').trim() || undefined : undefined;

    let amount = 0;
    if (debitIdx >= 0 || creditIdx >= 0) {
      const db = debitIdx >= 0 ? Math.abs(parseFlexibleNumber(cols[debitIdx] ?? '')) : 0;
      const cr = creditIdx >= 0 ? Math.abs(parseFlexibleNumber(cols[creditIdx] ?? '')) : 0;
      // Pada mutasi rekening koran bank: Kredit (CR) = uang masuk (+), Debit (DB) = uang keluar (-)
      amount = roundMoney(cr - db);
    } else if (amountIdx >= 0) {
      const rawAmt = parseFlexibleNumber(cols[amountIdx] ?? '');
      const rawType = typeIdx >= 0 ? (cols[typeIdx] ?? '').toUpperCase().trim() : '';
      if (rawType === 'D' || rawType === 'DB' || rawType === 'DEBIT' || rawType === 'KELUAR') {
        amount = -Math.abs(rawAmt);
      } else if (rawType === 'C' || rawType === 'CR' || rawType === 'KREDIT' || rawType === 'MASUK') {
        amount = Math.abs(rawAmt);
      } else {
        amount = rawAmt;
      }
    }

    if (Math.abs(amount) < 0.01) continue;
    rows.push({
      id: `bnk-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      bankAccountCode,
      date,
      description,
      reference,
      amount: roundMoney(amount),
      status: 'Belum Cocok',
      importedAt: nowIso,
    });
  }

  if (rows.length === 0) {
    return { rows: [], error: 'Tidak ada baris transaksi valid yang berhasil dibaca dari CSV.' };
  }
  return { rows };
}

function dayDiffAbs(a: string, b: string): number {
  const ta = new Date(`${a}T00:00:00`).getTime();
  const tb = new Date(`${b}T00:00:00`).getTime();
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 9999;
  return Math.abs(Math.round((ta - tb) / 86400000));
}

export function autoMatchBankStatements(
  statements: BankStatementLine[],
  entries: JournalEntry[],
  bankAccountCode: string,
  maxDayDiff = 5,
): { updated: BankStatementLine[]; matchedCount: number } {
  const alreadyMatchedIds = new Set(
    statements
      .filter((s) => s.status === 'Cocok' && s.matchedJournalId)
      .map((s) => s.matchedJournalId!),
  );

  // Build candidate list from posted journal entries touching bankAccountCode
  const candidates: Array<{ id: string; entryNumber: string; date: string; netAmount: number }> = [];
  for (const e of entries) {
    if (e.status !== 'Posted') continue;
    let net = 0;
    let touched = false;
    for (const l of e.lines) {
      if (l.accountCode === bankAccountCode) {
        touched = true;
        // On company ledger (Asset Debit normal): debit = money in (+), credit = money out (-)
        net += (Number(l.debit) || 0) - (Number(l.credit) || 0);
      }
    }
    if (touched && Math.abs(net) >= 0.01) {
      candidates.push({
        id: e.id,
        entryNumber: e.entryNumber,
        date: e.date,
        netAmount: roundMoney(net),
      });
    }
  }

  let matchedCount = 0;
  const updated = statements.map((s) => {
    if (s.bankAccountCode !== bankAccountCode || s.status !== 'Belum Cocok') return s;
    let best: (typeof candidates)[number] | null = null;
    let bestDays = 9999;
    for (const c of candidates) {
      if (alreadyMatchedIds.has(c.id)) continue;
      if (Math.abs(c.netAmount - s.amount) >= 0.01) continue;
      const diff = dayDiffAbs(s.date, c.date);
      if (diff <= maxDayDiff && diff < bestDays) {
        best = c;
        bestDays = diff;
      }
    }
    if (best) {
      alreadyMatchedIds.add(best.id);
      matchedCount += 1;
      return {
        ...s,
        status: 'Cocok' as const,
        matchedJournalId: best.id,
        matchedEntryNumber: best.entryNumber,
      };
    }
    return s;
  });

  return { updated, matchedCount };
}

// =====================================================================
// Anggaran vs Realisasi (Budgeting)
// =====================================================================

export interface BudgetComparisonRow {
  account: ChartOfAccount;
  budget: number;
  actual: number;
  variance: number; // Revenue: actual - budget (+ bagus); Expense: budget - actual (+ hemat)
  utilizationPct: number;
  isOverBudget: boolean;
}

export function computeBudgetVsActual(
  accounts: ChartOfAccount[],
  entries: JournalEntry[],
  budgets: AccountingBudgets | undefined,
  monthKey: string,
): {
  revenueRows: BudgetComparisonRow[];
  expenseRows: BudgetComparisonRow[];
  totalRevenueBudget: number;
  totalRevenueActual: number;
  totalExpenseBudget: number;
  totalExpenseActual: number;
  budgetNetIncome: number;
  actualNetIncome: number;
} {
  const startDate = `${monthKey}-01`;
  const endDate = getMonthLastDate(monthKey);
  const inc = computeIncomeStatement(accounts, entries, { startDate, endDate });
  const actualMap = new Map<string, number>();
  for (const r of inc.revenues) actualMap.set(r.account.code, r.amount);
  for (const e of inc.expenses) actualMap.set(e.account.code, e.amount);

  const monthBudget = budgets?.[monthKey] ?? {};
  const revenueRows: BudgetComparisonRow[] = [];
  const expenseRows: BudgetComparisonRow[] = [];

  for (const account of accounts.slice().sort((a, b) => a.code.localeCompare(b.code))) {
    if (account.category !== 'Pendapatan' && account.category !== 'Beban') continue;
    const budget = roundMoney(Math.max(0, Number(monthBudget[account.code]) || 0));
    const actual = roundMoney(actualMap.get(account.code) ?? 0);
    const utilizationPct = budget > 0 ? roundMoney((actual / budget) * 100) : actual > 0 ? 100 : 0;
    if (account.category === 'Pendapatan') {
      revenueRows.push({
        account,
        budget,
        actual,
        variance: roundMoney(actual - budget),
        utilizationPct,
        isOverBudget: false,
      });
    } else {
      expenseRows.push({
        account,
        budget,
        actual,
        variance: roundMoney(budget - actual),
        utilizationPct,
        isOverBudget: budget > 0 && actual > budget,
      });
    }
  }

  const totalRevenueBudget = roundMoney(revenueRows.reduce((s, r) => s + r.budget, 0));
  const totalRevenueActual = roundMoney(revenueRows.reduce((s, r) => s + r.actual, 0));
  const totalExpenseBudget = roundMoney(expenseRows.reduce((s, r) => s + r.budget, 0));
  const totalExpenseActual = roundMoney(expenseRows.reduce((s, r) => s + r.actual, 0));

  return {
    revenueRows,
    expenseRows,
    totalRevenueBudget,
    totalRevenueActual,
    totalExpenseBudget,
    totalExpenseActual,
    budgetNetIncome: roundMoney(totalRevenueBudget - totalExpenseBudget),
    actualNetIncome: roundMoney(totalRevenueActual - totalExpenseActual),
  };
}

// =====================================================================
// Rekap Pajak (PPN Keluaran / Masukan & PPh 21)
// =====================================================================

export interface TaxSummaryResult {
  ppnKeluaran: number;
  ppnMasukan: number;
  ppnNetPayable: number; // Keluaran - Masukan (+ kurang bayar, - lebih bayar)
  ppnSettled: number; // Dibayar via jurnal Setoran Pajak
  ppnRemaining: number;
  pph21Total: number;
  pph21Settled: number;
  pph21Remaining: number;
  invoiceTaxRows: Array<{
    id: string;
    invoiceNumber: string;
    date: string;
    customerName: string;
    dpp: number;
    ppnPercent: number;
    ppnAmount: number;
    status: string;
  }>;
  ppnMasukanJournalRows: Array<{
    entryId: string;
    entryNumber: string;
    date: string;
    description: string;
    amount: number;
  }>;
  pphPayrollRows: Array<{
    monthKey: string;
    employeeCount: number;
    grossTotal: number;
    pph21Total: number;
    status: string;
  }>;
}

export function computeTaxSummary(
  state: AppState,
  entries: JournalEntry[],
  monthKey?: string,
): TaxSummaryResult {
  const matchesMonth = (d: string) => (!monthKey ? true : (d || '').startsWith(monthKey));

  let ppnKeluaranJournal = 0;
  let ppnMasukanJournal = 0;
  let ppnSettled = 0;
  let pph21Journal = 0;
  let pph21Settled = 0;
  const ppnMasukanJournalRows: TaxSummaryResult['ppnMasukanJournalRows'] = [];

  for (const e of entries) {
    if (e.status !== 'Posted' || !matchesMonth(e.date)) continue;
    for (const l of e.lines) {
      const dr = Math.max(0, Number(l.debit) || 0);
      const cr = Math.max(0, Number(l.credit) || 0);
      if (l.accountCode === '2102') {
        if (e.source === 'Setoran Pajak') {
          ppnSettled += dr - cr;
        } else {
          ppnKeluaranJournal += cr - dr;
        }
      } else if (l.accountCode === '1106') {
        if (e.source !== 'Setoran Pajak') {
          const amt = dr - cr;
          ppnMasukanJournal += amt;
          if (Math.abs(amt) >= 0.01) {
            ppnMasukanJournalRows.push({
              entryId: e.id,
              entryNumber: e.entryNumber,
              date: e.date,
              description: l.memo ? `${e.description} (${l.memo})` : e.description,
              amount: roundMoney(amt),
            });
          }
        }
      } else if (l.accountCode === '2105') {
        if (e.source === 'Setoran Pajak') {
          pph21Settled += dr - cr;
        } else {
          pph21Journal += cr - dr;
        }
      }
    }
  }

  // Reference invoice breakdown
  const invoiceTaxRows = (state.projectInvoices ?? [])
    .filter((inv) => inv.status !== 'Draft' && matchesMonth(inv.issueDate) && (Number(inv.ppnAmount) || 0) > 0)
    .map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      date: inv.issueDate,
      customerName: inv.customerName,
      dpp: roundMoney(Number(inv.amount) || 0),
      ppnPercent: Number(inv.ppnPercent) || 0,
      ppnAmount: roundMoney(Number(inv.ppnAmount) || 0),
      status: inv.status,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const invoicePpnSum = roundMoney(invoiceTaxRows.reduce((s, r) => s + r.ppnAmount, 0));
  const ppnKeluaran = roundMoney(Math.max(ppnKeluaranJournal, invoicePpnSum));
  const ppnMasukan = roundMoney(ppnMasukanJournal);
  const ppnNetPayable = roundMoney(ppnKeluaran - ppnMasukan);
  const ppnRemaining = roundMoney(Math.max(0, ppnNetPayable - ppnSettled));

  // Reference payroll PPh 21 breakdown
  const pphPayrollRows: TaxSummaryResult['pphPayrollRows'] = [];
  for (const [mk, archive] of Object.entries(state.payrollArchives ?? {})) {
    if (!archive || archive.status === 'Draft' || (monthKey && mk !== monthKey)) continue;
    const slips = Object.values(archive.slips ?? {});
    const grossTotal = roundMoney(slips.reduce((s, sl) => s + Math.max(0, Number(sl.row.grossPay) || 0), 0));
    const pphSum = roundMoney(slips.reduce((s, sl) => s + Math.max(0, Number(sl.row.pph21Amount) || 0), 0));
    if (pphSum > 0 || grossTotal > 0) {
      pphPayrollRows.push({
        monthKey: mk,
        employeeCount: slips.length,
        grossTotal,
        pph21Total: pphSum,
        status: archive.status,
      });
    }
  }
  pphPayrollRows.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  const payrollPphSum = roundMoney(pphPayrollRows.reduce((s, r) => s + r.pph21Total, 0));
  const pph21Total = roundMoney(Math.max(pph21Journal, payrollPphSum));
  const pph21Remaining = roundMoney(Math.max(0, pph21Total - pph21Settled));

  return {
    ppnKeluaran,
    ppnMasukan,
    ppnNetPayable,
    ppnSettled: roundMoney(ppnSettled),
    ppnRemaining,
    pph21Total,
    pph21Settled: roundMoney(pph21Settled),
    pph21Remaining,
    invoiceTaxRows,
    ppnMasukanJournalRows,
    pphPayrollRows,
  };
}

