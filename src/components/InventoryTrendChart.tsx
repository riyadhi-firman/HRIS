import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  TrendingUp,
} from 'lucide-react';
import { StockMovement, ToolMaterialItem } from '../types';

interface InventoryTrendChartProps {
  stockMovements: StockMovement[];
  items: ToolMaterialItem[];
  inventoryTypes: string[];
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function formatNumID(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(val);
}

interface MonthlyPoint {
  month: string;
  monthIndex: number;
  masuk: number;
  keluar: number;
  net: number;
  txCount: number;
}

export const InventoryTrendChart: React.FC<InventoryTrendChartProps> = ({
  stockMovements,
  items,
  inventoryTypes,
}) => {
  const itemTypeById = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((it) => map.set(it.id, it.type));
    return map;
  }, [items]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    const currentYear = String(new Date().getFullYear());
    years.add(currentYear);
    stockMovements.forEach((m) => {
      if (m.date && /^\d{4}-\d{2}-\d{2}/.test(m.date)) {
        years.add(m.date.slice(0, 4));
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [stockMovements]);

  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const latestMovementYear = stockMovements
      .map((m) => m.date?.slice(0, 4))
      .filter((y): y is string => Boolean(y && /^\d{4}$/.test(y)))
      .sort((a, b) => b.localeCompare(a))[0];
    return latestMovementYear || String(new Date().getFullYear());
  });
  const [filterType, setFilterType] = useState<string>('all');
  const [metricMode, setMetricMode] = useState<'qty' | 'count'>('qty');
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');
  const [collapsed, setCollapsed] = useState(false);

  const effectiveYear = availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0];

  const { monthlyData, totals, topItems, hasData } = useMemo(() => {
    const buckets: MonthlyPoint[] = MONTH_SHORT_ID.map((label, idx) => ({
      month: label,
      monthIndex: idx,
      masuk: 0,
      keluar: 0,
      net: 0,
      txCount: 0,
    }));

    const itemStats = new Map<
      string,
      { id: string; name: string; unit: string; masuk: number; keluar: number; tx: number }
    >();

    let totalIn = 0;
    let totalOut = 0;
    let totalTx = 0;

    for (const m of stockMovements) {
      if (!m.date || !m.date.startsWith(`${effectiveYear}-`)) continue;
      if (filterType !== 'all') {
        const type = itemTypeById.get(m.itemId) ?? '';
        if (type !== filterType) continue;
      }
      const monthNum = Number(m.date.slice(5, 7));
      if (!monthNum || monthNum < 1 || monthNum > 12) continue;
      const bucket = buckets[monthNum - 1];
      const absQty = Math.abs(Number(m.qtyChange) || 0);
      const isOut = m.qtyChange < 0 || m.type === 'out';
      const isIn = m.qtyChange > 0 || (m.type === 'in' && m.qtyChange >= 0);

      if (!isIn && !isOut) continue;

      const deltaVal = metricMode === 'qty' ? absQty : 1;
      if (isOut) {
        bucket.keluar = Math.round((bucket.keluar + deltaVal) * 100) / 100;
        totalOut = Math.round((totalOut + deltaVal) * 100) / 100;
      } else {
        bucket.masuk = Math.round((bucket.masuk + deltaVal) * 100) / 100;
        totalIn = Math.round((totalIn + deltaVal) * 100) / 100;
      }
      bucket.txCount += 1;
      totalTx += 1;

      const key = m.itemId || m.itemName;
      const prev = itemStats.get(key) ?? {
        id: key,
        name: m.itemName,
        unit: m.unit || 'Unit',
        masuk: 0,
        keluar: 0,
        tx: 0,
      };
      if (isOut) {
        prev.keluar = Math.round((prev.keluar + absQty) * 100) / 100;
      } else {
        prev.masuk = Math.round((prev.masuk + absQty) * 100) / 100;
      }
      prev.tx += 1;
      itemStats.set(key, prev);
    }

    buckets.forEach((b) => {
      b.net = Math.round((b.masuk - b.keluar) * 100) / 100;
    });

    const top = Array.from(itemStats.values())
      .sort((a, b) =>
        metricMode === 'qty'
          ? b.masuk + b.keluar - (a.masuk + a.keluar)
          : b.tx - a.tx,
      )
      .slice(0, 5);

    return {
      monthlyData: buckets,
      totals: {
        in: totalIn,
        out: totalOut,
        net: Math.round((totalIn - totalOut) * 100) / 100,
        tx: totalTx,
      },
      topItems: top,
      hasData: totalTx > 0,
    };
  }, [stockMovements, effectiveYear, filterType, itemTypeById, metricMode]);

  const maxTopTotal = useMemo(
    () =>
      Math.max(
        1,
        ...topItems.map((it) => (metricMode === 'qty' ? it.masuk + it.keluar : it.tx)),
      ),
    [topItems, metricMode],
  );

  const unitSuffix = metricMode === 'count' ? ' transaksi' : ' unit';

  return (
    <section className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#163A6C]/10 text-[#163A6C]">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 sm:text-sm">
              Tren Keluar-Masuk Tool &amp; Material Bulanan
            </h3>
            <p className="text-[11px] text-slate-500">
              Visualisasi mutasi stok per bulan dari PO, restock, permintaan gudang, peminjaman, dan stock opname
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={effectiveYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Pilih Tahun Grafik"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label="Filter Jenis Barang Grafik"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Jenis</option>
            {inventoryTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setMetricMode('qty')}
              className={`h-7 rounded-md px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                metricMode === 'qty'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Qty
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`h-7 rounded-md px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                metricMode === 'count'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Transaksi
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setChartType('bar')}
              title="Grafik Batang"
              aria-label="Grafik Batang"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                chartType === 'bar'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setChartType('area')}
              title="Grafik Garis / Area"
              aria-label="Grafik Garis / Area"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                chartType === 'area'
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Tampilkan grafik' : 'Sembunyikan grafik'}
            aria-label={collapsed ? 'Tampilkan grafik' : 'Sembunyikan grafik'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 sm:p-5">
          {/* Compact totals row */}
          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-700" />
              <span className="text-emerald-900">Masuk:</span>
              <strong className="font-mono font-bold text-emerald-800 tabular-nums">
                +{formatNumID(totals.in)}
              </strong>
              <span className="text-[10px] text-emerald-700">{unitSuffix}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5">
              <ArrowUpRight className="h-3.5 w-3.5 text-rose-700" />
              <span className="text-rose-900">Keluar:</span>
              <strong className="font-mono font-bold text-rose-800 tabular-nums">
                -{formatNumID(totals.out)}
              </strong>
              <span className="text-[10px] text-rose-700">{unitSuffix}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span className="text-slate-600">Selisih Bersih:</span>
              <strong
                className={`font-mono font-bold tabular-nums ${
                  totals.net > 0
                    ? 'text-emerald-700'
                    : totals.net < 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                }`}
              >
                {totals.net > 0 ? `+${formatNumID(totals.net)}` : formatNumID(totals.net)}
              </strong>
            </div>
            <span className="text-[11px] text-slate-500">
              Total <strong className="font-mono text-slate-800 tabular-nums">{totals.tx}</strong> mutasi pada tahun {effectiveYear}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_270px]">
            {/* Recharts Main Visualization */}
            <div className="relative h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'bar' ? (
                  <BarChart
                    data={monthlyData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      width={42}
                    />
                    <Tooltip
                      cursor={{ fill: '#f1f5f9' }}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                      }}
                      formatter={(value, name) => [
                        `${formatNumID(Number(value) || 0)}${unitSuffix}`,
                        name === 'masuk' ? 'Barang Masuk' : 'Barang Keluar',
                      ]}
                      labelFormatter={(label) => `${label} ${effectiveYear}`}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      formatter={(val) =>
                        val === 'masuk' ? 'Barang Masuk' : 'Barang Keluar'
                      }
                    />
                    <Bar
                      dataKey="masuk"
                      name="masuk"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      dataKey="keluar"
                      name="keluar"
                      fill="#e11d48"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={monthlyData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="invInGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="invOutGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e11d48" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                      }}
                      formatter={(value, name) => [
                        `${formatNumID(Number(value) || 0)}${unitSuffix}`,
                        name === 'masuk' ? 'Barang Masuk' : 'Barang Keluar',
                      ]}
                      labelFormatter={(label) => `${label} ${effectiveYear}`}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      formatter={(val) =>
                        val === 'masuk' ? 'Barang Masuk' : 'Barang Keluar'
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="masuk"
                      name="masuk"
                      stroke="#059669"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#invInGrad)"
                      activeDot={{ r: 4 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="keluar"
                      name="keluar"
                      stroke="#e11d48"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#invOutGrad)"
                      activeDot={{ r: 4 }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>

              {!hasData && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white/90 px-4 py-2.5 text-center shadow-xs">
                    <p className="text-xs font-semibold text-slate-700">
                      Belum ada mutasi stok pada tahun {effectiveYear}
                      {filterType !== 'all' ? ` (${filterType})` : ''}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      Catat restock, PO diterima, peminjaman, atau barang keluar/kembali gudang agar grafik terisi otomatis.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Side summary: Top 5 most active items */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div>
                <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Item Paling Aktif ({effectiveYear})
                </h4>
                {topItems.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-slate-400">
                    Belum ada aktivitas item.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {topItems.map((it) => {
                      const totalVal =
                        metricMode === 'qty' ? it.masuk + it.keluar : it.tx;
                      const pct = Math.max(4, Math.round((totalVal / maxTopTotal) * 100));
                      return (
                        <div key={it.id} className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="truncate font-semibold text-slate-800"
                              title={it.name}
                            >
                              {it.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-bold text-slate-600 tabular-nums">
                              {metricMode === 'qty'
                                ? `${formatNumID(totalVal)} ${it.unit}`
                                : `${it.tx}x`}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-[#163A6C]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                            <span className="text-emerald-700">
                              +{formatNumID(it.masuk)} masuk
                            </span>
                            <span className="text-rose-700">
                              -{formatNumID(it.keluar)} keluar
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
