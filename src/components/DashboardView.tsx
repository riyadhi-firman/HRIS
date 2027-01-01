import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileDown,
  LifeBuoy,
  Megaphone,
  Pin,
  Play,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  Announcement,
  AnnouncementCategory,
  AttendanceMap,
  Division,
  Employee,
  EmployeeCertification,
  Holiday,
  IncidentTicket,
  LeaveRequest,
  NavPage,
  OvertimeRequest,
  ScheduleMap,
  ShiftCode,
  ToolLoan,
  ToolMaterialItem,
  WorkTask,
  WorkTaskStatus,
} from '../types';
import { addDaysISO, computeLateMinutes } from '../utils/attendance';
import { isAssetServiceType } from '../utils/inventoryTypes';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { detectAllTaskConflicts } from '../utils/conflicts';
import { getMinStockThreshold, isLowStock, isOutOfStock, splitToolLines } from '../utils/toolUsage';
import { exportExecutiveDashboardPdf } from '../utils/pdfExport';
import { ExecutiveCharts } from './ExecutiveCharts';

interface DashboardViewProps {
  divisions: Division[];
  employees: Employee[];
  workTasks: WorkTask[];
  toolsCatalog: ToolMaterialItem[];
  toolLoans: ToolLoan[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  leaveRequests: LeaveRequest[];
  attendance?: AttendanceMap;
  overtimeRequests?: OvertimeRequest[];
  announcements?: Announcement[];
  incidentTickets?: IncidentTicket[];
  certifications?: EmployeeCertification[];
  canManageAnnouncements?: boolean;
  companyName?: string;
  actorName?: string;
  onAddAnnouncement?: (item: Omit<Announcement, 'id' | 'createdAt' | 'authorName'>) => void;
  onTogglePinAnnouncement?: (id: string) => void;
  onDeleteAnnouncement?: (id: string) => void;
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

const ANN_BADGE_STYLE: Record<AnnouncementCategory, string> = {
  Penting: 'border-rose-200 bg-rose-50 text-rose-700',
  Operasional: 'border-blue-200 bg-blue-50 text-blue-800',
  HR: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Umum: 'border-slate-200 bg-slate-100 text-slate-700',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  divisions,
  employees,
  workTasks,
  toolsCatalog,
  toolLoans,
  schedules,
  holidays,
  leaveRequests,
  attendance = {},
  overtimeRequests = [],
  announcements = [],
  incidentTickets = [],
  certifications = [],
  canManageAnnouncements = false,
  companyName = 'NetKerja',
  actorName,
  onAddAnnouncement,
  onTogglePinAnnouncement,
  onDeleteAnnouncement,
  onUpdateWorkTaskStatus,
  onNavigate,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const tomorrowISO = useMemo(() => getTomorrowISO(), []);

  const [showAnnForm, setShowAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('Umum');
  const [annPinned, setAnnPinned] = useState(false);

  const sortedAnnouncements = useMemo(
    () =>
      announcements
        .slice()
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt)),
    [announcements],
  );

  const opsAlerts = useMemo(() => {
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const daysLeft = (iso?: string): number | null => {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
      const [y, m, d] = iso.split('-').map(Number);
      return Math.round((new Date(y, (m || 1) - 1, d || 1).getTime() - todayMs) / 86400000);
    };

    const openTickets = incidentTickets.filter((t) => t.status !== 'Selesai');
    const criticalTickets = openTickets.filter(
      (t) => t.severity === 'P1 - Kritis' || t.severity === 'P2 - Tinggi',
    );
    const expiringContracts = employees.filter((e) => {
      if (e.status !== 'Aktif') return false;
      const d = daysLeft(e.contractEndDate);
      return d !== null && d <= 30;
    }).length;
    const expiringCerts = certifications.filter((c) => {
      const d = daysLeft(c.expiryDate);
      return d !== null && d <= 30;
    }).length;
    const toolServiceDue = toolsCatalog.filter((t) => {
      if (!isAssetServiceType(t.type)) return false;
      if (t.condition === 'Perlu Servis' || t.condition === 'Rusak') return true;
      const d = daysLeft(t.nextServiceDate);
      return d !== null && d <= 30;
    }).length;

    return {
      openTickets: openTickets.length,
      criticalTickets: criticalTickets.length,
      expiringTotal: expiringContracts + expiringCerts,
      expiringContracts,
      expiringCerts,
      toolServiceDue,
    };
  }, [incidentTickets, employees, certifications, toolsCatalog]);

  const handleSubmitAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddAnnouncement || !annTitle.trim() || !annBody.trim()) return;
    onAddAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      category: annCategory,
      pinned: annPinned,
    });
    setAnnTitle('');
    setAnnBody('');
    setAnnCategory('Umum');
    setAnnPinned(false);
    setShowAnnForm(false);
  };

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

  const detectedConflicts = useMemo(
    () => detectAllTaskConflicts(workTasks, schedules, employees, holidays),
    [workTasks, schedules, employees, holidays],
  );

  const overdueLoans = useMemo(
    () =>
      toolLoans
        .filter((l) => l.status === 'Dipinjam' && l.dueDate < todayISO)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [toolLoans, todayISO],
  );

  const activeEmployeeCount = useMemo(
    () => employees.filter((e) => e.status === 'Aktif').length,
    [employees],
  );

  const handleExportExecutivePdf = () => {
    const taskCounts = {
      Selesai: 0,
      Berjalan: 0,
      Review: 0,
      Belum: 0,
      Ditunda: 0,
    };
    workTasks.forEach((t) => {
      if (t.status === 'Selesai') taskCounts.Selesai += 1;
      else if (t.status === 'Berjalan') taskCounts.Berjalan += 1;
      else if (t.status === 'Menunggu Review') taskCounts.Review += 1;
      else if (t.status === 'Ditunda') taskCounts.Ditunda += 1;
      else taskCounts.Belum += 1;
    });

    const datesWithData = Object.keys(attendance).sort();
    const anchor =
      datesWithData.length > 0 && datesWithData[datesWithData.length - 1] > todayISO
        ? datesWithData[datesWithData.length - 1]
        : todayISO;
    const start14ISO = addDaysISO(anchor, -13);
    const tolerance = (() => {
      try {
        const v = Number(window.localStorage.getItem('kelolakerja_att_tolerance_v1'));
        return Number.isFinite(v) && v >= 0 && v <= 120 ? v : 15;
      } catch {
        return 15;
      }
    })();

    const divAggMap = new Map<
      string,
      {
        divisionName: string;
        activeEmployees: number;
        hadir14d: number;
        terlambat14d: number;
        alpha14d: number;
        lateMinutes14d: number;
        approvedOvertimeHours: number;
        activeTasks: number;
      }
    >();
    const ensureDiv = (divId?: string) => {
      const key = divId || '__none__';
      const existing = divAggMap.get(key);
      if (existing) return existing;
      const entry = {
        divisionName: (divId ? divisionMap.get(divId)?.name : undefined) ?? 'Tanpa Divisi',
        activeEmployees: 0,
        hadir14d: 0,
        terlambat14d: 0,
        alpha14d: 0,
        lateMinutes14d: 0,
        approvedOvertimeHours: 0,
        activeTasks: 0,
      };
      divAggMap.set(key, entry);
      return entry;
    };

    divisions.forEach((d) => ensureDiv(d.id));
    employees.forEach((e) => {
      if (e.status === 'Aktif') ensureDiv(e.divisionId).activeEmployees += 1;
    });

    for (let i = 13; i >= 0; i -= 1) {
      const iso = addDaysISO(anchor, -i);
      const dayRec = attendance[iso] ?? {};
      const mKey = iso.slice(0, 7);
      const dKey = String(Number(iso.slice(8, 10)));
      Object.values(dayRec).forEach((rec) => {
        const emp = employeeMap.get(rec.employeeId);
        if (!emp) return;
        const agg = ensureDiv(emp.divisionId);
        if (rec.status === 'Hadir') agg.hadir14d += 1;
        else if (rec.status === 'Terlambat') agg.terlambat14d += 1;
        else if (rec.status === 'Alpha') agg.alpha14d += 1;
        if (rec.status === 'Hadir' || rec.status === 'Terlambat') {
          const schedCode = (schedules[mKey]?.[emp.id]?.[dKey] ?? '') as ShiftCode;
          const lm = computeLateMinutes(rec.checkIn, schedCode, tolerance);
          if (lm > 0) agg.lateMinutes14d += lm;
        }
      });
    }

    overtimeRequests
      .filter((r) => r.status === 'Disetujui')
      .forEach((r) => {
        const emp = employeeMap.get(r.employeeId);
        if (!emp) return;
        ensureDiv(emp.divisionId).approvedOvertimeHours += Number(r.hours) || 0;
      });

    workTasks.forEach((t) => {
      if (t.status === 'Selesai' || t.status === 'Ditunda') return;
      ensureDiv(t.divisionId).activeTasks += 1;
    });

    const mapTask = (t: WorkTask) => ({
      date: t.date,
      category: t.category,
      title: t.title,
      customerName: t.customerName,
      teamNames: t.assigneeIds
        .map((id) => employeeMap.get(id)?.name)
        .filter(Boolean)
        .join(', '),
      toolsText: splitToolLines(t.toolsMaterials).join(', '),
      status: t.status,
    });

    exportExecutiveDashboardPdf({
      companyName,
      actorName,
      todayISO,
      tomorrowISO,
      activeEmployeeCount,
      totalDivisions: divisions.length,
      totalTasks: workTasks.length,
      taskStatusCounts: [
        { label: 'Selesai', count: taskCounts.Selesai, color: [4, 120, 87] },
        { label: 'Berjalan', count: taskCounts.Berjalan, color: [29, 78, 216] },
        { label: 'Menunggu Review', count: taskCounts.Review, color: [109, 40, 217] },
        { label: 'Belum Mulai', count: taskCounts.Belum, color: [71, 85, 105] },
        { label: 'Ditunda', count: taskCounts.Ditunda, color: [180, 83, 9] },
      ],
      opsAlerts: {
        openTickets: opsAlerts.openTickets,
        criticalTickets: opsAlerts.criticalTickets,
        expiringContracts: opsAlerts.expiringContracts,
        expiringCerts: opsAlerts.expiringCerts,
        toolServiceDue: opsAlerts.toolServiceDue,
      },
      divisionSummaries: Array.from(divAggMap.values()).sort((a, b) =>
        a.divisionName.localeCompare(b.divisionName, 'id'),
      ),
      overdueTasks: overdueTasks.map(mapTask),
      todayTasks: todayTasks.map(mapTask),
      tomorrowTasks: tomorrowTasks.map(mapTask),
      alertTools: alertTools.map((it) => ({
        code: it.code,
        name: it.name,
        type: it.type,
        stock: it.stock,
        minStock: getMinStockThreshold(it),
        unit: it.unit,
        statusLabel: isOutOfStock(it) ? 'Habis' : 'Menipis',
      })),
      pendingLeaves: pendingLeaves.map((req) => {
        const emp = employeeMap.get(req.employeeId);
        const div = emp ? divisionMap.get(emp.divisionId) : undefined;
        return {
          employeeName: emp?.name ?? 'Karyawan',
          divisionName: div?.name ?? '-',
          type: req.type,
          startDate: req.startDate,
          endDate: req.endDate,
          days: req.days,
        };
      }),
      conflicts: detectedConflicts.map((c) => ({
        date: c.date,
        employeeName: c.employeeName,
        taskTitle: c.taskTitle,
        reasons: c.reasons.join(', '),
      })),
      overdueLoans: overdueLoans.map((l) => ({
        itemName: l.itemName,
        qty: l.qty,
        unit: l.unit,
        borrowerName: l.borrowerName,
        dueDate: l.dueDate,
      })),
      attendanceAnchorLabel: `Rentang kehadiran: ${formatDisplayDateID(start14ISO)} – ${formatDisplayDateID(anchor)}`,
    });
  };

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
      {/* Executive Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-slate-900">
            Ringkasan Eksekutif Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            {formatDisplayDateID(todayISO)} · {activeEmployeeCount} karyawan aktif · {divisions.length} divisi · {workTasks.length} total SPK/tugas
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportExecutivePdf}
          title="Unduh ringkasan eksekutif dashboard dalam format PDF tabel rapi"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer transition-colors"
        >
          <FileDown className="h-3.5 w-3.5" />
          Export PDF
        </button>
      </div>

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

      {/* Operational & Compliance Alerts Strip */}
      {(opsAlerts.openTickets > 0 ||
        opsAlerts.expiringTotal > 0 ||
        opsAlerts.toolServiceDue > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {opsAlerts.openTickets > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('tiket')}
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-left transition-colors hover:bg-rose-100/70 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white">
                  <LifeBuoy className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-rose-900">
                    {opsAlerts.openTickets} Tiket Gangguan Terbuka
                  </p>
                  <p className="truncate text-[11px] text-rose-700">
                    {opsAlerts.criticalTickets > 0
                      ? `${opsAlerts.criticalTickets} prioritas tinggi (P1/P2)`
                      : 'Pantau respon & target SLA'}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-rose-600" />
            </button>
          )}

          {opsAlerts.expiringTotal > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('kpi')}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-left transition-colors hover:bg-amber-100/70 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
                  <Award className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-900">
                    {opsAlerts.expiringTotal} Kontrak / Sertifikat &le; 30 Hari
                  </p>
                  <p className="truncate text-[11px] text-amber-800">
                    {opsAlerts.expiringContracts} kontrak · {opsAlerts.expiringCerts} sertifikasi
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-700" />
            </button>
          )}

          {opsAlerts.toolServiceDue > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('tool')}
              className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-left transition-colors hover:bg-blue-100/70 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#163A6C] text-white">
                  <Wrench className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#163A6C]">
                    {opsAlerts.toolServiceDue} Alat Perlu Servis / Rusak
                  </p>
                  <p className="truncate text-[11px] text-blue-800">
                    Cek kondisi &amp; jadwal kalibrasi aset
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#163A6C]" />
            </button>
          )}
        </div>
      )}

      {/* Executive Analytics Charts */}
      <ExecutiveCharts
        employees={employees}
        divisions={divisions}
        workTasks={workTasks}
        attendance={attendance}
        schedules={schedules}
        overtimeRequests={overtimeRequests}
        todayISO={todayISO}
      />

      {/* Internal Announcements Board */}
      {(sortedAnnouncements.length > 0 || canManageAnnouncements) && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-800 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 shrink-0" />
              <div>
                <h3 className="text-sm font-bold leading-tight">
                  Papan Pengumuman Internal ({sortedAnnouncements.length})
                </h3>
                <p className="text-[11px] text-slate-300">
                  Ditampilkan juga di Portal Karyawan Mandiri
                </p>
              </div>
            </div>
            {canManageAnnouncements && onAddAnnouncement && (
              <button
                type="button"
                onClick={() => setShowAnnForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {showAnnForm ? 'Tutup Form' : 'Buat Pengumuman'}
              </button>
            )}
          </div>

          {showAnnForm && canManageAnnouncements && onAddAnnouncement && (
            <form
              onSubmit={handleSubmitAnnouncement}
              className="space-y-3 border-b border-slate-200 bg-slate-50 p-4 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Judul pengumuman..."
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 focus:border-[#163A6C] focus:outline-none sm:col-span-2"
                />
                <select
                  value={annCategory}
                  onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="Umum">Umum</option>
                  <option value="Operasional">Operasional</option>
                  <option value="HR">HR</option>
                  <option value="Penting">Penting</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Isi pesan pengumuman internal..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-[#163A6C] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="h-4 w-4 accent-[#163A6C]"
                  />
                  Sematkan (Pin) di paling atas
                </label>
                <button
                  type="submit"
                  className="inline-flex h-8 items-center rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Publikasikan
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {sortedAnnouncements.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                Belum ada pengumuman internal. Klik "Buat Pengumuman" untuk menyampaikan info ke seluruh karyawan.
              </p>
            ) : (
              sortedAnnouncements.map((ann) => (
                <div key={ann.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-[#163A6C]" />}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${ANN_BADGE_STYLE[ann.category]}`}
                      >
                        {ann.category}
                      </span>
                      <p className="text-xs font-bold text-slate-900">{ann.title}</p>
                      <span className="text-[10px] text-slate-400">
                        {formatDisplayDateID(ann.createdAt.slice(0, 10))} · {ann.authorName}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{ann.body}</p>
                  </div>
                  {canManageAnnouncements && (
                    <div className="flex shrink-0 items-center gap-1">
                      {onTogglePinAnnouncement && (
                        <button
                          type="button"
                          onClick={() => onTogglePinAnnouncement(ann.id)}
                          title={ann.pinned ? 'Lepas sematan' : 'Sematkan'}
                          className={`flex h-7 w-7 items-center justify-center rounded border cursor-pointer ${
                            ann.pinned
                              ? 'border-[#163A6C]/30 bg-[#163A6C]/10 text-[#163A6C]'
                              : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-700'
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onDeleteAnnouncement && (
                        <button
                          type="button"
                          onClick={() => onDeleteAnnouncement(ann.id)}
                          title="Hapus pengumuman"
                          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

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

      {/* Schedule Conflicts & Overdue Tool Loans Alert Strip */}
      {(detectedConflicts.length > 0 || overdueLoans.length > 0) && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {detectedConflicts.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-orange-300 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 bg-orange-600 px-4 py-2.5 text-white">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <h3 className="text-xs font-bold">
                    Bentrok Jadwal &amp; Beban Tim ({detectedConflicts.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('pekerjaan')}
                  className="rounded border border-white/30 bg-white/10 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/20 cursor-pointer"
                >
                  Periksa
                </button>
              </div>
              <div className="divide-y divide-orange-100">
                {detectedConflicts.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {c.employeeName} · {c.taskTitle}
                      </p>
                      <p className="text-[11px] text-orange-800">
                        {formatDisplayDateID(c.date)} — {c.reasons.join(', ')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {overdueLoans.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-rose-300 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 bg-rose-700 px-4 py-2.5 text-white">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 shrink-0" />
                  <h3 className="text-xs font-bold">
                    Alat Terlambat Dikembalikan ({overdueLoans.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tool')}
                  className="rounded border border-white/30 bg-white/10 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/20 cursor-pointer"
                >
                  Kelola Alat
                </button>
              </div>
              <div className="divide-y divide-rose-100">
                {overdueLoans.slice(0, 5).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 px-4 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {l.itemName} ({l.qty} {l.unit})
                      </p>
                      <p className="text-[11px] text-rose-700">
                        Dipinjam {l.borrowerName} · Batas {formatDisplayDateID(l.dueDate)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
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
                <p className="text-[11px] text-white/85">Sesuai batas minimum per item</p>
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
                            {item.stock} / min {getMinStockThreshold(item)} {item.unit}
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
