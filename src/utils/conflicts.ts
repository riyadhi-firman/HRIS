import { Employee, Holiday, ScheduleMap, ShiftCode, WorkTask } from '../types';
import { isPiketCode } from './attendance';

export interface TaskConflictItem {
  id: string;
  taskId: string;
  taskTitle: string;
  date: string;
  employeeId: string;
  employeeName: string;
  severity: 'critical' | 'warning';
  reasons: string[];
}

const ABSENCE_LABEL: Partial<Record<ShiftCode, string>> = {
  L: 'Jadwal Libur (L)',
  C: 'Sedang Cuti (C)',
  S: 'Sakit (S)',
  I: 'Izin (I)',
};

export function getShiftConflictReason(
  shiftCode: ShiftCode | '',
  isHoliday: boolean,
  holidayName?: string,
): string | null {
  if (shiftCode && ABSENCE_LABEL[shiftCode]) {
    return ABSENCE_LABEL[shiftCode] ?? null;
  }
  if (isHoliday && !isPiketCode(shiftCode)) {
    return holidayName ? `Hari Libur: ${holidayName}` : 'Hari Libur Nasional';
  }
  return null;
}

/**
 * Scans active (non-Selesai, non-Ditunda) tasks for roster conflicts
 * (Cuti / Sakit / Izin / Libur / Holiday without M) and same-day double-bookings.
 */
export function detectAllTaskConflicts(
  tasks: WorkTask[],
  schedules: ScheduleMap,
  employees: Employee[],
  holidays: Holiday[],
): TaskConflictItem[] {
  const empMap = new Map<string, Employee>();
  employees.forEach((e) => empMap.set(e.id, e));

  const holidayMap = new Map<string, string>();
  holidays.forEach((h) => holidayMap.set(h.date, h.name));

  // Pre-count active tasks per (date, employeeId)
  const loadMap = new Map<string, number>();
  tasks.forEach((t) => {
    if (t.status === 'Ditunda') return;
    const uniqueAssignees = new Set(t.assigneeIds);
    uniqueAssignees.forEach((empId) => {
      const key = `${t.date}__${empId}`;
      loadMap.set(key, (loadMap.get(key) ?? 0) + 1);
    });
  });

  const conflicts: TaskConflictItem[] = [];

  tasks.forEach((task) => {
    if (task.status === 'Selesai' || task.status === 'Ditunda') return;
    if (!task.date) return;
    const monthKey = task.date.slice(0, 7);
    const dayNum = String(Number(task.date.slice(8, 10)));
    const holidayName = holidayMap.get(task.date);
    const isHoliday = Boolean(holidayName);

    const uniqueAssignees = Array.from(new Set(task.assigneeIds));
    uniqueAssignees.forEach((empId) => {
      const emp = empMap.get(empId);
      if (!emp) return;

      const shiftCode = schedules[monthKey]?.[empId]?.[dayNum] ?? '';
      const reasons: string[] = [];
      let severity: 'critical' | 'warning' = 'warning';

      const shiftReason = getShiftConflictReason(shiftCode, isHoliday, holidayName);
      if (shiftReason) {
        reasons.push(shiftReason);
        severity = 'critical';
      }

      const sameDayTotal = loadMap.get(`${task.date}__${empId}`) ?? 0;
      if (sameDayTotal > 1) {
        reasons.push(`${sameDayTotal} tugas di hari yang sama`);
      }

      if (reasons.length > 0) {
        conflicts.push({
          id: `${task.id}__${empId}`,
          taskId: task.id,
          taskTitle: task.title,
          date: task.date,
          employeeId: empId,
          employeeName: emp.name,
          severity,
          reasons,
        });
      }
    });
  });

  return conflicts.sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1) ||
      a.date.localeCompare(b.date) ||
      a.employeeName.localeCompare(b.employeeName),
  );
}
