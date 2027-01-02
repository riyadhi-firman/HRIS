export type AccountCategory = 'Aset' | 'Liabilitas' | 'Ekuitas' | 'Pendapatan' | 'Beban';

export type NormalBalance = 'Debit' | 'Kredit';

export interface ChartOfAccount {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  description?: string;
  isSystem?: boolean;
  active: boolean;
}

export interface JournalLine {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo?: string;
}

export type JournalSource =
  | 'Manual'
  | 'Kas Operasional'
  | 'Invoice Proyek'
  | 'Reimbursement'
  | 'Payroll'
  | 'Penyusutan Aset'
  | 'Pembelian (PO)'
  | 'Pemakaian Stok (HPP)'
  | 'Tutup Buku'
  | 'Rekonsiliasi Bank'
  | 'Setoran Pajak';

export type JournalStatus = 'Draft' | 'Posted';

export interface JournalEntry {
  id: string;
  entryNumber: string; // JRN-YYYYMM-NNN
  date: string; // YYYY-MM-DD
  description: string;
  reference?: string;
  source: JournalSource;
  sourceId?: string;
  lines: JournalLine[];
  status: JournalStatus;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AccountingPeriodClose {
  monthKey: string; // YYYY-MM
  closedAt: string; // ISO
  closedBy: string;
  closingJournalId?: string;
  closingEntryNumber?: string;
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
  note?: string;
}

export type BankReconStatus = 'Belum Cocok' | 'Cocok' | 'Diabaikan';

export interface BankStatementLine {
  id: string;
  bankAccountCode: string; // e.g. '1102'
  date: string; // YYYY-MM-DD
  description: string;
  reference?: string;
  amount: number; // positive = masuk (debit bank / inflow), negative = keluar (outflow)
  status: BankReconStatus;
  matchedJournalId?: string;
  matchedEntryNumber?: string;
  note?: string;
  importedAt: string;
}

export type AccountingBudgets = Record<string, Record<string, number>>; // monthKey -> accountCode -> amount


