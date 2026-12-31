import React from 'react';
import { ChevronLeft, ChevronRight, FileText, ListChecks, Plus } from 'lucide-react';
import { Employee, Holiday, WorkTask } from '../../../types';
import {
  formatDateISO,
  formatDisplayDateID,
  MONTH_NAMES_TITLE_ID,
} from '../../../utils/date';
import { addDaysISO } from '../../../utils/sales';
import { CALENDAR_DAY_HEADERS, STATUS_STYLE } from '../workScheduleConfig';

export interface CalendarCell {
  dateISO: string | null;
  day: number | null;
  isWeekend: boolean;
}

interface WorkCalendarViewProps {
  todayISO: string;
  monthYear: number;
  monthIndex: number;
  calendarScope: 'month' | 'week';
  weekAnchorDate: string;
  calendarWeeks: CalendarCell[][];
  holidayMap: Map<string, Holiday>;
  filteredTasks: WorkTask[];
  employeeMap: Map<string, Employee>;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSetMonth: (year: number, monthIndex: number) => void;
  onSetWeekAnchorDate: (iso: string) => void;
  onSetCalendarScope: (scope: 'month' | 'week') => void;
  onOpenAddModal: (dateISO: string) => void;
  onEditTask: (task: WorkTask) => void;
  onOpenChecklist: (task: WorkTask) => void;
  onOpenSpk: (task: WorkTask) => void;
}

export const WorkCalendarView: React.FC<WorkCalendarViewProps> = ({
  todayISO,
  monthYear,
  monthIndex,
  calendarScope,
  weekAnchorDate,
  calendarWeeks,
  holidayMap,
  filteredTasks,
  employeeMap,
  onPrevMonth,
  onNextMonth,
  onSetMonth,
  onSetWeekAnchorDate,
  onSetCalendarScope,
  onOpenAddModal,
  onEditTask,
  onOpenChecklist,
  onOpenSpk,
}) => {
  const [wy, wm, wd] = weekAnchorDate.split('-').map(Number);
  const anchorDt = wy && wm && wd ? new Date(wy, wm - 1, wd) : new Date();
  const mondayOffset = (anchorDt.getDay() + 6) % 7;
  const weekStartDt = new Date(
    anchorDt.getFullYear(),
    anchorDt.getMonth(),
    anchorDt.getDate() - mondayOffset,
  );
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(
      weekStartDt.getFullYear(),
      weekStartDt.getMonth(),
      weekStartDt.getDate() + i,
    );
    const iso = formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
    return {
      iso,
      day: dt.getDate(),
      monthShort: MONTH_NAMES_TITLE_ID[dt.getMonth()]?.slice(0, 3) ?? '',
      label: CALENDAR_DAY_HEADERS[i],
      isWeekend: i >= 5,
    };
  });
  const weekLabel = `${formatDisplayDateID(weekDays[0].iso)} – ${formatDisplayDateID(weekDays[6].iso)}`;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (calendarScope === 'month') onPrevMonth();
              else onSetWeekAnchorDate(addDaysISO(weekAnchorDate, -7));
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="min-w-[180px] text-center text-sm font-bold text-slate-900">
            {calendarScope === 'month'
              ? `${MONTH_NAMES_TITLE_ID[monthIndex]} ${monthYear}`
              : weekLabel}
          </h3>
          <button
            type="button"
            onClick={() => {
              if (calendarScope === 'month') onNextMonth();
              else onSetWeekAnchorDate(addDaysISO(weekAnchorDate, 7));
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const n = new Date();
              onSetMonth(n.getFullYear(), n.getMonth());
              onSetWeekAnchorDate(todayISO);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Hari Ini
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => onSetCalendarScope('month')}
            className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
              calendarScope === 'month'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => onSetCalendarScope('week')}
            className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
              calendarScope === 'week'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mingguan
          </button>
        </div>
      </div>

      {calendarScope === 'month' ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] table-fixed border-collapse border border-black">
            <thead>
              <tr className="bg-slate-50">
                {CALENDAR_DAY_HEADERS.map((hdr, idx) => (
                  <th
                    key={hdr}
                    className={`border border-black px-2 py-2 text-center text-[11px] font-bold ${
                      idx >= 5 ? 'text-red-600' : 'text-slate-700'
                    }`}
                  >
                    {hdr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calendarWeeks.map((week, wIdx) => (
                <tr key={wIdx}>
                  {week.map((cell, cIdx) => {
                    if (!cell.dateISO || cell.day === null) {
                      return (
                        <td
                          key={`empty-${wIdx}-${cIdx}`}
                          className="h-28 border border-black bg-slate-50/50 align-top"
                        />
                      );
                    }
                    const dayISO = cell.dateISO;
                    const isToday = dayISO === todayISO;
                    const holiday = holidayMap.get(dayISO);
                    const dayTasks = filteredTasks.filter((t) => t.date === dayISO);
                    return (
                      <td
                        key={dayISO}
                        className={`h-28 border border-black p-1.5 align-top ${
                          isToday
                            ? 'bg-blue-50/40'
                            : holiday
                              ? 'bg-rose-50/40'
                              : 'bg-white'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-1">
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              isToday
                                ? 'rounded bg-[#163A6C] px-1.5 py-0.5 text-white'
                                : holiday || cIdx >= 5
                                  ? 'text-red-600'
                                  : 'text-slate-800'
                            }`}
                          >
                            {cell.day}
                          </span>
                          <div className="flex items-center gap-1">
                            {dayTasks.length > 0 && (
                              <span className="font-mono text-[9px] font-semibold text-slate-500">
                                {dayTasks.length} tugas
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenAddModal(dayISO)}
                              title={`Tambah pekerjaan tanggal ${formatDisplayDateID(dayISO)}`}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        {holiday && (
                          <p className="mb-1 break-words text-[9px] font-bold leading-tight text-red-600">
                            {holiday.name}
                          </p>
                        )}
                        <div className="space-y-1">
                          {dayTasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => onEditTask(task)}
                              className={`block w-full rounded border px-1.5 py-1 text-left text-[10px] leading-snug cursor-pointer ${STATUS_STYLE[task.status]}`}
                            >
                              <span className="block break-words whitespace-normal font-semibold">
                                {task.title}
                              </span>
                              {task.customerName && (
                                <span className="block break-words whitespace-normal text-[9px] opacity-80">
                                  {task.customerName}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-7 md:divide-x md:divide-y-0">
          {weekDays.map((dayItem) => {
            const isToday = dayItem.iso === todayISO;
            const holiday = holidayMap.get(dayItem.iso);
            const dayTasks = filteredTasks.filter((t) => t.date === dayItem.iso);
            return (
              <div
                key={dayItem.iso}
                className={`flex min-h-[260px] flex-col p-2.5 ${
                  isToday ? 'bg-blue-50/40' : holiday ? 'bg-rose-50/35' : 'bg-white'
                }`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <div>
                    <p
                      className={`text-[10px] font-bold ${
                        holiday || dayItem.isWeekend ? 'text-red-600' : 'text-slate-500'
                      }`}
                    >
                      {dayItem.label}
                    </p>
                    <p
                      className={`font-mono text-xs font-extrabold ${
                        isToday ? 'text-[#163A6C]' : 'text-slate-900'
                      }`}
                    >
                      {dayItem.day} {dayItem.monthShort}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAddModal(dayItem.iso)}
                    title={`Tambah pekerjaan ${formatDisplayDateID(dayItem.iso)}`}
                    className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {holiday && (
                  <p className="mb-2 break-words text-[10px] font-bold text-red-600">
                    {holiday.name}
                  </p>
                )}
                <div className="flex-1 space-y-2">
                  {dayTasks.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-slate-400">
                      Kosong
                    </p>
                  ) : (
                    dayTasks.map((task) => {
                      const teamNames = task.assigneeIds
                        .map((id) => employeeMap.get(id)?.name)
                        .filter(Boolean) as string[];
                      return (
                        <div
                          key={task.id}
                          className={`rounded-lg border p-2 text-[11px] leading-snug ${STATUS_STYLE[task.status]}`}
                        >
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="block w-full text-left font-bold break-words whitespace-normal hover:underline cursor-pointer"
                          >
                            {task.title}
                          </button>
                          {task.customerName && (
                            <p className="mt-0.5 text-[10px] opacity-85 break-words whitespace-normal">
                              {task.customerName}
                            </p>
                          )}
                          {teamNames.length > 0 && (
                            <div className="mt-1 border-t border-current/15 pt-1 text-[10px] space-y-0.5">
                              {teamNames.map((n, i) => (
                                <div key={`${n}-${i}`} className="break-words">
                                  {n}
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <span className="text-[9px] font-bold uppercase">
                              {task.status}
                            </span>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onOpenChecklist(task)}
                                title="Checklist & Progres"
                                className="rounded p-0.5 hover:bg-white/60 cursor-pointer"
                              >
                                <ListChecks className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenSpk(task)}
                                title="Cetak SPK"
                                className="rounded p-0.5 hover:bg-white/60 cursor-pointer"
                              >
                                <FileText className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
