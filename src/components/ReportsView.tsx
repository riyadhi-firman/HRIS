import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Briefcase,
  Building2,
  FileSpreadsheet,
  Printer,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AttendanceMap,
  Division,
  Employee,
  IncidentTicket,
  PmBastRecord,
  ScheduleMap,
  ToolMaterialItem,
  WorkHourSettings,
  WorkTask,
  WorkTaskStatus,
} from '../types';
import { MONTH_NAMES_TITLE_ID } from '../utils/date';
import {
  isLowStock,
  isOutOfStock,
  parseToolLine,
  splitToolLines,
} from '../utils/toolUsage';
import { getInventoryTypeStyle } from '../utils/inventoryTypes';
import {
  computeSlaPmComparisonByDivision,
  formatMinutesReadable,
} from '../utils/slaPmAnalytics';
import {
  computeAttendanceAnalytics,
  extractAttendanceMonths,
} from '../utils/attendanceAnalytics';
import { ReportsSlaPmSection } from './ReportsSlaPmSection';
import { ReportsAttendanceSection } from './ReportsAttendanceSection';

interface ReportsViewProps {
  companyName: string;
  divisions: Division[];
  employees: Employee[];
  workTasks: WorkTask[];
  toolsCatalog: ToolMaterialItem[];
  incidentTickets?: IncidentTicket[];
  pmRecords?: PmBastRecord[];
  attendance?: AttendanceMap;
  schedules?: ScheduleMap;
  workHourSettings?: WorkHourSettings;
  canExport?: boolean;
}

const ALL_STATUSES: WorkTaskStatus[] = [
  'Belum Mulai',
  'Berjalan',
  'Menunggu Review',
  'Selesai',
  'Ditunda',
];

const STATUS_STYLE: Record<WorkTaskStatus, { badge: string; bar: string }> = {
  'Belum Mulai': {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    bar: 'bg-slate-400',
  },
  Berjalan: {
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    bar: 'bg-blue-600',
  },
  'Menunggu Review': {
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    bar: 'bg-amber-500',
  },
  Selesai: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-600',
  },
  Ditunda: {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    bar: 'bg-rose-500',
  },
};

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || !parts[0] || !parts[1]) return monthKey;
  const [y, m] = parts;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

function formatQty(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
}

function isActiveStatus(status: WorkTaskStatus): boolean {
  return status === 'Berjalan' || status === 'Menunggu Review';
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  companyName,
  divisions,
  employees,
  workTasks,
  toolsCatalog,
  incidentTickets = [],
  pmRecords = [],
  attendance = {},
  schedules = {},
  workHourSettings,
  canExport = true,
}) => {
  const [periodMode, setPeriodMode] = useState<'month' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const sorted = [
      ...workTasks.map((t) => t.date.slice(0, 7)),
      ...incidentTickets.map((t) => (t.reportedAt || '').slice(0, 7)),
      ...pmRecords.map((p) => (p.date || '').slice(0, 7)),
      ...extractAttendanceMonths(attendance),
    ]
      .filter((mk) => /^\d{4}-\d{2}$/.test(mk))
      .sort();
    return sorted.length > 0 ? sorted[sorted.length - 1] : getCurrentMonthKey();
  });

  const periodLabel =
    periodMode === 'all' ? 'Semua Periode' : formatMonthLabel(selectedMonth);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    workTasks.forEach((t) => {
      const mk = t.date.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mk)) set.add(mk);
    });
    incidentTickets.forEach((t) => {
      const mk = (t.reportedAt || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mk)) set.add(mk);
    });
    pmRecords.forEach((p) => {
      const mk = (p.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mk)) set.add(mk);
    });
    extractAttendanceMonths(attendance).forEach((mk) => set.add(mk));
    return Array.from(set).sort().reverse();
  }, [workTasks, incidentTickets, pmRecords, attendance]);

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

  const catalogByName = useMemo(() => {
    const map = new Map<string, ToolMaterialItem>();
    toolsCatalog.forEach((item) => {
      map.set(item.name.trim().toLowerCase(), item);
    });
    return map;
  }, [toolsCatalog]);

  const filteredTasks = useMemo(() => {
    if (periodMode === 'all') return workTasks;
    return workTasks.filter((t) => t.date.slice(0, 7) === selectedMonth);
  }, [workTasks, periodMode, selectedMonth]);

  const slaPmComparison = useMemo(
    () =>
      computeSlaPmComparisonByDivision({
        divisions,
        tickets: incidentTickets,
        pmRecords,
        periodMode,
        selectedMonth,
      }),
    [divisions, incidentTickets, pmRecords, periodMode, selectedMonth],
  );

  const attendanceAnalytics = useMemo(
    () =>
      computeAttendanceAnalytics({
        divisions,
        employees,
        attendance,
        schedules,
        workHourSettings,
        periodMode,
        selectedMonth,
      }),
    [divisions, employees, attendance, schedules, workHourSettings, periodMode, selectedMonth],
  );

  const summary = useMemo(() => {
    const total = filteredTasks.length;
    const selesai = filteredTasks.filter((t) => t.status === 'Selesai').length;
    const aktif = filteredTasks.filter((t) => isActiveStatus(t.status)).length;
    const pending = filteredTasks.filter(
      (t) => t.status === 'Belum Mulai' || t.status === 'Ditunda',
    ).length;
    const completionPct = total > 0 ? Math.round((selesai / total) * 100) : 0;
    return { total, selesai, aktif, pending, completionPct };
  }, [filteredTasks]);

  const statusRows = useMemo(() => {
    const total = filteredTasks.length;
    return ALL_STATUSES.map((status) => {
      const count = filteredTasks.filter((t) => t.status === status).length;
      const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
      return { status, count, pct };
    });
  }, [filteredTasks]);

  const divisionRows = useMemo(() => {
    const buckets = new Map<
      string,
      {
        key: string;
        name: string;
        total: number;
        selesai: number;
        aktif: number;
        belumDitunda: number;
      }
    >();

    filteredTasks.forEach((t) => {
      const div = divisionMap.get(t.divisionId);
      const key = div ? div.id : '__none__';
      const name = div ? div.name : 'Tanpa Divisi';
      const cur = buckets.get(key) ?? {
        key,
        name,
        total: 0,
        selesai: 0,
        aktif: 0,
        belumDitunda: 0,
      };
      cur.total += 1;
      if (t.status === 'Selesai') cur.selesai += 1;
      else if (isActiveStatus(t.status)) cur.aktif += 1;
      else cur.belumDitunda += 1;
      buckets.set(key, cur);
    });

    return Array.from(buckets.values()).sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
  }, [filteredTasks, divisionMap]);

  const customerRows = useMemo(() => {
    const buckets = new Map<
      string,
      {
        key: string;
        name: string;
        total: number;
        selesai: number;
        aktif: number;
        belumDitunda: number;
      }
    >();

    filteredTasks.forEach((t) => {
      const rawName = t.customerName.trim();
      const key = rawName ? rawName.toLowerCase() : '__none__';
      const name = rawName || 'Tanpa Pelanggan';
      const cur = buckets.get(key) ?? {
        key,
        name,
        total: 0,
        selesai: 0,
        aktif: 0,
        belumDitunda: 0,
      };
      cur.total += 1;
      if (t.status === 'Selesai') cur.selesai += 1;
      else if (isActiveStatus(t.status)) cur.aktif += 1;
      else cur.belumDitunda += 1;
      buckets.set(key, cur);
    });

    return Array.from(buckets.values()).sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
  }, [filteredTasks]);

  const teamRows = useMemo(() => {
    const buckets = new Map<
      string,
      {
        id: string;
        name: string;
        nik: string;
        divisionName: string;
        total: number;
        selesai: number;
        aktif: number;
        belumDitunda: number;
      }
    >();

    filteredTasks.forEach((t) => {
      const uniqueIds = Array.from(new Set(t.assigneeIds));
      uniqueIds.forEach((empId) => {
        const emp = employeeMap.get(empId);
        if (!emp) return;
        const divName = divisionMap.get(emp.divisionId)?.name ?? 'Tanpa Divisi';
        const cur = buckets.get(emp.id) ?? {
          id: emp.id,
          name: emp.name,
          nik: emp.nik || '-',
          divisionName: divName,
          total: 0,
          selesai: 0,
          aktif: 0,
          belumDitunda: 0,
        };
        cur.total += 1;
        if (t.status === 'Selesai') cur.selesai += 1;
        else if (isActiveStatus(t.status)) cur.aktif += 1;
        else cur.belumDitunda += 1;
        buckets.set(emp.id, cur);
      });
    });

    return Array.from(buckets.values()).sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
  }, [filteredTasks, employeeMap, divisionMap]);

  const toolUsageRows = useMemo(() => {
    const buckets = new Map<
      string,
      {
        key: string;
        name: string;
        typeLabel: string;
        unit: string;
        taskCount: number;
        totalQty: number;
        catalogItem: ToolMaterialItem | null;
      }
    >();

    filteredTasks.forEach((t) => {
      const lines = splitToolLines(t.toolsMaterials);
      const seenInTask = new Set<string>();
      lines.forEach((line) => {
        const parsed = parseToolLine(line);
        const key = parsed.name.trim().toLowerCase();
        if (!key) return;
        const match = catalogByName.get(key) ?? null;
        const cur = buckets.get(key) ?? {
          key,
          name: match ? match.name : parsed.name.trim(),
          typeLabel: match ? match.type : 'Non-Master',
          unit: match?.unit || '',
          taskCount: 0,
          totalQty: 0,
          catalogItem: match,
        };
        if (!seenInTask.has(key)) {
          cur.taskCount += 1;
          seenInTask.add(key);
        }
        cur.totalQty = Math.round((cur.totalQty + parsed.qty) * 100) / 100;
        buckets.set(key, cur);
      });
    });

    return Array.from(buckets.values()).sort(
      (a, b) =>
        b.totalQty - a.totalQty ||
        b.taskCount - a.taskCount ||
        a.name.localeCompare(b.name),
    );
  }, [filteredTasks, catalogByName]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.aoa_to_sheet([
      ['LAPORAN & REKAP PEKERJAAN'],
      ['Perusahaan', companyName],
      ['Periode', periodLabel],
      ['Tanggal Ekspor', new Date().toLocaleDateString('id-ID')],
      [],
      ['Ringkasan KPI', 'Nilai'],
      ['Total Pekerjaan', summary.total],
      ['Selesai', summary.selesai],
      ['Persentase Selesai (%)', summary.completionPct],
      ['Berjalan / Menunggu Review', summary.aktif],
      ['Belum Mulai / Ditunda', summary.pending],
    ]);
    summarySheet['!cols'] = [{ wch: 30 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

    const statusSheet = XLSX.utils.aoa_to_sheet([
      ['Status Pekerjaan', 'Jumlah', 'Persentase (%)'],
      ...statusRows.map((r) => [r.status, r.count, r.pct]),
    ]);
    statusSheet['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, statusSheet, 'Per Status');

    const divSheet = XLSX.utils.aoa_to_sheet([
      ['No', 'Divisi', 'Total', 'Selesai', 'Berjalan / Review', 'Belum Mulai / Ditunda'],
      ...divisionRows.map((r, i) => [
        i + 1,
        r.name,
        r.total,
        r.selesai,
        r.aktif,
        r.belumDitunda,
      ]),
    ]);
    divSheet['!cols'] = [
      { wch: 6 },
      { wch: 28 },
      { wch: 10 },
      { wch: 10 },
      { wch: 18 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, divSheet, 'Per Divisi');

    const custSheet = XLSX.utils.aoa_to_sheet([
      ['No', 'Pelanggan', 'Total', 'Selesai', 'Berjalan / Review', 'Belum Mulai / Ditunda'],
      ...customerRows.map((r, i) => [
        i + 1,
        r.name,
        r.total,
        r.selesai,
        r.aktif,
        r.belumDitunda,
      ]),
    ]);
    custSheet['!cols'] = [
      { wch: 6 },
      { wch: 32 },
      { wch: 10 },
      { wch: 10 },
      { wch: 18 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, custSheet, 'Per Pelanggan');

    const teamSheet = XLSX.utils.aoa_to_sheet([
      ['No', 'Nama Karyawan', 'NIK', 'Divisi', 'Total Tugas', 'Selesai', 'Aktif', 'Belum Mulai / Ditunda'],
      ...teamRows.map((r, i) => [
        i + 1,
        r.name,
        r.nik,
        r.divisionName,
        r.total,
        r.selesai,
        r.aktif,
        r.belumDitunda,
      ]),
    ]);
    teamSheet['!cols'] = [
      { wch: 6 },
      { wch: 28 },
      { wch: 14 },
      { wch: 24 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, teamSheet, 'Beban Tim');

    const toolSheet = XLSX.utils.aoa_to_sheet([
      ['No', 'Nama Item', 'Jenis', 'Frekuensi Tugas', 'Total Pakai', 'Satuan', 'Sisa Stok Saat Ini', 'Status Stok'],
      ...toolUsageRows.map((r, i) => {
        const stockText = r.catalogItem ? r.catalogItem.stock : '-';
        const statusText = !r.catalogItem
          ? 'Non-Master'
          : isOutOfStock(r.catalogItem)
            ? 'Habis'
            : isLowStock(r.catalogItem)
              ? 'Menipis'
              : 'Aman';
        return [
          i + 1,
          r.name,
          r.typeLabel,
          r.taskCount,
          r.totalQty,
          r.unit || '-',
          stockText,
          statusText,
        ];
      }),
    ]);
    toolSheet['!cols'] = [
      { wch: 6 },
      { wch: 28 },
      { wch: 14 },
      { wch: 16 },
      { wch: 14 },
      { wch: 10 },
      { wch: 18 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, toolSheet, 'Inventory & Aset');

    const slaPmSheet = XLSX.utils.aoa_to_sheet([
      [
        'No',
        'Divisi',
        'Kode',
        'Total Tiket',
        'Tiket Selesai',
        'Tiket Terbuka',
        'P1/P2 Kritis',
        'SLA Hit',
        'SLA Miss',
        '% Kepatuhan SLA',
        'Avg MTTR',
        'Target SLA',
        'Total PM',
        'PM Selesai',
        '% PM Selesai',
        'Checklist Baik',
        'Perlu Perhatian',
        '% Kondisi Baik',
        'Skor Komposit',
      ],
      ...slaPmComparison.rows.map((r, i) => [
        i + 1,
        r.divisionName,
        r.divisionCode,
        r.totalTickets,
        r.resolvedTickets,
        r.openTickets,
        r.criticalTickets,
        r.metSlaCount,
        r.breachedSlaCount,
        r.slaCompliancePct === null ? '-' : r.slaCompliancePct,
        formatMinutesReadable(r.avgMttrMinutes),
        formatMinutesReadable(r.avgSlaTargetMinutes),
        r.totalPm,
        r.completedPm,
        r.pmCompletionPct === null ? '-' : r.pmCompletionPct,
        r.goodCheckItems,
        r.attentionCheckItems,
        r.assetHealthPct === null ? '-' : r.assetHealthPct,
        r.compositeScore === null ? '-' : r.compositeScore,
      ]),
    ]);
    slaPmSheet['!cols'] = [
      { wch: 5 },
      { wch: 24 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 11 },
      { wch: 9 },
      { wch: 9 },
      { wch: 15 },
      { wch: 13 },
      { wch: 13 },
      { wch: 10 },
      { wch: 11 },
      { wch: 13 },
      { wch: 13 },
      { wch: 14 },
      { wch: 14 },
      { wch: 13 },
    ];
    XLSX.utils.book_append_sheet(wb, slaPmSheet, 'SLA & PM per Divisi');

    const attSheet = XLSX.utils.aoa_to_sheet([
      [
        'No',
        'Divisi',
        'Kode',
        'Karyawan',
        'Hari Aktif',
        'Hadir Tepat Waktu',
        'Terlambat',
        'Avg Telat (mnt)',
        'Sakit',
        'Izin',
        'Cuti',
        'Alpha',
        '% Kehadiran',
        '% Ketepatan Waktu',
        'Skor Disiplin',
      ],
      ...attendanceAnalytics.divisionRows.map((r, i) => [
        i + 1,
        r.divisionName,
        r.divisionCode,
        r.employeeCount,
        r.activeDays,
        r.hadir,
        r.terlambat,
        r.avgLateMinutes === null ? '-' : r.avgLateMinutes,
        r.sakit,
        r.izin,
        r.cuti,
        r.alpha,
        r.attendanceRatePct === null ? '-' : r.attendanceRatePct,
        r.punctualityPct === null ? '-' : r.punctualityPct,
        r.disciplineScore === null ? '-' : r.disciplineScore,
      ]),
    ]);
    attSheet['!cols'] = [
      { wch: 5 },
      { wch: 24 },
      { wch: 10 },
      { wch: 10 },
      { wch: 11 },
      { wch: 18 },
      { wch: 11 },
      { wch: 15 },
      { wch: 8 },
      { wch: 8 },
      { wch: 8 },
      { wch: 8 },
      { wch: 13 },
      { wch: 18 },
      { wch: 13 },
    ];
    XLSX.utils.book_append_sheet(wb, attSheet, 'Absensi & Disiplin');

    const trendSheet = XLSX.utils.aoa_to_sheet([
      [
        attendanceAnalytics.trendGranularity === 'daily' ? 'Tanggal' : 'Bulan',
        'Tepat Waktu',
        'Terlambat',
        'Sakit',
        'Izin',
        'Cuti',
        'Alpha',
        '% Kehadiran',
        '% Ketepatan Waktu',
        'Skor Disiplin',
      ],
      ...attendanceAnalytics.trendSeries.map((pt) => [
        pt.fullLabel,
        pt.hadir,
        pt.terlambat,
        pt.sakit,
        pt.izin,
        pt.cuti,
        pt.alpha,
        pt.attendanceRatePct,
        pt.punctualityPct,
        pt.disciplineScore,
      ]),
    ]);
    trendSheet['!cols'] = [
      { wch: 20 },
      { wch: 13 },
      { wch: 11 },
      { wch: 8 },
      { wch: 8 },
      { wch: 8 },
      { wch: 8 },
      { wch: 13 },
      { wch: 18 },
      { wch: 13 },
    ];
    XLSX.utils.book_append_sheet(wb, trendSheet, 'Tren Absensi');

    const suffix = periodMode === 'all' ? 'semua-periode' : selectedMonth;
    XLSX.writeFile(wb, `laporan-pekerjaan-${suffix}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setPeriodMode('month')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                periodMode === 'month'
                  ? 'bg-[#163A6C] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                periodMode === 'all'
                  ? 'bg-[#163A6C] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Periode
            </button>
          </div>

          {periodMode === 'month' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
              />
              {availableMonths.length > 0 && (
                <select
                  value={availableMonths.includes(selectedMonth) ? selectedMonth : ''}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  aria-label="Pilih bulan yang memiliki pekerjaan"
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                >
                  <option value="">Bulan berisi data…</option>
                  {availableMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {formatMonthLabel(mk)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              <span>Export Excel (.xlsx)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-900 pb-3 mb-4">
        <h2 className="text-lg font-extrabold uppercase tracking-wide text-slate-900">
          {companyName}
        </h2>
        <p className="text-sm font-bold text-slate-800 mt-0.5">
          Laporan & Rekap Pekerjaan — {periodLabel}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Pekerjaan
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#163A6C]">
            {summary.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 break-words">{periodLabel}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Selesai
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold tabular-nums text-emerald-800">
              {summary.selesai}
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-emerald-700">
              ({summary.completionPct}%)
            </span>
          </div>
          <p className="mt-0.5 text-xs text-emerald-700/80">Tingkat penyelesaian</p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            Berjalan / Review
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-blue-800">
            {summary.aktif}
          </p>
          <p className="mt-0.5 text-xs text-blue-700/80">Sedang dikerjakan</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Belum Mulai / Ditunda
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-800">
            {summary.pending}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Menunggu tindak lanjut</p>
        </div>
      </div>

      {/* Empty State Banner */}
      {filteredTasks.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            Belum ada data pekerjaan pada periode {periodLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pilih bulan lain atau ubah ke Semua Periode untuk melihat rekap pekerjaan.
          </p>
        </div>
      )}

      {/* Table 1: Rekap per Status */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-center">
          <h3 className="inline-flex items-center justify-center gap-2 text-sm font-bold text-white">
            <BarChart3 className="h-4 w-4" />
            <span>Rekap per Status</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Status Pekerjaan
                </th>
                <th className="w-28 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Jumlah
                </th>
                <th className="w-28 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Persentase
                </th>
                <th className="min-w-[180px] border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Proporsi
                </th>
              </tr>
            </thead>
            <tbody>
              {statusRows.map((row) => (
                <tr key={row.status} className="hover:bg-slate-50">
                  <td className="border border-slate-200 px-3 py-2.5 text-center align-middle">
                    <span
                      className={`inline-block rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[row.status].badge}`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="border border-slate-200 px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                    {row.count}
                  </td>
                  <td className="border border-slate-200 px-3 py-2.5 text-center font-mono tabular-nums text-slate-700 align-middle">
                    {row.pct}%
                  </td>
                  <td className="border border-slate-200 px-3 py-2.5 align-middle">
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${STATUS_STYLE[row.status].bar}`}
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grid for Table 2 & Table 3 */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Table 2: Rekap per Divisi */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-center">
            <h3 className="inline-flex items-center justify-center gap-2 text-sm font-bold text-white">
              <Briefcase className="h-4 w-4" />
              <span>Rekap per Divisi</span>
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    No
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                    Divisi
                  </th>
                  <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Total
                  </th>
                  <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Selesai
                  </th>
                  <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Aktif
                  </th>
                  <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Belum / Tunda
                  </th>
                </tr>
              </thead>
              <tbody>
                {divisionRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                    >
                      Tidak ada data pada periode ini.
                    </td>
                  </tr>
                ) : (
                  divisionRows.map((row, idx) => (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-500 align-middle">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-900 break-words whitespace-normal align-middle">
                        {row.name}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                        {row.total}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-emerald-700 align-middle">
                        {row.selesai}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-blue-700 align-middle">
                        {row.aktif}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-600 align-middle">
                        {row.belumDitunda}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Table 3: Rekap per Pelanggan */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-center">
            <h3 className="inline-flex items-center justify-center gap-2 text-sm font-bold text-white">
              <Building2 className="h-4 w-4" />
              <span>Rekap per Pelanggan</span>
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    No
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                    Nama Pelanggan
                  </th>
                  <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Total
                  </th>
                  <th className="w-16 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Selesai
                  </th>
                  <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Aktif
                  </th>
                  <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                    Belum / Tunda
                  </th>
                </tr>
              </thead>
              <tbody>
                {customerRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                    >
                      Tidak ada data pada periode ini.
                    </td>
                  </tr>
                ) : (
                  customerRows.map((row, idx) => (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-500 align-middle">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-900 break-words whitespace-normal align-middle">
                        {row.name}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                        {row.total}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-emerald-700 align-middle">
                        {row.selesai}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-blue-700 align-middle">
                        {row.aktif}
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-600 align-middle">
                        {row.belumDitunda}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Table 4: Beban Kerja per Karyawan / Tim */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-center">
          <h3 className="inline-flex items-center justify-center gap-2 text-sm font-bold text-white">
            <Users className="h-4 w-4" />
            <span>Beban Kerja per Karyawan / Tim</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="w-12 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  No
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Nama Karyawan
                </th>
                <th className="w-28 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  NIK
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Divisi
                </th>
                <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  Total Tugas
                </th>
                <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  Selesai
                </th>
                <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  Aktif
                </th>
                <th className="w-24 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  Belum / Tunda
                </th>
              </tr>
            </thead>
            <tbody>
              {teamRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                  >
                    Belum ada karyawan yang ditugaskan pada periode ini.
                  </td>
                </tr>
              ) : (
                teamRows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-500 align-middle">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-900 break-words whitespace-normal align-middle">
                      {row.name}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-center font-mono text-slate-700 align-middle">
                      {row.nik}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-center text-slate-700 break-words whitespace-normal align-middle">
                      {row.divisionName}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                      {row.total}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-emerald-700 align-middle">
                      {row.selesai}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-blue-700 align-middle">
                      {row.aktif}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-600 align-middle">
                      {row.belumDitunda}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Table 5: Pemakaian Tool & Material */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-center">
          <h3 className="inline-flex items-center justify-center gap-2 text-sm font-bold text-white">
            <Wrench className="h-4 w-4" />
            <span>Inventory &amp; Aset Paling Sering Dipakai</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="w-12 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  No
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Nama Item
                </th>
                <th className="w-28 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Jenis
                </th>
                <th className="w-28 border border-slate-200 px-2 py-2.5 text-center font-bold align-middle">
                  Frekuensi Tugas
                </th>
                <th className="w-32 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Total Pakai
                </th>
                <th className="w-40 border border-slate-200 px-3 py-2.5 text-center font-bold align-middle">
                  Sisa Stok Saat Ini
                </th>
              </tr>
            </thead>
            <tbody>
              {toolUsageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-slate-200 px-3 py-6 text-center text-slate-500 align-middle"
                  >
                    Belum ada pemakaian tool atau material pada periode ini.
                  </td>
                </tr>
              ) : (
                toolUsageRows.map((row, idx) => {
                  const cat = row.catalogItem;
                  const out = cat ? isOutOfStock(cat) : false;
                  const low = cat ? isLowStock(cat) : false;
                  return (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-500 align-middle">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-900 break-words whitespace-normal align-middle">
                        {row.name}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-center align-middle">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            row.typeLabel && row.typeLabel !== '-'
                              ? getInventoryTypeStyle(row.typeLabel)
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {row.typeLabel}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-slate-800 align-middle">
                        {row.taskCount} tugas
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                        {formatQty(row.totalQty)}
                        {row.unit ? ` ${row.unit}` : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-center align-middle">
                        {!cat ? (
                          <span className="text-slate-400">Tidak di master</span>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-0.5">
                            <span className="font-mono font-bold tabular-nums text-slate-900">
                              {formatQty(cat.stock)} {cat.unit}
                            </span>
                            {out && (
                              <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                Habis
                              </span>
                            )}
                            {!out && low && (
                              <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                Menipis
                              </span>
                            )}
                          </div>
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

      {/* Comparative SLA Tickets & Preventive Maintenance per Division */}
      <ReportsSlaPmSection
        companyName={companyName}
        periodLabel={periodLabel}
        rows={slaPmComparison.rows}
        totals={slaPmComparison.totals}
        canExport={canExport}
      />

      {/* Attendance Trends & Discipline per Division */}
      <ReportsAttendanceSection
        companyName={companyName}
        periodLabel={periodLabel}
        rows={attendanceAnalytics.divisionRows}
        totals={attendanceAnalytics.totals}
        trendSeries={attendanceAnalytics.trendSeries}
        trendGranularity={attendanceAnalytics.trendGranularity}
        canExport={canExport}
      />
    </div>
  );
};
