import React, { useMemo, useState } from 'react';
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
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileDown,
  LifeBuoy,
  ShieldCheck,
} from 'lucide-react';
import {
  DivisionSlaPmMetrics,
  formatMinutesReadable,
  SlaPmAggregateTotals,
} from '../utils/slaPmAnalytics';
import { exportSlaPmComparisonPdf } from '../utils/pdfExport';

type SortKey = 'score' | 'sla' | 'mttr' | 'volume';

interface ReportsSlaPmSectionProps {
  companyName: string;
  periodLabel: string;
  rows: DivisionSlaPmMetrics[];
  totals: SlaPmAggregateTotals;
  canExport?: boolean;
}

function getPctBadgeClass(pct: number | null): string {
  if (pct === null) return 'border-slate-200 bg-slate-50 text-slate-500';
  if (pct >= 90) return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (pct >= 75) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-rose-200 bg-rose-50 text-rose-700';
}

export const ReportsSlaPmSection: React.FC<ReportsSlaPmSectionProps> = ({
  companyName,
  periodLabel,
  rows,
  totals,
  canExport = true,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [chartMode, setChartMode] = useState<'volume' | 'mttr'>('volume');

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortKey === 'sla') {
        return (b.slaCompliancePct ?? -1) - (a.slaCompliancePct ?? -1) || b.totalTickets - a.totalTickets;
      }
      if (sortKey === 'mttr') {
        const av = a.avgMttrMinutes ?? Number.MAX_SAFE_INTEGER;
        const bv = b.avgMttrMinutes ?? Number.MAX_SAFE_INTEGER;
        return av - bv || b.resolvedTickets - a.resolvedTickets;
      }
      if (sortKey === 'volume') {
        return b.totalTickets + b.totalPm - (a.totalTickets + a.totalPm);
      }
      return (
        (b.compositeScore ?? -1) - (a.compositeScore ?? -1) ||
        b.totalTickets + b.totalPm - (a.totalTickets + a.totalPm)
      );
    });
    return copy;
  }, [rows, sortKey]);

  const topDivision = useMemo(() => {
    const scored = rows.filter((r) => r.compositeScore !== null);
    if (scored.length === 0) return null;
    return scored.slice().sort((a, b) => (b.compositeScore ?? 0) - (a.compositeScore ?? 0))[0];
  }, [rows]);

  const pctChartData = useMemo(
    () =>
      sortedRows.map((r) => ({
        divisi: r.divisionCode !== '-' && r.divisionCode.length <= 8 ? r.divisionCode : r.divisionName.slice(0, 12),
        fullName: r.divisionName,
        slaPct: r.slaCompliancePct ?? 0,
        pmPct: r.pmCompletionPct ?? 0,
        healthPct: r.assetHealthPct ?? 0,
      })),
    [sortedRows],
  );

  const volumeMttrChartData = useMemo(
    () =>
      sortedRows.map((r) => ({
        divisi: r.divisionCode !== '-' && r.divisionCode.length <= 8 ? r.divisionCode : r.divisionName.slice(0, 12),
        fullName: r.divisionName,
        tiketSelesai: r.resolvedTickets,
        tiketTerbuka: r.openTickets,
        pmSelesai: r.completedPm,
        avgMttr: r.avgMttrMinutes ?? 0,
        avgTarget: r.avgSlaTargetMinutes ?? 0,
      })),
    [sortedRows],
  );

  const handleExportPdf = () => {
    exportSlaPmComparisonPdf({
      companyName,
      periodLabel,
      rows: sortedRows,
      totals,
    });
  };

  return (
    <section className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#163A6C] text-white">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Analisis Komparatif Tiket SLA &amp; Preventive Maintenance per Divisi
            </h3>
            <p className="text-xs text-slate-500">
              Perbandingan kepatuhan SLA, kecepatan respon/MTTR, penyelesaian BAST PM, dan kondisi aset · {periodLabel}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {topDivision && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800">
              <Award className="h-3.5 w-3.5" />
              Terbaik: {topDivision.divisionName} ({topDivision.compositeScore}%)
            </span>
          )}
          {canExport && (
            <button
              type="button"
              onClick={handleExportPdf}
              title="Unduh analisis komparatif SLA & PM per divisi dalam format PDF"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF SLA &amp; PM
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Tiket SLA
            </p>
            <LifeBuoy className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#163A6C]">
            {totals.totalTickets}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {totals.resolvedTickets} selesai · {totals.openTickets} terbuka
            {totals.criticalTickets > 0 ? ` · ${totals.criticalTickets} P1/P2` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Kepatuhan SLA
            </p>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-800">
            {totals.slaCompliancePct === null ? '-' : `${totals.slaCompliancePct}%`}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700/85">
            {totals.metSlaCount} tercapai · {totals.breachedSlaCount} lewat target
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Rata-rata MTTR
            </p>
            <Clock className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-blue-900">
            {formatMinutesReadable(totals.avgMttrMinutes)}
          </p>
          <p className="mt-0.5 text-xs text-blue-800/80">
            Target rata-rata: {formatMinutesReadable(totals.avgSlaTargetMinutes)}
            {totals.avgFirstResponseMinutes !== null
              ? ` · Respon: ${formatMinutesReadable(totals.avgFirstResponseMinutes)}`
              : ''}
          </p>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
              PM &amp; BAST Selesai
            </p>
            <ClipboardCheck className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold tabular-nums text-teal-900">
              {totals.completedPm}/{totals.totalPm}
            </span>
            {totals.pmCompletionPct !== null && (
              <span className="font-mono text-xs font-bold tabular-nums text-teal-700">
                ({totals.pmCompletionPct}%)
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-teal-800/80">
            Kondisi baik:{' '}
            {totals.assetHealthPct === null
              ? '-'
              : `${totals.assetHealthPct}% (${totals.goodCheckItems}/${totals.goodCheckItems + totals.attentionCheckItems})`}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            Belum ada data tiket SLA atau Preventive Maintenance pada periode {periodLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pilih bulan lain atau ubah filter ke Semua Periode untuk membandingkan performa antar divisi.
          </p>
        </div>
      ) : (
        <>
          {/* Comparative Charts */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Perbandingan Kepatuhan SLA, PM &amp; Kondisi Aset (%)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Membandingkan efektivitas penyelesaian dan kualitas hasil antar divisi
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pctChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                    <Tooltip
                      formatter={(value, name) => [
                        `${value}%`,
                        name === 'slaPct'
                          ? 'Kepatuhan SLA'
                          : name === 'pmPct'
                            ? 'Penyelesaian PM'
                            : 'Kondisi Baik',
                      ]}
                      labelFormatter={(_label, payload) =>
                        String(payload?.[0]?.payload?.fullName ?? _label)
                      }
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 11 }}
                      formatter={(v) =>
                        v === 'slaPct'
                          ? 'Kepatuhan SLA'
                          : v === 'pmPct'
                            ? 'Penyelesaian PM'
                            : 'Checklist Baik'
                      }
                    />
                    <Bar dataKey="slaPct" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="pmPct" fill="#163A6C" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="healthPct" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    {chartMode === 'volume'
                      ? 'Perbandingan Volume Tiket & PM per Divisi'
                      : 'Rata-rata MTTR vs Target SLA per Divisi (Menit)'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {chartMode === 'volume'
                      ? 'Beban tiket selesai, tiket terbuka, dan BAST PM selesai'
                      : 'Identifikasi divisi dengan waktu pemulihan paling cepat'}
                  </p>
                </div>
                <div className="no-print inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setChartMode('volume')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      chartMode === 'volume'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Volume
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('mttr')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      chartMode === 'mttr'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    MTTR vs Target
                  </button>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'volume' ? (
                    <BarChart
                      data={volumeMttrChartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        formatter={(value, name) => [
                          `${value} dok`,
                          name === 'tiketSelesai'
                            ? 'Tiket Selesai'
                            : name === 'tiketTerbuka'
                              ? 'Tiket Terbuka'
                              : 'PM Selesai',
                        ]}
                        labelFormatter={(_label, payload) =>
                          String(payload?.[0]?.payload?.fullName ?? _label)
                        }
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(v) =>
                          v === 'tiketSelesai'
                            ? 'Tiket Selesai'
                            : v === 'tiketTerbuka'
                              ? 'Tiket Terbuka'
                              : 'PM Selesai'
                        }
                      />
                      <Bar dataKey="tiketSelesai" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={26} />
                      <Bar dataKey="tiketTerbuka" fill="#E11D48" radius={[4, 4, 0, 0]} maxBarSize={26} />
                      <Bar dataKey="pmSelesai" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    </BarChart>
                  ) : (
                    <BarChart
                      data={volumeMttrChartData}
                      margin={{ top: 8, right: 12, left: -4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="m" />
                      <Tooltip
                        formatter={(value, name) => [
                          formatMinutesReadable(Number(value)),
                          name === 'avgMttr' ? 'Rata-rata MTTR' : 'Target SLA',
                        ]}
                        labelFormatter={(_label, payload) =>
                          String(payload?.[0]?.payload?.fullName ?? _label)
                        }
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(v) => (v === 'avgMttr' ? 'Rata-rata MTTR' : 'Target SLA')}
                      />
                      <Bar dataKey="avgMttr" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="avgTarget" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Comparative Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-2.5 text-white">
              <h4 className="inline-flex items-center gap-2 text-xs font-bold">
                <ShieldCheck className="h-4 w-4" />
                Tabel Komparatif Performa SLA &amp; PM per Divisi
              </h4>
              <div className="no-print flex flex-wrap items-center gap-1 text-[11px]">
                <span className="mr-1 text-blue-100">Urutkan:</span>
                {(
                  [
                    { id: 'score', label: 'Skor' },
                    { id: 'sla', label: '% SLA' },
                    { id: 'mttr', label: 'MTTR' },
                    { id: 'volume', label: 'Volume' },
                  ] as Array<{ id: SortKey; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortKey(opt.id)}
                    className={`rounded px-2 py-0.5 font-semibold cursor-pointer transition-colors ${
                      sortKey === opt.id
                        ? 'bg-white text-[#163A6C]'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold">#</th>
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">Divisi</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">Tiket (S/T)</th>
                    <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold">P1/P2</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">SLA Hit / Miss</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">% SLA</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">Avg MTTR</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">PM (S/T)</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">% PM</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">Checklist Baik</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row, idx) => (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-900">
                        <div>{row.divisionName}</div>
                        {row.divisionCode !== '-' && (
                          <div className="font-mono text-[10px] font-normal text-slate-500">
                            {row.divisionCode}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <span className="font-bold text-slate-900">{row.resolvedTickets}</span>
                        <span className="text-slate-400"> / {row.totalTickets}</span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.criticalTickets > 0 ? (
                          <span className="badge-transition inline-flex items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            {row.criticalTickets}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <span className="font-semibold text-emerald-700">{row.metSlaCount}</span>
                        <span className="text-slate-400"> / </span>
                        <span className={row.breachedSlaCount > 0 ? 'font-bold text-rose-600' : 'text-slate-500'}>
                          {row.breachedSlaCount}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getPctBadgeClass(row.slaCompliancePct)}`}
                        >
                          {row.slaCompliancePct === null ? '-' : `${row.slaCompliancePct}%`}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-800">
                        <div>{formatMinutesReadable(row.avgMttrMinutes)}</div>
                        {row.avgSlaTargetMinutes !== null && (
                          <div className="text-[10px] text-slate-400">
                            tgt {formatMinutesReadable(row.avgSlaTargetMinutes)}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <span className="font-bold text-teal-800">{row.completedPm}</span>
                        <span className="text-slate-400"> / {row.totalPm}</span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getPctBadgeClass(row.pmCompletionPct)}`}
                        >
                          {row.pmCompletionPct === null ? '-' : `${row.pmCompletionPct}%`}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.assetHealthPct === null ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <span className="font-semibold text-teal-800">
                            {row.assetHealthPct}%{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              ({row.goodCheckItems}/{row.goodCheckItems + row.attentionCheckItems})
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-extrabold ${getPctBadgeClass(row.compositeScore)}`}
                        >
                          {row.compositeScore === null ? '-' : `${row.compositeScore}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-[#163A6C]">
                    <td colSpan={2} className="border border-slate-200 px-3 py-2.5 text-right">
                      Total / Rata-rata ({rows.length} divisi)
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.resolvedTickets} / {totals.totalTickets}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-rose-700">
                      {totals.criticalTickets}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.metSlaCount} / {totals.breachedSlaCount}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.slaCompliancePct === null ? '-' : `${totals.slaCompliancePct}%`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {formatMinutesReadable(totals.avgMttrMinutes)}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.completedPm} / {totals.totalPm}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.pmCompletionPct === null ? '-' : `${totals.pmCompletionPct}%`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.assetHealthPct === null ? '-' : `${totals.assetHealthPct}%`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.compositeScore === null ? '-' : totals.compositeScore}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-[11px] text-slate-500">
              Skor Komposit dihitung dari rata-rata persentase yang tersedia antara Kepatuhan SLA, Penyelesaian PM, dan Checklist Kondisi Baik. S/T = Selesai / Total.
            </p>
          </div>
        </>
      )}
    </section>
  );
};
