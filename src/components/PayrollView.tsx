import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Pencil,
  Printer,
  RotateCcw,
  Settings2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  Division,
  Employee,
  EmployeeSalaryOverride,
  OvertimeRequest,
  PayrollSettings,
  ScheduleMap,
} from '../types';
import { MONTH_NAMES_TITLE_ID } from '../utils/date';
import { computeMonthlyPayroll, formatRupiah, PayrollRow } from '../utils/payroll';

interface PayrollViewProps {
  companyName: string;
  divisions: Division[];
  employees: Employee[];
  attendance: AttendanceMap;
  schedules: ScheduleMap;
  settings: PayrollSettings;
  overrides: Record<string, EmployeeSalaryOverride>;
  overtimeRequests: OvertimeRequest[];
  onUpdateSettings: (next: PayrollSettings) => void;
  onUpdateOverride: (employeeId: string, override: EmployeeSalaryOverride | null) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

function getDefaultMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

export const PayrollView: React.FC<PayrollViewProps> = ({
  companyName,
  divisions,
  employees,
  attendance,
  schedules,
  settings,
  overrides,
  overtimeRequests,
  onUpdateSettings,
  onUpdateOverride,
  canEdit = true,
  canExport = true,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const keys = Object.keys(attendance)
      .map((d) => d.slice(0, 7))
      .filter((mk) => /^\d{4}-\d{2}$/.test(mk))
      .sort();
    return keys.length > 0 ? keys[keys.length - 1] : getDefaultMonthKey();
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftSettings, setDraftSettings] = useState<PayrollSettings>(settings);

  const [overrideTarget, setOverrideTarget] = useState<PayrollRow | null>(null);
  const [ovBase, setOvBase] = useState('');
  const [ovOt, setOvOt] = useState('');
  const [ovHoliday, setOvHoliday] = useState('');

  const [slipRow, setSlipRow] = useState<PayrollRow | null>(null);

  const rows = useMemo(
    () =>
      computeMonthlyPayroll(
        selectedMonth,
        employees,
        divisions,
        attendance,
        schedules,
        settings,
        overrides,
        overtimeRequests,
      ),
    [
      selectedMonth,
      employees,
      divisions,
      attendance,
      schedules,
      settings,
      overrides,
      overtimeRequests,
    ],
  );

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        baseSalary: acc.baseSalary + r.baseSalary,
        overtimeHours: Math.round((acc.overtimeHours + r.overtimeHours) * 100) / 100,
        overtimePay: acc.overtimePay + r.overtimePay,
        holidayDutyDays: acc.holidayDutyDays + r.holidayDutyDays,
        holidayDutyPay: acc.holidayDutyPay + r.holidayDutyPay,
        deductions: acc.deductions + r.lateDeduction + r.alphaDeduction,
        netPay: acc.netPay + r.netPay,
      }),
      {
        baseSalary: 0,
        overtimeHours: 0,
        overtimePay: 0,
        holidayDutyDays: 0,
        holidayDutyPay: 0,
        deductions: 0,
        netPay: 0,
      },
    );
  }, [rows]);

  const openSettings = () => {
    setDraftSettings(settings);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      defaultBaseSalary: Math.max(0, Number(draftSettings.defaultBaseSalary) || 0),
      dailyWorkHours: Math.max(1, Number(draftSettings.dailyWorkHours) || 8),
      overtimeHourlyRate: Math.max(0, Number(draftSettings.overtimeHourlyRate) || 0),
      holidayDutyBonus: Math.max(0, Number(draftSettings.holidayDutyBonus) || 0),
      latePenaltyPerDay: Math.max(0, Number(draftSettings.latePenaltyPerDay) || 0),
      alphaPenaltyPerDay: Math.max(0, Number(draftSettings.alphaPenaltyPerDay) || 0),
    });
    setSettingsOpen(false);
  };

  const openOverride = (row: PayrollRow) => {
    const existing = overrides[row.employeeId];
    setOverrideTarget(row);
    setOvBase(existing?.baseSalary !== undefined ? String(existing.baseSalary) : '');
    setOvOt(
      existing?.overtimeHourlyRate !== undefined ? String(existing.overtimeHourlyRate) : '',
    );
    setOvHoliday(
      existing?.holidayDutyBonus !== undefined ? String(existing.holidayDutyBonus) : '',
    );
  };

  const handleSaveOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    const next: EmployeeSalaryOverride = {};
    if (ovBase.trim() !== '') next.baseSalary = Math.max(0, Number(ovBase) || 0);
    if (ovOt.trim() !== '') next.overtimeHourlyRate = Math.max(0, Number(ovOt) || 0);
    if (ovHoliday.trim() !== '') next.holidayDutyBonus = Math.max(0, Number(ovHoliday) || 0);
    onUpdateOverride(
      overrideTarget.employeeId,
      Object.keys(next).length > 0 ? next : null,
    );
    setOverrideTarget(null);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const header = [
      'No',
      'NIK',
      'Nama Karyawan',
      'Jabatan',
      'Divisi',
      'Hadir',
      'Terlambat',
      'Alpha',
      'Cuti/Sakit/Izin',
      'Piket (M)',
      'Total Jam Kerja',
      'Jam Lembur',
      'Gaji Pokok',
      'Upah Lembur',
      'Bonus Piket',
      'Potongan Telat',
      'Potongan Alpha',
      'Estimasi Take Home Pay',
    ];
    const data = rows.map((r, i) => [
      i + 1,
      r.nik,
      r.name,
      r.position,
      r.divisionName,
      r.presentDays,
      r.lateDays,
      r.alphaDays,
      r.leaveDays + r.sickDays + r.permitDays,
      r.holidayDutyDays,
      r.totalWorkHours,
      r.overtimeHours,
      r.baseSalary,
      r.overtimePay,
      r.holidayDutyPay,
      r.lateDeduction,
      r.alphaDeduction,
      r.netPay,
    ]);
    const sheet = XLSX.utils.aoa_to_sheet([
      [`REKAP LEMBUR & ESTIMASI PAYROLL — ${companyName}`],
      [`Periode: ${formatMonthLabel(selectedMonth)}`],
      [],
      header,
      ...data,
    ]);
    sheet['!cols'] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 24 },
      { wch: 18 },
      { wch: 20 },
      { wch: 8 },
      { wch: 10 },
      { wch: 8 },
      { wch: 14 },
      { wch: 10 },
      { wch: 14 },
      { wch: 12 },
      { wch: 16 },
      { wch: 15 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(wb, sheet, 'Payroll');
    XLSX.writeFile(wb, `rekap-payroll-${selectedMonth}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-semibold text-slate-600">Periode:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
          />
          {canEdit && (
            <button
              type="button"
              onClick={openSettings}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Atur Tarif &amp; Potongan
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Gaji Pokok
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-slate-900">
            {formatRupiah(totals.baseSalary)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{rows.length} karyawan aktif</p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            Lembur &amp; Piket (M)
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-blue-900">
            {formatRupiah(totals.overtimePay + totals.holidayDutyPay)}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-700/80">
            {totals.overtimeHours} jam lembur · {totals.holidayDutyDays} piket
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Total Potongan
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-rose-800">
            {formatRupiah(totals.deductions)}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700/80">Terlambat &amp; Alpha</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Estimasi Total Bersih
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold tabular-nums text-emerald-900">
            {formatRupiah(totals.netPay)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">
            {formatMonthLabel(selectedMonth)}
          </p>
        </div>
      </div>

      {/* Main Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            <h3 className="text-sm font-bold">
              Rekap Lembur &amp; Estimasi Payroll — {formatMonthLabel(selectedMonth)}
            </h3>
          </div>
          <span className="text-[11px] text-white/80">
            Standar {settings.dailyWorkHours} jam/hari · Lembur{' '}
            {formatRupiah(settings.overtimeHourlyRate)}/jam
          </span>
        </div>

        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="w-10 border border-slate-200 px-2 py-2.5 text-center font-bold">
                  No
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Karyawan
                </th>
                <th className="border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Hadir / Telat / Alpha
                </th>
                <th className="border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Piket (M)
                </th>
                <th className="border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Jam / Lembur
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                  Gaji Pokok
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                  Lembur + Piket
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                  Potongan
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-right font-bold">
                  Take Home Pay
                </th>
                <th className="no-print w-24 border border-slate-200 px-2 py-2.5 text-center font-bold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="border border-slate-200 px-4 py-8 text-center text-slate-500"
                  >
                    Belum ada karyawan aktif. Tambahkan data karyawan terlebih dahulu.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900">{r.name}</p>
                        {r.hasOverride && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700">
                            Kustom
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {r.nik} · {r.divisionName}
                      </p>
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      <span className="font-semibold text-emerald-700">{r.presentDays}</span>
                      {' / '}
                      <span className="font-semibold text-amber-700">{r.lateDays}</span>
                      {' / '}
                      <span className="font-semibold text-rose-700">{r.alphaDays}</span>
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono font-semibold tabular-nums text-blue-800">
                      {r.holidayDutyDays}
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums">
                      <span>{r.totalWorkHours}j</span>
                      {r.overtimeHours > 0 && (
                        <span
                          className="ml-1 font-bold text-blue-700"
                          title={
                            r.approvedOvertimeHours > 0
                              ? `Termasuk ${r.approvedOvertimeHours}j dari pengajuan lembur disetujui`
                              : undefined
                          }
                        >
                          (+{r.overtimeHours}j)
                        </span>
                      )}
                      {r.approvedOvertimeHours > 0 && (
                        <span className="mt-0.5 block font-sans text-[10px] font-medium text-blue-600">
                          {r.approvedOvertimeHours}j diajukan
                        </span>
                      )}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {formatRupiah(r.baseSalary)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums text-blue-800">
                      {formatRupiah(r.overtimePay + r.holidayDutyPay)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums text-rose-700">
                      -{formatRupiah(r.lateDeduction + r.alphaDeduction)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right font-mono font-extrabold tabular-nums text-emerald-800">
                      {formatRupiah(r.netPay)}
                    </td>
                    <td className="no-print border border-slate-200 px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openOverride(r)}
                            title={`Ubah tarif khusus ${r.name}`}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSlipRow(r)}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Slip
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          Catatan: Estimasi dihitung otomatis dari rekap <strong>Absensi</strong> (jam masuk–keluar) dan kode piket hari libur (<strong>M / M1 / M2 / M3</strong>) di <strong>Jadwal Kerja</strong>. Klik ikon pensil untuk menetapkan gaji/tarif khusus per karyawan.
        </p>
      </section>

      {/* Global Settings Modal */}
      {settingsOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                Pengaturan Tarif &amp; Potongan Default
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Gaji Pokok Default (Rp / bulan)
                </span>
                <input
                  type="number"
                  min={0}
                  value={draftSettings.defaultBaseSalary}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      defaultBaseSalary: Number(e.target.value),
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Jam Kerja Normal / Hari
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    step="0.5"
                    value={draftSettings.dailyWorkHours}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        dailyWorkHours: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Tarif Lembur / Jam (Rp)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.overtimeHourlyRate}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        overtimeHourlyRate: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Bonus Piket Hari Libur / Kode &ldquo;M&rdquo; (Rp / hari)
                </span>
                <input
                  type="number"
                  min={0}
                  value={draftSettings.holidayDutyBonus}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      holidayDutyBonus: Number(e.target.value),
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Potongan Terlambat / Hari (Rp)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.latePenaltyPerDay}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        latePenaltyPerDay: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Potongan Alpha / Hari (Rp)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.alphaPenaltyPerDay}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        alphaPenaltyPerDay: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Aturan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-Employee Override Modal */}
      {overrideTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Tarif Khusus Karyawan
                </h3>
                <p className="text-xs text-slate-500">
                  {overrideTarget.name} · {overrideTarget.position}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOverride} className="space-y-3 p-5 text-xs">
              <p className="text-[11px] text-slate-500">
                Kosongkan kolom untuk memakai tarif default perusahaan.
              </p>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Gaji Pokok (Default: {formatRupiah(settings.defaultBaseSalary)})
                </span>
                <input
                  type="number"
                  min={0}
                  value={ovBase}
                  onChange={(e) => setOvBase(e.target.value)}
                  placeholder="Pakai default"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Tarif Lembur / Jam (Default: {formatRupiah(settings.overtimeHourlyRate)})
                </span>
                <input
                  type="number"
                  min={0}
                  value={ovOt}
                  onChange={(e) => setOvOt(e.target.value)}
                  placeholder="Pakai default"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Bonus Piket Libur (Default: {formatRupiah(settings.holidayDutyBonus)})
                </span>
                <input
                  type="number"
                  min={0}
                  value={ovHoliday}
                  onChange={(e) => setOvHoliday(e.target.value)}
                  placeholder="Pakai default"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono tabular-nums focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateOverride(overrideTarget.employeeId, null);
                    setOverrideTarget(null);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Default
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOverrideTarget(null)}
                    className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Slip Gaji Preview Modal */}
      {slipRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">Slip Gaji Sederhana</h3>
              <button
                type="button"
                onClick={() => setSlipRow(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <p className="text-sm font-extrabold uppercase text-[#163A6C]">
                  {companyName}
                </p>
                <p className="font-bold text-slate-800">
                  SLIP ESTIMASI GAJI — {formatMonthLabel(selectedMonth).toUpperCase()}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                <span className="text-slate-500">Nama / NIK</span>
                <span className="text-right font-semibold text-slate-900">
                  {slipRow.name} ({slipRow.nik})
                </span>
                <span className="text-slate-500">Jabatan / Divisi</span>
                <span className="text-right text-slate-800">
                  {slipRow.position} · {slipRow.divisionName}
                </span>
                <span className="text-slate-500">Kehadiran</span>
                <span className="text-right font-mono tabular-nums text-slate-800">
                  {slipRow.presentDays} hadir · {slipRow.lateDays} telat · {slipRow.alphaDays} alpha
                </span>
              </div>
              <div className="space-y-1.5 border-y border-slate-200 py-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">Gaji Pokok</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatRupiah(slipRow.baseSalary)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Lembur ({slipRow.overtimeHours} jam)
                  </span>
                  <span className="font-mono tabular-nums text-blue-800">
                    {formatRupiah(slipRow.overtimePay)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Bonus Piket Libur ({slipRow.holidayDutyDays} hari)
                  </span>
                  <span className="font-mono tabular-nums text-blue-800">
                    {formatRupiah(slipRow.holidayDutyPay)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Potongan Terlambat ({slipRow.lateDays} hari)
                  </span>
                  <span className="font-mono tabular-nums text-rose-700">
                    -{formatRupiah(slipRow.lateDeduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Potongan Alpha ({slipRow.alphaDays} hari)
                  </span>
                  <span className="font-mono tabular-nums text-rose-700">
                    -{formatRupiah(slipRow.alphaDeduction)}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm font-extrabold text-[#163A6C]">
                <span>Estimasi Take Home Pay</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(slipRow.netPay)}
                </span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
