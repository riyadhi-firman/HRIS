import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ListChecks,
  Plus,
  Repeat,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  Division,
  Employee,
  Holiday,
  TaskChecklistItem,
  TaskProgressLog,
  TaskRoutinePreset,
  WorkTask,
  WorkTaskPriority,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { formatDivisionOptionLabel } from '../utils/division';
import {
  DEFAULT_SPK_FORMAT,
  previewSpkNumber,
  resizeImageToDataUrl,
} from '../utils/spk';

// ===================== 1. CHECKLIST & PROGRESS LOG MODAL =====================

const STANDARD_CHECKLIST_STEPS = [
  'Persiapan alat & material',
  'Pelaksanaan pekerjaan di lokasi',
  'Uji coba & pengecekan hasil',
  'Serah terima & dokumentasi',
];

interface ChecklistProgressModalProps {
  task: WorkTask;
  onClose: () => void;
  onSave: (task: WorkTask) => void;
}

export const ChecklistProgressModal: React.FC<ChecklistProgressModalProps> = ({
  task,
  onClose,
  onSave,
}) => {
  const [items, setItems] = useState<TaskChecklistItem[]>(() => task.checklist ?? []);
  const [logs, setLogs] = useState<TaskProgressLog[]>(() => task.progressLogs ?? []);
  const [newStep, setNewStep] = useState('');
  const [newLog, setNewLog] = useState('');

  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const handleAddStep = () => {
    const label = newStep.trim();
    if (!label) return;
    setItems((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, done: false },
    ]);
    setNewStep('');
  };

  const handleApplyTemplate = () => {
    const existing = new Set(items.map((i) => i.label.trim().toLowerCase()));
    const additions: TaskChecklistItem[] = STANDARD_CHECKLIST_STEPS.filter(
      (s) => !existing.has(s.toLowerCase()),
    ).map((label, idx) => ({
      id: `chk-${Date.now()}-${idx}`,
      label,
      done: false,
    }));
    if (additions.length > 0) {
      setItems((prev) => [...prev, ...additions]);
    }
  };

  const handleAddLog = () => {
    const note = newLog.trim();
    if (!note) return;
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        note,
      },
      ...prev,
    ]);
    setNewLog('');
  };

  const handleSave = () => {
    onSave({
      ...task,
      checklist: items,
      progressLogs: logs,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const formatLogTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ListChecks className="h-4 w-4 text-[#163A6C]" />
              <span>Checklist &amp; Log Progres</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 break-words">
              {task.title} · {formatDisplayDateID(task.date)}
              {task.customerName ? ` · ${task.customerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Checklist section */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-slate-900">Tahapan Kerja</h4>
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-800">
                  {doneCount}/{items.length} ({pct}%)
                </span>
              </div>
              <button
                type="button"
                onClick={handleApplyTemplate}
                className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <CheckSquare className="h-3 w-3" />
                Isi Template Standar
              </button>
            </div>

            {items.length > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStep();
                  }
                }}
                placeholder="Tambah tahapan checklist baru..."
                className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>

            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-4 text-center text-slate-500">
                Belum ada tahapan kerja. Tambah manual atau klik &ldquo;Isi Template Standar&rdquo;.
              </p>
            ) : (
              <div className="space-y-1.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${
                      item.done
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                        )
                      }
                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                    />
                    <span
                      className={`flex-1 break-words whitespace-normal ${
                        item.done ? 'line-through text-slate-500' : 'font-medium text-slate-800'
                      }`}
                    >
                      {item.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      title="Hapus tahapan"
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Progress log section */}
          <section className="space-y-3 border-t border-slate-200 pt-4">
            <h4 className="font-bold text-slate-900">Log Catatan Progres</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLog}
                onChange={(e) => setNewLog(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddLog();
                  }
                }}
                placeholder="Tulis catatan perkembangan di lapangan..."
                className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddLog}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#163A6C] bg-white px-3 text-xs font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat
              </button>
            </div>

            {logs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-4 text-center text-slate-500">
                Belum ada catatan progres untuk pekerjaan ini.
              </p>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] font-semibold text-slate-500">
                        {formatLogTime(log.timestamp)}
                      </p>
                      <p className="mt-0.5 break-words whitespace-pre-wrap text-slate-800">
                        {log.note}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLogs((prev) => prev.filter((x) => x.id !== log.id))}
                      title="Hapus log"
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            Simpan Checklist &amp; Progres
          </button>
        </div>
      </div>
    </div>
  );
};

// ===================== 2. RECURRING TASK GENERATOR MODAL =====================

interface RecurringTaskModalProps {
  todayISO: string;
  divisions: Division[];
  employees: Employee[];
  existingTasks: WorkTask[];
  holidays: Holiday[];
  taskPresets: TaskRoutinePreset[];
  getEmployeeConflicts: (empId: string, dateISO: string) => string[];
  onClose: () => void;
  onGenerate: (tasks: Array<Omit<WorkTask, 'id' | 'createdAt'>>) => void;
}

function addMonthsSafe(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const targetMonth = m - 1 + months;
  const dt = new Date(y, targetMonth, 1);
  const lastDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  return formatDateISO(dt.getFullYear(), dt.getMonth(), Math.min(d, lastDay));
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d + days);
  return formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function addWeeksISO(iso: string, weeks: number): string {
  return addDaysISO(iso, weeks * 7);
}

export const RecurringTaskModal: React.FC<RecurringTaskModalProps> = ({
  todayISO,
  divisions,
  employees,
  existingTasks,
  holidays,
  taskPresets,
  getEmployeeConflicts,
  onClose,
  onGenerate,
}) => {
  const [sourceTaskId, setSourceTaskId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Maintenance Rutin');
  const [customerName, setCustomerName] = useState('');
  const [customerPic, setCustomerPic] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerService, setCustomerService] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [toolsMaterials, setToolsMaterials] = useState('');
  const [priority, setPriority] = useState<WorkTaskPriority>('Sedang');
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState(todayISO);
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [interval, setIntervalVal] = useState(1);
  const [occurrences, setOccurrences] = useState(3);
  const [error, setError] = useState('');

  const presetGroups = useMemo(
    () =>
      Array.from(
        new Set(taskPresets.map((p) => p.divisionGroup.trim()).filter(Boolean)),
      ),
    [taskPresets],
  );
  const [presetGroup, setPresetGroup] = useState<string>(
    () => presetGroups[0] ?? '',
  );

  const findDivisionForGroup = (group: string): string => {
    const g = group.trim().toLowerCase();
    if (!g) return '';
    if (g === 'noc') {
      return (
        divisions.find((d) =>
          /\bnoc\b|network\s*operation/i.test(`${d.code} ${d.name}`),
        )?.id ?? ''
      );
    }
    if (g === 'ms/eos' || g === 'ms' || g === 'eos') {
      return (
        divisions.find((d) =>
          /\bms\b|\beos\b|managed\s*service|engineer\s*on[\s-]*site/i.test(`${d.code} ${d.name}`),
        )?.id ?? ''
      );
    }
    return (
      divisions.find(
        (d) => d.code.toLowerCase() === g || d.name.toLowerCase().includes(g),
      )?.id ?? ''
    );
  };

  const activePresetGroup = presetGroups.includes(presetGroup)
    ? presetGroup
    : (presetGroups[0] ?? '');
  const activePresetDivId = useMemo(
    () => findDivisionForGroup(activePresetGroup),
    [activePresetGroup, divisions],
  );

  const handleApplyRoutinePreset = (presetId: string) => {
    const preset = taskPresets.find((p) => p.id === presetId);
    if (!preset) return;
    setSourceTaskId('');
    setTitle(preset.title);
    setCategory(preset.category);
    setFrequency(preset.frequency);
    setIntervalVal(preset.interval);
    setOccurrences(preset.occurrences);
    setPriority(preset.priority);
    setNotes(preset.notes);
    const targetDiv = findDivisionForGroup(preset.divisionGroup);
    if (targetDiv) {
      setDivisionId(targetDiv);
    }
  };

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    holidays.forEach((h) => map.set(h.date, h));
    return map;
  }, [holidays]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Aktif').sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const handlePickTemplate = (taskId: string) => {
    setSourceTaskId(taskId);
    const t = existingTasks.find((x) => x.id === taskId);
    if (!t) return;
    setTitle(t.title);
    setCategory(t.category || 'Maintenance Rutin');
    setCustomerName(t.customerName);
    setCustomerPic(t.customerPic);
    setCustomerAddress(t.customerAddress);
    setCustomerService(t.customerService);
    setDivisionId(t.divisionId);
    setAssigneeIds([...t.assigneeIds]);
    setToolsMaterials(t.toolsMaterials);
    setPriority(t.priority);
    setNotes(t.notes);
  };

  const previewDates = useMemo(() => {
    const count = Math.max(1, Math.min(31, Number(occurrences) || 1));
    const step = Math.max(1, Math.min(12, Number(interval) || 1));
    const list: Array<{
      date: string;
      isSunday: boolean;
      holidayName: string;
      conflictCount: number;
    }> = [];
    for (let i = 0; i < count; i += 1) {
      const date =
        frequency === 'daily'
          ? addDaysISO(startDate, i * step)
          : frequency === 'weekly'
            ? addWeeksISO(startDate, i * step)
            : addMonthsSafe(startDate, i * step);
      const [y, m, d] = date.split('-').map(Number);
      const dow = y && m && d ? new Date(y, m - 1, d).getDay() : -1;
      const conflictCount = assigneeIds.filter(
        (empId) => getEmployeeConflicts(empId, date).length > 0,
      ).length;
      list.push({
        date,
        isSunday: dow === 0,
        holidayName: holidayMap.get(date)?.name ?? '',
        conflictCount,
      });
    }
    return list;
  }, [startDate, frequency, interval, occurrences, assigneeIds, holidayMap, getEmployeeConflicts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Judul pekerjaan wajib diisi.');
      return;
    }
    if (!startDate) {
      setError('Tanggal mulai wajib diisi.');
      return;
    }
    const batch: Array<Omit<WorkTask, 'id' | 'createdAt'>> = previewDates.map((p) => ({
      date: p.date,
      category: category.trim(),
      title: title.trim(),
      description: '',
      customerName: customerName.trim(),
      customerPic: customerPic.trim(),
      customerAddress: customerAddress.trim(),
      customerService: customerService.trim(),
      divisionId,
      assigneeIds: [...assigneeIds],
      toolsMaterials: toolsMaterials.trim(),
      priority,
      status: 'Belum Mulai',
      notes: notes.trim(),
    }));
    onGenerate(batch);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Repeat className="h-4 w-4 text-[#163A6C]" />
            <span>Buat Jadwal Rutin / Berulang</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Preset Rutin dari Master Data */}
          {taskPresets.length > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-[#163A6C]">Preset Jadwal Rutin</p>
                  <div className="inline-flex flex-wrap rounded-md border border-[#163A6C]/20 bg-white p-0.5">
                    {presetGroups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setPresetGroup(g)}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                          activePresetGroup === g
                            ? 'bg-[#163A6C] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                {activePresetDivId ? (
                  <span className="text-[10px] font-semibold text-emerald-700">
                    Otomatis memilih divisi {activePresetGroup}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500">
                    Pilih divisi target secara manual di bawah
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {taskPresets
                  .filter((p) => p.divisionGroup.trim() === activePresetGroup)
                  .map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyRoutinePreset(preset.id)}
                      className="rounded-md border border-[#163A6C]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] transition-colors hover:bg-[#163A6C] hover:text-white cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {existingTasks.length > 0 && (
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">
                Salin dari pekerjaan yang sudah ada (opsional)
              </span>
              <select
                value={sourceTaskId}
                onChange={(e) => handlePickTemplate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
              >
                <option value="">-- Isi manual --</option>
                {existingTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.date} — {t.title}
                    {t.customerName ? ` (${t.customerName})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block font-semibold text-slate-700">
                Judul Pekerjaan <span className="text-red-600">*</span>
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Maintenance Rutin Jaringan"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Kategori</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Divisi</span>
              <select
                value={divisionId}
                onChange={(e) => setDivisionId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
              >
                <option value="">-- Pilih Divisi --</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {formatDivisionOptionLabel(d)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Nama Pelanggan</span>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">PIC Pelanggan</span>
              <input
                type="text"
                value={customerPic}
                onChange={(e) => setCustomerPic(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Alamat</span>
              <input
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Prioritas</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as WorkTaskPriority)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
              >
                {(['Rendah', 'Sedang', 'Tinggi', 'Mendesak'] as WorkTaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Schedule Pattern */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="mb-2 font-bold text-slate-800">Pola Pengulangan</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Mulai Tanggal</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Frekuensi</span>
                <select
                  value={frequency}
                  onChange={(e) =>
                    setFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                >
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Setiap ({frequency === 'daily' ? 'hari' : frequency === 'weekly' ? 'minggu' : 'bulan'})
                </span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={interval}
                  onChange={(e) => setIntervalVal(Number(e.target.value) || 1)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Jumlah Kali</span>
                <input
                  type="number"
                  min={2}
                  max={31}
                  value={occurrences}
                  onChange={(e) => setOccurrences(Number(e.target.value) || 2)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {activeEmployees.length > 0 && (
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Tim ({assigneeIds.length} dipilih)
              </span>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {activeEmployees.map((emp) => {
                  const selected = assigneeIds.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() =>
                        setAssigneeIds((prev) =>
                          prev.includes(emp.id)
                            ? prev.filter((id) => id !== emp.id)
                            : [...prev, emp.id],
                        )
                      }
                      className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        selected
                          ? 'border-[#163A6C] bg-[#163A6C] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {emp.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Preview dates */}
          <div>
            <p className="mb-1.5 font-bold text-slate-800">
              Pratinjau {previewDates.length} Jadwal yang Akan Dibuat
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-center text-[11px] font-bold text-slate-700">
                    <th className="w-10 border border-slate-200 px-2 py-1.5">No</th>
                    <th className="border border-slate-200 px-3 py-1.5">Tanggal</th>
                    <th className="border border-slate-200 px-3 py-1.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {previewDates.map((p, idx) => (
                    <tr key={`${p.date}-${idx}`} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-1.5 text-center font-mono font-semibold text-slate-800">
                        {formatDisplayDateID(p.date)}
                      </td>
                      <td className="border border-slate-200 px-3 py-1.5 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {p.holidayName && (
                            <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              Libur: {p.holidayName}
                            </span>
                          )}
                          {p.isSunday && !p.holidayName && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Hari Minggu
                            </span>
                          )}
                          {p.conflictCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              {p.conflictCount} tim bentrok/libur
                            </span>
                          )}
                          {!p.holidayName && !p.isSunday && p.conflictCount === 0 && (
                            <span className="text-[11px] text-emerald-700">Aman</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              Buat {previewDates.length} Jadwal Sekaligus
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ===================== 3. SPK HEADER, LOGO & SIGNATORY SETTINGS MODAL =====================

interface SpkSettingsModalProps {
  company: CompanyProfile;
  onClose: () => void;
  onSave: (company: CompanyProfile) => void;
}

export const SpkSettingsModal: React.FC<SpkSettingsModalProps> = ({
  company,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(company.name);
  const [address, setAddress] = useState(company.address);
  const [logoDataUrl, setLogoDataUrl] = useState(company.logoDataUrl ?? '');
  const [spkFormat, setSpkFormat] = useState(company.spkFormat ?? DEFAULT_SPK_FORMAT);
  const [spkSeqStart, setSpkSeqStart] = useState(String(company.spkSeqStart ?? 1));
  const [sig1Title, setSig1Title] = useState(
    company.spkSignatory1Title ?? 'Koordinator / Pemberi Tugas',
  );
  const [sig1Name, setSig1Name] = useState(company.spkSignatory1Name ?? '');
  const [sig2Title, setSig2Title] = useState(
    company.spkSignatory2Title ?? 'Perwakilan Tim / Teknisi',
  );
  const [sig2Name, setSig2Name] = useState(company.spkSignatory2Name ?? '');
  const [sig3Title, setSig3Title] = useState(company.spkSignatory3Title ?? 'PIC Pelanggan');
  const [sig3Name, setSig3Name] = useState(company.spkSignatory3Name ?? '');
  const [footerNote, setFooterNote] = useState(
    company.spkFooterNote ??
      'Harap membawa Surat Tugas / SPK ini selama pekerjaan berlangsung.',
  );
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const livePreview = previewSpkNumber({
    ...company,
    spkFormat,
    spkSeqStart: Math.max(1, Number(spkSeqStart) || 1),
  });

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await resizeImageToDataUrl(file, 220);
      setLogoDataUrl(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memuat logo.');
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...company,
      name: name.trim() || company.name,
      address: address.trim(),
      logoDataUrl,
      spkFormat: spkFormat.trim() || DEFAULT_SPK_FORMAT,
      spkSeqStart: Math.max(1, Number(spkSeqStart) || 1),
      spkSignatory1Title: sig1Title.trim() || 'Koordinator / Pemberi Tugas',
      spkSignatory1Name: sig1Name.trim(),
      spkSignatory2Title: sig2Title.trim() || 'Perwakilan Tim / Teknisi',
      spkSignatory2Name: sig2Name.trim(),
      spkSignatory3Title: sig3Title.trim() || 'PIC Pelanggan',
      spkSignatory3Name: sig3Name.trim(),
      spkFooterNote: footerNote.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Settings2 className="h-4 w-4 text-[#163A6C]" />
            <span>Pengaturan Logo, Nomor &amp; Penandatangan SPK</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Logo & Kop */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[140px_1fr]">
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 p-1">
                {logoDataUrl ? (
                  <img
                    src={logoDataUrl}
                    alt="Logo Perusahaan"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-center text-[10px] text-slate-400">Tanpa Logo</span>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleUploadLogo}
                className="hidden"
              />
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  Logo
                </button>
                {logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl('')}
                    className="h-7 rounded border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              {uploadError && (
                <p className="text-center text-[10px] font-semibold text-rose-600">{uploadError}</p>
              )}
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nama Perusahaan (Kop)</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Alamat / Kontak di Kop</span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Contoh No. 1, Jakarta · Telp. 021-..."
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Format Nomor SPK */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_130px]">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Format Nomor SPK</span>
                <input
                  type="text"
                  value={spkFormat}
                  onChange={(e) => setSpkFormat(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Urut Mulai Dari</span>
                <input
                  type="number"
                  min={1}
                  value={spkSeqStart}
                  onChange={(e) => setSpkSeqStart(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-600">
              Token: <code>{'{SEQ}'}</code> urut bulanan · <code>{'{ROMAN}'}</code> bulan Romawi ·{' '}
              <code>{'{MONTH}'}</code> bulan angka · <code>{'{YEAR}'}</code> tahun
            </p>
            <div className="rounded border border-blue-200 bg-blue-50 px-3 py-1.5 font-mono text-xs font-bold text-blue-900">
              Pratinjau: {livePreview}
            </div>
          </div>

          {/* 3 Signatories */}
          <div className="space-y-2.5">
            <p className="font-bold text-slate-800">3 Kolom Penandatangan</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-2 rounded-lg border border-slate-200 p-2.5">
                <p className="text-[10px] font-bold uppercase text-slate-500">Kolom 1 (Kiri)</p>
                <input
                  type="text"
                  value={sig1Title}
                  onChange={(e) => setSig1Title(e.target.value)}
                  placeholder="Jabatan / Label"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
                <input
                  type="text"
                  value={sig1Name}
                  onChange={(e) => setSig1Name(e.target.value)}
                  placeholder="Nama tetap (opsional)"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="space-y-2 rounded-lg border border-slate-200 p-2.5">
                <p className="text-[10px] font-bold uppercase text-slate-500">Kolom 2 (Tengah)</p>
                <input
                  type="text"
                  value={sig2Title}
                  onChange={(e) => setSig2Title(e.target.value)}
                  placeholder="Jabatan / Label"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
                <input
                  type="text"
                  value={sig2Name}
                  onChange={(e) => setSig2Name(e.target.value)}
                  placeholder="Kosong = nama tim ke-1"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="space-y-2 rounded-lg border border-slate-200 p-2.5">
                <p className="text-[10px] font-bold uppercase text-slate-500">Kolom 3 (Kanan)</p>
                <input
                  type="text"
                  value={sig3Title}
                  onChange={(e) => setSig3Title(e.target.value)}
                  placeholder="Jabatan / Label"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
                <input
                  type="text"
                  value={sig3Name}
                  onChange={(e) => setSig3Name(e.target.value)}
                  placeholder="Kosong = PIC pelanggan"
                  className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">Catatan Kaki SPK</span>
            <input
              type="text"
              value={footerNote}
              onChange={(e) => setFooterNote(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              Simpan Pengaturan SPK
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
