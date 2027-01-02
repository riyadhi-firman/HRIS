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
  | 'Penyusutan Aset';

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
