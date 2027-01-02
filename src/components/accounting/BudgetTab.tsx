import React, { useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, Save } from 'lucide-react';
import type { AccountingBudgets, ChartOfAccount, JournalEntry } from '../../types';
import { downloadCSV } from '../../utils/date';
import { formatRupiah } from '../../utils/payroll';
import { computeBudgetVsActual, roundMoney } from '../../utils/accounting';

interface BudgetTabProps {
  accounts: ChartOfAccount[];
  entries: JournalEntry[];
  budgets?: AccountingBudgets;
  defaultMonth: string;
  canEdit: boolean;
  canExport: boolean;
  onSaveMonthBudget: (monthKey: string, values: Record<string, number>) => void;
}

function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const BudgetTab: React.FC<BudgetTabProps> = ({
  accounts,
  entries,
  budgets,
  defaultMonth,
  canEdit,
  canExport,
  onSaveMonthBudget,
}) => {
  const [monthKey, setMonthKey] = useState(defaultMonth || new Date().toISOString().slice(0, 7));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const data = useMemo(
    () => computeBudgetVsActual(accounts, entries, budgets, monthKey),
    [accounts, entries, budgets, monthKey],
  );

  const prevMonthKey = useMemo(() => getPreviousMonthKey(monthKey), [monthKey]);
  const hasPrevBudget = useMemo(
    () => Object.values(budgets?.[prevMonthKey] ?? {}).some((v) => Number(v) > 0),
    [budgets, prevMonthKey],
  );

  const getInputValue = (code: string, savedVal: number) => {
    if (dirty && Object.prototype.hasOwnProperty.call(drafts, code)) return drafts[code];
    return savedVal > 0 ? String(savedVal) : '';
  };

  const handleChangeDraft = (code: string, val: string) => {
    setSavedMsg('');
    if (!dirty) {
      const seed: Record<string, string> = {};
      for (const r of [...data.revenueRows, ...data.expenseRows]) {
        seed[r.account.code] = r.budget > 0 ? String(r.budget) : '';
      }
      seed[code] = val;
      setDrafts(seed);
      setDirty(true);
    } else {
      setDrafts((prev) => ({ ...prev, [code]: val }));
    }
  };

  const handleSave = () => {
    const out: Record<string, number> = {};
    for (const r of [...data.revenueRows, ...data.expenseRows]) {
      const raw = dirty ? drafts[r.account.code] : String(r.budget);
      const num = roundMoney(Math.max(0, Number(raw) || 0));
      if (num > 0) out[r.account.code] = num;
    }
    onSaveMonthBudget(monthKey, out);
    setDirty(false);
    setDrafts({});
    setSavedMsg(`Anggaran periode ${monthKey} disimpan.`);
  };

  const handleCopyPrev = () => {
    const prev = budgets?.[prevMonthKey] ?? {};
    const next: Record<string, string> = {};
    for (const r of [...data.revenueRows, ...data.expenseRows]) {
      const v = Number(prev[r.account.code]) || 0;
      next[r.account.code] = v > 0 ? String(v) : '';
    }
    setDrafts(next);
    setDirty(true);
    setSavedMsg(`Disalin dari ${prevMonthKey} — klik "Simpan Anggaran" untuk menyimpan.`);
  };

  const handleExport = () => {
    downloadCSV(`anggaran-vs-realisasi-${monthKey}.csv`, [
      ['Kategori', 'Kode', 'Akun', 'Anggaran', 'Realisasi', 'Selisih', 'Serapan (%)'],
      ...data.revenueRows.map((r) => [
        'Pendapatan',
        r.account.code,
        r.account.name,
        String(r.budget),
        String(r.actual),
        String(r.variance),
        String(r.utilizationPct),
      ]),
      ...data.expenseRows.map((r) => [
        'Beban',
        r.account.code,
        r.account.name,
        String(r.budget),
        String(r.actual),
        String(r.variance),
        String(r.utilizationPct),
      ]),
    ]);
  };

  const renderSection = (title: string, rows: typeof data.revenueRows, isExpense: boolean) => (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Akun</th>
              <th className="w-40 px-3 py-2 text-right">Anggaran (Rp)</th>
              <th className="px-3 py-2 text-right">Realisasi</th>
              <th className="px-3 py-2 text-right">Selisih</th>
              <th className="w-36 px-3 py-2">Serapan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const barPct = Math.min(100, Math.max(0, r.utilizationPct));
              const barColor = isExpense
                ? r.isOverBudget
                  ? 'bg-rose-500'
                  : barPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                : barPct >= 100
                  ? 'bg-emerald-500'
                  : 'bg-[#163A6C]';
              return (
                <tr key={r.account.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2">
                    <span className="mr-2 font-mono font-semibold text-slate-500">{r.account.code}</span>
                    <span className="font-semibold text-slate-900">{r.account.name}</span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {canEdit ? (
                      <input
                        type="number"
                        min="0"
                        value={getInputValue(r.account.code, r.budget)}
                        onChange={(e) => handleChangeDraft(r.account.code, e.target.value)}
                        placeholder="0"
                        className="h-7 w-32 rounded border border-slate-300 px-2 text-right font-mono text-xs tabular-nums focus:border-[#163A6C] focus:outline-none"
                      />
                    ) : (
                      <span className="font-mono font-semibold tabular-nums">{formatRupiah(r.budget)}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-800">
                    {formatRupiah(r.actual)}
                  </td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-mono font-bold tabular-nums ${
                    r.variance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}>
                    {r.variance >= 0 ? '+' : ''}{formatRupiah(r.variance)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${barPct}%` }} />
                      </div>
                      <span className={`w-10 text-right font-mono text-[10px] font-bold tabular-nums ${
                        isExpense && r.isOverBudget ? 'text-rose-700' : 'text-slate-600'
                      }`}>
                        {Math.round(r.utilizationPct)}%
                      </span>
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Target Pendapatan</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#163A6C]">{formatRupiah(data.totalRevenueBudget)}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">Realisasi: {formatRupiah(data.totalRevenueActual)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Anggaran Beban</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-slate-900">{formatRupiah(data.totalExpenseBudget)}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">Realisasi: {formatRupiah(data.totalExpenseActual)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Target Laba Bersih</p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${data.budgetNetIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {formatRupiah(data.budgetNetIncome)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">Periode {monthKey}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Realisasi Laba Bersih</p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${data.actualNetIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {formatRupiah(data.actualNetIncome)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Selisih: {formatRupiah(data.actualNetIncome - data.budgetNetIncome)}
          </p>
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => {
              setMonthKey(e.target.value);
              setDirty(false);
              setDrafts({});
              setSavedMsg('');
            }}
            className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
          />
          {canEdit && hasPrevBudget && (
            <button
              type="button"
              onClick={handleCopyPrev}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin dari {prevMonthKey}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Anggaran
            </button>
          )}
        </div>
      </div>

      {renderSection('Pendapatan (4xxx)', data.revenueRows, false)}
      {renderSection('Beban Operasional & HPP (5xxx)', data.expenseRows, true)}
    </div>
  );
};
