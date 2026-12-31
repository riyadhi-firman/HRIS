import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  BarChart3,
  Briefcase,
  Building2,
  LayoutDashboard,
  Network,
  Users,
  CalendarOff,
  ClipboardCheck,
  Database,
  Menu,
  Wrench,
  X,
} from 'lucide-react';
import {
  AppState,
  AttendanceRecord,
  AttendanceStatus,
  CompanyProfile,
  CustomerItem,
  Division,
  Employee,
  Holiday,
  LeaveRequest,
  LeaveStatus,
  NavPage,
  ShiftCode,
  StockMovement,
  ToolMaterialItem,
  WorkTask,
  WorkTaskStatus,
} from './types';
import { createInitialState } from './data/seed';
import { loadAppState, saveAppState } from './utils/storage';
import { enumerateDates, formatMonthKey } from './utils/date';
import {
  applyStockDeltaWithMovements,
  computeDesiredDeductions,
} from './utils/toolUsage';
import { DashboardView } from './components/DashboardView';
import { ScheduleView } from './components/ScheduleView';
import { WorkScheduleView } from './components/WorkScheduleView';
import { CustomersView } from './components/CustomersView';
import { ToolsMaterialsView } from './components/ToolsMaterialsView';
import { ReportsView } from './components/ReportsView';
import { OrgStructureView } from './components/OrgStructureView';
import { EmployeesView } from './components/EmployeesView';
import { LeaveView } from './components/LeaveView';
import { AttendanceView } from './components/AttendanceView';
import { SettingsModal } from './components/SettingsModal';

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'ringkasan',
    label: 'Ringkasan',
    title: 'Ringkasan Harian & Pengingat',
    subtitle: 'Pantau pekerjaan terlambat, jadwal hari ini & besok, stok menipis, dan cuti menunggu',
    icon: LayoutDashboard,
  },
  {
    id: 'jadwal',
    label: 'Jadwal Kerja',
    title: 'Jadwal Kerja Bulanan',
    subtitle: 'Matriks shift, libur nasional, dan piket seluruh divisi',
    icon: CalendarDays,
  },
  {
    id: 'pekerjaan',
    label: 'Jadwal Pekerjaan',
    title: 'Jadwal Pekerjaan',
    subtitle: 'Penjadwalan tugas, pelanggan, tim, tool/material, dan status kerja',
    icon: Briefcase,
  },
  {
    id: 'pelanggan',
    label: 'Data Pelanggan',
    title: 'Master Data Pelanggan',
    subtitle: 'Katalog pelanggan yang bisa langsung dipilih di Jadwal Pekerjaan beserta riwayatnya',
    icon: Building2,
  },
  {
    id: 'tool',
    label: 'Tool & Material',
    title: 'Master Data Tool & Material',
    subtitle: 'Katalog alat & bahan kerja yang bisa langsung dipilih di Jadwal Pekerjaan',
    icon: Wrench,
  },
  {
    id: 'laporan',
    label: 'Laporan',
    title: 'Laporan & Rekap Bulanan',
    subtitle: 'Ringkasan pekerjaan per status, divisi, pelanggan, tim, dan pemakaian material',
    icon: BarChart3,
  },
  {
    id: 'struktur',
    label: 'Struktur & Divisi',
    title: 'Struktur Perusahaan & Divisi',
    subtitle: 'Bagan organisasi, profil perusahaan, dan pengelompokan divisi',
    icon: Network,
  },
  {
    id: 'karyawan',
    label: 'Data Karyawan',
    title: 'Direktori Karyawan',
    subtitle: 'Kelola data personel, penempatan divisi, dan kuota cuti tahunan',
    icon: Users,
  },
  {
    id: 'cuti',
    label: 'Manajemen Cuti',
    title: 'Manajemen Cuti & Izin',
    subtitle: 'Pengajuan, persetujuan otomatis ke jadwal, dan saldo cuti',
    icon: CalendarOff,
  },
  {
    id: 'absensi',
    label: 'Absensi',
    title: 'Absensi & Rekap Kehadiran',
    subtitle: 'Pencatatan kehadiran harian tersinkron jadwal dan laporan bulanan',
    icon: ClipboardCheck,
  },
];

function leaveTypeToShiftCode(type: LeaveRequest['type']): ShiftCode {
  if (type === 'Sakit') return 'S';
  if (type === 'Izin Khusus') return 'I';
  return 'C';
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activePage, setActivePage] = useState<NavPage>('jadwal');
  const [scheduleYear, setScheduleYear] = useState(2027);
  const [scheduleMonthIndex, setScheduleMonthIndex] = useState(0); // January 2027
  const [attendanceDate, setAttendanceDate] = useState('2027-01-02');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const pendingLeaveCount = useMemo(
    () => state.leaveRequests.filter((r) => r.status === 'Menunggu').length,
    [state.leaveRequests],
  );

  const overdueTaskCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return state.workTasks.filter(
      (t) => t.date < today && t.status !== 'Selesai' && t.status !== 'Ditunda',
    ).length;
  }, [state.workTasks]);

  // Schedule handlers
  const handleSetCell = (
    monthKey: string,
    employeeId: string,
    day: number,
    code: ShiftCode,
  ) => {
    setState((prev) => {
      const monthMap = { ...(prev.schedules[monthKey] ?? {}) };
      const empMap = { ...(monthMap[employeeId] ?? {}) };
      if (code === '') {
        delete empMap[String(day)];
      } else {
        empMap[String(day)] = code;
      }
      monthMap[employeeId] = empMap;
      return {
        ...prev,
        schedules: {
          ...prev.schedules,
          [monthKey]: monthMap,
        },
      };
    });
  };

  const handleCopyPreviousMonth = (targetMonthKey: string, sourceMonthKey: string) => {
    setState((prev) => {
      const source = prev.schedules[sourceMonthKey];
      if (!source) return prev;
      const cloned: Record<string, Record<string, ShiftCode>> = {};
      for (const [empId, days] of Object.entries(source)) {
        cloned[empId] = { ...days };
      }
      return {
        ...prev,
        schedules: {
          ...prev.schedules,
          [targetMonthKey]: cloned,
        },
      };
    });
    showToast(`Jadwal disalin dari ${sourceMonthKey} ke ${targetMonthKey}.`);
  };

  const handleAddHoliday = (holiday: Holiday) => {
    setState((prev) => {
      const exists = prev.holidays.some((h) => h.date === holiday.date);
      const next = exists
        ? prev.holidays.map((h) => (h.date === holiday.date ? holiday : h))
        : [...prev.holidays, holiday];
      return { ...prev, holidays: next };
    });
    showToast(`Hari libur ${holiday.name} disimpan.`);
  };

  const handleRemoveHoliday = (date: string) => {
    setState((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((h) => h.date !== date),
    }));
    showToast('Hari libur dihapus.');
  };

  // Company & Division handlers
  const handleUpdateCompany = (company: CompanyProfile) => {
    setState((prev) => ({ ...prev, company }));
    showToast('Profil perusahaan diperbarui.');
  };

  const handleAddDivision = (division: Omit<Division, 'id'>) => {
    const id = `div-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      divisions: [...prev.divisions, { ...division, id }],
    }));
    showToast(`Divisi "${division.name}" ditambahkan.`);
  };

  const handleUpdateDivision = (division: Division) => {
    setState((prev) => ({
      ...prev,
      divisions: prev.divisions.map((d) => (d.id === division.id ? division : d)),
    }));
    showToast(`Divisi "${division.name}" diperbarui.`);
  };

  const handleDeleteDivision = (divisionId: string) => {
    setState((prev) => ({
      ...prev,
      divisions: prev.divisions.filter((d) => d.id !== divisionId),
    }));
    showToast('Divisi dihapus.');
  };

  const handleReorderDivision = (divisionId: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const target = prev.divisions.find((d) => d.id === divisionId);
      if (!target) return prev;
      const siblings = prev.divisions
        .filter((d) => d.level === target.level && d.parentId === target.parentId)
        .sort((a, b) => a.order - b.order);
      const idx = siblings.findIndex((d) => d.id === divisionId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) return prev;

      const swapped = siblings.slice();
      const tmp = swapped[idx];
      swapped[idx] = swapped[swapIdx];
      swapped[swapIdx] = tmp;

      const orderMap = new Map<string, number>();
      swapped.forEach((d, i) => orderMap.set(d.id, i + 1));

      return {
        ...prev,
        divisions: prev.divisions.map((d) =>
          orderMap.has(d.id) ? { ...d, order: orderMap.get(d.id)! } : d,
        ),
      };
    });
  };

  // Employee handlers
  const handleAddEmployee = (emp: Omit<Employee, 'id'>) => {
    const id = `emp-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      employees: [...prev.employees, { ...emp, id }],
    }));
    showToast(`Karyawan ${emp.name} ditambahkan.`);
  };

  const handleUpdateEmployee = (emp: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === emp.id ? emp : e)),
    }));
    showToast(`Data ${emp.name} diperbarui.`);
  };

  const handleDeleteEmployee = (employeeId: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== employeeId),
      divisions: prev.divisions.map((d) =>
        d.headEmployeeId === employeeId ? { ...d, headEmployeeId: '' } : d,
      ),
      leaveRequests: prev.leaveRequests.filter((r) => r.employeeId !== employeeId),
    }));
    showToast('Data karyawan dihapus.');
  };

  const handleMoveEmployeeToDivision = (employeeId: string, targetDivisionId: string) => {
    const targetEmp = state.employees.find((e) => e.id === employeeId);
    if (!targetEmp || targetEmp.divisionId === targetDivisionId) return;
    const targetDivName = state.divisions.find((d) => d.id === targetDivisionId)?.name ?? '';

    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === employeeId);
      if (!emp || emp.divisionId === targetDivisionId) return prev;
      const maxOrderInTarget = prev.employees
        .filter((e) => e.divisionId === targetDivisionId)
        .reduce((acc, e) => Math.max(acc, e.order), 0);

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId
            ? { ...e, divisionId: targetDivisionId, order: maxOrderInTarget + 1 }
            : e,
        ),
        divisions: prev.divisions.map((d) =>
          d.id === emp.divisionId && d.headEmployeeId === employeeId
            ? { ...d, headEmployeeId: '' }
            : d,
        ),
      };
    });
    showToast(`${targetEmp.name} dipindahkan ke ${targetDivName}.`);
  };

  const handleBulkMoveEmployeesToDivision = (
    employeeIds: string[],
    targetDivisionId: string,
  ) => {
    if (employeeIds.length === 0) return;
    const idSet = new Set(employeeIds);
    const targetDivName = state.divisions.find((d) => d.id === targetDivisionId)?.name ?? '';

    setState((prev) => {
      const toMove = prev.employees.filter(
        (e) => idSet.has(e.id) && e.divisionId !== targetDivisionId,
      );
      if (toMove.length === 0) return prev;
      let nextOrder = prev.employees
        .filter((e) => e.divisionId === targetDivisionId)
        .reduce((acc, e) => Math.max(acc, e.order), 0);
      const orderMap = new Map<string, number>();
      for (const emp of toMove.sort((a, b) => a.order - b.order)) {
        nextOrder += 1;
        orderMap.set(emp.id, nextOrder);
      }

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          orderMap.has(e.id)
            ? { ...e, divisionId: targetDivisionId, order: orderMap.get(e.id)! }
            : e,
        ),
        divisions: prev.divisions.map((d) =>
          d.id !== targetDivisionId && idSet.has(d.headEmployeeId)
            ? { ...d, headEmployeeId: '' }
            : d,
        ),
      };
    });
    showToast(`${employeeIds.length} karyawan ditambahkan ke ${targetDivName}.`);
  };

  const handleReorderEmployeeInDivision = (
    employeeId: string,
    direction: 'up' | 'down',
  ) => {
    setState((prev) => {
      const targetEmp = prev.employees.find((e) => e.id === employeeId);
      if (!targetEmp) return prev;
      const peers = prev.employees
        .filter((e) => e.divisionId === targetEmp.divisionId && e.status === 'Aktif')
        .sort((a, b) => a.order - b.order);
      const idx = peers.findIndex((e) => e.id === employeeId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= peers.length) return prev;

      const updatedOrders = new Map<string, number>();
      const swapped = peers.slice();
      const tmp = swapped[idx];
      swapped[idx] = swapped[swapIdx];
      swapped[swapIdx] = tmp;

      const baseOrder = peers.reduce((min, e) => Math.min(min, e.order), 1);
      swapped.forEach((p, i) => updatedOrders.set(p.id, baseOrder + i));

      return {
        ...prev,
        employees: prev.employees.map((e) =>
          updatedOrders.has(e.id) ? { ...e, order: updatedOrders.get(e.id)! } : e,
        ),
      };
    });
  };

  // Leave handlers (auto-sync approved leave to Schedule matrix!)
  const handleAddLeave = (req: Omit<LeaveRequest, 'id' | 'createdAt' | 'status'>) => {
    const newReq: LeaveRequest = {
      ...req,
      id: `lv-${Date.now()}`,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      leaveRequests: [newReq, ...prev.leaveRequests],
    }));
    showToast('Pengajuan cuti / izin berhasil dikirim.');
  };

  const handleUpdateLeaveStatus = (leaveId: string, status: LeaveStatus) => {
    setState((prev) => {
      const target = prev.leaveRequests.find((r) => r.id === leaveId);
      if (!target) return prev;

      const updatedRequests = prev.leaveRequests.map((r) =>
        r.id === leaveId ? { ...r, status, reviewedAt: new Date().toISOString() } : r,
      );

      let nextSchedules = prev.schedules;
      if (status === 'Disetujui') {
        const code = leaveTypeToShiftCode(target.type);
        nextSchedules = { ...prev.schedules };
        const dates = enumerateDates(target.startDate, target.endDate);
        for (const iso of dates) {
          const [y, m, d] = iso.split('-').map(Number);
          const mk = formatMonthKey(y, m - 1);
          const monthMap = { ...(nextSchedules[mk] ?? {}) };
          const empMap = { ...(monthMap[target.employeeId] ?? {}) };
          empMap[String(d)] = code;
          monthMap[target.employeeId] = empMap;
          nextSchedules[mk] = monthMap;
        }
      }

      return {
        ...prev,
        leaveRequests: updatedRequests,
        schedules: nextSchedules,
      };
    });

    if (status === 'Disetujui') {
      showToast('Pengajuan disetujui & disinkronkan ke Jadwal Kerja.');
    } else {
      showToast('Pengajuan ditolak.');
    }
  };

  const handleDeleteLeave = (leaveId: string) => {
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((r) => r.id !== leaveId),
    }));
    showToast('Data pengajuan dihapus.');
  };

  // Attendance handlers
  const handleUpdateAttendance = (record: AttendanceRecord) => {
    setState((prev) => {
      const dateMap = { ...(prev.attendance[record.date] ?? {}) };
      dateMap[record.employeeId] = record;
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [record.date]: dateMap,
        },
      };
    });
  };

  const handleSyncAttendanceFromSchedule = (dateISO: string) => {
    const [y, m, d] = dateISO.split('-').map(Number);
    const mk = formatMonthKey(y, m - 1);
    setState((prev) => {
      const monthSched = prev.schedules[mk] ?? {};
      const nextDateMap: Record<string, AttendanceRecord> = {
        ...(prev.attendance[dateISO] ?? {}),
      };
      for (const emp of prev.employees) {
        if (emp.status !== 'Aktif') continue;
        const code = monthSched[emp.id]?.[String(d)] ?? '';
        let status: AttendanceStatus = 'Hadir';
        let checkIn = '08:00';
        let checkOut = '17:00';

        if (code === 'L') {
          status = 'Libur';
          checkIn = '';
          checkOut = '';
        } else if (code === 'C') {
          status = 'Cuti';
          checkIn = '';
          checkOut = '';
        } else if (code === 'S') {
          status = 'Sakit';
          checkIn = '';
          checkOut = '';
        } else if (code === 'I') {
          status = 'Izin';
          checkIn = '';
          checkOut = '';
        } else if (code === '2') {
          status = 'Hadir';
          checkIn = '14:00';
          checkOut = '22:00';
        } else if (code === '3') {
          status = 'Hadir';
          checkIn = '22:00';
          checkOut = '06:00';
        }

        nextDateMap[emp.id] = {
          employeeId: emp.id,
          date: dateISO,
          status,
          checkIn,
          checkOut,
          note: nextDateMap[emp.id]?.note ?? (code === 'M' ? 'Piket / Lembur Libur' : ''),
        };
      }
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [dateISO]: nextDateMap,
        },
      };
    });
    showToast(`Absensi tanggal ${dateISO} diisi otomatis sesuai jadwal.`);
  };

  // Work task / job schedule handlers (with automatic tool/material stock + movement card sync)
  const handleAddWorkTask = (task: Omit<WorkTask, 'id' | 'createdAt'>) => {
    const id = `task-${Date.now()}`;
    const createdAt = new Date().toISOString();
    setState((prev) => {
      const nextDeducted = computeDesiredDeductions(
        task.toolsMaterials,
        task.status,
        prev.toolsMaterialsCatalog,
      );
      const { catalog: nextCatalog, movements } = applyStockDeltaWithMovements(
        prev.toolsMaterialsCatalog,
        undefined,
        nextDeducted,
        { date: task.date, taskId: id, taskTitle: task.title },
      );
      const newTask: WorkTask = {
        ...task,
        id,
        createdAt,
        stockDeducted: nextDeducted,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...movements, ...prev.stockMovements],
        workTasks: [...prev.workTasks, newTask],
      };
    });
    showToast(`Pekerjaan "${task.title}" ditambahkan.`);
  };

  const handleAddWorkTasksBatch = (
    tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>,
  ) => {
    if (tasks.length === 0) return;
    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    setState((prev) => {
      let runningCatalog = prev.toolsMaterialsCatalog;
      const newMovements: StockMovement[] = [];
      const created: WorkTask[] = tasks.map((t, i) => {
        const id = `task-${nowMs}-${i}`;
        const nextDeducted = computeDesiredDeductions(
          t.toolsMaterials,
          t.status,
          runningCatalog,
        );
        const res = applyStockDeltaWithMovements(
          runningCatalog,
          undefined,
          nextDeducted,
          { date: t.date, taskId: id, taskTitle: t.title },
        );
        runningCatalog = res.catalog;
        if (res.movements.length > 0) newMovements.push(...res.movements);
        return {
          ...t,
          id,
          createdAt: nowISO,
          stockDeducted: nextDeducted,
        };
      });
      return {
        ...prev,
        toolsMaterialsCatalog: runningCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        workTasks: [...prev.workTasks, ...created],
      };
    });
    showToast(`${tasks.length} jadwal rutin berhasil dibuat.`);
  };

  const handleUpdateWorkTask = (task: WorkTask) => {
    setState((prev) => {
      const existing = prev.workTasks.find((t) => t.id === task.id);
      const prevDeducted = existing?.stockDeducted;
      const nextDeducted = computeDesiredDeductions(
        task.toolsMaterials,
        task.status,
        prev.toolsMaterialsCatalog,
      );
      const { catalog: nextCatalog, movements } = applyStockDeltaWithMovements(
        prev.toolsMaterialsCatalog,
        prevDeducted,
        nextDeducted,
        { date: task.date, taskId: task.id, taskTitle: task.title },
      );
      const updated: WorkTask = {
        ...task,
        stockDeducted: nextDeducted,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...movements, ...prev.stockMovements],
        workTasks: prev.workTasks.map((t) => (t.id === task.id ? updated : t)),
      };
    });
    showToast(`Pekerjaan "${task.title}" diperbarui.`);
  };

  const handleUpdateWorkTaskStatus = (taskId: string, status: WorkTaskStatus) => {
    setState((prev) => {
      const target = prev.workTasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const nextDeducted = computeDesiredDeductions(
        target.toolsMaterials,
        status,
        prev.toolsMaterialsCatalog,
      );
      const { catalog: nextCatalog, movements } = applyStockDeltaWithMovements(
        prev.toolsMaterialsCatalog,
        target.stockDeducted,
        nextDeducted,
        { date: target.date, taskId: target.id, taskTitle: `${target.title} (${status})` },
      );
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...movements, ...prev.stockMovements],
        workTasks: prev.workTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                stockDeducted: nextDeducted,
                updatedAt: new Date().toISOString(),
              }
            : t,
        ),
      };
    });
    showToast(`Status pekerjaan diubah menjadi ${status}.`);
  };

  const handleDeleteWorkTask = (taskId: string) => {
    setState((prev) => {
      const target = prev.workTasks.find((t) => t.id === taskId);
      let nextCatalog = prev.toolsMaterialsCatalog;
      let movements: StockMovement[] = [];
      if (target) {
        const res = applyStockDeltaWithMovements(
          prev.toolsMaterialsCatalog,
          target.stockDeducted,
          {},
          {
            date: new Date().toISOString().slice(0, 10),
            taskId: target.id,
            taskTitle: `Hapus: ${target.title}`,
            sourceIn: 'Pengembalian (Hapus)',
          },
        );
        nextCatalog = res.catalog;
        movements = res.movements;
      }
      return {
        ...prev,
        toolsMaterialsCatalog: nextCatalog,
        stockMovements: [...movements, ...prev.stockMovements],
        workTasks: prev.workTasks.filter((t) => t.id !== taskId),
      };
    });
    showToast('Pekerjaan dihapus.');
  };

  const handleImportWorkTasks = (
    tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    setState((prev) => {
      let runningCatalog = prev.toolsMaterialsCatalog;
      const newMovements: StockMovement[] = [];

      // Restore stock from old tasks when replacing the whole schedule
      if (mode === 'replace') {
        for (const oldTask of prev.workTasks) {
          const res = applyStockDeltaWithMovements(
            runningCatalog,
            oldTask.stockDeducted,
            {},
            {
              date: nowISO.slice(0, 10),
              taskId: oldTask.id,
              taskTitle: `Ganti jadwal: ${oldTask.title}`,
              sourceIn: 'Pengembalian (Replace)',
            },
          );
          runningCatalog = res.catalog;
          if (res.movements.length > 0) newMovements.push(...res.movements);
        }
      }

      const created: WorkTask[] = tasks.map((t, i) => {
        const id = `task-${nowMs}-${i}`;
        const nextDeducted = computeDesiredDeductions(
          t.toolsMaterials,
          t.status,
          runningCatalog,
        );
        const res = applyStockDeltaWithMovements(
          runningCatalog,
          undefined,
          nextDeducted,
          {
            date: t.date,
            taskId: id,
            taskTitle: `Impor: ${t.title}`,
          },
        );
        runningCatalog = res.catalog;
        if (res.movements.length > 0) newMovements.push(...res.movements);
        return {
          ...t,
          id,
          createdAt: nowISO,
          stockDeducted: nextDeducted,
        };
      });

      return {
        ...prev,
        toolsMaterialsCatalog: runningCatalog,
        stockMovements: [...newMovements, ...prev.stockMovements],
        workTasks: mode === 'replace' ? created : [...prev.workTasks, ...created],
      };
    });
    showToast(
      mode === 'replace'
        ? `${tasks.length} pekerjaan diimpor (mengganti data sebelumnya).`
        : `${tasks.length} pekerjaan berhasil diimpor dari Excel.`,
    );
  };

  const handleAddCustomer = (item: Omit<CustomerItem, 'id'>) => {
    const newItem: CustomerItem = {
      ...item,
      id: `cust-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      customersCatalog: [...prev.customersCatalog, newItem],
    }));
    showToast(`Pelanggan "${item.name}" ditambahkan ke master data.`);
  };

  const handleUpdateCustomerCatalog = (
    item: CustomerItem,
    originalNormalizedName: string,
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      customersCatalog: prev.customersCatalog.map((c) =>
        c.id === item.id ? item : c,
      ),
      workTasks: prev.workTasks.map((t) => {
        if (t.customerName.trim().toLowerCase() !== originalNormalizedName) return t;
        return {
          ...t,
          customerName: item.name,
          customerPic: item.pic,
          customerAddress: item.address,
          customerService: item.service,
          updatedAt: nowISO,
        };
      }),
    }));
    showToast(`Data pelanggan "${item.name}" diperbarui.`);
  };

  const handleDeleteCustomer = (customerId: string) => {
    setState((prev) => ({
      ...prev,
      customersCatalog: prev.customersCatalog.filter((c) => c.id !== customerId),
    }));
    showToast('Pelanggan dihapus dari master data.');
  };

  const handleUpdateCustomerAcrossTasks = (
    originalNormalizedName: string,
    next: {
      customerName: string;
      customerPic: string;
      customerAddress: string;
      customerService: string;
    },
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const existsInCatalog = prev.customersCatalog.some(
        (c) =>
          c.name.trim().toLowerCase() === originalNormalizedName ||
          c.name.trim().toLowerCase() === next.customerName.trim().toLowerCase(),
      );
      const nextCatalog = existsInCatalog
        ? prev.customersCatalog.map((c) => {
            if (c.name.trim().toLowerCase() !== originalNormalizedName) return c;
            return {
              ...c,
              name: next.customerName,
              pic: next.customerPic,
              address: next.customerAddress,
              service: next.customerService,
            };
          })
        : [
            ...prev.customersCatalog,
            {
              id: `cust-${Date.now()}`,
              name: next.customerName,
              pic: next.customerPic,
              address: next.customerAddress,
              service: next.customerService,
            },
          ];

      return {
        ...prev,
        customersCatalog: nextCatalog,
        workTasks: prev.workTasks.map((t) => {
          if (t.customerName.trim().toLowerCase() !== originalNormalizedName) return t;
          return {
            ...t,
            customerName: next.customerName,
            customerPic: next.customerPic,
            customerAddress: next.customerAddress,
            customerService: next.customerService,
            updatedAt: nowISO,
          };
        }),
      };
    });
    showToast(`Data pelanggan "${next.customerName}" diperbarui di seluruh pekerjaan terkait.`);
  };

  // Master Data Tool & Material handlers (with Kartu Stok movement logging)
  const handleAddToolMaterial = (item: Omit<ToolMaterialItem, 'id'>) => {
    const nowISO = new Date().toISOString();
    const newItem: ToolMaterialItem = {
      ...item,
      id: `tm-${Date.now()}`,
    };
    const initMovements: StockMovement[] =
      item.stock > 0
        ? [
            {
              id: `mov-${Date.now()}-init`,
              itemId: newItem.id,
              itemName: newItem.name,
              itemCode: newItem.code,
              unit: newItem.unit,
              date: nowISO.slice(0, 10),
              timestamp: nowISO,
              type: 'in',
              qtyChange: newItem.stock,
              stockAfter: newItem.stock,
              source: 'Stok Awal',
              note: 'Input master data baru',
            },
          ]
        : [];
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog: [...prev.toolsMaterialsCatalog, newItem],
      stockMovements: [...initMovements, ...prev.stockMovements],
    }));
    showToast(`${item.type} "${item.name}" ditambahkan ke master data.`);
  };

  const handleUpdateToolMaterial = (item: ToolMaterialItem) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const existing = prev.toolsMaterialsCatalog.find((t) => t.id === item.id);
      const diff = existing
        ? Math.round((item.stock - existing.stock) * 100) / 100
        : 0;
      const movs: StockMovement[] =
        diff !== 0
          ? [
              {
                id: `mov-${Date.now()}-edit`,
                itemId: item.id,
                itemName: item.name,
                itemCode: item.code,
                unit: item.unit,
                date: nowISO.slice(0, 10),
                timestamp: nowISO,
                type: 'adjust',
                qtyChange: diff,
                stockAfter: item.stock,
                source: 'Edit Master Data',
                note: `Perubahan manual dari ${existing?.stock ?? 0} ke ${item.stock}`,
              },
            ]
          : [];
      return {
        ...prev,
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((t) =>
          t.id === item.id ? item : t,
        ),
        stockMovements: [...movs, ...prev.stockMovements],
      };
    });
    showToast(`${item.type} "${item.name}" diperbarui.`);
  };

  const handleAdjustToolStock = (
    itemId: string,
    delta: number,
    date: string,
    source: string,
    note: string,
  ) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = prev.toolsMaterialsCatalog.find((t) => t.id === itemId);
      if (!target) return prev;
      const nextStock = Math.max(0, Math.round((target.stock + delta) * 100) / 100);
      const actualChange = Math.round((nextStock - target.stock) * 100) / 100;
      if (actualChange === 0) return prev;
      const mov: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: target.id,
        itemName: target.name,
        itemCode: target.code,
        unit: target.unit,
        date: date || nowISO.slice(0, 10),
        timestamp: nowISO,
        type: actualChange > 0 ? 'in' : 'out',
        qtyChange: actualChange,
        stockAfter: nextStock,
        source: source || (actualChange > 0 ? 'Restock' : 'Penyesuaian'),
        note,
      };
      return {
        ...prev,
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((t) =>
          t.id === itemId ? { ...t, stock: nextStock } : t,
        ),
        stockMovements: [mov, ...prev.stockMovements],
      };
    });
    showToast('Mutasi stok berhasil dicatat.');
  };

  const handleDeleteToolMaterial = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog: prev.toolsMaterialsCatalog.filter((t) => t.id !== itemId),
    }));
    showToast('Item master data dihapus.');
  };

  const handleImportTools = (
    items: Array<Omit<ToolMaterialItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const created: ToolMaterialItem[] = items.map((item, i) => ({
      ...item,
      id: `tm-${nowMs}-${i}`,
    }));
    setState((prev) => ({
      ...prev,
      toolsMaterialsCatalog:
        mode === 'replace' ? created : [...prev.toolsMaterialsCatalog, ...created],
    }));
    showToast(
      mode === 'replace'
        ? `${created.length} tool/material diimpor (mengganti data sebelumnya).`
        : `${created.length} tool/material berhasil diimpor dari Excel.`,
    );
  };

  const handleImportCustomers = (
    items: Array<Omit<CustomerItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => {
    const nowMs = Date.now();
    const created: CustomerItem[] = items.map((item, i) => ({
      ...item,
      id: `cust-${nowMs}-${i}`,
    }));
    setState((prev) => ({
      ...prev,
      customersCatalog:
        mode === 'replace' ? created : [...prev.customersCatalog, ...created],
    }));
    showToast(
      mode === 'replace'
        ? `${created.length} pelanggan diimpor (mengganti master sebelumnya).`
        : `${created.length} pelanggan berhasil diimpor dari Excel.`,
    );
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const activeEmployeeCount = state.employees.filter((e) => e.status === 'Aktif').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-slate-200 px-5">
            <span className="text-lg font-extrabold tracking-tight text-[#163A6C] whitespace-nowrap">
              KelolaKerja
            </span>
          </div>

          <div className="border-b border-slate-100 px-5 py-3">
            <p className="break-words text-xs font-bold leading-snug text-slate-900">{state.company.name}</p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-slate-500">
              {state.divisions.length} divisi · {activeEmployeeCount} karyawan
            </p>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#163A6C] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'ringkasan' && overdueTaskCount > 0 && (
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isActive ? 'text-rose-200' : 'text-rose-600'
                      }`}
                    >
                      {overdueTaskCount}
                    </span>
                  )}
                  {item.id === 'cuti' && pendingLeaveCount > 0 && (
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isActive ? 'text-white/90' : 'text-amber-600'
                      }`}
                    >
                      {pendingLeaveCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-3">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <Database className="h-4 w-4 shrink-0" />
              <span>Cadangan & Reset Data</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
              <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                <span className="text-lg font-extrabold tracking-tight text-[#163A6C]">
                  KelolaKerja
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActivePage(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                        isActive
                          ? 'bg-[#163A6C] text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'cuti' && pendingLeaveCount > 0 && (
                        <span className="font-mono text-xs font-bold tabular-nums">
                          {pendingLeaveCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="border-t border-slate-200 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  <Database className="h-4 w-4" />
                  <span>Cadangan & Reset Data</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="break-words text-base font-bold leading-tight text-slate-900 sm:text-lg">
                  {currentNav.title}
                </h1>
                <p className="hidden break-words text-xs leading-snug text-slate-500 sm:block">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer lg:hidden"
              >
                <Database className="h-3.5 w-3.5" />
                Backup
              </button>
              <button
                type="button"
                onClick={() =>
                  setActivePage(activePage === 'jadwal' ? 'cuti' : 'jadwal')
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {activePage === 'jadwal' ? 'Kelola Cuti' : 'Lihat Jadwal'}
              </button>
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 p-4 sm:p-6">
            {activePage === 'jadwal' && (
              <ScheduleView
                year={scheduleYear}
                monthIndex={scheduleMonthIndex}
                onChangeMonth={(y, m) => {
                  setScheduleYear(y);
                  setScheduleMonthIndex(m);
                }}
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                schedules={state.schedules}
                holidays={state.holidays}
                onSetCell={handleSetCell}
                onCopyPreviousMonth={handleCopyPreviousMonth}
                onAddHoliday={handleAddHoliday}
                onRemoveHoliday={handleRemoveHoliday}
              />
            )}

            {activePage === 'ringkasan' && (
              <DashboardView
                divisions={state.divisions}
                employees={state.employees}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
                leaveRequests={state.leaveRequests}
                onUpdateWorkTaskStatus={handleUpdateWorkTaskStatus}
                onNavigate={setActivePage}
              />
            )}

            {activePage === 'pekerjaan' && (
              <WorkScheduleView
                company={state.company}
                divisions={state.divisions}
                employees={state.employees}
                schedules={state.schedules}
                holidays={state.holidays}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
                customersCatalog={state.customersCatalog}
                onUpdateCompany={handleUpdateCompany}
                onAddToolMaterial={handleAddToolMaterial}
                onAddCustomer={handleAddCustomer}
                onAddWorkTask={handleAddWorkTask}
                onAddWorkTasksBatch={handleAddWorkTasksBatch}
                onUpdateWorkTask={handleUpdateWorkTask}
                onUpdateWorkTaskStatus={handleUpdateWorkTaskStatus}
                onDeleteWorkTask={handleDeleteWorkTask}
                onImportWorkTasks={handleImportWorkTasks}
              />
            )}

            {activePage === 'pelanggan' && (
              <CustomersView
                customersCatalog={state.customersCatalog}
                workTasks={state.workTasks}
                divisions={state.divisions}
                employees={state.employees}
                onAddCustomer={handleAddCustomer}
                onUpdateCustomerCatalog={handleUpdateCustomerCatalog}
                onDeleteCustomer={handleDeleteCustomer}
                onImportCustomers={handleImportCustomers}
                onUpdateCustomerAcrossTasks={handleUpdateCustomerAcrossTasks}
              />
            )}

            {activePage === 'tool' && (
              <ToolsMaterialsView
                items={state.toolsMaterialsCatalog}
                stockMovements={state.stockMovements}
                onAddItem={handleAddToolMaterial}
                onUpdateItem={handleUpdateToolMaterial}
                onDeleteItem={handleDeleteToolMaterial}
                onAdjustStock={handleAdjustToolStock}
                onImportItems={handleImportTools}
              />
            )}

            {activePage === 'laporan' && (
              <ReportsView
                companyName={state.company.name}
                divisions={state.divisions}
                employees={state.employees}
                workTasks={state.workTasks}
                toolsCatalog={state.toolsMaterialsCatalog}
              />
            )}

            {activePage === 'struktur' && (
              <OrgStructureView
                company={state.company}
                divisions={state.divisions}
                employees={state.employees}
                onUpdateCompany={handleUpdateCompany}
                onAddDivision={handleAddDivision}
                onUpdateDivision={handleUpdateDivision}
                onDeleteDivision={handleDeleteDivision}
                onReorderDivision={handleReorderDivision}
                onAddEmployee={handleAddEmployee}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
                onMoveEmployeeToDivision={handleMoveEmployeeToDivision}
                onBulkMoveEmployeesToDivision={handleBulkMoveEmployeesToDivision}
                onReorderEmployeeInDivision={handleReorderEmployeeInDivision}
              />
            )}

            {activePage === 'karyawan' && (
              <EmployeesView
                divisions={state.divisions}
                employees={state.employees}
                leaveRequests={state.leaveRequests}
                onAddEmployee={handleAddEmployee}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
              />
            )}

            {activePage === 'cuti' && (
              <LeaveView
                divisions={state.divisions}
                employees={state.employees}
                leaveRequests={state.leaveRequests}
                onAddLeave={handleAddLeave}
                onUpdateLeaveStatus={handleUpdateLeaveStatus}
                onDeleteLeave={handleDeleteLeave}
              />
            )}

            {activePage === 'absensi' && (
              <AttendanceView
                divisions={state.divisions}
                employees={state.employees}
                schedules={state.schedules}
                attendance={state.attendance}
                selectedDate={attendanceDate}
                onChangeDate={setAttendanceDate}
                onUpdateAttendance={handleUpdateAttendance}
                onSyncFromSchedule={handleSyncAttendanceFromSchedule}
              />
            )}
          </main>
        </div>
      </div>

      {/* Backup / Restore Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onImportState={(next) => {
          setState(next);
          showToast('Data backup berhasil dimuat.');
        }}
        onResetState={() => {
          setState(createInitialState());
          setScheduleYear(2027);
          setScheduleMonthIndex(0);
          setAttendanceDate('2027-01-01');
          showToast('Seluruh data telah dihapus.');
        }}
      />

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
