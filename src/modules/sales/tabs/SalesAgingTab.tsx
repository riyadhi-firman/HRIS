import React from 'react';
import { BarChart3, Send } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDisplayDateID } from '../../../utils/date';
import { formatRupiah } from '../../../utils/payroll';
import { ArAgingSummary, formatShortRupiah } from '../../../utils/sales';
import { QuickMessagePayload } from '../../../components/QuickMessageModal';
import { ArAgingChartItem } from '../salesViewTypes';

interface SalesAgingTabProps {
  companyName: string;
  arAging: ArAgingSummary;
  agingChartData: ArAgingChartItem[];
  onSendMessage: (payload: QuickMessagePayload) => void;
}

export const SalesAgingTab: React.FC<SalesAgingTabProps> = ({
  companyName,
  arAging,
  agingChartData,
  onSendMessage,
}) => {
  return (
    <div className="space-y-5 p-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Belum Jatuh Tempo</div>
          <div className="mt-1 tabular-nums text-sm font-extrabold text-slate-800">
            {formatRupiah(arAging.totals.current)}
          </div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Lewat 1–30 Hari</div>
          <div className="mt-1 tabular-nums text-sm font-extrabold text-amber-800">
            {formatRupiah(arAging.totals.d1_30)}
          </div>
        </div>
        <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3">
          <div className="text-[10px] font-bold uppercase text-orange-800">Lewat 31–60 Hari</div>
          <div className="mt-1 tabular-nums text-sm font-extrabold text-orange-800">
            {formatRupiah(arAging.totals.d31_60)}
          </div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-700">Lewat 61–90 Hari</div>
          <div className="mt-1 tabular-nums text-sm font-extrabold text-rose-700">
            {formatRupiah(arAging.totals.d61_90)}
          </div>
        </div>
        <div className="rounded-lg border border-rose-300 bg-rose-100/70 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-900">Lewat &gt; 90 Hari</div>
          <div className="mt-1 tabular-nums text-sm font-extrabold text-rose-900">
            {formatRupiah(arAging.totals.d90_plus)}
          </div>
        </div>
      </div>

      {arAging.totals.count > 0 ? (
        <>
          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#163A6C]" />
                Distribusi Umur Piutang (Total {formatRupiah(arAging.totals.total)})
              </span>
              <span className="text-[11px] font-normal text-slate-500">
                {arAging.totals.count} invoice belum lunas
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agingChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    tickFormatter={(v) => formatShortRupiah(Number(v))}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    width={76}
                  />
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value))}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Nilai" fill="#163A6C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Pelanggan</th>
                  <th className="px-3 py-2.5 text-right">Belum JT</th>
                  <th className="px-3 py-2.5 text-right">1–30 hr</th>
                  <th className="px-3 py-2.5 text-right">31–60 hr</th>
                  <th className="px-3 py-2.5 text-right">61–90 hr</th>
                  <th className="px-3 py-2.5 text-right">&gt; 90 hr</th>
                  <th className="px-3 py-2.5 text-right">Total Piutang</th>
                  <th className="px-3 py-2.5 text-center">Tagih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {arAging.byCustomer.map((row) => (
                  <tr key={row.customerName} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.customerName}</div>
                      <div className="text-[10px] text-slate-500">
                        {row.count} invoice • JT tertua {formatDisplayDateID(row.oldestDueDate)}
                        {row.maxDaysOverdue > 0 && (
                          <span className="ml-1 font-bold text-rose-700">
                            (lewat {row.maxDaysOverdue} hr)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                      {row.current > 0 ? formatRupiah(row.current) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-amber-800">
                      {row.d1_30 > 0 ? formatRupiah(row.d1_30) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-orange-800">
                      {row.d31_60 > 0 ? formatRupiah(row.d31_60) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-rose-700">
                      {row.d61_90 > 0 ? formatRupiah(row.d61_90) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums font-bold text-rose-900">
                      {row.d90_plus > 0 ? formatRupiah(row.d90_plus) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums font-extrabold text-[#163A6C]">
                      {formatRupiah(row.total)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          const first = row.invoices[0];
                          const body = [
                            `Yth. ${row.customerPic || 'Tim Finance'} (${row.customerName}),`,
                            '',
                            `Berikut rekap tagihan yang masih belum terbayar di ${companyName}:`,
                            ...row.invoices.map(
                              (inv) =>
                                `• ${inv.invoiceNumber}: ${formatRupiah(inv.totalAmount)} (JT ${formatDisplayDateID(inv.dueDate)})`,
                            ),
                            '',
                            `Total Piutang: ${formatRupiah(row.total)}`,
                            'Mohon informasi jadwal pembayaran. Terima kasih.',
                          ].join('\n');
                          onSendMessage({
                            title: `Pengingat Piutang — ${row.customerName}`,
                            recipientName: row.customerPic || row.customerName,
                            phone: row.customerPhone || first?.customerPhone,
                            subject: `[${companyName}] Rekap Tagihan Belum Lunas — ${row.customerName}`,
                            body,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-semibold text-sky-800 hover:bg-sky-600 hover:text-white"
                      >
                        <Send className="h-3 w-3" />
                        Ingatkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
          Tidak ada piutang terbuka saat ini. Semua invoice sudah Lunas atau masih Draft.
        </div>
      )}
    </div>
  );
};
