import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { CashTransaction, CashTxType } from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getLocalTodayISO as todayISO } from '../modules/shared';
import { formatRupiah } from '../utils/payroll';

interface CashflowViewProps {
  transactions: CashTransaction[];
  actorName: string;
  onAddTx: (tx: Omit<CashTransaction, 'id' | 'createdAt'>) => void;
  onDeleteTx: (id: string) => void;
  canCreate?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const IN_CATEGORIES = [
  'Pengisian Kas Kecil',
  'Pembayaran Pelanggan Tunai',
  'Pendapatan Lainnya',
];
const OUT_CATEGORIES = [
  'Listrik / Air / Utilitas',
  'Sewa Link Upstream',
  'Sewa Kantor / POP',
  'BBM & Operasional Armada',
  'Konsumsi / ATK / Tools',
  'Reimbursement & Kasbon',
  'Pembayaran Supplier / PO',
  'Lainnya',
];
const PAY_METHODS: CashTransaction['paymentMethod'][] = [
  'Tunai',
  'Transfer Bank',
  'QRIS / E-Wallet',
  'Kartu',
];

export const CashflowView: React.FC<CashflowViewProps> = ({
  transactions,
  actorName,
  onAddTx,
  onDeleteTx,
  canCreate = true,
  canDelete = true,
  canExport = true,
}) => {
  const today = useMemo(() => todayISO(), []);
  const [monthFilter, setMonthFilter] = useState(today.slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<CashTxType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    date: today,
    type: 'Keluar' as CashTxType,
    category: OUT_CATEGORIES[0],
    description: '',
    amount: '',
    paymentMethod: 'Transfer Bank' as CashTransaction['paymentMethod'],
    reference: '',
  });
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalBalance = transactions.reduce(
      (s, t) => s + (t.type === 'Masuk' ? t.amount : -t.amount),
      0,
    );
    const scoped = monthFilter
      ? transactions.filter((t) => t.date.startsWith(monthFilter))
      : transactions;
    const monthIn = scoped.filter((t) => t.type === 'Masuk').reduce((s, t) => s + t.amount, 0);
    const monthOut = scoped.filter((t) => t.type === 'Keluar').reduce((s, t) => s + t.amount, 0);
    return { totalBalance, monthIn, monthOut, monthNet: monthIn - monthOut };
  }, [transactions, monthFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => {
        if (monthFilter && !t.date.startsWith(monthFilter)) return false;
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (!q) return true;
        return [t.category, t.description, t.reference ?? '', t.recordedBy, t.paymentMethod]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [transactions, monthFilter, typeFilter, search]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!form.description.trim() || !Number.isFinite(amt) || amt <= 0) {
      setErr('Keterangan dan nominal lebih dari 0 wajib diisi.');
      return;
    }
    onAddTx({
      date: form.date || today,
      type: form.type,
      category: form.category,
      description: form.description.trim(),
      amount: Math.round(amt),
      paymentMethod: form.paymentMethod,
      reference: form.reference.trim() || undefined,
      recordedBy: actorName,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">Saldo Kas Keseluruhan</div>
          <div className={`mt-1 font-mono text-base font-bold tabular-nums ${summary.totalBalance >= 0 ? 'text-[#163A6C]' : 'text-rose-700'}`}>
            {formatRupiah(summary.totalBalance)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
          <div className="text-[11px] font-semibold text-emerald-700">Kas Masuk ({monthFilter || 'Semua'})</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-800">
            {formatRupiah(summary.monthIn)}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-3">
          <div className="text-[11px] font-semibold text-rose-700">Kas Keluar ({monthFilter || 'Semua'})</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-800">
            {formatRupiah(summary.monthOut)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">Arus Kas Bersih</div>
          <div className={`mt-1 font-mono text-base font-bold tabular-nums ${summary.monthNet >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {formatRupiah(summary.monthNet)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari keterangan, kategori, no bukti..." className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none" />
          </div>
          <input type="month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700" />
          {monthFilter && (
            <button type="button" onClick={() => setMonthFilter('')} className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
              Semua Bulan
            </button>
          )}
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as CashTxType | 'all')} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700">
            <option value="all">Masuk &amp; Keluar</option>
            <option value="Masuk">Kas Masuk</option>
            <option value="Keluar">Kas Keluar</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() =>
                downloadCSV(`kas-operasional-${monthFilter || 'semua'}.csv`, [
                  ['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Metode', 'Referensi', 'Nominal', 'Dicatat Oleh'],
                  ...filtered.map((t) => [
                    t.date,
                    t.type,
                    t.category,
                    t.description,
                    t.paymentMethod,
                    t.reference ?? '-',
                    String(t.amount),
                    t.recordedBy,
                  ]),
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setForm({
                  date: today,
                  type: 'Keluar',
                  category: OUT_CATEGORIES[0],
                  description: '',
                  amount: '',
                  paymentMethod: 'Transfer Bank',
                  reference: '',
                });
                setErr('');
                setModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Transaksi
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5">Arus</th>
                <th className="px-3 py-2.5">Kategori &amp; Keterangan</th>
                <th className="px-3 py-2.5">Metode / Referensi</th>
                <th className="px-3 py-2.5">Dicatat Oleh</th>
                <th className="px-3 py-2.5 text-right">Nominal</th>
                <th className="w-16 px-3 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <Wallet className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    Belum ada transaksi kas operasional pada periode ini.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">{formatDisplayDateID(t.date)}</td>
                    <td className="px-3 py-2.5">
                      {t.type === 'Masuk' ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <ArrowDownLeft className="h-3 w-3" />
                          Masuk
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          <ArrowUpRight className="h-3 w-3" />
                          Keluar
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{t.category}</div>
                      <div className="text-[11px] text-slate-600">{t.description}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-slate-700">{t.paymentMethod}</div>
                      {t.reference && <div className="font-mono text-[10px] text-slate-500">{t.reference}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{t.recordedBy}</td>
                    <td className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums ${t.type === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {t.type === 'Masuk' ? '+' : '-'}{formatRupiah(t.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {canDelete && (
                        <button type="button" onClick={() => setConfirmDeleteId(t.id)} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Catat Kas Operasional</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} className="space-y-3 p-5 text-xs">
              {err && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{err}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis Arus</label>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const nextType = e.target.value as CashTxType;
                      setForm((p) => ({
                        ...p,
                        type: nextType,
                        category: nextType === 'Masuk' ? IN_CATEGORIES[0] : OUT_CATEGORIES[0],
                      }));
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2"
                  >
                    <option value="Keluar">Kas Keluar</option>
                    <option value="Masuk">Kas Masuk</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Kategori</label>
                <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                  {(form.type === 'Masuk' ? IN_CATEGORIES : OUT_CATEGORIES).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Keterangan *</label>
                <input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Mis. Bayar listrik POP Pusat Mei" className="h-9 w-full rounded-lg border border-slate-300 px-2.5" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nominal (Rp) *</label>
                  <input type="number" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Metode Bayar</label>
                  <select value={form.paymentMethod} onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value as CashTransaction['paymentMethod'] }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2">
                    {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">No. Bukti / Referensi</label>
                <input value={form.reference} onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))} placeholder="Mis. INV-PLN-001 / BKK-01" className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Transaksi?</h3>
            <p className="mt-1 text-xs text-slate-600">Saldo kas akan otomatis dihitung ulang.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 cursor-pointer">Batal</button>
              <button type="button" onClick={() => { onDeleteTx(confirmDeleteId); setConfirmDeleteId(null); }} className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
