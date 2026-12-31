import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Clock,
  Play,
  Wrench,
} from 'lucide-react';
import {
  Division,
  Employee,
  LeaveRequest,
  NavPage,
  ToolMaterialItem,
  WorkTask,
  WorkTaskStatus,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { isLowStock, isOutOfStock, splitToolLines } from '../utils/toolUsage';

interface DashboardViewProps {
  divisions: Division[];
  employees: Employee[];
  workTasks: WorkTask[];
  toolsCatalog: ToolMaterialItem[];
  leaveRequests: LeaveRequest[];
  onUpdateWorkTaskStatus: (taskId: string, status: WorkTaskStatus) => void;
  onNavigate: (page: NavPage) => void;
}

function getTodayISO(): string {
  const now = new Date();
  return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
}

function getTomorrowISO(): string {
  const now = new Date();
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

const STATUS_STYLE: Record<WorkTaskStatus, string> = {
  'Belum Mulai': 'border-slate-200 bg-slate-100 text-slate-700',
  Berjalan: 'border-blue-200 bg-blue-50 text-blue-800',
  'Menunggu Review': 'border-amber-200 bg-amber-50 text-amber-900',
  Selesai: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Ditunda: 'border-rose-200 bg-rose-50 text-rose-800',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  divisions,
  employees,
  workTasks,
  toolsCatalog,
  leaveRequests,
  onUpdateWorkTaskStatus,
  onNavigate,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const tomorrowISO = useMemo(() => getTomorrowISO(), []);

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    divisions.forEach((d) => map.set(d.id, d));
    return map;
  }, [divisions]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const overdueTasks = useMemo(
    () =>
      workTasks
        .filter((t) => t.date < todayISO && t.status !== 'Selesai' && t.status !== 'Ditunda')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [workTasks, todayISO],
  );

  const todayTasks = useMemo(
    () =>
      workTasks
        .filter((t) => t.date === todayISO)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [workTasks, todayISO],
  );

  const tomorrowTasks = useMemo(
    () =>
      workTasks
        .filter((t) => t.date === tomorrowISO)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [workTasks, tomorrowISO],
  );

  const alertTools = useMemo(
    () =>
      toolsCatalog
        .filter((item) => isOutOfStock(item) || isLowStock(item))
        .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name)),
    [toolsCatalog],
  );

  const pendingLeaves = useMemo(
    () =>
      leaveRequests
        .filter((r) => r.status === 'Menunggu')
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [leaveRequests],
  );

  const renderTeamStack = (assigneeIds: string[]) => {
    const names = assigneeIds.map((id) => employeeMap.get(id)?.name).filter(Boolean) as string[];
    if (names.length === 0) return <span className="text-slate-400">-</span>;
    return (
      <div className="space-y-0.5 leading-snug">
        {names.map((name, i) => (
          <div key={`${name}-${i}`} className="break-words whitespace-normal">
            {name}
          </div>
        ))}
      </div>
    );
  };

  const renderToolsStack = (raw: string) => {
    const lines = splitToolLines(raw);
    if (lines.length === 0) return <span className="text-slate-400">-</span>;
    return (
      <div className="space-y-0.5 leading-snug">
        {lines.map((line, i) => (
          <div key={`${line}-${i}`} className="break-words whitespace-normal">
            {line}
          </div>
        ))}
      </div>
    );
  };

  const renderTaskMiniTable = (
    title: string,
    subtitle: string,
    tasks: WorkTask[],
    headerColor: string,
    icon: React.ReactNode,
    emptyText: string,
    showQuickActions = false,
  ) => (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 ${headerColor}`}>
        <div className="flex items-center gap-2 text-white">
          {icon}
          <div>
            <h3 className="text-sm font-bold leading-tight">{title}</h3>
            <p className="text-[11px] text-white/85">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('pekerjaan')}
          className="inline-flex items-center gap-1 rounded-md border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
        >
          Buka Jadwal
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                No
              </th>
              <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                Tanggal
              </th>
              <th className="border border-slate-200 px-3 py-2 text-center font-bold align-middle">
                Pekerjaan
              </th>
              <th className="border border-slate-200 px-3 py-2 text-center font-bold align-middle">
                Pelanggan
              </th>
              <th className="border border-slate-200 px-2.5 py-2 text-center font-bold align-middle">
                Tim
              </th>
              <th className="border border-slate-200 px-2.5 py-2 text-center font-bold align-middle">
                Tool / Material
              </th>
              <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                Status
              </th>
              {showQuickActions && (
                <th className="w-32 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                  Tindak Lanjut
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td
                  colSpan={showQuickActions ? 8 : 7}
                  className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              tasks.map((task, idx) => (
                <tr key={task.id} className="hover:bg-slate-50">
                  <td className="border border-slate-200 px-2 py-2 text-center font-mono tabular-nums text-slate-500 align-middle">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-center font-mono text-[11px] tabular-nums text-slate-800 align-middle">
                    {formatDisplayDateID(task.date)}
                  </td>
                  <td className="border border-slate-200 px-3 py-2 align-middle">
                    {task.category && (
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#163A6C] break-words">
                        {task.category}
                      </p>
                    )}
                    <p className="font-semibold text-slate-900 break-words whitespace-normal">
                      {task.title}
                    </p>
                  </td>
                  <td className="border border-slate-200 px-3 py-2 text-slate-800 break-words whitespace-normal align-middle">
                    {task.customerName || <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-slate-800 align-middle">
                    {renderTeamStack(task.assigneeIds)}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-slate-700 align-middle">
                    {renderToolsStack(task.toolsMaterials)}
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-center align-middle">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${STATUS_STYLE[task.status]}`}
                    >
                      {task.status}
                    </span>
                  </td>
                  {showQuickActions && (
                    <td className="border border-slate-200 px-2 py-2 text-center align-middle">
                      <div className="inline-flex items-center justify-center gap-1">
                        {task.status === 'Belum Mulai' && (
                          <button
                            type="button"
                            onClick={() => onUpdateWorkTaskStatus(task.id, 'Berjalan')}
                            title="Tandai Berjalan"
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                          >
                            <Play className="h-3 w-3" />
                            Jalan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateWorkTaskStatus(task.id, 'Selesai')}
                          title="Tandai Selesai"
                          className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Selesai
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="space-y-5">
      {/* KPI Reminder Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div
          className={`rounded-xl border p-4 shadow-sm ${
            overdueTasks.length > 0
              ? 'border-rose-300 bg-rose-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Terlambat
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-rose-800">
            {overdueTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700/80">Lewat tanggal &amp; belum selesai</p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            Hari Ini
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-blue-900">
            {todayTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-800/80">{formatDisplayDateID(todayISO)}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Besok
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#163A6C]">
            {tomorrowTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{formatDisplayDateID(tomorrowISO)}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('tool')}
          className={`rounded-xl border p-4 text-left shadow-sm transition-colors hover:bg-amber-50 cursor-pointer ${
            alertTools.length > 0
              ? 'border-amber-300 bg-amber-50/60'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            Stok Perlu Dicek
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-amber-900">
            {alertTools.length}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800/80">Menipis atau habis</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cuti')}
          className={`rounded-xl border p-4 text-left shadow-sm transition-colors hover:bg-slate-50 cursor-pointer ${
            pendingLeaves.length > 0
              ? 'border-indigo-300 bg-indigo-50/50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
            Cuti Menunggu
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-indigo-900">
            {pendingLeaves.length}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-700/80">Perlu persetujuan</p>
        </button>
      </div>

      {/* Overdue Tasks */}
      {renderTaskMiniTable(
        'Pekerjaan Terlambat',
        'Pekerjaan yang melewati tanggal jadwal dan belum selesai atau ditunda',
        overdueTasks,
        overdueTasks.length > 0 ? 'bg-rose-700' : 'bg-[#163A6C]',
        <AlertTriangle className="h-4 w-4 shrink-0" />,
        'Bagus! Tidak ada pekerjaan yang terlambat.',
        true,
      )}

      {/* Today Tasks */}
      {renderTaskMiniTable(
        'Jadwal Pekerjaan Hari Ini',
        formatDisplayDateID(todayISO),
        todayTasks,
        'bg-[#163A6C]',
        <CalendarClock className="h-4 w-4 shrink-0" />,
        'Belum ada pekerjaan dijadwalkan untuk hari ini.',
        true,
      )}

      {/* Tomorrow Tasks */}
      {renderTaskMiniTable(
        'Persiapan Pekerjaan Besok',
        formatDisplayDateID(tomorrowISO),
        tomorrowTasks,
        'bg-slate-700',
        <Clock className="h-4 w-4 shrink-0" />,
        'Belum ada pekerjaan dijadwalkan untuk besok.',
        false,
      )}

      {/* Bottom 2-column Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Low / Out of stock tools */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-amber-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 shrink-0" />
              <div>
                <h3 className="text-sm font-bold leading-tight">
                  Peringatan Stok Menipis &amp; Habis
                </h3>
                <p className="text-[11px] text-white/85">Stok ≤ 2 satuan</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tool')}
              className="inline-flex items-center gap-1 rounded-md border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Restock
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                    No
                  </th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold align-middle">
                    Item
                  </th>
                  <th className="w-24 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                    Jenis
                  </th>
                  <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                    Sisa Stok
                  </th>
                </tr>
              </thead>
              <tbody>
                {alertTools.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                    >
                      Seluruh stok tool &amp; material dalam kondisi aman.
                    </td>
                  </tr>
                ) : (
                  alertTools.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2 text-center font-mono text-slate-500 align-middle">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 align-middle">
                        <p className="font-semibold text-slate-900 break-words whitespace-normal">
                          {item.name}
                        </p>
                        {item.code && (
                          <p className="font-mono text-[10px] text-slate-500">{item.code}</p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center align-middle">
                        {item.type}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center align-middle">
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-mono font-bold tabular-nums">
                            {item.stock} {item.unit}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              isOutOfStock(item)
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isOutOfStock(item) ? 'Habis' : 'Menipis'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pending leave requests */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-indigo-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <CalendarOff className="h-4 w-4 shrink-0" />
              <div>
                <h3 className="text-sm font-bold leading-tight">
                  Pengajuan Cuti Menunggu
                </h3>
                <p className="text-[11px] text-white/85">Perlu ditinjau dan disetujui</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cuti')}
              className="inline-flex items-center gap-1 rounded-md border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Kelola Cuti
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                    No
                  </th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold align-middle">
                    Karyawan
                  </th>
                  <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold align-middle">
                    Jenis
                  </th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-bold align-middle">
                    Tanggal
                  </th>
                </tr>
              </thead>
              <tbody>
                {pendingLeaves.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                    >
                      Tidak ada pengajuan cuti yang menunggu persetujuan.
                    </td>
                  </tr>
                ) : (
                  pendingLeaves.map((req, idx) => {
                    const emp = employeeMap.get(req.employeeId);
                    const div = emp ? divisionMap.get(emp.divisionId) : undefined;
                    return (
                      <tr key={req.id} className="hover:bg-slate-50">
                        <td className="border border-slate-200 px-2 py-2 text-center font-mono text-slate-500 align-middle">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 align-middle">
                          <p className="font-semibold text-slate-900 break-words whitespace-normal">
                            {emp?.name ?? 'Karyawan'}
                          </p>
                          {div && (
                            <p className="text-[10px] text-slate-500 break-words">{div.name}</p>
                          )}
                        </td>
                        <td className="border border-slate-200 px-2 py-2 text-center align-middle">
                          {req.type}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-2 text-center font-mono text-[11px] tabular-nums align-middle">
                          {formatDisplayDateID(req.startDate)}
                          {req.endDate !== req.startDate && (
                            <span className="block text-[10px] text-slate-500">
                              s/d {formatDisplayDateID(req.endDate)} ({req.days} hari)
                            </span>
                          )}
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
    </div>
  );
};
