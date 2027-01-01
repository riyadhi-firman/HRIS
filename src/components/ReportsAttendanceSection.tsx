import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  CalendarCheck2,
  Clock,
  FileDown,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  AttendanceAggregateTotals,
  AttendanceTrendPoint,
  DivisionAttendanceMetrics,
} from '../utils/attendanceAnalytics';
import { exportAttendanceDivisionAnalyticsPdf } from '../utils/pdfExport';

type SortKey = 'discipline' | 'attendance' | 'punctuality' | 'late';

interface ReportsAttendanceSectionProps {
  companyName: string;
  periodLabel: string;
  rows: DivisionAttendanceMetrics[];
  totals: AttendanceAggregateTotals;
  trendSeries: AttendanceTrendPoint[];
  trendGranularity: 'daily' | 'monthly';
  canExport?: boolean;
}

function getScoreBadgeClass(pct: number | null): string {
  if (pct === null) return 'border-slate-200 bg-slate-50 text-slate-500';
  if (pct >= 90) return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (pct >= 75) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-rose-200 bg-rose-50 text-rose-700';
}

function shortDivisionLabel(row: DivisionAttendanceMetrics): string {
  if (row.divisionCode && row.divisionCode !== '-' && row.divisionCode.length <= 8) {
    return row.divisionCode;
  }
  return row.divisionName.length > 12 ? `${row.divisionName.slice(0, 11)}…` : row.divisionName;
}

export const ReportsAttendanceSection: React.FC<ReportsAttendanceSectionProps> = ({
  companyName,
  periodLabel,
  rows,
  totals,
  trendSeries,
  trendGranularity,
  canExport = true,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('discipline');
  const [trendMode, setTrendMode] = useState<'composition' | 'rate'>('composition');
  const [divChartMode, setDivChartMode] = useState<'rate' | 'composition'>('rate');

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortKey === 'attendance') {
        return (
          (b.attendanceRatePct ?? -1) - (a.attendanceRatePct ?? -1) ||
          b.activeDays - a.activeDays
        );
      }
      if (sortKey === 'punctuality') {
        return (
          (b.punctualityPct ?? -1) - (a.punctualityPct ?? -1) ||
          b.attendedDays - a.attendedDays
        );
      }
      if (sortKey === 'late') {
        return b.terlambat - a.terlambat || b.totalLateMinutes - a.totalLateMinutes;
      }
      return (
        (b.disciplineScore ?? -1) - (a.disciplineScore ?? -1) ||
        (b.attendanceRatePct ?? -1) - (a.attendanceRatePct ?? -1) ||
        b.activeDays - a.activeDays
      );
    });
    return copy;
  }, [rows, sortKey]);

  const topDivision = useMemo(() => {
    const scored = rows.filter((r) => r.disciplineScore !== null);
    if (scored.length === 0) return null;
    return scored
      .slice()
      .sort((a, b) => (b.disciplineScore ?? 0) - (a.disciplineScore ?? 0))[0];
  }, [rows]);

  const divisionChartData = useMemo(
    () =>
      sortedRows.map((r) => ({
        divisi: shortDivisionLabel(r),
        fullName: r.divisionName,
        attendanceRatePct: r.attendanceRatePct ?? 0,
        punctualityPct: r.punctualityPct ?? 0,
        disciplineScore: r.disciplineScore ?? 0,
        hadir: r.hadir,
        terlambat: r.terlambat,
        excused: r.sakit + r.izin + r.cuti,
        alpha: r.alpha,
      })),
    [sortedRows],
  );

  const hasData = totals.activeDays > 0 || rows.length > 0;

  const handleExportPdf = () => {
    exportAttendanceDivisionAnalyticsPdf({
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
            <CalendarCheck2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Analisis Tren Absensi &amp; Tingkat Kedisiplinan per Divisi
            </h3>
            <p className="text-xs text-slate-500">
              Tren kehadiran {trendGranularity === 'daily' ? 'harian' : 'bulanan'}, ketepatan waktu, keterlambatan, dan skor kedisiplinan · {periodLabel}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {topDivision && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800">
              <Award className="h-3.5 w-3.5" />
              Terdisiplin: {topDivision.divisionName} ({topDivision.disciplineScore})
            </span>
          )}
          {canExport && (
            <button
              type="button"
              onClick={handleExportPdf}
              title="Unduh analisis absensi & kedisiplinan per divisi dalam format PDF"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF Absensi
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Hari Kerja Tercatat
            </p>
            <CalendarCheck2 className="h-4 w-4 text-[#163A6C]" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#163A6C]">
            {totals.activeDays}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {totals.employeeCount} karyawan · {totals.libur} hari libur di luar hitungan
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Tingkat Kehadiran
            </p>
            <TrendingUp className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-800">
            {totals.attendanceRatePct === null ? '-' : `${totals.attendanceRatePct}%`}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700/85">
            {totals.attendedDays} hadir dari {totals.activeDays} hari aktif
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Ketepatan Waktu
            </p>
            <Clock className="h-4 w-4 text-amber-700" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold tabular-nums text-amber-900">
              {totals.punctualityPct === null ? '-' : `${totals.punctualityPct}%`}
            </span>
            {totals.avgLateMinutes !== null && (
              <span className="font-mono text-xs font-semibold tabular-nums text-amber-700">
                (avg +{totals.avgLateMinutes}m)
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-amber-800/80">
            {totals.hadir} tepat waktu · {totals.terlambat} terlambat
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Skor Kedisiplinan
            </p>
            {totals.alpha > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-blue-700" />
            )}
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-blue-900">
            {totals.disciplineScore === null ? '-' : totals.disciplineScore}
          </p>
          <p className="mt-0.5 text-xs text-blue-800/80">
            {totals.alpha} alpha · S:{totals.sakit} I:{totals.izin} C:{totals.cuti}
          </p>
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <CalendarCheck2 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            Belum ada catatan absensi pada periode {periodLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Catat atau impor data absensi di modul Absensi, atau pilih bulan lain / Semua Periode untuk menampilkan tren kedisiplinan.
          </p>
        </div>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* Chart 1: Attendance Trend */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Tren Absensi {trendGranularity === 'daily' ? 'Harian' : 'Bulanan'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {trendMode === 'composition'
                      ? 'Distribusi hadir tepat waktu, terlambat, izin/sakit/cuti, dan alpha'
                      : 'Pergerakan % kehadiran, % ketepatan waktu, dan skor kedisiplinan'}
                  </p>
                </div>
                <div className="no-print inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTrendMode('composition')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                      trendMode === 'composition'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Komposisi
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('rate')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                      trendMode === 'rate'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tren %
                  </button>
                </div>
              </div>

              {trendSeries.length === 0 ? (
                <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
                  Hanya terdapat log Libur pada periode ini.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {trendMode === 'composition' ? (
                      <BarChart
                        data={trendSeries}
                        margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          formatter={(value, name) => [
                            `${value} log`,
                            name === 'hadir'
                              ? 'Hadir Tepat Waktu'
                              : name === 'terlambat'
                                ? 'Terlambat'
                                : name === 'excused'
                                  ? 'Sakit / Izin / Cuti'
                                  : 'Alpha',
                          ]}
                          labelFormatter={(_label, payload) =>
                            String(payload?.[0]?.payload?.fullLabel ?? _label)
                          }
                          contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: 11 }}
                          formatter={(v) =>
                            v === 'hadir'
                              ? 'Tepat Waktu'
                              : v === 'terlambat'
                                ? 'Terlambat'
                                : v === 'excused'
                                  ? 'Sakit/Izin/Cuti'
                                  : 'Alpha'
                          }
                        />
                        <Bar dataKey="hadir" stackId="att" fill="#059669" maxBarSize={28} />
                        <Bar dataKey="terlambat" stackId="att" fill="#F59E0B" maxBarSize={28} />
                        <Bar dataKey="excused" stackId="att" fill="#0D9488" maxBarSize={28} />
                        <Bar
                          dataKey="alpha"
                          stackId="att"
                          fill="#E11D48"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    ) : (
                      <LineChart
                        data={trendSeries}
                        margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                        <Tooltip
                          formatter={(value, name) => [
                            `${value}%`,
                            name === 'attendanceRatePct'
                              ? 'Kehadiran'
                              : name === 'punctualityPct'
                                ? 'Ketepatan Waktu'
                                : 'Skor Kedisiplinan',
                          ]}
                          labelFormatter={(_label, payload) =>
                            String(payload?.[0]?.payload?.fullLabel ?? _label)
                          }
                          contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: 11 }}
                          formatter={(v) =>
                            v === 'attendanceRatePct'
                              ? 'Kehadiran %'
                              : v === 'punctualityPct'
                                ? 'Ketepatan Waktu %'
                                : 'Skor Disiplin'
                          }
                        />
                        <Line
                          type="monotone"
                          dataKey="attendanceRatePct"
                          stroke="#059669"
                          strokeWidth={2.2}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="punctualityPct"
                          stroke="#D97706"
                          strokeWidth={2.2}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="disciplineScore"
                          stroke="#163A6C"
                          strokeWidth={2.5}
                          dot={{ r: 3.5 }}
                          activeDot={{ r: 5.5 }}
                        />
                      </LineChart>
                    )}
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 2: Discipline Comparison per Division */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    {divChartMode === 'rate'
                      ? 'Perbandingan Kedisiplinan per Divisi (%)'
                      : 'Komposisi Status Absensi per Divisi'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {divChartMode === 'rate'
                      ? 'Evaluasi tingkat kehadiran, ketepatan waktu, dan skor disiplin tiap divisi'
                      : 'Volume hari hadir, terlambat, sakit/izin/cuti, dan alpha tiap divisi'}
                  </p>
                </div>
                <div className="no-print inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDivChartMode('rate')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                      divChartMode === 'rate'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tingkat %
                  </button>
                  <button
                    type="button"
                    onClick={() => setDivChartMode('composition')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                      divChartMode === 'composition'
                        ? 'bg-[#163A6C] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Status
                  </button>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {divChartMode === 'rate' ? (
                    <BarChart
                      data={divisionChartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                      <Tooltip
                        formatter={(value, name) => [
                          name === 'disciplineScore' ? `${value}` : `${value}%`,
                          name === 'attendanceRatePct'
                            ? 'Kehadiran'
                            : name === 'punctualityPct'
                              ? 'Ketepatan Waktu'
                              : 'Skor Disiplin',
                        ]}
                        labelFormatter={(_label, payload) =>
                          String(payload?.[0]?.payload?.fullName ?? _label)
                        }
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(v) =>
                          v === 'attendanceRatePct'
                            ? 'Kehadiran'
                            : v === 'punctualityPct'
                              ? 'Ketepatan Waktu'
                              : 'Skor Disiplin'
                        }
                      />
                      <Bar dataKey="attendanceRatePct" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="punctualityPct" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="disciplineScore" fill="#163A6C" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    </BarChart>
                  ) : (
                    <BarChart
                      data={divisionChartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        formatter={(value, name) => [
                          `${value} log`,
                          name === 'hadir'
                            ? 'Hadir Tepat Waktu'
                            : name === 'terlambat'
                              ? 'Terlambat'
                              : name === 'excused'
                                ? 'Sakit / Izin / Cuti'
                                : 'Alpha',
                        ]}
                        labelFormatter={(_label, payload) =>
                          String(payload?.[0]?.payload?.fullName ?? _label)
                        }
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(v) =>
                          v === 'hadir'
                            ? 'Tepat Waktu'
                            : v === 'terlambat'
                              ? 'Terlambat'
                              : v === 'excused'
                                ? 'Sakit/Izin/Cuti'
                                : 'Alpha'
                        }
                      />
                      <Bar dataKey="hadir" stackId="div" fill="#059669" maxBarSize={30} />
                      <Bar dataKey="terlambat" stackId="div" fill="#F59E0B" maxBarSize={30} />
                      <Bar dataKey="excused" stackId="div" fill="#0D9488" maxBarSize={30} />
                      <Bar
                        dataKey="alpha"
                        stackId="div"
                        fill="#E11D48"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={30}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Sortable Per-Division Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-2.5 text-white">
              <h4 className="inline-flex items-center gap-2 text-xs font-bold">
                <CalendarCheck2 className="h-4 w-4" />
                Tabel Komparatif Absensi &amp; Kedisiplinan per Divisi
              </h4>
              <div className="no-print flex flex-wrap items-center gap-1 text-[11px]">
                <span className="mr-1 text-blue-100">Urutkan:</span>
                {(
                  [
                    { id: 'discipline', label: 'Disiplin' },
                    { id: 'attendance', label: '% Hadir' },
                    { id: 'punctuality', label: '% Tepat' },
                    { id: 'late', label: 'Terlambat' },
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
              <table className="w-full min-w-[920px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold">#</th>
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">Divisi</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">Karyawan</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">Hadir</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">Terlambat</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">Avg Telat</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">S / I / C</th>
                    <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold">Alpha</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">% Hadir</th>
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">% Tepat</th>
                    <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">Skor Disiplin</th>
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
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                        {row.employeeCount}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-bold tabular-nums text-emerald-700">
                        {row.hadir}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        <span className={row.terlambat > 0 ? 'font-bold text-amber-700' : 'text-slate-400'}>
                          {row.terlambat}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                        {row.avgLateMinutes === null ? '-' : `${row.avgLateMinutes} mnt`}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-600">
                        {row.sakit} / {row.izin} / {row.cuti}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.alpha > 0 ? (
                          <span className="badge-transition inline-flex items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            {row.alpha}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getScoreBadgeClass(row.attendanceRatePct)}`}
                        >
                          {row.attendanceRatePct === null ? '-' : `${row.attendanceRatePct}%`}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getScoreBadgeClass(row.punctualityPct)}`}
                        >
                          {row.punctualityPct === null ? '-' : `${row.punctualityPct}%`}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center">
                        <span
                          className={`badge-transition inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-extrabold ${getScoreBadgeClass(row.disciplineScore)}`}
                        >
                          {row.disciplineScore === null ? '-' : row.disciplineScore}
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
                      {totals.employeeCount}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-emerald-700">
                      {totals.hadir}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-amber-700">
                      {totals.terlambat}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.avgLateMinutes === null ? '-' : `${totals.avgLateMinutes} mnt`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.sakit} / {totals.izin} / {totals.cuti}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-rose-700">
                      {totals.alpha}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.attendanceRatePct === null ? '-' : `${totals.attendanceRatePct}%`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.punctualityPct === null ? '-' : `${totals.punctualityPct}%`}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      {totals.disciplineScore === null ? '-' : totals.disciplineScore}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-[11px] text-slate-500">
              Skor Disiplin (0–100) dihitung dari hari kerja wajib: Hadir tepat waktu = 100 poin, Terlambat = 70 poin, Alpha = 0 poin (Sakit, Izin, Cuti, dan Libur tidak mengurangi skor). % Hadir = (Hadir + Terlambat) ÷ hari aktif; % Tepat = Hadir ÷ (Hadir + Terlambat).
            </p>
          </div>
        </>
      )}
    </section>
  );
};
