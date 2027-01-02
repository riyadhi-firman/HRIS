import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Landmark, Printer, X } from 'lucide-react';
import type { AccountingPeriodClose, AppState, ChartOfAccount, JournalEntry } from '../../types';
import { downloadCSV, formatDisplayDateID } from '../../utils/date';
import { formatRupiah } from '../../utils/payroll';
import { computeTaxSummary, generateJournalNumber, isPeriodLocked, roundMoney } from '../../utils/accounting';

interface TaxSummaryTabProps {
  state: AppState;
  accounts: ChartOfAccount[];
  entries: JournalEntry[];
  closedPeriods?: Record<string, AccountingPeriodClose>;
  monthFilter: string;
  actorName: string;
  canCreate: boolean;
  canExport: boolean;
  onAddJournal: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const TaxSummaryTab: React.FC<TaxSummaryTabProps> = ({
  state,
  accounts,
  entries,
  closedPeriods,
  monthFilter,
  actorName,
  canCreate,
  canExport,
  onAddJournal,
}) => {
  const [settleType, setSettleType] = useState<'ppn' | 'pph21' | null>(null);
  const [settleDate, setSettleDate] = useState(new Date().toISOString().slice(0, 10));
  const [settleAmount, setSettleAmount] = useState('');
  const [settleRef, setSettleRef] = useState('');
  const [notice, setNotice] = useState('');

  const tax = useMemo(
    () => computeTaxSummary(state, entries, monthFilter || undefined),
    [state, entries, monthFilter],
  );

  const openSettle = (type: 'ppn' | 'pph21') => {
    setSettleType(type);
    setSettleAmount(String(type === 'ppn' ? tax.ppnRemaining : tax.pph21Remaining));
    setSettleRef('');
    setNotice('');
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleType) return;
    if (isPeriodLocked(closedPeriods, settleDate)) {
      setNotice(`Periode ${settleDate.slice(0, 7)} sudah ditutup / dikunci.`);
      setSettleType(null);
      return;
    }
    const amt = roundMoney(Math.max(0, Number(settleAmount) || 0));
    const bankAcc = accounts.find((a) => a.code === '1102');
    const ppnOutAcc = accounts.find((a) => a.code === '2102');
    const ppnInAcc = accounts.find((a) => a.code === '1106');
    const pphAcc = accounts.find((a) => a.code === '2105');
    if (!bankAcc) return;

    if (settleType === 'ppn' && ppnOutAcc && ppnInAcc) {
      const creditMasukan = roundMoney(Math.min(tax.ppnKeluaran, tax.ppnMasukan));
      const cashOut = amt;
      const debitKeluaran = roundMoney(creditMasukan + cashOut);
      if (debitKeluaran <= 0) return;
      const lines = [
        { id: `jl-tax-${Date.now()}-1`, accountId: ppnOutAcc.id, accountCode: ppnOutAcc.code, accountName: ppnOutAcc.name, debit: debitKeluaran, credit: 0, memo: 'Pelunasan PPN Keluaran' },
      ];
      if (creditMasukan > 0) {
        lines.push({ id: `jl-tax-${Date.now()}-2`, accountId: ppnInAcc.id, accountCode: ppnInAcc.code, accountName: ppnInAcc.name, debit: 0, credit: creditMasukan, memo: 'Kredit PPN Masukan' });
      }
      if (cashOut > 0) {
        lines.push({ id: `jl-tax-${Date.now()}-3`, accountId: bankAcc.id, accountCode: bankAcc.code, accountName: bankAcc.name, debit: 0, credit: cashOut, memo: 'Setoran PPN ke kas negara' });
      }
      onAddJournal({
        entryNumber: generateJournalNumber(entries, settleDate),
        date: settleDate,
        description: `Setoran & Kompensasi PPN Masa ${monthFilter || settleDate.slice(0, 7)}`,
        reference: settleRef.trim() || `NTPN-PPN-${settleDate.replace(/-/g, '')}`,
        source: 'Setoran Pajak',
        status: 'Posted',
        createdBy: actorName,
        lines,
      });
      setNotice('Jurnal setoran/kompensasi PPN berhasil diposting.');
    } else if (settleType === 'pph21' && pphAcc && amt > 0) {
      onAddJournal({
        entryNumber: generateJournalNumber(entries, settleDate),
        date: settleDate,
        description: `Setoran PPh 21 Masa ${monthFilter || settleDate.slice(0, 7)}`,
        reference: settleRef.trim() || `NTPN-PPH21-${settleDate.replace(/-/g, '')}`,
        source: 'Setoran Pajak',
        status: 'Posted',
        createdBy: actorName,
        lines: [
          { id: `jl-tax-${Date.now()}-1`, accountId: pphAcc.id, accountCode: pphAcc.code, accountName: pphAcc.name, debit: amt, credit: 0, memo: 'Pelunasan utang PPh 21' },
          { id: `jl-tax-${Date.now()}-2`, accountId: bankAcc.id, accountCode: bankAcc.code, accountName: bankAcc.name, debit: 0, credit: amt, memo: 'Setoran PPh 21 via bank' },
        ],
      });
      setNotice('Jurnal setoran PPh 21 berhasil diposting.');
    }
    setSettleType(null);
  };

  const handleExport = () => {
    downloadCSV(`rekap-pajak-${monthFilter || 'semua'}.csv`, [
      ['Jenis', 'Referensi', 'Tanggal', 'Pihak / Keterangan', 'DPP', 'Tarif (%)', 'Nilai Pajak'],
      ...tax.invoiceTaxRows.map((r) => ['PPN Keluaran', r.invoiceNumber, r.date, r.customerName, String(r.dpp), String(r.ppnPercent), String(r.ppnAmount)]),
      ...tax.ppnMasukanJournalRows.map((r) => ['PPN Masukan', r.entryNumber, r.date, r.description, '', '', String(r.amount)]),
      ...tax.pphPayrollRows.map((r) => ['PPh 21 Payroll', r.monthKey, '', `${r.employeeCount} karyawan`, String(r.grossTotal), '', String(r.pph21Total)]),
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">PPN Keluaran (2102)</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-amber-700">{formatRupiah(tax.ppnKeluaran)}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{tax.invoiceTaxRows.length} invoice ber-PPN</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">PPN Masukan (1106)</p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-sky-700">{formatRupiah(tax.ppnMasukan)}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{tax.ppnMasukanJournalRows.length} jurnal masukan</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {tax.ppnNetPayable >= 0 ? 'PPN Kurang Bayar' : 'PPN Lebih Bayar'}
          </p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${tax.ppnRemaining > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {formatRupiah(Math.abs(tax.ppnNetPayable))}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">Sisa belum setor: {formatRupiah(tax.ppnRemaining)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Utang PPh 21 (2105)</p>
          <p className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${tax.pph21Remaining > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {formatRupiah(tax.pph21Total)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">Sisa belum setor: {formatRupiah(tax.pph21Remaining)}</p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" /><span>{notice}</span></div>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 no-print">
        <p className="text-xs text-slate-600">
          Catat faktur pajak pembelian (PPN Masukan) lewat <strong>Jurnal Manual</strong> dengan mendebit akun{' '}
          <strong className="font-mono text-[#163A6C]">1106 PPN Masukan</strong> agar otomatis dikreditkan terhadap PPN Keluaran.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (tax.ppnRemaining > 0 || (tax.ppnKeluaran > 0 && tax.ppnMasukan > 0)) && (
            <button
              type="button"
              onClick={() => openSettle('ppn')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Landmark className="h-3.5 w-3.5" />
              Setor PPN
            </button>
          )}
          {canCreate && tax.pph21Remaining > 0 && (
            <button
              type="button"
              onClick={() => openSettle('pph21')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#163A6C]/40 bg-[#163A6C]/5 px-3 text-xs font-bold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
            >
              <Landmark className="h-3.5 w-3.5" />
              Setor PPh 21
            </button>
          )}
          {canExport && (
            <button type="button" onClick={handleExport} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          <button type="button" onClick={() => window.print()} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Printer className="h-3.5 w-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* PPN Keluaran */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-amber-800">Rincian PPN Keluaran (Invoice Proyek)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">No. Invoice</th>
                <th className="px-3 py-2">Tanggal</th>
                <th className="px-3 py-2">Pelanggan</th>
                <th className="px-3 py-2 text-right">DPP</th>
                <th className="px-3 py-2 text-right">Tarif</th>
                <th className="px-3 py-2 text-right">PPN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tax.invoiceTaxRows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Belum ada invoice ber-PPN pada periode ini.</td></tr>
              ) : (
                tax.invoiceTaxRows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono font-bold text-[#163A6C]">{r.invoiceNumber}</td>
                    <td className="px-3 py-2 text-slate-600 tabular-nums">{formatDisplayDateID(r.date)}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{r.customerName}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.dpp)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{r.ppnPercent}%</td>
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-amber-700">{formatRupiah(r.ppnAmount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PPN Masukan & PPh 21 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-sky-800">Rincian PPN Masukan (Jurnal 1106)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">No. Jurnal</th>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-3 py-2">Uraian</th>
                  <th className="px-3 py-2 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tax.ppnMasukanJournalRows.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Belum ada PPN Masukan tercatat.</td></tr>
                ) : (
                  tax.ppnMasukanJournalRows.map((r) => (
                    <tr key={`${r.entryId}-${r.amount}`}>
                      <td className="px-3 py-2 font-mono font-bold text-[#163A6C]">{r.entryNumber}</td>
                      <td className="px-3 py-2 text-slate-600 tabular-nums">{formatDisplayDateID(r.date)}</td>
                      <td className="px-3 py-2 text-slate-800">{r.description}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-sky-700">{formatRupiah(r.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-rose-800">Rincian PPh 21 (Arsip Payroll)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Periode</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Bruto</th>
                  <th className="px-3 py-2 text-right">PPh 21</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tax.pphPayrollRows.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Belum ada arsip Payroll Final/Dibayar.</td></tr>
                ) : (
                  tax.pphPayrollRows.map((r) => (
                    <tr key={r.monthKey}>
                      <td className="px-3 py-2 font-mono font-bold text-[#163A6C]">{r.monthKey} ({r.employeeCount})</td>
                      <td className="px-3 py-2 text-slate-600">{r.status}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.grossTotal)}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-rose-700">{formatRupiah(r.pph21Total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal: Setoran Pajak */}
      {settleType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" onClick={() => setSettleType(null)}>
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">{settleType === 'ppn' ? 'Catat Setoran & Kompensasi PPN' : 'Catat Setoran PPh 21'}</h3>
              <button type="button" onClick={() => setSettleType(null)} className="cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleConfirmSettle} className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Tanggal Setor</span>
                <input type="date" value={settleDate} onChange={(e) => setSettleDate(e.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 px-3" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nominal Disetor via Bank (Rp)</span>
                <input type="number" min="0" value={settleAmount} onChange={(e) => setSettleAmount(e.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nomor NTPN / Referensi</span>
                <input type="text" value={settleRef} onChange={(e) => setSettleRef(e.target.value)} placeholder="Opsional" className="h-9 w-full rounded-lg border border-slate-300 px-3" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSettleType(null)} className="h-8 rounded-lg border border-slate-300 px-3 font-semibold text-slate-700 cursor-pointer">Batal</button>
                <button type="submit" className="h-8 rounded-lg bg-[#163A6C] px-3 font-bold text-white hover:bg-[#0F2A50] cursor-pointer">Posting Setoran</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
