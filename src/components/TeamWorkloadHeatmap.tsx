import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { Division, Employee, Holiday, ScheduleMap, WorkTask } from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';

interface TeamWorkloadHeatmapProps {
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  workTasks: WorkTask[];
  todayISO: string;
}

const OFF_LABELS: Record<string, string> = {
  L: 'Libur',
  C: 'Cuti',
  S: 'Sakit',
  I: 'Izin',
};

const DAY_NAMES_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y || new Date().getFullYear(), (m || 1) - 1, (d || 1) + delta);
  return formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export const TeamWorkloadHeatmap: React.FC<TeamWorkloadHeatmapProps> = ({
  divisions,
  employees,
  schedules,
  holidays,
  workTasks,
  todayISO,
}) => {
  const [startDate, setStartDate] = useState(todayISO);
  const [rangeDays, setRangeDays] = useState<7 | 14 | 21>(14);
  const [filterDivisionId, setFilterDivisionId] = useState('all');

  const orderedDivisions = useMemo(
    () => getTreeOrderedDivisions(divisions),
    [divisions],
  );
  const divisionMap = useMemo(
    () => new Map(divisions.map((d) => [d.id, d])),
    [divisions],
  );
  const holidayMap = useMemo(
    () => new Map(holidays.map((h) => [h.date, h])),
    [holidays],
  );

  const dates = useMemo(
    () =>
      Array.from({ length: rangeDays }, (_, i) => {
        const iso = addDaysISO(startDate, i);
        const [y, m, d] = iso.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return {
          iso,
          dayNum: d,
          dowLabel: DAY_NAMES_SHORT[dt.getDay()],
          isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
          holiday: holidayMap.get(iso),
        };
      }),
    [startDate, rangeDays, holidayMap],
  );

  const scopedEmployees = useMemo(() => {
    const allowedDivs =
      filterDivisionId === 'all'
        ? null
        : getDivisionSubtreeIds(divisions, filterDivisionId);
    return employees
      .filter((e) => e.status === 'Aktif' && (!allowedDivs || allowedDivs.has(e.divisionId)))
      .sort((a, b) => {
        const da = divisionMap.get(a.divisionId)?.name ?? '';
        const db = divisionMap.get(b.divisionId)?.name ?? '';
        return da.localeCompare(db) || a.name.localeCompare(b.name);
      });
  }, [employees, filterDivisionId, divisions, divisionMap]);

  const taskCountsByEmpDate = useMemo(() => {
    const map = new Map<string, WorkTask[]>();
    workTasks.forEach((t) => {
      if (t.status === 'Ditunda') return;
      t.assigneeIds.forEach((empId) => {
        const key = `${empId}|${t.date}`;
        const existing = map.get(key);
        if (existing) existing.push(t);
        else map.set(key, [t]);
      });
    });
    return map;
  }, [workTasks]);

  const getCellMeta = (empId: string, dateISO: string) => {
    const monthKey = dateISO.slice(0, 7);
    const dayStr = String(Number(dateISO.slice(8, 10)));
    const shiftCode = schedules[monthKey]?.[empId]?.[dayStr] ?? '';
    const tasks = taskCountsByEmpDate.get(`${empId}|${dateISO}`) ?? [];
    const activeCount = tasks.filter((t) => t.status !== 'Selesai').length;
    const totalCount = tasks.length;
    const isOff = Boolean(shiftCode && OFF_LABELS[shiftCode]);
    return { shiftCode, isOff, tasks, activeCount, totalCount };
  };

  const todayStats = useMemo(() => {
    let available = 0;
    let busy = 0;
    let overloaded = 0;
    let off = 0;
    scopedEmployees.forEach((e) => {
      const cell = getCellMeta(e.id, todayISO);
      if (cell.isOff) off++;
      else if (cell.totalCount >= 3) overloaded++;
      else if (cell.totalCount >= 1) busy++;
      else available++;
    });
    return { available, busy, overloaded, off };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedEmployees, schedules, taskCountsByEmpDate, todayISO]);

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{scopedEmployees.length}</strong>{' '}
          personel aktif
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-emerald-700 tabular-nums">{todayStats.available}</strong>{' '}
          tersedia hari ini
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-blue-700 tabular-nums">{todayStats.busy}</strong>{' '}
          terjadwal (1–2 tugas)
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-rose-700 tabular-nums">{todayStats.overloaded}</strong>{' '}
          padat / overload (≥3)
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-slate-700 tabular-nums">{todayStats.off}</strong>{' '}
          libur / cuti / sakit
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStartDate(addDaysISO(startDate, -rangeDays))}
            aria-label="Periode sebelumnya"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value || todayISO)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setStartDate(addDaysISO(startDate, rangeDays))}
            aria-label="Periode berikutnya"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setStartDate(todayISO)}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Hari Ini
          </button>

          <select
            value={rangeDays}
            onChange={(e) => setRangeDays(Number(e.target.value) as 7 | 14 | 21)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value={7}>7 Hari</option>
            <option value={14}>14 Hari</option>
            <option value={21}>21 Hari</option>
          </select>

          <select
            value={filterDivisionId}
            onChange={(e) => setFilterDivisionId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {orderedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
            0 Tersedia
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-100 px-2 py-0.5 text-blue-900">
            1 Normal
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-amber-900">
            2 Padat
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-500 px-2 py-0.5 text-white">
            ≥3 Overload
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-200 px-2 py-0.5 text-slate-600">
            L/C/S/I Off
          </span>
        </div>
      </div>

      {/* Heatmap Matrix */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="roster-scroll overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                <th className="sticky left-0 z-10 min-w-[200px] border-r border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left">
                  Karyawan / Divisi
                </th>
                {dates.map((d) => (
                  <th
                    key={d.iso}
                    className={`min-w-[46px] border-r border-slate-200 px-1 py-2 text-center ${
                      d.iso === todayISO
                        ? 'bg-[#163A6C] text-white'
                        : d.holiday || d.isWeekend
                          ? 'bg-rose-50 text-rose-700'
                          : ''
                    }`}
                    title={d.holiday ? `${formatDisplayDateID(d.iso)} — ${d.holiday.name}` : formatDisplayDateID(d.iso)}
                  >
                    <span className="block text-[9px] font-semibold opacity-80">{d.dowLabel}</span>
                    <span className="font-mono text-[11px] tabular-nums">{d.dayNum}</span>
                  </th>
                ))}
                <th className="min-w-[60px] px-2 py-2 text-center">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={dates.length + 2} className="px-4 py-12 text-center text-slate-500">
                    <Users className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    Belum ada karyawan aktif pada divisi ini.
                  </td>
                </tr>
              ) : (
                scopedEmployees.map((emp) => {
                  const div = divisionMap.get(emp.divisionId);
                  let rowTotal = 0;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3.5 py-2">
                        <p className="truncate font-bold text-slate-900">{emp.name}</p>
                        <p className="truncate text-[10px] text-slate-500">
                          {div ? `${div.code} · ${div.name}` : emp.position}
                        </p>
                      </td>
                      {dates.map((d) => {
                        const cell = getCellMeta(emp.id, d.iso);
                        rowTotal += cell.totalCount;
                        const taskListTitle = cell.tasks
                          .map((t) => `• ${t.title} (${t.status})`)
                          .join('\n');
                        const tooltip = [
                          `${emp.name} — ${formatDisplayDateID(d.iso)}`,
                          cell.shiftCode ? `Shift: ${OFF_LABELS[cell.shiftCode] ?? `Shift ${cell.shiftCode}`}` : 'Shift: Reguler',
                          cell.totalCount > 0 ? `Tugas (${cell.totalCount}):\n${taskListTitle}` : 'Tidak ada tugas (Tersedia)',
                        ].join('\n');

                        let cellClass = 'bg-emerald-50/60 text-emerald-700';
                        let displayText = cell.shiftCode && !cell.isOff ? `·` : '0';

                        if (cell.isOff && cell.totalCount > 0) {
                          cellClass = 'bg-rose-600 text-white font-bold';
                          displayText = `${cell.shiftCode}!${cell.totalCount}`;
                        } else if (cell.isOff) {
                          cellClass = 'bg-slate-200/80 text-slate-600 font-semibold';
                          displayText = cell.shiftCode;
                        } else if (cell.totalCount >= 3) {
                          cellClass = 'bg-rose-500 text-white font-bold';
                          displayText = String(cell.totalCount);
                        } else if (cell.totalCount === 2) {
                          cellClass = 'bg-amber-200 text-amber-950 font-bold';
                          displayText = '2';
                        } else if (cell.totalCount === 1) {
                          cellClass = 'bg-blue-100 text-blue-900 font-bold';
                          displayText = '1';
                        }

                        return (
                          <td
                            key={d.iso}
                            title={tooltip}
                            className={`border-r border-slate-100 p-1 text-center font-mono text-[11px] tabular-nums ${
                              d.iso === todayISO ? 'ring-1 ring-inset ring-[#163A6C]/30' : ''
                            }`}
                          >
                            <div className={`mx-auto flex h-7 min-w-[32px] items-center justify-center rounded ${cellClass}`}>
                              {displayText}
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center font-mono text-xs font-extrabold tabular-nums text-slate-800">
                        {rowTotal}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
