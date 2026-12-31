import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Division, Holiday, WorkTask } from '../../../types';
import {
  DayMeta,
  formatDisplayDateID,
  formatHolidayFooterLabel,
  MONTH_NAMES_ID,
  MONTH_NAMES_TITLE_ID,
} from '../../../utils/date';
import { MATRIX_STATUS_CELL, STATUSES } from '../workScheduleConfig';

interface WorkMatrixViewProps {
  monthYear: number;
  monthIndex: number;
  monthDays: DayMeta[];
  holidayMap: Map<string, Holiday>;
  monthHolidays: Holiday[];
  matrixTasks: WorkTask[];
  divisionMap: Map<string, Division>;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onEditTask: (task: WorkTask) => void;
  renderTeam: (assigneeIds: string[]) => React.ReactNode;
}

export const WorkMatrixView: React.FC<WorkMatrixViewProps> = ({
  monthYear,
  monthIndex,
  monthDays,
  holidayMap,
  monthHolidays,
  matrixTasks,
  divisionMap,
  onPrevMonth,
  onNextMonth,
  onEditTask,
  renderTeam,
}) => {
  return (
    <section className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-bold text-slate-900">
            {MONTH_NAMES_TITLE_ID[monthIndex]} {monthYear}
          </span>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          {STATUSES.map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span
                className={`inline-flex h-4 w-4 items-center justify-center border border-black font-mono text-[10px] ${MATRIX_STATUS_CELL[s].className}`}
              >
                {MATRIX_STATUS_CELL[s].code}
              </span>
              <span>{s}</span>
            </span>
          ))}
        </div>
      </div>

      <h2 className="mb-3 text-center text-lg font-extrabold tracking-wide text-black sm:text-2xl">
        JADWAL PEKERJAAN {MONTH_NAMES_ID[monthIndex]} {monthYear}
      </h2>

      <div className="print-table-wrap roster-scroll overflow-x-auto">
        <table className="roster-table w-full min-w-[1220px] border-collapse border-[2px] border-black text-[11px] leading-tight text-black">
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="sticky-col-print-reset sticky left-0 z-20 w-[34px] border border-black border-b-[2px] bg-white px-1 py-1 text-center font-bold"
              >
                NO
              </th>
              <th
                rowSpan={2}
                className="sticky-col-print-reset sticky left-[34px] z-20 min-w-[175px] border border-black border-b-[2px] bg-white px-2.5 py-1 text-center font-bold"
              >
                PEKERJAAN
              </th>
              <th
                rowSpan={2}
                className="w-[64px] border border-black border-b-[2px] bg-white px-1 py-1 text-center font-bold"
              >
                DIVISI
              </th>
              <th
                rowSpan={2}
                className="min-w-[135px] border border-black border-b-[2px] border-r-[2px] bg-white px-2 py-1 text-center font-bold"
              >
                TIM
              </th>
              {monthDays.map((d, idx) => {
                const isHoliday = holidayMap.has(d.dateISO);
                const isWeekEndBorder = d.isSunday && idx < monthDays.length - 1;
                const holidayInfo = holidayMap.get(d.dateISO);
                const headerBg = isHoliday
                  ? 'bg-[#163A6C] text-white'
                  : d.isWeekend
                    ? 'bg-[#FF0000] text-white'
                    : 'bg-white text-black';
                return (
                  <th
                    key={d.dateISO}
                    title={holidayInfo ? holidayInfo.name : `${d.abbr} ${d.day}`}
                    className={`min-w-[30px] border border-black px-0.5 py-1 text-center text-[10px] font-bold tracking-tight ${headerBg} ${
                      isWeekEndBorder ? 'border-r-[2px]' : ''
                    }`}
                  >
                    {d.abbr}
                  </th>
                );
              })}
            </tr>
            <tr>
              {monthDays.map((d, idx) => {
                const isWeekEndBorder = d.isSunday && idx < monthDays.length - 1;
                return (
                  <th
                    key={`num-${d.dateISO}`}
                    className={`border border-black border-b-[2px] bg-white px-0.5 py-0.5 text-center font-mono text-[11px] font-bold tabular-nums text-black ${
                      isWeekEndBorder ? 'border-r-[2px]' : ''
                    }`}
                  >
                    {d.day}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {matrixTasks.length === 0 ? (
              <tr>
                <td
                  colSpan={4 + monthDays.length}
                  className="border border-black bg-slate-50/50 px-4 py-10 text-center text-xs text-slate-500"
                >
                  Belum ada pekerjaan terjadwal pada bulan {MONTH_NAMES_TITLE_ID[monthIndex]} {monthYear}.
                </td>
              </tr>
            ) : (
              matrixTasks.map((task, idx) => {
                const div = divisionMap.get(task.divisionId);
                const cellStyle = MATRIX_STATUS_CELL[task.status];
                return (
                  <tr key={task.id}>
                    <td className="sticky-col-print-reset sticky left-0 z-10 border border-black bg-white px-1 py-1 text-center font-mono text-[11px] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="sticky-col-print-reset sticky left-[34px] z-10 border border-black bg-white px-2.5 py-1 text-left">
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="break-words whitespace-normal text-left text-[11px] font-semibold leading-snug text-black hover:text-[#163A6C] hover:underline cursor-pointer"
                      >
                        {task.title}
                      </button>
                      {task.category && (
                        <p className="break-words whitespace-normal text-[10px] text-slate-500">
                          {task.category}
                        </p>
                      )}
                      {task.customerName && (
                        <p className="break-words whitespace-normal text-[10px] font-medium text-[#163A6C]">
                          {task.customerName}
                          {task.customerService ? ` · ${task.customerService}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="border border-black bg-white px-1 py-1 text-center font-mono text-[10px] font-bold text-slate-700">
                      {div?.code ?? ''}
                    </td>
                    <td className="border border-black border-r-[2px] bg-white px-2 py-1 text-left text-[11px] leading-snug text-slate-800">
                      {renderTeam(task.assigneeIds)}
                    </td>
                    {monthDays.map((d, dIdx) => {
                      const isActive = task.date === d.dateISO;
                      const isHoliday = holidayMap.has(d.dateISO);
                      const isWeekEndBorder =
                        d.isSunday && dIdx < monthDays.length - 1;
                      const bgClass = isActive
                        ? cellStyle.className
                        : isHoliday
                          ? 'bg-[#163A6C]/15'
                          : d.isWeekend
                            ? 'bg-red-50/50'
                            : 'bg-white';
                      return (
                        <td
                          key={`${task.id}-${d.dateISO}`}
                          onClick={() => onEditTask(task)}
                          title={`${task.title} · ${formatDisplayDateID(d.dateISO)} (${task.status})`}
                          className={`cursor-pointer border border-black px-0.5 py-1 text-center font-mono text-[10px] ${bgClass} ${
                            isWeekEndBorder ? 'border-r-[2px]' : ''
                          }`}
                        >
                          {isActive ? cellStyle.code : ''}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {monthHolidays.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-center text-xs font-extrabold tracking-wide text-black">
          {monthHolidays.map((h) => (
            <span key={h.date}>{formatHolidayFooterLabel(h.date, h.name)}</span>
          ))}
        </div>
      )}
    </section>
  );
};
