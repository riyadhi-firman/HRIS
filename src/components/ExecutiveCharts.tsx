import React, { useMemo } from 'react';
import {
  AttendanceMap,
  Division,
  Employee,
  OvertimeRequest,
  ScheduleMap,
  ShiftCode,
  WorkTask,
} from '../types';
import { computeLateMinutes, addDaysISO } from '../utils/attendance';

interface ExecutiveChartsProps {
  employees: Employee[];
  divisions: Division[];
  workTasks: WorkTask[];
  attendance: AttendanceMap;
  schedules: ScheduleMap;
  overtimeRequests: OvertimeRequest[];
  todayISO: string;
}

export const ExecutiveCharts: React.FC<ExecutiveChartsProps> = ({
  employees,
  divisions,
  workTasks,
  attendance,
  schedules,
  overtimeRequests,
  todayISO,
}) => {
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Aktif'),
    [employees],
  );

  const empMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const divMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  // 1. Attendance Trend (last 14 days ending todayISO, or latest recorded date)
  const attendanceTrend = useMemo(() => {
    const datesWithData = Object.keys(attendance).sort();
    const anchor =
      datesWithData.length > 0 && datesWithData[datesWithData.length - 1] > todayISO
        ? datesWithData[datesWithData.length - 1]
        : todayISO;
    const days: Array<{
      dateISO: string;
      label: string;
      hadir: number;
      terlambat: number;
      alpha: number;
      total: number;
    }> = [];

    for (let i = 13; i >= 0; i--) {
      const iso = addDaysISO(anchor, -i);
      const dayRec = attendance[iso] ?? {};
      let hadir = 0;
      let terlambat = 0;
      let alpha = 0;
      Object.values(dayRec).forEach((rec) => {
        if (rec.status === 'Hadir') hadir += 1;
        else if (rec.status === 'Terlambat') terlambat += 1;
        else if (rec.status === 'Alpha') alpha += 1;
      });
      days.push({
        dateISO: iso,
        label: iso.slice(8, 10) + '/' + iso.slice(5, 7),
        hadir,
        terlambat,
        alpha,
        total: hadir + terlambat + alpha,
      });
    }
    const maxTotal = Math.max(1, ...days.map((d) => d.total));
    const hasAny = days.some((d) => d.total > 0);
    return { days, maxTotal, hasAny };
  }, [attendance, todayISO]);

  // 2. Approved Overtime Hours per Division
  const overtimeByDiv = useMemo(() => {
    const totals = new Map<string, number>();
    overtimeRequests
      .filter((r) => r.status === 'Disetujui')
      .forEach((r) => {
        const emp = empMap.get(r.employeeId);
        const divName = emp ? (divMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi') : 'Lainnya';
        totals.set(divName, (totals.get(divName) ?? 0) + (Number(r.hours) || 0));
      });
    const list = Array.from(totals.entries())
      .map(([name, hours]) => ({ name, hours: Math.round(hours * 10) / 10 }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 6);
    const maxVal = Math.max(1, ...list.map((i) => i.hours));
    return { list, maxVal };
  }, [overtimeRequests, empMap, divMap]);

  // 3. Work Task / SPK Completion Donut
  const taskStats = useMemo(() => {
    const counts = {
      Selesai: 0,
      Berjalan: 0,
      Review: 0,
      Belum: 0,
      Ditunda: 0,
    };
    workTasks.forEach((t) => {
      if (t.status === 'Selesai') counts.Selesai += 1;
      else if (t.status === 'Berjalan') counts.Berjalan += 1;
      else if (t.status === 'Menunggu Review') counts.Review += 1;
      else if (t.status === 'Ditunda') counts.Ditunda += 1;
      else counts.Belum += 1;
    });
    const total = workTasks.length;
    const pctDone = total > 0 ? Math.round((counts.Selesai / total) * 100) : 0;

    const segments = [
      { key: 'Selesai', label: 'Selesai', value: counts.Selesai, color: '#059669' },
      { key: 'Berjalan', label: 'Berjalan', value: counts.Berjalan, color: '#2563EB' },
      { key: 'Review', label: 'Menunggu Review', value: counts.Review, color: '#7C3AED' },
      { key: 'Belum', label: 'Belum Mulai', value: counts.Belum, color: '#94A3B8' },
      { key: 'Ditunda', label: 'Ditunda', value: counts.Ditunda, color: '#F59E0B' },
    ];
    return { total, pctDone, segments };
  }, [workTasks]);

  // 4. Lateness Minutes per Division (from recorded attendance)
  const latenessByDiv = useMemo(() => {
    const totals = new Map<string, { minutes: number; count: number }>();
    const tolerance = (() => {
      try {
        const v = Number(window.localStorage.getItem('kelolakerja_att_tolerance_v1'));
        return Number.isFinite(v) && v >= 0 && v <= 120 ? v : 15;
      } catch {
        return 15;
      }
    })();

    Object.entries(attendance).forEach(([dateISO, dayRec]) => {
      const monthKey = dateISO.slice(0, 7);
      const dayKey = String(Number(dateISO.slice(8, 10)));
      Object.values(dayRec).forEach((rec) => {
        if (rec.status !== 'Hadir' && rec.status !== 'Terlambat') return;
        const emp = empMap.get(rec.employeeId);
        if (!emp) return;
        const schedCode = (schedules[monthKey]?.[emp.id]?.[dayKey] ?? '') as ShiftCode;
        const lateMin = computeLateMinutes(rec.checkIn, schedCode, tolerance);
        if (lateMin > 0 || rec.status === 'Terlambat') {
          const divName = divMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi';
          const prev = totals.get(divName) ?? { minutes: 0, count: 0 };
          totals.set(divName, {
            minutes: prev.minutes + lateMin,
            count: prev.count + 1,
          });
        }
      });
    });

    const list = Array.from(totals.entries())
      .map(([name, val]) => ({ name, minutes: val.minutes, count: val.count }))
      .sort((a, b) => b.minutes - a.minutes || b.count - a.count)
      .slice(0, 6);
    const maxVal = Math.max(1, ...list.map((i) => i.minutes || i.count));
    return { list, maxVal };
  }, [attendance, schedules, empMap, divMap]);

  // SVG Donut calculation
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const donutSlices = useMemo(() => {
    if (taskStats.total === 0) return [];
    let offset = 0;
    return taskStats.segments
      .filter((s) => s.value > 0)
      .map((s) => {
        const frac = s.value / taskStats.total;
        const dash = frac * circumference;
        const slice = { ...s, dash, offset };
        offset += dash;
        return slice;
      });
  }, [taskStats, circumference]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <h3 className="text-sm font-bold text-slate-900">Analitik & Grafik Eksekutif</h3>
        <span className="text-[11px] text-slate-500">
          {activeEmployees.length} karyawan aktif · {workTasks.length} total SPK/tugas
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 1. Attendance Trend */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-900">Tren Kehadiran 14 Hari</h4>
              <p className="text-[11px] text-slate-500">Distribusi hadir, terlambat, dan alpha</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Hadir
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Telat
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Alpha
              </span>
            </div>
          </div>

          {!attendanceTrend.hasAny ? (
            <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
              Belum ada log absensi dalam rentang 14 hari terakhir.
            </div>
          ) : (
            <div className="flex h-44 items-end gap-1.5 pt-3">
              {attendanceTrend.days.map((d) => {
                const hPct = (d.hadir / attendanceTrend.maxTotal) * 100;
                const tPct = (d.terlambat / attendanceTrend.maxTotal) * 100;
                const aPct = (d.alpha / attendanceTrend.maxTotal) * 100;
                return (
                  <div
                    key={d.dateISO}
                    title={`${d.dateISO}: Hadir ${d.hadir}, Terlambat ${d.terlambat}, Alpha ${d.alpha}`}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div className="flex h-[82%] w-full max-w-[26px] flex-col justify-end overflow-hidden rounded-t bg-slate-100">
                      {d.alpha > 0 && (
                        <div className="w-full bg-rose-500" style={{ height: `${aPct}%` }} />
                      )}
                      {d.terlambat > 0 && (
                        <div className="w-full bg-amber-400" style={{ height: `${tPct}%` }} />
                      )}
                      {d.hadir > 0 && (
                        <div className="w-full bg-emerald-500" style={{ height: `${hPct}%` }} />
                      )}
                    </div>
                    <span className="font-mono text-[9px] text-slate-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. SPK / Task Completion Donut */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h4 className="text-xs font-bold text-slate-900">Status Penyelesaian SPK / Tugas</h4>
            <p className="text-[11px] text-slate-500">Persentase pencapaian pekerjaan tercatat</p>
          </div>
          {taskStats.total === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
              Belum ada data pekerjaan / SPK.
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
              <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="16"
                  />
                  {donutSlices.map((s) => (
                    <circle
                      key={s.key}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={s.color}
                      strokeWidth="16"
                      strokeDasharray={`${s.dash} ${circumference}`}
                      strokeDashoffset={-s.offset}
                    >
                      <title>
                        {s.label}: {s.value}
                      </title>
                    </circle>
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-extrabold text-[#163A6C]">
                    {taskStats.pctDone}%
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">Selesai</span>
                </div>
              </div>
              <div className="w-full max-w-[200px] space-y-2 text-xs">
                {taskStats.segments.map((s) => (
                  <div key={s.key} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.label}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Approved Overtime per Division */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h4 className="text-xs font-bold text-slate-900">Beban Jam Lembur per Divisi</h4>
            <p className="text-[11px] text-slate-500">Total jam lembur yang telah disetujui</p>
          </div>
          {overtimeByDiv.list.length === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
              Belum ada pengajuan lembur yang disetujui.
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              {overtimeByDiv.list.map((item) => {
                const widthPct = Math.max(4, (item.hours / overtimeByDiv.maxVal) * 100);
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-slate-700">{item.name}</span>
                      <span className="shrink-0 font-mono font-bold text-[#163A6C]">
                        {item.hours} jam
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#163A6C]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. Lateness per Division */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h4 className="text-xs font-bold text-slate-900">Keterlambatan per Divisi</h4>
            <p className="text-[11px] text-slate-500">Akumulasi menit & kejadian terlambat</p>
          </div>
          {latenessByDiv.list.length === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
              Tidak ada catatan keterlambatan.
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              {latenessByDiv.list.map((item) => {
                const metric = item.minutes > 0 ? item.minutes : item.count;
                const widthPct = Math.max(4, (metric / latenessByDiv.maxVal) * 100);
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-slate-700">{item.name}</span>
                      <span className="shrink-0 font-mono font-bold text-amber-700">
                        {item.minutes} mnt ({item.count}x)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
