import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Copy,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ShiftCode,
  ShiftRosterCoverageMode,
  ShiftRosterPreset,
  ShiftRosterPresetMode,
  TaskRoutinePreset,
  WorkHourSettings,
  WorkTaskPriority,
} from '../types';
import { resolvePiketBadge } from '../utils/attendance';

interface RoutinePresetsViewProps {
  shiftPresets: ShiftRosterPreset[];
  taskPresets: TaskRoutinePreset[];
  workHourSettings?: WorkHourSettings;
  onAddShiftPreset: (preset: Omit<ShiftRosterPreset, 'id'>) => void;
  onUpdateShiftPreset: (preset: ShiftRosterPreset) => void;
  onDeleteShiftPreset: (id: string) => void;
  onAddTaskPreset: (preset: Omit<TaskRoutinePreset, 'id'>) => void;
  onUpdateTaskPreset: (preset: TaskRoutinePreset) => void;
  onDeleteTaskPreset: (id: string) => void;
  onRestoreDefaults: (kind: 'shift' | 'task') => void;
}

const VALID_SHIFT_CODES = new Set<ShiftCode>(['1', '2', '3', 'L', 'M', 'M1', 'M2', 'M3', '']);

function parseShiftSequence(raw: string): ShiftCode[] {
  return raw
    .split(/[\s,;\-/]+/)
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean)
    .flatMap((p): ShiftCode[] => {
      if (p === 'REG' || p === 'R' || p === '-') return [''];
      return VALID_SHIFT_CODES.has(p as ShiftCode) ? [p as ShiftCode] : [];
    });
}

function sequenceChipClass(code: ShiftCode): string {
  switch (code) {
    case '1':
      return 'bg-[#BAE6FD] text-[#0F172A] border-sky-300';
    case '2':
      return 'bg-[#FED7AA] text-[#0F172A] border-orange-300';
    case '3':
      return 'bg-[#C7D2FE] text-[#0F172A] border-indigo-300';
    case 'L':
      return 'bg-rose-500 text-white border-rose-500';
    case 'M':
      return 'bg-[#4A86E8] text-white border-[#4A86E8]';
    case 'M1':
      return 'bg-[#0284C7] text-white border-[#0284C7]';
    case 'M2':
      return 'bg-[#EA580C] text-white border-[#EA580C]';
    case 'M3':
      return 'bg-[#4338CA] text-white border-[#4338CA]';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-300';
  }
}

const MODE_LABELS: Record<ShiftRosterPresetMode, string> = {
  sequence: 'Rotasi Siklus',
  'weekday-fixed': 'Sen–Jum Tetap',
  'weekday-piket': 'Sen–Jum + Piket Akhir Pekan',
};

const COVERAGE_LABELS: Record<ShiftRosterCoverageMode, string> = {
  none: 'Tanpa Cek',
  '2shift': '2 Shift (S1/S2)',
  '3shift': '24/7 (S1/S2/S3)',
  'weekend-piket': 'Piket Akhir Pekan (M)',
};

const FREQ_LABELS: Record<'daily' | 'weekly' | 'monthly', string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};

const PRIORITY_STYLE: Record<WorkTaskPriority, string> = {
  Rendah: 'bg-slate-100 text-slate-700 border-slate-200',
  Sedang: 'bg-blue-50 text-blue-800 border-blue-200',
  Tinggi: 'bg-amber-50 text-amber-800 border-amber-200',
  Mendesak: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const RoutinePresetsView: React.FC<RoutinePresetsViewProps> = ({
  shiftPresets,
  taskPresets,
  workHourSettings,
  onAddShiftPreset,
  onUpdateShiftPreset,
  onDeleteShiftPreset,
  onAddTaskPreset,
  onUpdateTaskPreset,
  onDeleteTaskPreset,
  onRestoreDefaults,
}) => {
  const piketBadge = useMemo(() => resolvePiketBadge(workHourSettings), [workHourSettings]);
  const [tab, setTab] = useState<'shift' | 'task'>('shift');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [confirmRestore, setConfirmRestore] = useState(false);

  // Shift preset modal state
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftRosterPreset | null>(null);
  const [sName, setSName] = useState('');
  const [sGroup, setSGroup] = useState('NOC');
  const [sDesc, setSDesc] = useState('');
  const [sMode, setSMode] = useState<ShiftRosterPresetMode>('sequence');
  const [sSeqRaw, setSSeqRaw] = useState('1, 1, 2, 2, 3, 3, L, L');
  const [sStagger, setSStagger] = useState(2);
  const [sCoverage, setSCoverage] = useState<ShiftRosterCoverageMode>('3shift');
  const [sError, setSError] = useState('');

  // Task preset modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRoutinePreset | null>(null);
  const [tLabel, setTLabel] = useState('');
  const [tGroup, setTGroup] = useState('NOC');
  const [tTitle, setTTitle] = useState('');
  const [tCategory, setTCategory] = useState('');
  const [tFreq, setTFreq] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [tInterval, setTInterval] = useState(1);
  const [tOccurrences, setTOccurrences] = useState(4);
  const [tPriority, setTPriority] = useState<WorkTaskPriority>('Sedang');
  const [tNotes, setTNotes] = useState('');
  const [tError, setTError] = useState('');

  const shiftGroups = useMemo(
    () => Array.from(new Set(shiftPresets.map((p) => p.divisionGroup.trim()).filter(Boolean))),
    [shiftPresets],
  );
  const taskGroups = useMemo(
    () => Array.from(new Set(taskPresets.map((p) => p.divisionGroup.trim()).filter(Boolean))),
    [taskPresets],
  );
  const activeGroups = tab === 'shift' ? shiftGroups : taskGroups;

  const filteredShift = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shiftPresets.filter((p) => {
      if (groupFilter !== 'all' && p.divisionGroup !== groupFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.divisionGroup.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [shiftPresets, groupFilter, search]);

  const filteredTask = useMemo(() => {
    const q = search.trim().toLowerCase();
    return taskPresets.filter((p) => {
      if (groupFilter !== 'all' && p.divisionGroup !== groupFilter) return false;
      if (!q) return true;
      return (
        p.label.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.divisionGroup.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [taskPresets, groupFilter, search]);

  // Open Shift modal
  const openNewShift = () => {
    setEditingShift(null);
    setSName('');
    setSGroup(groupFilter !== 'all' ? groupFilter : 'NOC');
    setSDesc('');
    setSMode('sequence');
    setSSeqRaw('1, 1, 2, 2, 3, 3, L, L');
    setSStagger(2);
    setSCoverage('none');
    setSError('');
    setShiftModalOpen(true);
  };

  const openEditShift = (preset: ShiftRosterPreset) => {
    setEditingShift(preset);
    setSName(preset.name);
    setSGroup(preset.divisionGroup);
    setSDesc(preset.description);
    setSMode(preset.mode);
    setSSeqRaw(preset.sequence.map((c) => c || 'Reg').join(', '));
    setSStagger(preset.staggerStep);
    setSCoverage(preset.coverageMode);
    setSError('');
    setShiftModalOpen(true);
  };

  const handleDuplicateShift = (preset: ShiftRosterPreset) => {
    onAddShiftPreset({
      ...preset,
      name: `${preset.name} (Salinan)`,
      sequence: [...preset.sequence],
    });
  };

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) {
      setSError('Nama preset wajib diisi.');
      return;
    }
    if (!sGroup.trim()) {
      setSError('Grup divisi wajib diisi (misal: NOC, MS/EOS, Teknisi).');
      return;
    }
    const parsedSeq = parseShiftSequence(sSeqRaw);
    if (sMode === 'sequence' && parsedSeq.length === 0) {
      setSError('Urutan kode shift tidak valid. Gunakan 1, 2, 3, L, M, atau Reg.');
      return;
    }
    const payload: Omit<ShiftRosterPreset, 'id'> = {
      name: sName.trim(),
      divisionGroup: sGroup.trim(),
      description: sDesc.trim(),
      mode: sMode,
      sequence: sMode === 'sequence' ? parsedSeq : ['1'],
      staggerStep: Math.max(0, Number(sStagger) || 0),
      coverageMode: sCoverage,
    };
    if (editingShift) {
      onUpdateShiftPreset({ ...payload, id: editingShift.id });
    } else {
      onAddShiftPreset(payload);
    }
    setShiftModalOpen(false);
  };

  // Open Task modal
  const openNewTask = () => {
    setEditingTask(null);
    setTLabel('');
    setTGroup(groupFilter !== 'all' ? groupFilter : 'NOC');
    setTTitle('');
    setTCategory('');
    setTFreq('weekly');
    setTInterval(1);
    setTOccurrences(4);
    setTPriority('Sedang');
    setTNotes('');
    setTError('');
    setTaskModalOpen(true);
  };

  const openEditTask = (preset: TaskRoutinePreset) => {
    setEditingTask(preset);
    setTLabel(preset.label);
    setTGroup(preset.divisionGroup);
    setTTitle(preset.title);
    setTCategory(preset.category);
    setTFreq(preset.frequency);
    setTInterval(preset.interval);
    setTOccurrences(preset.occurrences);
    setTPriority(preset.priority);
    setTNotes(preset.notes);
    setTError('');
    setTaskModalOpen(true);
  };

  const handleDuplicateTask = (preset: TaskRoutinePreset) => {
    onAddTaskPreset({
      ...preset,
      label: `${preset.label} (Salinan)`,
    });
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) {
      setTError('Judul pekerjaan wajib diisi.');
      return;
    }
    if (!tGroup.trim()) {
      setTError('Grup divisi wajib diisi (misal: NOC, MS/EOS, Teknisi).');
      return;
    }
    const payload: Omit<TaskRoutinePreset, 'id'> = {
      label: tLabel.trim() || `${tTitle.trim()} (${FREQ_LABELS[tFreq]})`,
      divisionGroup: tGroup.trim(),
      title: tTitle.trim(),
      category: tCategory.trim(),
      frequency: tFreq,
      interval: Math.max(1, Math.min(12, Number(tInterval) || 1)),
      occurrences: Math.max(2, Math.min(31, Number(tOccurrences) || 2)),
      priority: tPriority,
      notes: tNotes.trim(),
    };
    if (editingTask) {
      onUpdateTaskPreset({ ...payload, id: editingTask.id });
    } else {
      onAddTaskPreset(payload);
    }
    setTaskModalOpen(false);
  };

  const parsedSeqPreview = useMemo(() => parseShiftSequence(sSeqRaw), [sSeqRaw]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('shift');
                setGroupFilter('all');
                setConfirmRestore(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'shift'
                  ? 'bg-[#163A6C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Preset Pola Shift ({shiftPresets.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('task');
                setGroupFilter('all');
                setConfirmRestore(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'task'
                  ? 'bg-[#163A6C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              Preset Pekerjaan Rutin ({taskPresets.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={tab === 'shift' ? openNewShift : openNewTask}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {tab === 'shift' ? 'Tambah Preset Shift' : 'Tambah Preset Pekerjaan'}
            </button>
          </div>
        </div>

        {/* Search & Group Filter */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'shift' ? 'Cari preset pola shift...' : 'Cari preset pekerjaan rutin...'
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter grup divisi"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Grup Divisi</option>
            {activeGroups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table Content */}
      {tab === 'shift' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="w-10 border-b border-slate-200 px-3 py-2.5 text-center">No</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Grup Divisi</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Nama Preset &amp; Keterangan</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Mode / Pola Siklus</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 text-center">Geser Grup</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Cek Coverage</th>
                  <th className="w-28 border-b border-slate-200 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredShift.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada preset pola shift yang cocok. Klik <strong>Tambah Preset Shift</strong> untuk membuat baru.
                    </td>
                  </tr>
                ) : (
                  filteredShift.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex rounded border border-[#163A6C]/20 bg-[#163A6C]/5 px-2 py-0.5 text-[11px] font-bold text-[#163A6C]">
                          {p.divisionGroup}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{p.name}</p>
                        {p.description && (
                          <p className="mt-0.5 text-[11px] text-slate-500">{p.description}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="mb-1 text-[10px] font-semibold uppercase text-slate-500">
                          {MODE_LABELS[p.mode]}
                        </p>
                        {p.mode === 'sequence' ? (
                          <div className="flex flex-wrap gap-1">
                            {p.sequence.map((code, i) => {
                              const isPiket = code === 'M';
                              return (
                                <span
                                  key={`${p.id}-${i}`}
                                  style={
                                    isPiket
                                      ? {
                                          backgroundColor: piketBadge.bgColor,
                                          color: piketBadge.textColor,
                                          borderColor: piketBadge.bgColor,
                                        }
                                      : undefined
                                  }
                                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-0.5 font-mono text-[10px] font-bold ${
                                    isPiket ? '' : sequenceChipClass(code)
                                  }`}
                                >
                                  {isPiket ? piketBadge.symbol : (code || '·')}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-600">
                            {p.mode === 'weekday-piket'
                              ? `Sen–Jum: 1 · Sab/Min: ${piketBadge.label} ${piketBadge.symbol} bergiliran`
                              : 'Sen–Jum: 1 · Sab/Min: L'}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-700">
                        {p.staggerStep}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] font-medium text-slate-700">
                        {COVERAGE_LABELS[p.coverageMode]}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDuplicateShift(p)}
                            title="Duplikat preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditShift(p)}
                            title="Edit preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteShiftPreset(p.id)}
                            title="Hapus preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="w-10 border-b border-slate-200 px-3 py-2.5 text-center">No</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Grup Divisi</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Label &amp; Judul Pekerjaan</th>
                  <th className="border-b border-slate-200 px-3 py-2.5">Kategori</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 text-center">Pengulangan</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 text-center">Prioritas</th>
                  <th className="w-28 border-b border-slate-200 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTask.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada preset pekerjaan rutin yang cocok. Klik <strong>Tambah Preset Pekerjaan</strong> untuk membuat baru.
                    </td>
                  </tr>
                ) : (
                  filteredTask.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex rounded border border-[#163A6C]/20 bg-[#163A6C]/5 px-2 py-0.5 text-[11px] font-bold text-[#163A6C]">
                          {p.divisionGroup}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{p.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Tombol: <strong className="text-slate-700">{p.label}</strong>
                          {p.notes ? ` · ${p.notes}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{p.category || '-'}</td>
                      <td className="px-3 py-2.5 text-center font-mono text-[11px] text-slate-700">
                        {FREQ_LABELS[p.frequency]} · tiap {p.interval} × {p.occurrences}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${PRIORITY_STYLE[p.priority]}`}
                        >
                          {p.priority}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDuplicateTask(p)}
                            title="Duplikat preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditTask(p)}
                            title="Edit preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTaskPreset(p.id)}
                            title="Hapus preset"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal: Shift Roster Preset */}
      {shiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                {editingShift ? 'Edit Preset Pola Shift' : 'Tambah Preset Pola Shift'}
              </h3>
              <button
                type="button"
                onClick={() => setShiftModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveShift} className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Nama Preset <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    placeholder="Contoh: 24/7 4-Grup (2-2-2-2)"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Grup Divisi <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    list="shift-group-suggestions"
                    value={sGroup}
                    onChange={(e) => setSGroup(e.target.value)}
                    placeholder="NOC / MS/EOS / Security"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="shift-group-suggestions">
                    {Array.from(new Set(['NOC', 'MS/EOS', ...shiftGroups])).map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Mode Pola</span>
                  <select
                    value={sMode}
                    onChange={(e) => setSMode(e.target.value as ShiftRosterPresetMode)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="sequence">Rotasi Siklus (Sequence)</option>
                    <option value="weekday-fixed">Sen–Jum Tetap (Sab/Min Libur)</option>
                    <option value="weekday-piket">Sen–Jum + Piket Akhir Pekan</option>
                  </select>
                </label>
              </div>

              {sMode === 'sequence' && (
                <div>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Urutan Kode Shift (pisahkan koma: 1, 2, 3, L, M, Reg)
                    </span>
                    <input
                      type="text"
                      value={sSeqRaw}
                      onChange={(e) => setSSeqRaw(e.target.value)}
                      placeholder="1, 1, 2, 2, 3, 3, L, L"
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                    />
                  </label>
                  {parsedSeqPreview.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {parsedSeqPreview.map((code, i) => {
                        const isPiket = code === 'M';
                        return (
                          <span
                            key={i}
                            style={
                              isPiket
                                ? {
                                    backgroundColor: piketBadge.bgColor,
                                    color: piketBadge.textColor,
                                    borderColor: piketBadge.bgColor,
                                  }
                                : undefined
                            }
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-0.5 font-mono text-[10px] font-bold ${
                              isPiket ? '' : sequenceChipClass(code)
                            }`}
                          >
                            {isPiket ? piketBadge.symbol : (code || '·')}
                          </span>
                        );
                      })}
                      <span className="ml-1 text-[11px] text-slate-500">
                        ({parsedSeqPreview.length} hari/siklus)
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Geser Hari Otomatis per Karyawan
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={14}
                    value={sStagger}
                    onChange={(e) => setSStagger(Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Indikator Cek Coverage
                  </span>
                  <select
                    value={sCoverage}
                    onChange={(e) => setSCoverage(e.target.value as ShiftRosterCoverageMode)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="none">Tanpa Cek Coverage</option>
                    <option value="3shift">24/7 Lengkap (S1/S2/S3)</option>
                    <option value="2shift">2 Shift Lengkap (S1/S2)</option>
                    <option value="weekend-piket">Piket Akhir Pekan (M)</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Keterangan</span>
                <input
                  type="text"
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  placeholder="Ringkasan singkat kegunaan pola ini..."
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              {sError && <p className="font-semibold text-rose-600">{sError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShiftModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Preset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Task Routine Preset */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTask ? 'Edit Preset Pekerjaan Rutin' : 'Tambah Preset Pekerjaan Rutin'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Judul Pekerjaan <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="Contoh: Cek Kesehatan Server & Firewall"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Label Tombol Singkat
                  </span>
                  <input
                    type="text"
                    value={tLabel}
                    onChange={(e) => setTLabel(e.target.value)}
                    placeholder="Otomatis dari judul jika kosong"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Grup Divisi <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    list="task-group-suggestions"
                    value={tGroup}
                    onChange={(e) => setTGroup(e.target.value)}
                    placeholder="NOC / MS/EOS / Teknisi"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="task-group-suggestions">
                    {Array.from(new Set(['NOC', 'MS/EOS', ...taskGroups])).map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Kategori</span>
                  <input
                    type="text"
                    value={tCategory}
                    onChange={(e) => setTCategory(e.target.value)}
                    placeholder="Mis. NOC - Monitoring"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Prioritas</span>
                  <select
                    value={tPriority}
                    onChange={(e) => setTPriority(e.target.value as WorkTaskPriority)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                  >
                    {(['Rendah', 'Sedang', 'Tinggi', 'Mendesak'] as WorkTaskPriority[]).map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Frekuensi</span>
                  <select
                    value={tFreq}
                    onChange={(e) => setTFreq(e.target.value as 'daily' | 'weekly' | 'monthly')}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="daily">Harian</option>
                    <option value="weekly">Mingguan</option>
                    <option value="monthly">Bulanan</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Interval</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={tInterval}
                    onChange={(e) => setTInterval(Number(e.target.value) || 1)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Jumlah Kali</span>
                  <input
                    type="number"
                    min={2}
                    max={31}
                    value={tOccurrences}
                    onChange={(e) => setTOccurrences(Number(e.target.value) || 2)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Catatan / Checklist Standar
                </span>
                <textarea
                  rows={3}
                  value={tNotes}
                  onChange={(e) => setTNotes(e.target.value)}
                  placeholder="Instruksi standar yang otomatis terisi saat preset dipilih..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              {tError && <p className="font-semibold text-rose-600">{tError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Preset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
