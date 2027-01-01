import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  CalendarClock,
  CalendarPlus,
  Search,
  Copy,
  X,
  Trash2,
  MousePointerClick,
  Plus,
  FileDown,
} from 'lucide-react';
import {
  Division,
  Employee,
  Holiday,
  ScheduleMap,
  ShiftCode,
  ShiftRosterPreset,
  WorkHourSettings,
} from '../types';
import {
  getShiftDisplayName,
  isPiketCode,
  isShiftBadgeCode,
  resolveAllShiftBadges,
  resolvePiketBadge,
  resolveShiftHours,
} from '../utils/attendance';
import { exportScheduleMatrixPdf } from '../utils/pdfExport';
import { BatchScheduleCellUpdate, NocRosterModal } from './NocRosterModal';
import {
  MONTH_NAMES_ID,
  MONTH_NAMES_TITLE_ID,
  downloadCSV,
  formatHolidayFooterLabel,
  formatMonthKey,
  getMonthDays,
} from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';

interface ScheduleViewProps {
  year: number;
  monthIndex: number;
  onChangeMonth: (year: number, monthIndex: number) => void;
  companyName: string;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  shiftPresets: ShiftRosterPreset[];
  workHourSettings?: WorkHourSettings;
  onSetCell: (monthKey: string, employeeId: string, day: number, code: ShiftCode) => void;
  onApplyBatchSchedule: (updates: BatchScheduleCellUpdate[], summary: string) => void;
  onQuickCreateNocDivision: () => void;
  onQuickCreateMsEosDivision: () => void;
  onCopyPreviousMonth: (targetMonthKey: string, sourceMonthKey: string) => void;
  onAddHoliday: (holiday: Holiday) => void;
  onRemoveHoliday: (date: string) => void;
}

type BrushMode = 'select' | ShiftCode;

const SHIFT_OPTIONS: Array<{
  code: ShiftCode;
  label: string;
  desc: string;
  swatchClass: string;
}> = [
  { code: '', label: 'Reg', desc: 'Masuk Reguler (kosong)', swatchClass: 'bg-white border border-slate-400 text-slate-700' },
  { code: 'L', label: 'L', desc: 'Libur', swatchClass: 'bg-[#F03E3E] text-white' },
  { code: '1', label: 'Shift 1', desc: 'Shift 1 (Pagi)', swatchClass: 'bg-[#BAE6FD] text-[#0F172A]' },
  { code: '2', label: 'Shift 2', desc: 'Shift 2 (Siang)', swatchClass: 'bg-[#FED7AA] text-[#0F172A]' },
  { code: '3', label: 'Shift 3', desc: 'Shift 3 (Malam)', swatchClass: 'bg-[#C7D2FE] text-[#0F172A]' },
  { code: 'M', label: 'Piket', desc: 'Masuk / Piket Libur', swatchClass: 'bg-[#4A86E8] text-white' },
  { code: 'M1', label: 'Piket S1', desc: 'Piket Shift 1 (Pagi)', swatchClass: 'bg-[#0284C7] text-white' },
  { code: 'M2', label: 'Piket S2', desc: 'Piket Shift 2 (Siang)', swatchClass: 'bg-[#EA580C] text-white' },
  { code: 'M3', label: 'Piket S3', desc: 'Piket Shift 3 (Malam)', swatchClass: 'bg-[#4338CA] text-white' },
  { code: 'C', label: 'C', desc: 'Cuti', swatchClass: 'bg-amber-500 text-white' },
  { code: 'S', label: 'S', desc: 'Sakit', swatchClass: 'bg-violet-600 text-white' },
  { code: 'I', label: 'I', desc: 'Izin', swatchClass: 'bg-teal-600 text-white' },
];

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  year,
  monthIndex,
  onChangeMonth,
  companyName,
  divisions,
  employees,
  schedules,
  holidays,
  shiftPresets,
  workHourSettings,
  onSetCell,
  onApplyBatchSchedule,
  onQuickCreateNocDivision,
  onQuickCreateMsEosDivision,
  onCopyPreviousMonth,
  onAddHoliday,
  onRemoveHoliday,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [showSummary, setShowSummary] = useState(false);
  const [showDivisionCode, setShowDivisionCode] = useState(false);
  const [brushMode, setBrushMode] = useState<BrushMode>('select');
  const [activeCell, setActiveCell] = useState<{
    employeeId: string;
    day: number;
    rect: DOMRect;
  } | null>(null);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [nocModalOpen, setNocModalOpen] = useState(false);
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [holidayError, setHolidayError] = useState('');
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const monthKey = formatMonthKey(year, monthIndex);
  const monthDays = useMemo(() => getMonthDays(year, monthIndex), [year, monthIndex]);
  const monthSchedule = schedules[monthKey] ?? {};
  const piketBadge = useMemo(() => resolvePiketBadge(workHourSettings), [workHourSettings]);
  const shiftBadges = useMemo(
    () => resolveAllShiftBadges(workHourSettings),
    [workHourSettings],
  );

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    for (const h of holidays) {
      map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  const monthHolidays = useMemo(
    () =>
      holidays
        .filter((h) => h.date.startsWith(`${monthKey}-`))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [holidays, monthKey],
  );

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const treeDivisions = useMemo(() => getTreeOrderedDivisions(divisions), [divisions]);

  // Order divisions depth-first by 3-level tree, then employees within each unit
  const orderedEmployees = useMemo(() => {
    const divOrder = new Map<string, number>();
    treeDivisions.forEach((d, idx) => divOrder.set(d.id, idx));

    const allowedDivIds =
      divisionFilter === 'all' ? null : getDivisionSubtreeIds(divisions, divisionFilter);

    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((emp) => emp.status === 'Aktif')
      .filter((emp) => (allowedDivIds ? allowedDivIds.has(emp.divisionId) : true))
      .filter((emp) => (q ? emp.name.toLowerCase().includes(q) || emp.nik.toLowerCase().includes(q) : true))
      .slice()
      .sort((a, b) => {
        const da = divOrder.get(a.divisionId) ?? 999;
        const db = divOrder.get(b.divisionId) ?? 999;
        if (da !== db) return da - db;
        return a.order - b.order;
      });
  }, [employees, divisions, treeDivisions, divisionFilter, searchQuery]);

  // Close popover on outside click / escape
  useEffect(() => {
    if (!activeCell) return;
    const handleClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setActiveCell(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCell(null);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [activeCell]);

  const handlePrevMonth = () => {
    setActiveCell(null);
    if (monthIndex === 0) {
      onChangeMonth(year - 1, 11);
    } else {
      onChangeMonth(year, monthIndex - 1);
    }
  };

  const handleNextMonth = () => {
    setActiveCell(null);
    if (monthIndex === 11) {
      onChangeMonth(year + 1, 0);
    } else {
      onChangeMonth(year, monthIndex + 1);
    }
  };

  const hasAnyCellInMonth = useMemo(() => {
    return Object.values(monthSchedule).some((empMap) =>
      Object.values(empMap).some((val) => val !== ''),
    );
  }, [monthSchedule]);

  const prevMonthKey = useMemo(() => {
    if (monthIndex === 0) return formatMonthKey(year - 1, 11);
    return formatMonthKey(year, monthIndex - 1);
  }, [year, monthIndex]);

  const canCopyPrev = !hasAnyCellInMonth && Boolean(schedules[prevMonthKey]);

  const getCellStyle = (code: ShiftCode, isHoliday: boolean): string => {
    if (isHoliday) {
      if (code === 'L') return 'bg-[#163A6C] text-white font-semibold';
      if (code === 'C') return 'bg-amber-500 text-white font-semibold';
      if (code === 'S') return 'bg-violet-600 text-white font-semibold';
      if (code === 'I') return 'bg-teal-600 text-white font-semibold';
      return 'bg-[#E2E8F0]/70 text-slate-600';
    }

    switch (code) {
      case 'L':
        return 'bg-[#F03E3E] text-white font-semibold';
      case 'C':
        return 'bg-amber-500 text-white font-semibold';
      case 'S':
        return 'bg-violet-600 text-white font-semibold';
      case 'I':
        return 'bg-teal-600 text-white font-semibold';
      default:
        return 'bg-white text-slate-900 hover:bg-slate-50';
    }
  };

  const handleCellClick = (
    e: React.MouseEvent<HTMLTableCellElement>,
    employeeId: string,
    day: number,
  ) => {
    if (brushMode !== 'select') {
      const current = monthSchedule[employeeId]?.[String(day)] ?? '';
      onSetCell(monthKey, employeeId, day, current === brushMode ? '' : brushMode);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setActiveCell({ employeeId, day, rect });
  };

  const handleExportCSV = () => {
    const headerRow1 = ['NO', 'NAMA', 'DIVISI', ...monthDays.map((d) => `${d.abbr} ${d.day}`)];
    if (showSummary) {
      headerRow1.push('TOTAL L', 'TOTAL M', 'TOTAL SHIFT', 'C/S/I', 'TOTAL KERJA');
    }
    const rows: string[][] = [
      [`JADWAL KERJA ${MONTH_NAMES_ID[monthIndex]} ${year}`],
      [],
      headerRow1,
    ];
    orderedEmployees.forEach((emp, idx) => {
      const empMap = monthSchedule[emp.id] ?? {};
      const divCode = divisionMap.get(emp.divisionId)?.name ?? '';
      const line: string[] = [String(idx + 1), emp.name, divCode];
      let cL = 0;
      let cM = 0;
      let cShift = 0;
      let cLeave = 0;
      for (const d of monthDays) {
        const val = empMap[String(d.day)] ?? '';
        line.push(val);
        if (val === 'L') cL++;
        else if (isPiketCode(val)) cM++;
        else if (val === '1' || val === '2' || val === '3') cShift++;
        else if (val === 'C' || val === 'S' || val === 'I') cLeave++;
      }
      if (showSummary) {
        const totalKerja = monthDays.length - cL - cLeave;
        line.push(String(cL), String(cM), String(cShift), String(cLeave), String(totalKerja));
      }
      rows.push(line);
    });
    if (monthHolidays.length > 0) {
      rows.push([]);
      rows.push(monthHolidays.map((h) => formatHolidayFooterLabel(h.date, h.name)));
    }
    downloadCSV(`jadwal-kerja-${monthKey}.csv`, rows);
  };

  const handleHolidaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate || !newHolidayName.trim()) {
      setHolidayError('Tanggal dan keterangan libur wajib diisi.');
      return;
    }
    onAddHoliday({ date: newHolidayDate, name: newHolidayName.trim().toUpperCase() });
    setNewHolidayDate('');
    setNewHolidayName('');
    setHolidayError('');
  };

  // Monthly aggregate metrics for quiet summary bar
  const monthStats = useMemo(() => {
    let totalOff = 0;
    let totalPiket = 0;
    let totalPiket1 = 0;
    let totalPiket2 = 0;
    let totalPiket3 = 0;
    let totalShift1 = 0;
    let totalShift2 = 0;
    let totalShift3 = 0;
    let totalLeave = 0;
    for (const emp of orderedEmployees) {
      const m = monthSchedule[emp.id] ?? {};
      for (const d of monthDays) {
        const v = m[String(d.day)] ?? '';
        if (v === 'L') totalOff++;
        else if (isPiketCode(v)) {
          totalPiket++;
          if (v === 'M1') totalPiket1++;
          else if (v === 'M2') totalPiket2++;
          else if (v === 'M3') totalPiket3++;
        } else if (v === '1') totalShift1++;
        else if (v === '2') totalShift2++;
        else if (v === '3') totalShift3++;
        else if (v === 'C' || v === 'S' || v === 'I') totalLeave++;
      }
    }
    return {
      totalEmployees: orderedEmployees.length,
      totalHolidays: monthHolidays.length,
      totalOff,
      totalPiket,
      totalPiket1,
      totalPiket2,
      totalPiket3,
      totalShift1,
      totalShift2,
      totalShift3,
      totalLeave,
    };
  }, [orderedEmployees, monthSchedule, monthDays, monthHolidays]);

  const activeCellEmployee = activeCell
    ? employees.find((e) => e.id === activeCell.employeeId)
    : null;
  const activeCellCurrentCode: ShiftCode = activeCell
    ? monthSchedule[activeCell.employeeId]?.[String(activeCell.day)] ?? ''
    : '';

  const popoverTop = activeCell
    ? Math.min(window.innerHeight - 320, activeCell.rect.bottom + 6)
    : 0;
  const popoverLeft = activeCell
    ? Math.min(window.innerWidth - 280, Math.max(12, activeCell.rect.left - 80))
    : 0;

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Month / Year Switcher */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <select
                value={monthIndex}
                onChange={(e) => {
                  setActiveCell(null);
                  onChangeMonth(year, Number(e.target.value));
                }}
                aria-label="Pilih bulan"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                {MONTH_NAMES_TITLE_ID.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => {
                  setActiveCell(null);
                  onChangeMonth(Number(e.target.value), monthIndex);
                }}
                aria-label="Pilih tahun"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                {Array.from(
                  new Set([
                    ...Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - 2 + i),
                    year,
                  ]),
                )
                  .sort((a, b) => a - b)
                  .map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Search, Filter & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari karyawan..."
                className="h-9 w-44 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
              />
            </div>

            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              aria-label="Filter divisi"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Divisi</option>
              {treeDivisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {formatDivisionOptionLabel(d)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setNocModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#163A6C]/30 bg-[#163A6C]/5 px-3 text-xs font-semibold text-[#163A6C] transition-colors hover:bg-[#163A6C]/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Pola Rutin
            </button>

            <button
              type="button"
              onClick={() => {
                setNewHolidayDate(`${monthKey}-01`);
                setHolidayModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#163A6C]" />
              Hari Libur
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={() =>
                exportScheduleMatrixPdf({
                  companyName,
                  year,
                  monthIndex,
                  monthDays,
                  employees: orderedEmployees,
                  divisionMap,
                  monthSchedule,
                  holidayMap,
                  showSummary,
                  showDivisionCode,
                  workHourSettings,
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F2A50] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download PDF
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              title="Buka dialog cetak browser (Ctrl+P)"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
          </div>
        </div>

        {/* Second row: Quick Edit Brush Palette + View Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500">Mode Edit:</span>
            <button
              type="button"
              onClick={() => setBrushMode('select')}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                brushMode === 'select'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <MousePointerClick className="h-3 w-3" />
              Pilih
            </button>
            {SHIFT_OPTIONS.map((opt) => {
              const active = brushMode === opt.code;
              const hours = resolveShiftHours(opt.code, workHourSettings);
              const badge = isShiftBadgeCode(opt.code) ? shiftBadges[opt.code] : null;
              const displaySymbol = badge ? badge.symbol : (opt.code || '·');
              const displayLabel = badge ? badge.label : opt.label;
              const tip = hours?.label ?? opt.desc;
              return (
                <button
                  key={opt.code || 'reg'}
                  type="button"
                  onClick={() => setBrushMode(opt.code)}
                  title={tip}
                  className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#163A6C] text-white ring-2 ring-[#163A6C]/25'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    style={
                      badge
                        ? { backgroundColor: badge.bgColor, color: badge.textColor }
                        : undefined
                    }
                    className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-0.5 text-[10px] font-bold ${
                      badge ? '' : opt.swatchClass
                    }`}
                  >
                    {displaySymbol}
                  </span>
                  <span className="hidden sm:inline">{opt.code === '' ? 'Hapus' : displayLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCopyPrev && (
              <button
                type="button"
                onClick={() => onCopyPreviousMonth(monthKey, prevMonthKey)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2.5 text-xs font-semibold text-[#163A6C] hover:bg-[#163A6C]/10 whitespace-nowrap cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                Salin dari {prevMonthKey}
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 select-none">
              <input
                type="checkbox"
                checked={showDivisionCode}
                onChange={(e) => setShowDivisionCode(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
              />
              Kode Divisi
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 select-none">
              <input
                type="checkbox"
                checked={showSummary}
                onChange={(e) => setShowSummary(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
              />
              Rekap Shift
            </label>
          </div>
        </div>
      </div>

      {/* Quiet metadata line */}
      <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-500">
        <span>
          <strong className="font-semibold text-slate-800 tabular-nums">{monthStats.totalEmployees}</strong> karyawan aktif
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-semibold text-slate-800 tabular-nums">{monthStats.totalHolidays}</strong> hari libur nasional
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-semibold text-[#E53935] tabular-nums">{monthStats.totalOff}</strong> total slot libur (L)
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-semibold tabular-nums" style={{ color: piketBadge.bgColor }}>{monthStats.totalPiket}</strong> total {piketBadge.label.toLowerCase()}
        </span>
        {(monthStats.totalPiket1 > 0 || monthStats.totalPiket2 > 0 || monthStats.totalPiket3 > 0) && (
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {(['M1', 'M2', 'M3'] as const).map((pc) => {
              const b = shiftBadges[pc];
              const cnt =
                pc === 'M1'
                  ? monthStats.totalPiket1
                  : pc === 'M2'
                    ? monthStats.totalPiket2
                    : monthStats.totalPiket3;
              if (cnt === 0) return null;
              return (
                <span key={pc} className="inline-flex items-center gap-1">
                  <span
                    style={{ backgroundColor: b.bgColor, color: b.textColor }}
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded px-1 font-mono text-[10px] font-bold"
                  >
                    {b.symbol}
                  </span>
                  <strong className="font-semibold text-slate-800 tabular-nums">{cnt}</strong>
                </span>
              );
            })}
          </span>
        )}
        {(monthStats.totalShift1 > 0 || monthStats.totalShift2 > 0 || monthStats.totalShift3 > 0) && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {(['1', '2', '3'] as const).map((sc) => {
                const b = shiftBadges[sc];
                const cnt =
                  sc === '1'
                    ? monthStats.totalShift1
                    : sc === '2'
                      ? monthStats.totalShift2
                      : monthStats.totalShift3;
                return (
                  <span key={sc} className="inline-flex items-center gap-1">
                    <span
                      style={{ backgroundColor: b.bgColor, color: b.textColor }}
                      className="inline-flex h-4 min-w-4 items-center justify-center rounded px-1 font-mono text-[10px] font-bold"
                    >
                      {b.symbol}
                    </span>
                    <strong className="font-semibold text-slate-800 tabular-nums">{cnt}</strong>
                  </span>
                );
              })}
            </span>
          </>
        )}
        {monthStats.totalLeave > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-amber-600 tabular-nums">{monthStats.totalLeave}</strong> cuti/sakit/izin
            </span>
          </>
        )}
      </div>

      {/* Printable Spreadsheet Matrix */}
      <div className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        {/* Exact Spreadsheet Title */}
        <h2 className="mb-3 text-center text-lg font-extrabold tracking-wide text-black sm:text-2xl">
          JADWAL KERJA {MONTH_NAMES_ID[monthIndex]} {year}
        </h2>

        <div className="print-table-wrap roster-scroll overflow-x-auto">
          <table className="roster-table w-full min-w-[1060px] border-collapse border-[2px] border-black text-[11px] leading-tight text-black">
            <thead>
              {/* Row 1: NO, NAMA, DIVISI, Day Abbreviations */}
              <tr>
                <th
                  rowSpan={2}
                  className="sticky-col-print-reset sticky left-0 z-20 w-[34px] border border-black border-b-[2px] border-r-[1px] bg-white px-1 py-1 text-center font-bold"
                >
                  NO
                </th>
                <th
                  rowSpan={2}
                  className="sticky-col-print-reset sticky left-[34px] z-20 min-w-[160px] whitespace-nowrap border border-black border-b-[2px] bg-white px-2.5 py-1 text-center font-bold"
                >
                  NAMA
                </th>
                <th
                  rowSpan={2}
                  className="w-[54px] min-w-[50px] border border-black border-b-[2px] border-r-[2px] bg-white px-1 py-1 text-center font-bold"
                >
                  DIVISI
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
                      className={`min-w-[32px] border border-black px-0.5 py-1 text-center text-[10px] font-bold tracking-tight ${headerBg} ${
                        isWeekEndBorder ? 'border-r-[2px]' : ''
                      }`}
                    >
                      {d.abbr}
                    </th>
                  );
                })}
                {showSummary && (
                  <>
                    <th
                      rowSpan={2}
                      className="w-[34px] border border-black border-l-[2px] border-b-[2px] bg-red-50 px-1 py-1 text-center text-[10px] font-bold text-red-700"
                    >
                      L
                    </th>
                    <th
                      rowSpan={2}
                      style={{ backgroundColor: piketBadge.tintHex, color: piketBadge.bgColor }}
                      className="w-[34px] border border-black border-b-[2px] px-1 py-1 text-center text-[10px] font-bold"
                    >
                      {piketBadge.symbol}
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[38px] border border-black border-b-[2px] bg-slate-50 px-1 py-1 text-center text-[10px] font-bold text-slate-800"
                    >
                      1/2/3
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[38px] border border-black border-b-[2px] bg-amber-50 px-1 py-1 text-center text-[10px] font-bold text-amber-800"
                    >
                      CSI
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[42px] border border-black border-b-[2px] bg-emerald-50 px-1 py-1 text-center text-[10px] font-bold text-emerald-800"
                    >
                      KRJ
                    </th>
                  </>
                )}
              </tr>

              {/* Row 2: Day Numbers */}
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
              {orderedEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={3 + monthDays.length + (showSummary ? 5 : 0)}
                    className="py-12 text-center text-sm text-slate-500"
                  >
                    {employees.length === 0
                      ? 'Belum ada data karyawan. Tambahkan karyawan melalui menu Data Karyawan dan susun divisi di menu Struktur & Divisi.'
                      : 'Tidak ada karyawan yang cocok dengan pencarian atau filter.'}
                  </td>
                </tr>
              ) : (
                orderedEmployees.map((emp, rowIdx) => {
                  const empMap = monthSchedule[emp.id] ?? {};
                  const nextEmp = orderedEmployees[rowIdx + 1];
                  const isLastInGroup = !nextEmp || nextEmp.divisionId !== emp.divisionId;
                  const div = divisionMap.get(emp.divisionId);

                  let countL = 0;
                  let countM = 0;
                  let countM0 = 0;
                  let countM1 = 0;
                  let countM2 = 0;
                  let countM3 = 0;
                  let countS1 = 0;
                  let countS2 = 0;
                  let countS3 = 0;
                  let countCSI = 0;
                  for (const d of monthDays) {
                    const c = empMap[String(d.day)] ?? '';
                    if (c === 'L') countL++;
                    else if (isPiketCode(c)) {
                      countM++;
                      if (c === 'M') countM0++;
                      else if (c === 'M1') countM1++;
                      else if (c === 'M2') countM2++;
                      else if (c === 'M3') countM3++;
                    } else if (c === '1') countS1++;
                    else if (c === '2') countS2++;
                    else if (c === '3') countS3++;
                    else if (c === 'C' || c === 'S' || c === 'I') countCSI++;
                  }
                  const countShift = countS1 + countS2 + countS3;
                  const countWork = monthDays.length - countL - countCSI;

                  return (
                    <tr
                      key={emp.id}
                      className={isLastInGroup ? 'border-b-[2px] border-black' : ''}
                    >
                      {/* NO */}
                      <td
                        className={`sticky-col-print-reset sticky left-0 z-10 h-[25px] border border-black bg-white px-1 text-center font-mono text-[11px] tabular-nums ${
                          isLastInGroup ? 'border-b-[2px]' : ''
                        }`}
                      >
                        {rowIdx + 1}
                      </td>

                      {/* NAMA */}
                      <td
                        className={`sticky-col-print-reset sticky left-[34px] z-10 h-[25px] whitespace-nowrap border border-black px-2.5 text-left text-[11px] font-medium ${
                          emp.highlighted
                            ? 'bg-[#78B159] font-semibold text-slate-950'
                            : 'bg-white text-black'
                        } ${isLastInGroup ? 'border-b-[2px]' : ''}`}
                        title={`${emp.name} — ${emp.position}`}
                      >
                        {emp.name}
                      </td>

                      {/* DIVISI */}
                      <td
                        className={`h-[25px] border border-black border-r-[2px] bg-white px-1 text-center text-[10px] font-semibold text-slate-700 ${
                          isLastInGroup ? 'border-b-[2px]' : ''
                        }`}
                        title={div?.name ?? ''}
                      >
                        {showDivisionCode ? div?.code ?? '' : ''}
                      </td>

                      {/* 31 Day Cells */}
                      {monthDays.map((d, idx) => {
                        const code: ShiftCode = empMap[String(d.day)] ?? '';
                        const isHoliday = holidayMap.has(d.dateISO);
                        const isWeekEndBorder = d.isSunday && idx < monthDays.length - 1;
                        const isSelected =
                          activeCell?.employeeId === emp.id && activeCell?.day === d.day;

                        const badge = isShiftBadgeCode(code) ? shiftBadges[code] : null;
                        const cellText = badge ? badge.symbol : code;
                        const hoursInfo = badge ? resolveShiftHours(code, workHourSettings) : null;
                        return (
                          <td
                            key={d.dateISO}
                            onClick={(e) => handleCellClick(e, emp.id, d.day)}
                            style={
                              badge
                                ? { backgroundColor: badge.bgColor, color: badge.textColor }
                                : undefined
                            }
                            title={`${emp.name} · ${d.day} ${MONTH_NAMES_TITLE_ID[monthIndex]} ${year}${
                              code
                                ? badge
                                  ? ` · ${hoursInfo?.label ?? badge.label} (${badge.symbol})`
                                  : ` · Kode: ${code}`
                                : ' · Reguler'
                            }${isHoliday ? ` · ${holidayMap.get(d.dateISO)?.name}` : ''}`}
                            className={`h-[25px] cursor-pointer select-none border border-black px-0.5 text-center font-mono ${
                              cellText.length >= 3 ? 'text-[9px]' : 'text-[11px]'
                            } transition-opacity hover:opacity-85 ${
                              badge
                                ? `font-semibold${isHoliday ? ' ring-1 ring-inset ring-[#163A6C]/60' : ''}`
                                : getCellStyle(code, isHoliday)
                            } ${isWeekEndBorder ? 'border-r-[2px]' : ''} ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            } ${isSelected ? 'outline-2 -outline-offset-2 outline-slate-950' : ''}`}
                          >
                            {cellText}
                          </td>
                        );
                      })}

                      {/* Optional Shift Summary Columns */}
                      {showSummary && (
                        <>
                          <td
                            className={`h-[25px] border border-black border-l-[2px] bg-red-50/40 px-1 text-center font-mono text-[11px] font-semibold tabular-nums text-red-700 ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            }`}
                          >
                            {countL}
                          </td>
                          <td
                            title={`${shiftBadges.M.label}: ${countM0} · ${shiftBadges.M1.label}: ${countM1} · ${shiftBadges.M2.label}: ${countM2} · ${shiftBadges.M3.label}: ${countM3}`}
                            style={{ backgroundColor: piketBadge.tintHex, color: piketBadge.bgColor }}
                            className={`h-[25px] border border-black px-1 text-center font-mono text-[11px] font-semibold tabular-nums ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            }`}
                          >
                            {countM}
                          </td>
                          <td
                            title={`${shiftBadges['1'].label}: ${countS1} · ${shiftBadges['2'].label}: ${countS2} · ${shiftBadges['3'].label}: ${countS3}`}
                            className={`h-[25px] border border-black bg-slate-50/50 px-1 text-center font-mono text-[11px] tabular-nums text-slate-800 ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            }`}
                          >
                            {countShift}
                          </td>
                          <td
                            className={`h-[25px] border border-black bg-amber-50/40 px-1 text-center font-mono text-[11px] tabular-nums text-amber-800 ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            }`}
                          >
                            {countCSI}
                          </td>
                          <td
                            className={`h-[25px] border border-black bg-emerald-50/40 px-1 text-center font-mono text-[11px] font-bold tabular-nums text-emerald-800 ${
                              isLastInGroup ? 'border-b-[2px]' : ''
                            }`}
                          >
                            {countWork}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Exact Holiday Footer Legend */}
        {monthHolidays.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-8 gap-y-1 text-center text-xs font-extrabold tracking-wide text-black sm:text-sm">
            {monthHolidays.map((h) => (
              <span key={h.date}>{formatHolidayFooterLabel(h.date, h.name)}</span>
            ))}
          </div>
        )}

        {/* Quiet Legend below table (hidden or compact on print) */}
        <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-5 items-center justify-center bg-[#F03E3E] font-mono text-[10px] font-bold text-white">
                L
              </span>
              Libur
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-5 items-center justify-center bg-[#163A6C] font-mono text-[10px] font-bold text-white">
                L
              </span>
              Libur Nasional
            </span>
            {(['M', 'M1', 'M2', 'M3', '1', '2', '3'] as const).map((sc) => {
              const badge = shiftBadges[sc];
              const hours = resolveShiftHours(sc, workHourSettings);
              return (
                <span key={sc} className="inline-flex items-center gap-1.5">
                  <span
                    style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
                    className="inline-flex h-4 min-w-5 items-center justify-center border border-black/15 px-1 font-mono text-[10px] font-bold"
                  >
                    {badge.symbol}
                  </span>
                  {hours?.label ?? badge.label}
                </span>
              );
            })}
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-5 items-center justify-center bg-amber-500 font-mono text-[10px] font-bold text-white">
                C
              </span>
              Cuti
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-5 items-center justify-center bg-violet-600 font-mono text-[10px] font-bold text-white">
                S
              </span>
              Sakit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-5 items-center justify-center bg-teal-600 font-mono text-[10px] font-bold text-white">
                I
              </span>
              Izin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-4 w-5 border border-black bg-[#78B159]" />
              Sorot / PIC
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Klik sel mana saja untuk mengubah jadwal
          </span>
        </div>
      </div>

      {/* Cell Quick Picker Popover */}
      {activeCell && activeCellEmployee && (
        <div
          ref={popoverRef}
          style={{ top: popoverTop, left: popoverLeft }}
          className="no-print fixed z-50 w-[268px] rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-xs font-bold leading-snug text-slate-900">
                {activeCellEmployee.name}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {activeCell.day} {MONTH_NAMES_TITLE_ID[monthIndex]} {year}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveCell(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SHIFT_OPTIONS.map((opt) => {
              const isCurrent = activeCellCurrentCode === opt.code;
              const badge = isShiftBadgeCode(opt.code) ? shiftBadges[opt.code] : null;
              const hours = resolveShiftHours(opt.code, workHourSettings);
              const customName = getShiftDisplayName(opt.code, workHourSettings);
              const tip = hours?.label ?? opt.desc;
              return (
                <button
                  key={opt.code || 'reg'}
                  type="button"
                  onClick={() => {
                    onSetCell(monthKey, activeCell.employeeId, activeCell.day, opt.code);
                    setActiveCell(null);
                  }}
                  title={tip}
                  className={`flex flex-col items-center justify-center rounded-lg border py-1.5 px-1 text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-[#163A6C] bg-[#163A6C]/5 ring-1 ring-[#163A6C]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    style={
                      badge
                        ? { backgroundColor: badge.bgColor, color: badge.textColor }
                        : undefined
                    }
                    className={`inline-flex h-5 min-w-7 items-center justify-center rounded px-1 font-mono text-[11px] font-bold ${
                      badge ? '' : opt.swatchClass
                    }`}
                  >
                    {badge ? badge.symbol : (opt.code || '·')}
                  </span>
                  <span className="mt-0.5 max-w-full truncate text-[10px] font-medium text-slate-600">
                    {hours ? customName : opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Holiday Management Modal */}
      {holidayModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Hari Libur Nasional
                </h3>
                <p className="text-xs text-slate-500">
                  Otomatis menandai kolom berwarna biru tua pada jadwal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHolidayModalOpen(false);
                  setHolidayError('');
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleHolidaySubmit} className="mb-4 space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nama Hari Libur
                  </label>
                  <input
                    type="text"
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    placeholder="Mis. Hari Kemerdekaan"
                    className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>
              {holidayError && (
                <p className="text-xs font-medium text-red-600">{holidayError}</p>
              )}
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Simpan Hari Libur
              </button>
            </form>

            <div className="max-h-60 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-3">
              {holidays
                .slice()
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((h) => (
                  <div
                    key={h.date}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold tabular-nums text-[#163A6C]">
                        {h.date}
                      </p>
                      <p className="break-words text-xs font-medium leading-snug text-slate-800">
                        {h.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveHoliday(h.date)}
                      aria-label={`Hapus ${h.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* NOC Routine Roster Generator Modal */}
      {nocModalOpen && (
        <NocRosterModal
          year={year}
          monthIndex={monthIndex}
          divisions={divisions}
          employees={employees}
          schedules={schedules}
          holidays={holidays}
          shiftPresets={shiftPresets}
          workHourSettings={workHourSettings}
          onClose={() => setNocModalOpen(false)}
          onApplyBatch={onApplyBatchSchedule}
          onQuickCreateNocDivision={onQuickCreateNocDivision}
          onQuickCreateMsEosDivision={onQuickCreateMsEosDivision}
        />
      )}
    </div>
  );
};
