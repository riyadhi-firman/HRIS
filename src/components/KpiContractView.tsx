import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Award,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  Division,
  Employee,
  EmployeeCertification,
  KpiEvaluation,
  WorkTask,
} from '../types';
import { formatDateISO, formatDisplayDateID, MONTH_NAMES_TITLE_ID } from '../utils/date';
import { formatExpiryReminderMessage } from '../utils/messaging';
import { QuickMessageModal, QuickMessagePayload } from './QuickMessageModal';

interface KpiContractViewProps {
  companyName: string;
  divisions: Division[];
  employees: Employee[];
  attendance: AttendanceMap;
  workTasks: WorkTask[];
  certifications: EmployeeCertification[];
  kpiEvaluations: KpiEvaluation[];
  onUpdateEmployee: (emp: Employee) => void;
  onAddCertification: (cert: Omit<EmployeeCertification, 'id'>) => void;
  onDeleteCertification: (id: string) => void;
  onSaveKpiEvaluation: (evalItem: Omit<KpiEvaluation, 'id' | 'updatedAt'>) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

type SubTab = 'kpi' | 'kontrak' | 'sertifikasi';

function daysUntil(dateISO?: string): number | null {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = dateISO.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function getGrade(score: number): { label: string; tone: string } {
  if (score >= 90) return { label: 'A', tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  if (score >= 80) return { label: 'B', tone: 'bg-blue-100 text-blue-800 border-blue-200' };
  if (score >= 70) return { label: 'C', tone: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: 'D', tone: 'bg-rose-100 text-rose-800 border-rose-200' };
}

export const KpiContractView: React.FC<KpiContractViewProps> = ({
  companyName,
  divisions,
  employees,
  attendance,
  workTasks,
  certifications,
  kpiEvaluations,
  onUpdateEmployee,
  onAddCertification,
  onDeleteCertification,
  onSaveKpiEvaluation,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [subTab, setSubTab] = useState<SubTab>('kpi');
  const [monthKey, setMonthKey] = useState<string>(() => {
    const keys = Object.keys(attendance)
      .map((d) => d.slice(0, 7))
      .filter((k) => /^\d{4}-\d{2}$/.test(k))
      .sort();
    return keys.length > 0 ? keys[keys.length - 1] : todayISO.slice(0, 7);
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [msgPayload, setMsgPayload] = useState<QuickMessagePayload | null>(null);

  // Contract edit modal
  const [contractEmp, setContractEmp] = useState<Employee | null>(null);
  const [contractType, setContractType] = useState<NonNullable<Employee['contractType']>>('PKWT');
  const [contractStart, setContractStart] = useState('');
  const [contractEnd, setContractEnd] = useState('');

  // Certification modal
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certEmpId, setCertEmpId] = useState('');
  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certNumber, setCertNumber] = useState('');
  const [certIssueDate, setCertIssueDate] = useState(todayISO);
  const [certExpiryDate, setCertExpiryDate] = useState('');

  // KPI evaluation modal
  const [evalEmp, setEvalEmp] = useState<Employee | null>(null);
  const [evalAdj, setEvalAdj] = useState(0);
  const [evalNote, setEvalNote] = useState('');
  const [evalRecognition, setEvalRecognition] = useState<
    NonNullable<KpiEvaluation['recognitionType']> | ''
  >('');

  const divMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const empMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const activeEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((e) => e.status === 'Aktif')
      .filter((e) =>
        q
          ? e.name.toLowerCase().includes(q) ||
            (e.nik ?? '').toLowerCase().includes(q) ||
            (divMap.get(e.divisionId)?.name ?? '').toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, searchQuery, divMap]);

  const kpiRows = useMemo(() => {
    return activeEmployees.map((emp) => {
      let present = 0;
      let late = 0;
      let alpha = 0;
      Object.entries(attendance).forEach(([dateISO, dayRec]) => {
        if (!dateISO.startsWith(monthKey)) return;
        const r = dayRec[emp.id];
        if (!r) return;
        if (r.status === 'Hadir') present += 1;
        else if (r.status === 'Terlambat') {
          present += 1;
          late += 1;
        } else if (r.status === 'Alpha') alpha += 1;
      });
      const logged = present + alpha;
      const attendanceScore = logged > 0 ? Math.round((present / logged) * 100) : 100;
      const punctualityScore =
        present > 0 ? Math.max(0, Math.round(((present - late) / present) * 100)) : 100;

      const myTasks = workTasks.filter(
        (t) => t.date.startsWith(monthKey) && t.assigneeIds.includes(emp.id),
      );
      const doneTasks = myTasks.filter((t) => t.status === 'Selesai').length;
      const taskScore = myTasks.length > 0 ? Math.round((doneTasks / myTasks.length) * 100) : 100;

      const evalItem = kpiEvaluations.find(
        (k) => k.employeeId === emp.id && k.monthKey === monthKey,
      );
      const adj = evalItem?.manualScoreAdjustment ?? 0;

      const rawScore = Math.round(
        attendanceScore * 0.4 + punctualityScore * 0.25 + taskScore * 0.35 + adj,
      );
      const finalScore = Math.max(0, Math.min(100, rawScore));

      return {
        emp,
        present,
        late,
        alpha,
        totalTasks: myTasks.length,
        doneTasks,
        attendanceScore,
        punctualityScore,
        taskScore,
        evalItem,
        finalScore,
        grade: getGrade(finalScore),
      };
    });
  }, [activeEmployees, attendance, workTasks, kpiEvaluations, monthKey]);

  const expiringContracts = useMemo(() => {
    return employees
      .filter((e) => e.status === 'Aktif' && e.contractEndDate)
      .map((e) => ({ emp: e, daysLeft: daysUntil(e.contractEndDate) }))
      .filter((x): x is { emp: Employee; daysLeft: number } => x.daysLeft !== null && x.daysLeft <= 30)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [employees]);

  const filteredCertifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certifications
      .filter((c) => {
        if (!q) return true;
        const emp = empMap.get(c.employeeId);
        return (
          c.name.toLowerCase().includes(q) ||
          c.issuer.toLowerCase().includes(q) ||
          (emp?.name ?? '').toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
  }, [certifications, searchQuery, empMap]);

  const expiringCertsCount = useMemo(
    () =>
      certifications.filter((c) => {
        const d = daysUntil(c.expiryDate);
        return d !== null && d <= 30;
      }).length,
    [certifications],
  );

  const handleExportKpiExcel = () => {
    const data = kpiRows.map((r, i) => ({
      NO: i + 1,
      NIK: r.emp.nik || '',
      NAMA: r.emp.name,
      DIVISI: divMap.get(r.emp.divisionId)?.name ?? '',
      'SKOR KEHADIRAN': r.attendanceScore,
      'SKOR TEPAT WAKTU': r.punctualityScore,
      'SKOR SPK': r.taskScore,
      PENYESUAIAN: r.evalItem?.manualScoreAdjustment ?? 0,
      'SKOR AKHIR': r.finalScore,
      GRADE: r.grade.label,
      APRESIASI_SP: r.evalItem?.recognitionType ?? '',
      CATATAN: r.evalItem?.note ?? '',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'KPI Bulanan');
    XLSX.writeFile(wb, `kpi-karyawan-${monthKey}.xlsx`);
  };

  const openContractModal = (emp: Employee) => {
    setContractEmp(emp);
    setContractType(emp.contractType ?? 'PKWT');
    setContractStart(emp.contractStartDate ?? emp.joinDate ?? todayISO);
    setContractEnd(emp.contractEndDate ?? '');
  };

  const openEvalModal = (emp: Employee, existing?: KpiEvaluation) => {
    setEvalEmp(emp);
    setEvalAdj(existing?.manualScoreAdjustment ?? 0);
    setEvalNote(existing?.note ?? '');
    setEvalRecognition(existing?.recognitionType ?? '');
  };

  const avgKpi =
    kpiRows.length > 0
      ? Math.round(kpiRows.reduce((s, r) => s + r.finalScore, 0) / kpiRows.length)
      : 0;

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Rata-rata Skor KPI</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-[#163A6C]">{avgKpi}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Karyawan Dinilai</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-slate-900">
            {kpiRows.length}
          </p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            expiringContracts.length > 0
              ? 'border-amber-300 bg-amber-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-medium text-amber-800">Kontrak ≤ 30 Hari / Habis</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-amber-900">
            {expiringContracts.length}
          </p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            expiringCertsCount > 0
              ? 'border-rose-300 bg-rose-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-medium text-rose-700">Sertifikat ≤ 30 Hari / Habis</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-rose-800">
            {expiringCertsCount}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'kpi', label: 'Skor KPI Bulanan' },
                {
                  id: 'kontrak',
                  label:
                    expiringContracts.length > 0
                      ? `Kontrak (${expiringContracts.length})`
                      : 'Kontrak Karyawan',
                },
                {
                  id: 'sertifikasi',
                  label:
                    expiringCertsCount > 0
                      ? `Sertifikasi (${expiringCertsCount})`
                      : 'Sertifikasi Teknis',
                },
              ] as Array<{ id: SubTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  subTab === t.id
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'kpi' && (
            <input
              type="month"
              value={monthKey}
              onChange={(e) => e.target.value && setMonthKey(e.target.value)}
              aria-label="Pilih periode KPI"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
            />
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karyawan / sertifikat..."
              className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'kpi' && canExport && (
            <button
              type="button"
              onClick={handleExportKpiExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
          )}
          {subTab === 'sertifikasi' && canCreate && (
            <button
              type="button"
              onClick={() => {
                setCertEmpId(activeEmployees[0]?.id ?? '');
                setCertName('');
                setCertIssuer('');
                setCertNumber('');
                setCertIssueDate(todayISO);
                setCertExpiryDate('');
                setCertModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Sertifikat
            </button>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {subTab === 'kpi' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#163A6C]" />
              <h3 className="text-sm font-bold text-slate-900">
                Skor KPI — {MONTH_NAMES_TITLE_ID[(Number(monthKey.split('-')[1]) || 1) - 1]}{' '}
                {monthKey.split('-')[0]}
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              Bobot: Kehadiran 40% · Tepat Waktu 25% · SPK Selesai 35% + Penyesuaian HR
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3 text-center">Kehadiran (40%)</th>
                  <th className="px-3 py-3 text-center">Tepat Waktu (25%)</th>
                  <th className="px-3 py-3 text-center">SPK Selesai (35%)</th>
                  <th className="px-3 py-3 text-center">Adj / Catatan</th>
                  <th className="px-3 py-3 text-center">Skor Akhir</th>
                  <th className="px-3 py-3 text-center">Grade</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kpiRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data karyawan aktif.
                    </td>
                  </tr>
                ) : (
                  kpiRows.map((r) => (
                    <tr key={r.emp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-slate-900">{r.emp.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {divMap.get(r.emp.divisionId)?.name ?? '-'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className="font-bold text-emerald-700">{r.attendanceScore}</span>
                        <span className="block text-[10px] text-slate-400">
                          H:{r.present} A:{r.alpha}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className="font-bold text-blue-700">{r.punctualityScore}</span>
                        <span className="block text-[10px] text-slate-400">Telat:{r.late}</span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className="font-bold text-indigo-700">{r.taskScore}</span>
                        <span className="block text-[10px] text-slate-400">
                          {r.doneTasks}/{r.totalTasks} tugas
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {r.evalItem?.recognitionType && (
                          <span
                            className={`mr-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              r.evalItem.recognitionType === 'Apresiasi'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : r.evalItem.recognitionType.startsWith('SP')
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                          >
                            {r.evalItem.recognitionType}
                          </span>
                        )}
                        <span className="font-mono font-semibold text-slate-700">
                          {(r.evalItem?.manualScoreAdjustment ?? 0) > 0 ? '+' : ''}
                          {r.evalItem?.manualScoreAdjustment ?? 0}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-sm font-extrabold text-[#163A6C]">
                        {r.finalScore}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex h-6 w-7 items-center justify-center rounded border font-mono text-xs font-extrabold ${r.grade.tone}`}
                        >
                          {r.grade.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEvalModal(r.emp, r.evalItem)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            Evaluasi
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'kontrak' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <FileText className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">Status Kontrak Karyawan (PKWT / PKWTT)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3">Jenis Kontrak</th>
                  <th className="px-3 py-3">Mulai</th>
                  <th className="px-3 py-3">Berakhir</th>
                  <th className="px-3 py-3 text-center">Sisa Hari</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Belum ada karyawan aktif.
                    </td>
                  </tr>
                ) : (
                  activeEmployees.map((emp) => {
                    const left = daysUntil(emp.contractEndDate);
                    const isExpired = left !== null && left < 0;
                    const isSoon = left !== null && left >= 0 && left <= 30;
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-slate-900">{emp.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {divMap.get(emp.divisionId)?.name ?? '-'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700">
                          {emp.contractType ?? 'Belum diatur'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">
                          {emp.contractStartDate ? formatDisplayDateID(emp.contractStartDate) : '—'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">
                          {emp.contractEndDate ? formatDisplayDateID(emp.contractEndDate) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {left === null ? (
                            <span className="text-slate-400">Tetap / —</span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                isExpired
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : isSoon
                                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {(isExpired || isSoon) && <AlertTriangle className="h-3 w-3" />}
                              {isExpired ? `Lewat ${Math.abs(left)} hari` : `${left} hari lagi`}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {left !== null && left <= 30 && emp.contractEndDate && (
                              <button
                                type="button"
                                onClick={() => {
                                  const msg = formatExpiryReminderMessage(
                                    companyName,
                                    emp,
                                    `Kontrak ${emp.contractType ?? 'Kerja'}`,
                                    emp.contractEndDate!,
                                    left,
                                  );
                                  setMsgPayload({
                                    title: 'Pengingat Kontrak via Pesan',
                                    recipientName: emp.name,
                                    phone: emp.phone,
                                    email: emp.email,
                                    ...msg,
                                  });
                                }}
                                title="Kirim pengingat WhatsApp/Email"
                                className="inline-flex h-7 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                              >
                                <MessageCircle className="h-3 w-3" />
                                Ingatkan
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openContractModal(emp)}
                                className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                Atur
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'sertifikasi' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <FileBadge2 className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">Arsip Sertifikasi Teknis Karyawan</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3">Sertifikasi</th>
                  <th className="px-3 py-3">Penerbit / No.</th>
                  <th className="px-3 py-3">Berlaku s/d</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCertifications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Belum ada catatan sertifikasi. Klik "Tambah Sertifikat" untuk mulai mengarsipkan MTCNA, CCNA, K3, dll.
                    </td>
                  </tr>
                ) : (
                  filteredCertifications.map((c) => {
                    const emp = empMap.get(c.employeeId);
                    const left = daysUntil(c.expiryDate);
                    const isExpired = left !== null && left < 0;
                    const isSoon = left !== null && left >= 0 && left <= 30;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          {emp?.name ?? 'Karyawan'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#163A6C]">{c.name}</td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {c.issuer || '-'}
                          {c.certNumber && (
                            <span className="block font-mono text-[10px] text-slate-400">
                              {c.certNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">
                          {c.expiryDate ? formatDisplayDateID(c.expiryDate) : 'Seumur hidup'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {left === null ? (
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Aktif
                            </span>
                          ) : (
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                isExpired
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : isSoon
                                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {isExpired ? `Expired (${Math.abs(left)}h)` : `${left} hari`}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {emp && left !== null && left <= 30 && c.expiryDate && (
                              <button
                                type="button"
                                onClick={() => {
                                  const msg = formatExpiryReminderMessage(
                                    companyName,
                                    emp,
                                    `Sertifikasi ${c.name}`,
                                    c.expiryDate,
                                    left,
                                  );
                                  setMsgPayload({
                                    title: 'Pengingat Sertifikasi via Pesan',
                                    recipientName: emp.name,
                                    phone: emp.phone,
                                    email: emp.email,
                                    ...msg,
                                  });
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                              >
                                <MessageCircle className="h-3 w-3" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteCertification(c.id)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Contract Modal */}
      {contractEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setContractEmp(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Atur Kontrak — {contractEmp.name}</h3>
              <button
                type="button"
                onClick={() => setContractEmp(null)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Jenis Kontrak</span>
                <select
                  value={contractType}
                  onChange={(e) =>
                    setContractType(e.target.value as NonNullable<Employee['contractType']>)
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="PKWTT">PKWTT (Tetap)</option>
                  <option value="PKWT">PKWT (Kontrak)</option>
                  <option value="Magang">Magang</option>
                  <option value="Freelance">Freelance</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal Mulai</span>
                  <input
                    type="date"
                    value={contractStart}
                    onChange={(e) => setContractStart(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Tanggal Berakhir
                  </span>
                  <input
                    type="date"
                    value={contractEnd}
                    onChange={(e) => setContractEnd(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContractEmp(null)}
                  className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateEmployee({
                      ...contractEmp,
                      contractType,
                      contractStartDate: contractStart || undefined,
                      contractEndDate: contractEnd || undefined,
                    });
                    setContractEmp(null);
                  }}
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Certification Modal */}
      {certModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setCertModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Tambah Sertifikasi Karyawan</h3>
              <button
                type="button"
                onClick={() => setCertModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!certEmpId || !certName.trim()) return;
                onAddCertification({
                  employeeId: certEmpId,
                  name: certName.trim(),
                  issuer: certIssuer.trim(),
                  certNumber: certNumber.trim(),
                  issueDate: certIssueDate,
                  expiryDate: certExpiryDate,
                });
                setCertModalOpen(false);
              }}
              className="space-y-3 p-5 text-xs"
            >
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Karyawan</span>
                <select
                  required
                  value={certEmpId}
                  onChange={(e) => setCertEmpId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  {activeEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nama Sertifikat</span>
                <input
                  required
                  type="text"
                  value={certName}
                  onChange={(e) => setCertName(e.target.value)}
                  placeholder="Contoh: MTCNA, CCNA, K3 Listrik..."
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Lembaga Penerbit</span>
                  <input
                    type="text"
                    value={certIssuer}
                    onChange={(e) => setCertIssuer(e.target.value)}
                    placeholder="MikroTik / Cisco"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">No. Sertifikat</span>
                  <input
                    type="text"
                    value={certNumber}
                    onChange={(e) => setCertNumber(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal Terbit</span>
                  <input
                    type="date"
                    value={certIssueDate}
                    onChange={(e) => setCertIssueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Berlaku Sampai
                  </span>
                  <input
                    type="date"
                    value={certExpiryDate}
                    onChange={(e) => setCertExpiryDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCertModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Evaluation Modal */}
      {evalEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setEvalEmp(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Evaluasi KPI — {evalEmp.name}</h3>
              <button
                type="button"
                onClick={() => setEvalEmp(null)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Penyesuaian Skor (-30 s/d +20)
                </span>
                <input
                  type="number"
                  min={-30}
                  max={20}
                  value={evalAdj}
                  onChange={(e) =>
                    setEvalAdj(Math.max(-30, Math.min(20, Number(e.target.value) || 0)))
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Apresiasi / Peringatan (Opsional)
                </span>
                <select
                  value={evalRecognition}
                  onChange={(e) =>
                    setEvalRecognition(
                      e.target.value as NonNullable<KpiEvaluation['recognitionType']> | '',
                    )
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="">— Tidak ada —</option>
                  <option value="Apresiasi">Apresiasi / Bintang</option>
                  <option value="Catatan">Catatan Pembinaan</option>
                  <option value="SP1">SP 1</option>
                  <option value="SP2">SP 2</option>
                  <option value="SP3">SP 3</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Catatan Evaluasi</span>
                <textarea
                  rows={3}
                  value={evalNote}
                  onChange={(e) => setEvalNote(e.target.value)}
                  placeholder="Tuliskan poin kinerja atau umpan balik..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEvalEmp(null)}
                  className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveKpiEvaluation({
                      employeeId: evalEmp.id,
                      monthKey,
                      manualScoreAdjustment: evalAdj,
                      note: evalNote.trim(),
                      recognitionType: evalRecognition || undefined,
                    });
                    setEvalEmp(null);
                  }}
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Evaluasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <QuickMessageModal
        open={Boolean(msgPayload)}
        onClose={() => setMsgPayload(null)}
        initial={msgPayload}
      />
    </div>
  );
};
