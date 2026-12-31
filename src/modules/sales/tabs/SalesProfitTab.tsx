import React from 'react';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WorkTask } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatRupiah } from '../../../utils/payroll';
import { formatShortRupiah } from '../../../utils/sales';
import { SalesProfitChartItem, SalesProfitRow } from '../salesViewTypes';

interface SalesProfitTabProps {
  chartData: SalesProfitChartItem[];
  profitRows: SalesProfitRow[];
  expandedPoId: string | null;
  onToggleExpandPo: (poId: string) => void;
  taskById: Map<string, WorkTask>;
}

export const SalesProfitTab: React.FC<SalesProfitTabProps> = ({
  chartData,
  profitRows,
  expandedPoId,
  onToggleExpandPo,
  taskById,
}) => {
  return (
    <div className="space-y-5 p-4">
      {chartData.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
            <BarChart3 className="h-4 w-4 text-[#163A6C]" />
            Perbandingan Kontrak (DPP) vs HPP Lengkap (Material, Reimburse, Lembur) vs Laba
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  tickFormatter={(v) => formatShortRupiah(Number(v))}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  width={76}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullTitle ?? String(_label)
                  }
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Kontrak" fill="#163A6C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Material" stackId="hpp" fill="#d97706" />
                <Bar dataKey="Reimburse" stackId="hpp" fill="#8b5cf6" />
                <Bar dataKey="Lembur" stackId="hpp" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Laba" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
          Catat minimal 1 <strong>PO Pelanggan</strong> aktif untuk melihat grafik perbandingan nilai kontrak vs HPP aktual lengkap dan laba proyek.
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-8 px-2 py-2.5" />
              <th className="px-3 py-2.5">PO & Pelanggan</th>
              <th className="px-3 py-2.5 text-right">Kontrak (DPP)</th>
              <th className="px-3 py-2.5 text-right">Material</th>
              <th className="px-3 py-2.5 text-right">Reimburse</th>
              <th className="px-3 py-2.5 text-right">Lembur</th>
              <th className="px-3 py-2.5 text-right">Laba & Margin</th>
              <th className="px-3 py-2.5">Progres Bayar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {profitRows.map((row) => {
              const expanded = expandedPoId === row.po.id;
              return (
                <React.Fragment key={row.po.id}>
                  <tr className="hover:bg-slate-50/70">
                    <td className="px-2 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => onToggleExpandPo(row.po.id)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        title="Lihat rincian HPP lengkap"
                      >
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-mono text-[11px] font-bold text-[#163A6C]">
                        {row.po.poNumber}
                      </div>
                      <div className="font-medium text-slate-900">{row.po.customerName}</div>
                      <div className="text-[10px] text-slate-500">
                        {row.po.linkedTaskIds.length} SPK • Est. BoQ {formatShortRupiah(row.po.estimatedCost)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums font-semibold text-slate-900">
                      {formatRupiah(row.contractDpp)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-amber-700">
                      {formatRupiah(row.hppInfo.materialCost)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-violet-700">
                      {formatRupiah(row.hppInfo.expenseCost)}
                      {row.hppInfo.pendingExpenseCost > 0 && (
                        <div className="text-[9px] text-slate-400">
                          +{formatShortRupiah(row.hppInfo.pendingExpenseCost)} pending
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-sky-700">
                      {formatRupiah(row.hppInfo.overtimeCost)}
                      {row.hppInfo.overtimeHours > 0 && (
                        <div className="text-[9px] text-slate-400">
                          {row.hppInfo.overtimeHours} jam
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <div
                        className={`font-bold ${
                          row.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(row.grossProfit)}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500">
                        {row.marginPercent.toFixed(1)}%
                        {row.usingEstimate ? ' (est.)' : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 min-w-[150px]">
                      <div className="flex justify-between text-[10px] text-slate-600">
                        <span>{formatRupiah(row.paidTotal)}</span>
                        <span className="font-semibold">{row.paidPct.toFixed(0)}%</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${row.paidPct}%` }}
                        />
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Tertagih: {formatRupiah(row.invoicedTotal)}
                      </div>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="bg-slate-50/80">
                      <td colSpan={8} className="space-y-4 px-6 py-4">
                        <div>
                          <div className="text-[11px] font-bold text-amber-800">
                            1. Material Gudang ({row.hppInfo.materialDetails.length} baris — {formatRupiah(row.hppInfo.materialCost)})
                          </div>
                          {row.hppInfo.materialDetails.length > 0 ? (
                            <table className="mt-1.5 w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500">
                                  <th className="py-1 text-left">No. PR Gudang</th>
                                  <th className="py-1 text-left">Barang / Material</th>
                                  <th className="py-1 text-center">Net Keluar</th>
                                  <th className="py-1 text-right">Harga Satuan</th>
                                  <th className="py-1 text-right">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70">
                                {row.hppInfo.materialDetails.map((d, idx) => (
                                  <tr key={`${d.requestNumber}-${idx}`}>
                                    <td className="py-1 font-mono text-slate-600">{d.requestNumber}</td>
                                    <td className="py-1 text-slate-800">{d.itemName}</td>
                                    <td className="py-1 text-center tabular-nums">{d.netQty} {d.unit}</td>
                                    <td className="py-1 text-right tabular-nums">{formatRupiah(d.unitPrice)}</td>
                                    <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.total)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="mt-1 text-[11px] text-slate-500">
                              Belum ada material keluar dari gudang untuk PO ini.
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-violet-800">
                            2. Reimbursement Lapangan ({row.hppInfo.expenseDetails.length} klaim — {formatRupiah(row.hppInfo.expenseCost)} disetujui/dibayar)
                          </div>
                          {row.hppInfo.expenseDetails.length > 0 ? (
                            <table className="mt-1.5 w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500">
                                  <th className="py-1 text-left">Tanggal</th>
                                  <th className="py-1 text-left">Karyawan</th>
                                  <th className="py-1 text-left">Jenis & Keterangan</th>
                                  <th className="py-1 text-center">Status</th>
                                  <th className="py-1 text-right">Nominal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70">
                                {row.hppInfo.expenseDetails.map((d) => (
                                  <tr key={d.id}>
                                    <td className="py-1 text-slate-600">{formatDisplayDateID(d.date)}</td>
                                    <td className="py-1 text-slate-800">{d.employeeName}</td>
                                    <td className="py-1 text-slate-700">{d.type} — {d.description}</td>
                                    <td className="py-1 text-center text-[10px] font-semibold text-slate-600">{d.status}</td>
                                    <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.amount)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="mt-1 text-[11px] text-slate-500">
                              Belum ada klaim reimbursement yang terhubung ke tugas/pelanggan/PO ini.
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-sky-800">
                            3. Lembur Teknisi Disetujui ({row.hppInfo.overtimeHours} jam — {formatRupiah(row.hppInfo.overtimeCost)})
                          </div>
                          {row.hppInfo.overtimeDetails.length > 0 ? (
                            <table className="mt-1.5 w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500">
                                  <th className="py-1 text-left">Tanggal</th>
                                  <th className="py-1 text-left">Teknisi</th>
                                  <th className="py-1 text-left">Alasan</th>
                                  <th className="py-1 text-center">Jam × Tarif</th>
                                  <th className="py-1 text-right">Biaya</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70">
                                {row.hppInfo.overtimeDetails.map((d) => (
                                  <tr key={d.id}>
                                    <td className="py-1 text-slate-600">{formatDisplayDateID(d.date)}</td>
                                    <td className="py-1 text-slate-800">{d.employeeName}</td>
                                    <td className="py-1 text-slate-700">{d.reason}</td>
                                    <td className="py-1 text-center tabular-nums">{d.hours}j × {formatRupiah(d.rate)}</td>
                                    <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.amount)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="mt-1 text-[11px] text-slate-500">
                              Belum ada lembur teknisi disetujui pada tanggal/SPK PO ini.
                              {row.po.linkedTaskIds.length > 0 && (
                                <span className="ml-1">
                                  (SPK: {row.po.linkedTaskIds
                                    .map((id) => taskById.get(id)?.title)
                                    .filter(Boolean)
                                    .join(', ')})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
