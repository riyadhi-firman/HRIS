import React, { useMemo, useState } from 'react';
import { RefreshCw, Download, Search } from 'lucide-react';
import {
  AttendanceMap,
  AttendanceRecord,
  AttendanceStatus,
  Division,
  Employee,
  ScheduleMap,
} from '../types';
import {
  MONTH_NAMES_TITLE_ID,
  downloadCSV,
  formatDisplayDateID,
  formatMonthKey,
  getMonthDays,
} from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';

interface AttendanceViewProps {
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  attendance: AttendanceMap;
  selectedDate: string;
  onChangeDate: (dateISO: string) => void;
  onUpdateAttendance: (record: AttendanceRecord) => void;
  onSyncFromSchedule: (dateISO: string) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = [
  'Hadir',
  'Terlambat',
  'Sakit',
  'Izin',
  'Cuti',
  'Alpha',
  'Libur',
];

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  divisions,
  employees,
  schedules,
  attendance,
  selectedDate,
  onChangeDate,
  onUpdateAttendance,
  onSyncFromSchedule,
}) => {
  const [subTab, setSubTab] = useState<'harian' | 'rekap'>('harian');
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');

  const parsedParts = selectedDate.split('-').map(Number);
  const year = parsedParts[0] || 2027;
  const monthIndex = (parsedParts[1] || 1) - 1;
  const dayNum = parsedParts[2] || 1;
  const monthKey = formatMonthKey(year, monthIndex);

  const sortedDivisions = useMemo(
    () => getTreeOrderedDivisions(divisions),
    [divisions],
  );

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const orderedEmployees = useMemo(() => {
    const divOrder = new Map<string, number>();
    sortedDivisions.forEach((d, idx) => divOrder.set(d.id, idx));
    const allowedDivIds =
      divisionFilter === 'all' ? null : getDivisionSubtreeIds(divisions, divisionFilter);
    const q = searchQuery.trim().toLowerCase();

    return employees
      .filter((e) => e.status === 'Aktif')
      .filter((e) => (allowedDivIds ? allowedDivIds.has(e.divisionId) : true))
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true))
      .slice()
      .sort((a, b) => {
        const da = divOrder.get(a.divisionId) ?? 999;
        const db = divOrder.get(b.divisionId) ?? 999;
        if (da !== db) return da - db;
        return a.order - b.order;
      });
  }, [employees, divisions, sortedDivisions, divisionFilter, searchQuery]);

  const dayAttendance = attendance[selectedDate] ?? {};
  const monthSchedule = schedules[monthKey] ?? {};

  const dailySummary = useMemo(() => {
    const counts = {
      Hadir: 0,
      Terlambat: 0,
      Sakit: 0,
      Izin: 0,
      Cuti: 0,
      Alpha: 0,
      Libur: 0,
      Belum: 0,
    };
    for (const emp of orderedEmployees) {
      const rec = dayAttendance[emp.id];
      if (!rec) counts.Belum++;
      else counts[rec.status]++;
    }
    return counts;
  }, [orderedEmployees, dayAttendance]);

  const monthDays = useMemo(() => getMonthDays(year, monthIndex), [year, monthIndex]);

  const monthlyRecap = useMemo(() => {
    return orderedEmployees.map((emp) => {
      const counts = {
        Hadir: 0,
        Terlambat: 0,
        Sakit: 0,
        Izin: 0,
        Cuti: 0,
        Alpha: 0,
        Libur: 0,
      };
      for (const d of monthDays) {
        const rec = attendance[d.dateISO]?.[emp.id];
        if (rec) counts[rec.status]++;
      }
      const totalLoggedWork = counts.Hadir + counts.Terlambat + counts.Alpha;
      const pct =
        totalLoggedWork > 0
          ? Math.round(((counts.Hadir + counts.Terlambat) / totalLoggedWork) * 100)
          : null;
      return { emp, counts, pct };
    });
  }, [orderedEmployees, monthDays, attendance]);

  const handleExportRecapCSV = () => {
    const rows: string[][] = [
      [`REKAP ABSENSI ${MONTH_NAMES_TITLE_ID[monthIndex].toUpperCase()} ${year}`],
      [],
      ['NO', 'NIK', 'NAMA', 'DIVISI', 'HADIR', 'TERLAMBAT', 'SAKIT', 'IZIN', 'CUTI', 'ALPHA', 'LIBUR', '% KEHADIRAN'],
    ];
    monthlyRecap.forEach(({ emp, counts, pct }, i) => {
      rows.push([
        String(i + 1),
        emp.nik,
        emp.name,
        divisionMap.get(emp.divisionId)?.name ?? '',
        String(counts.Hadir),
        String(counts.Terlambat),
        String(counts.Sakit),
        String(counts.Izin),
        String(counts.Cuti),
        String(counts.Alpha),
        String(counts.Libur),
        pct === null ? '-' : `${pct}%`,
      ]);
    });
    downloadCSV(`rekap-absensi-${monthKey}.csv`, rows);
  };

  const getStatusTextClass = (status: AttendanceStatus): string => {
    switch (status) {
      case 'Hadir':
        return 'text-emerald-700 font-semibold';
      case 'Terlambat':
        return 'text-amber-700 font-semibold';
      case 'Alpha':
        return 'text-red-600 font-semibold';
      case 'Libur':
        return 'text-slate-500';
      case 'Cuti':
        return 'text-amber-700';
      case 'Sakit':
        return 'text-violet-700';
      case 'Izin':
        return 'text-teal-700';
      default:
        return 'text-slate-700';
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setSubTab('harian')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'harian'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Absensi Harian
            </button>
            <button
              type="button"
              onClick={() => setSubTab('rekap')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'rekap'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Bulanan
            </button>
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            aria-label="Pilih tanggal absensi"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
          />

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karyawan..."
              className="h-9 w-44 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {sortedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'harian' ? (
            <button
              type="button"
              onClick={() => onSyncFromSchedule(selectedDate)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Isi Sesuai Jadwal
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExportRecapCSV}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Rekap CSV
            </button>
          )}
        </div>
      </div>

      {subTab === 'harian' ? (
        <>
          {/* Quiet daily summary strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">
              {formatDisplayDateID(selectedDate)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Hadir: <strong className="font-mono tabular-nums text-emerald-700">{dailySummary.Hadir}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Terlambat: <strong className="font-mono tabular-nums text-amber-700">{dailySummary.Terlambat}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Cuti/Sakit/Izin:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {dailySummary.Cuti + dailySummary.Sakit + dailySummary.Izin}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Alpha: <strong className="font-mono tabular-nums text-red-600">{dailySummary.Alpha}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Libur: <strong className="font-mono tabular-nums text-slate-700">{dailySummary.Libur}</strong>
            </span>
            {dailySummary.Belum > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">
                  Belum dicatat: <strong className="font-mono tabular-nums">{dailySummary.Belum}</strong>
                </span>
              </>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="w-12 px-3 py-3 text-center">No</th>
                    <th className="px-4 py-3">Karyawan</th>
                    <th className="w-24 px-3 py-3 text-center">Jadwal</th>
                    <th className="w-36 px-3 py-3">Status Kehadiran</th>
                    <th className="w-28 px-3 py-3">Jam Masuk</th>
                    <th className="w-28 px-3 py-3">Jam Pulang</th>
                    <th className="px-4 py-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orderedEmployees.map((emp, idx) => {
                    const schedCode = monthSchedule[emp.id]?.[String(dayNum)] ?? '';
                    const rec: AttendanceRecord = dayAttendance[emp.id] ?? {
                      employeeId: emp.id,
                      date: selectedDate,
                      status:
                        schedCode === 'L'
                          ? 'Libur'
                          : schedCode === 'C'
                            ? 'Cuti'
                            : schedCode === 'S'
                              ? 'Sakit'
                              : schedCode === 'I'
                                ? 'Izin'
                                : 'Hadir',
                      checkIn: '',
                      checkOut: '',
                      note: '',
                    };
                    const isRecorded = Boolean(dayAttendance[emp.id]);

                    const patch = (partial: Partial<AttendanceRecord>) => {
                      onUpdateAttendance({
                        ...rec,
                        ...partial,
                        employeeId: emp.id,
                        date: selectedDate,
                      });
                    };

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 text-center font-mono text-xs tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2">
                          <p className="text-xs font-bold text-slate-900">{emp.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {divisionMap.get(emp.divisionId)?.name ?? '-'}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-flex h-6 min-w-8 items-center justify-center rounded font-mono text-[11px] font-bold ${
                              schedCode === 'L'
                                ? 'bg-[#F03E3E] text-white'
                                : schedCode === 'M'
                                  ? 'bg-[#4A86E8] text-white'
                                  : schedCode === 'C'
                                    ? 'bg-amber-500 text-white'
                                    : schedCode === 'S'
                                      ? 'bg-violet-600 text-white'
                                      : schedCode === 'I'
                                        ? 'bg-teal-600 text-white'
                                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            {schedCode || 'Reg'}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={isRecorded ? rec.status : ''}
                            onChange={(e) => {
                              const nextStatus = e.target.value as AttendanceStatus;
                              if (!nextStatus) return;
                              const isOffLike =
                                nextStatus === 'Libur' ||
                                nextStatus === 'Cuti' ||
                                nextStatus === 'Sakit' ||
                                nextStatus === 'Izin' ||
                                nextStatus === 'Alpha';
                              patch({
                                status: nextStatus,
                                checkIn: isOffLike
                                  ? ''
                                  : rec.checkIn || (schedCode === '2' ? '14:00' : schedCode === '3' ? '22:00' : '08:00'),
                                checkOut: isOffLike
                                  ? ''
                                  : rec.checkOut || (schedCode === '2' ? '22:00' : schedCode === '3' ? '06:00' : '17:00'),
                              });
                            }}
                            className={`h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none cursor-pointer ${
                              isRecorded ? getStatusTextClass(rec.status) : 'text-slate-400'
                            }`}
                          >
                            <option value="">— Pilih —</option>
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="time"
                            value={isRecorded ? rec.checkIn : ''}
                            onChange={(e) => patch({ checkIn: e.target.value })}
                            className="h-8 w-full rounded-lg border border-slate-200 px-2 font-mono text-xs tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="time"
                            value={isRecorded ? rec.checkOut : ''}
                            onChange={(e) => patch({ checkOut: e.target.value })}
                            className="h-8 w-full rounded-lg border border-slate-200 px-2 font-mono text-xs tabular-nums focus:border-[#163A6C] focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={isRecorded ? rec.note : ''}
                            onChange={(e) => patch({ note: e.target.value })}
                            placeholder="Opsional..."
                            className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              Rekap Absensi — {MONTH_NAMES_TITLE_ID[monthIndex]} {year}
            </h3>
            <span className="text-xs text-slate-500">
              Dihitung dari log absensi harian yang tersimpan
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3">Divisi</th>
                  <th className="w-16 px-2 py-3 text-right">Hadir</th>
                  <th className="w-16 px-2 py-3 text-right">Telat</th>
                  <th className="w-16 px-2 py-3 text-right">Sakit</th>
                  <th className="w-16 px-2 py-3 text-right">Izin</th>
                  <th className="w-16 px-2 py-3 text-right">Cuti</th>
                  <th className="w-16 px-2 py-3 text-right">Alpha</th>
                  <th className="w-16 px-2 py-3 text-right">Libur</th>
                  <th className="w-24 px-4 py-3 text-right">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyRecap.map(({ emp, counts, pct }, idx) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 text-center font-mono text-xs tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-bold text-slate-900">
                      {emp.name}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {divisionMap.get(emp.divisionId)?.name ?? '-'}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                      {counts.Hadir}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-amber-700">
                      {counts.Terlambat}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-violet-700">
                      {counts.Sakit}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-teal-700">
                      {counts.Izin}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-amber-700">
                      {counts.Cuti}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-red-600">
                      {counts.Alpha}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-500">
                      {counts.Libur}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                      {pct === null ? '-' : `${pct}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
