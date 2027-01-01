import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  X,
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
  isPiketCode,
  isShiftBadgeCode,
  resolveAllShiftBadges,
  resolvePiketBadge,
} from '../utils/attendance';
import { formatMonthKey, getMonthDays, MONTH_NAMES_TITLE_ID } from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';

const VALID_CODES = new Set<ShiftCode>(['1', '2', '3', 'L', 'M', 'M1', 'M2', 'M3', '']);

function parseCustomSequence(raw: string): ShiftCode[] {
  const parts = raw
    .split(/[\s,;\-/]+/)
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
  const out: ShiftCode[] = [];
  for (const p of parts) {
    if (p === 'REG' || p === 'R' || p === '-') {
      out.push('');
    } else if (VALID_CODES.has(p as ShiftCode)) {
      out.push(p as ShiftCode);
    }
  }
  return out;
}

function shiftCellTone(code: ShiftCode): string {
  switch (code) {
    case '1':
      return 'bg-sky-50 text-sky-900 border-sky-200';
    case '2':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case '3':
      return 'bg-indigo-50 text-indigo-900 border-indigo-200';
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
    case 'C':
      return 'bg-amber-500 text-white border-amber-500';
    case 'S':
      return 'bg-violet-600 text-white border-violet-600';
    case 'I':
      return 'bg-teal-600 text-white border-teal-600';
    default:
      return 'bg-white text-slate-400 border-slate-200';
  }
}

export interface BatchScheduleCellUpdate {
  monthKey: string;
  employeeId: string;
  day: number;
  code: ShiftCode;
}

interface NocRosterModalProps {
  year: number;
  monthIndex: number;
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays: Holiday[];
  shiftPresets: ShiftRosterPreset[];
  workHourSettings?: WorkHourSettings;
  onClose: () => void;
  onApplyBatch: (updates: BatchScheduleCellUpdate[], summary: string) => void;
  onQuickCreateNocDivision: () => void;
  onQuickCreateMsEosDivision: () => void;
}

function matchDivisionByGroup(divisions: Division[], group: string): Division | null {
  const g = group.trim().toLowerCase();
  if (!g) return null;
  if (g === 'noc') {
    return (
      divisions.find((d) => /\bnoc\b|network\s*operation/i.test(`${d.code} ${d.name}`)) ?? null
    );
  }
  if (g === 'ms/eos' || g === 'ms' || g === 'eos') {
    return (
      divisions.find((d) =>
        /\bms\b|\beos\b|managed\s*service|engineer\s*on[\s-]*site/i.test(`${d.code} ${d.name}`),
      ) ?? null
    );
  }
  return (
    divisions.find(
      (d) => d.code.toLowerCase() === g || d.name.toLowerCase().includes(g),
    ) ?? null
  );
}

const CUSTOM_PRESET_ID = '__custom__';

export const NocRosterModal: React.FC<NocRosterModalProps> = ({
  year,
  monthIndex,
  divisions,
  employees,
  schedules,
  holidays,
  shiftPresets,
  workHourSettings,
  onClose,
  onApplyBatch,
  onQuickCreateNocDivision,
  onQuickCreateMsEosDivision,
}) => {
  const piketBadge = useMemo(() => resolvePiketBadge(workHourSettings), [workHourSettings]);
  const shiftBadges = useMemo(
    () => resolveAllShiftBadges(workHourSettings),
    [workHourSettings],
  );
  const treeDivisions = useMemo(() => getTreeOrderedDivisions(divisions), [divisions]);

  const groups = useMemo(() => {
    const uniq = Array.from(
      new Set(shiftPresets.map((p) => p.divisionGroup.trim()).filter(Boolean)),
    );
    return uniq.length > 0 ? uniq : ['NOC', 'MS/EOS'];
  }, [shiftPresets]);

  const [selectedGroup, setSelectedGroup] = useState<string>(() => groups[0] ?? 'NOC');

  const groupPresets = useMemo(
    () => shiftPresets.filter((p) => p.divisionGroup.trim() === selectedGroup),
    [shiftPresets, selectedGroup],
  );

  const matchedDivision = useMemo(
    () => matchDivisionByGroup(treeDivisions, selectedGroup),
    [treeDivisions, selectedGroup],
  );

  const [selectedDivisionId, setSelectedDivisionId] = useState<string>(
    () => matchDivisionByGroup(treeDivisions, groups[0] ?? 'NOC')?.id ?? treeDivisions[0]?.id ?? '',
  );
  const [presetId, setPresetId] = useState<string>(
    () => groupPresets[0]?.id ?? CUSTOM_PRESET_ID,
  );
  const [customRaw, setCustomRaw] = useState('1, 1, 2, 2, 3, 3, L, L');
  const [monthsCount, setMonthsCount] = useState<number>(1);
  const [preserveLeave, setPreserveLeave] = useState(true);
  const [markHolidayAsPiket, setMarkHolidayAsPiket] = useState(false);
  const [offsets, setOffsets] = useState<Record<string, number>>({});

  const handleSwitchGroup = (nextGroup: string) => {
    setSelectedGroup(nextGroup);
    setOffsets({});
    const nextPresets = shiftPresets.filter((p) => p.divisionGroup.trim() === nextGroup);
    setPresetId(nextPresets[0]?.id ?? CUSTOM_PRESET_ID);
    const matched = matchDivisionByGroup(treeDivisions, nextGroup);
    if (matched) {
      setSelectedDivisionId(matched.id);
    }
  };

  // Auto-select newly quick-created division
  const prevMatchedId = React.useRef(matchedDivision?.id ?? '');
  useEffect(() => {
    if (!prevMatchedId.current && matchedDivision?.id) {
      setSelectedDivisionId(matchedDivision.id);
    }
    prevMatchedId.current = matchedDivision?.id ?? '';
  }, [matchedDivision?.id]);

  // Keep selectedDivisionId valid
  useEffect(() => {
    if (!treeDivisions.some((d) => d.id === selectedDivisionId)) {
      setSelectedDivisionId(matchedDivision?.id ?? treeDivisions[0]?.id ?? '');
    }
  }, [treeDivisions, matchedDivision, selectedDivisionId]);

  const activePreset = useMemo(() => {
    if (presetId === CUSTOM_PRESET_ID) return null;
    return shiftPresets.find((p) => p.id === presetId) ?? groupPresets[0] ?? null;
  }, [presetId, shiftPresets, groupPresets]);

  const activeMode = activePreset?.mode ?? 'sequence';
  const activeStagger = activePreset?.staggerStep ?? 1;
  const activeCoverageMode = activePreset?.coverageMode ?? 'none';
  const activeLabel = activePreset?.name ?? 'Pola Kustom';

  const activeSequence = useMemo<ShiftCode[]>(() => {
    if (!activePreset || presetId === CUSTOM_PRESET_ID) {
      return parseCustomSequence(customRaw);
    }
    return activePreset.sequence;
  }, [activePreset, presetId, customRaw]);

  const targetEmployees = useMemo(() => {
    if (!selectedDivisionId) return [];
    const allowed = getDivisionSubtreeIds(divisions, selectedDivisionId);
    return employees
      .filter((e) => e.status === 'Aktif' && allowed.has(e.divisionId))
      .slice()
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, [divisions, employees, selectedDivisionId]);

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays]);

  const getEffectiveOffset = (empId: string, idx: number): number => {
    if (typeof offsets[empId] === 'number' && !Number.isNaN(offsets[empId])) {
      return offsets[empId];
    }
    return idx * activeStagger;
  };

  const targetMonths = useMemo(() => {
    const out: Array<{ year: number; monthIndex: number; monthKey: string; label: string }> = [];
    for (let i = 0; i < monthsCount; i += 1) {
      const dt = new Date(year, monthIndex + i, 1);
      const y = dt.getFullYear();
      const m = dt.getMonth();
      out.push({
        year: y,
        monthIndex: m,
        monthKey: formatMonthKey(y, m),
        label: `${MONTH_NAMES_TITLE_ID[m]} ${y}`,
      });
    }
    return out;
  }, [year, monthIndex, monthsCount]);

  const isWeekdayFixed = activeMode === 'weekday-fixed' || activeMode === 'weekday-piket';
  const isWeekendPiket = activeMode === 'weekday-piket';

  const generatedData = useMemo(() => {
    const updates: BatchScheduleCellUpdate[] = [];
    const previewMap: Record<string, Record<number, ShiftCode>> = {};
    const firstMonthKey = targetMonths[0]?.monthKey;

    if (targetEmployees.length === 0 || (!isWeekdayFixed && activeSequence.length === 0)) {
      return { updates, previewMap };
    }

    const seqLen = Math.max(1, activeSequence.length);
    const empCount = targetEmployees.length;

    targetEmployees.forEach((emp) => {
      previewMap[emp.id] = {};
    });

    let runningDay = 0;
    let weekendSlotCounter = 0;

    for (const m of targetMonths) {
      const days = getMonthDays(m.year, m.monthIndex);

      for (const d of days) {
        const piketEmpIdx =
          isWeekendPiket && d.isWeekend && empCount > 0
            ? weekendSlotCounter % empCount
            : -1;
        if (d.isWeekend) weekendSlotCounter += 1;

        targetEmployees.forEach((emp, empIdx) => {
          const existingCode = schedules[m.monthKey]?.[emp.id]?.[String(d.day)] ?? '';
          const isLeave = existingCode === 'C' || existingCode === 'S' || existingCode === 'I';
          let nextCode: ShiftCode;

          if (preserveLeave && isLeave) {
            nextCode = existingCode;
          } else {
            if (isWeekdayFixed) {
              if (d.isWeekend) {
                nextCode = empIdx === piketEmpIdx ? 'M' : 'L';
              } else {
                nextCode = '1';
              }
            } else {
              const startOffset = getEffectiveOffset(emp.id, empIdx);
              const rawIdx = (runningDay + startOffset) % seqLen;
              const safeIdx = rawIdx < 0 ? rawIdx + seqLen : rawIdx;
              nextCode = activeSequence[safeIdx];
            }

            if (
              markHolidayAsPiket &&
              holidaySet.has(d.dateISO) &&
              (nextCode === '1' || nextCode === '2' || nextCode === '3' || nextCode === '')
            ) {
              nextCode =
                nextCode === '1'
                  ? 'M1'
                  : nextCode === '2'
                    ? 'M2'
                    : nextCode === '3'
                      ? 'M3'
                      : 'M';
            }
          }

          if (!(preserveLeave && isLeave)) {
            updates.push({
              monthKey: m.monthKey,
              employeeId: emp.id,
              day: d.day,
              code: nextCode,
            });
          }

          if (m.monthKey === firstMonthKey) {
            previewMap[emp.id][d.day] = nextCode;
          }
        });

        runningDay += 1;
      }
    }

    return { updates, previewMap };
  }, [
    targetEmployees,
    activeSequence,
    targetMonths,
    schedules,
    preserveLeave,
    markHolidayAsPiket,
    holidaySet,
    isWeekdayFixed,
    isWeekendPiket,
    activeStagger,
    offsets,
  ]);

  const previewDays = useMemo(() => getMonthDays(year, monthIndex), [year, monthIndex]);

  const coverageInfo = useMemo(() => {
    if (activeCoverageMode === 'none' || targetEmployees.length === 0) return null;
    let gapDays = 0;
    for (const d of previewDays) {
      if (activeCoverageMode === 'weekend-piket') {
        if (!d.isWeekend) continue;
        const hasPiket = targetEmployees.some((emp) =>
          isPiketCode(generatedData.previewMap[emp.id]?.[d.day] ?? ''),
        );
        if (!hasPiket) gapDays += 1;
      } else {
        let c1 = 0;
        let c2 = 0;
        let c3 = 0;
        for (const emp of targetEmployees) {
          const code = generatedData.previewMap[emp.id]?.[d.day] ?? '';
          if (code === '1') c1 += 1;
          else if (code === '2') c2 += 1;
          else if (code === '3') c3 += 1;
        }
        if (activeCoverageMode === '3shift' && (c1 === 0 || c2 === 0 || c3 === 0)) {
          gapDays += 1;
        } else if (activeCoverageMode === '2shift' && (c1 === 0 || c2 === 0)) {
          gapDays += 1;
        }
      }
    }

    if (activeCoverageMode === 'weekend-piket') {
      return gapDays === 0
        ? { ok: true, text: `Piket akhir pekan terisi semua (${piketBadge.symbol})` }
        : { ok: false, text: `${gapDays} hari akhir pekan belum ada piket (${piketBadge.symbol})` };
    }
    if (activeCoverageMode === '2shift') {
      return gapDays === 0
        ? { ok: true, text: 'Coverage 2 shift lengkap (S1/S2 terisi tiap hari)' }
        : { ok: false, text: `${gapDays} hari belum lengkap 2 shift (disarankan min. 3 personel)` };
    }
    return gapDays === 0
      ? { ok: true, text: 'Coverage 24/7 lengkap (S1/S2/S3 terisi tiap hari)' }
      : { ok: false, text: `${gapDays} hari belum lengkap 3 shift (disarankan min. 4 personel)` };
  }, [activeCoverageMode, targetEmployees, previewDays, generatedData.previewMap]);

  const selectedDivName =
    divisions.find((d) => d.id === selectedDivisionId)?.name ?? 'Divisi';

  const canQuickCreateNoc =
    selectedGroup.trim().toLowerCase() === 'noc' && !matchedDivision;
  const canQuickCreateMsEos =
    (selectedGroup.trim().toLowerCase() === 'ms/eos' ||
      selectedGroup.trim().toLowerCase() === 'ms' ||
      selectedGroup.trim().toLowerCase() === 'eos') &&
    !matchedDivision;

  const handleApply = () => {
    if (generatedData.updates.length === 0) return;
    const rangeLabel =
      targetMonths.length === 1
        ? targetMonths[0].label
        : `${targetMonths[0].label} – ${targetMonths[targetMonths.length - 1].label}`;
    onApplyBatch(
      generatedData.updates,
      `Pola rutin ${selectedGroup} (${activeLabel}) diterapkan ke ${selectedDivName} (${targetEmployees.length} karyawan, ${rangeLabel})`,
    );
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 text-[#163A6C]" />
              <span>Generator Pola Jadwal Rutin</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Gunakan preset dari Master Data Preset Jadwal Rutin atau pola kustom untuk mengisi 1–3 bulan sekaligus.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup generator"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Dynamic Group Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSwitchGroup(g)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    selectedGroup === g
                      ? 'bg-[#163A6C] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Quick create division helper */}
          {(canQuickCreateNoc || canQuickCreateMsEos) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5">
              <p className="text-xs text-blue-900">
                Belum ada divisi <strong>{selectedGroup}</strong> di struktur perusahaan. Anda bisa memilih divisi lain di bawah atau membuatnya langsung.
              </p>
              <button
                type="button"
                onClick={canQuickCreateNoc ? onQuickCreateNocDivision : onQuickCreateMsEosDivision}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Divisi {canQuickCreateNoc ? 'NOC' : 'MS/EOS'}
              </button>
            </div>
          )}

          {/* Top Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Divisi Target</span>
              <select
                value={selectedDivisionId}
                onChange={(e) => {
                  setSelectedDivisionId(e.target.value);
                  setOffsets({});
                }}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                {treeDivisions.length === 0 ? (
                  <option value="">-- Belum ada divisi --</option>
                ) : (
                  treeDivisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {formatDivisionOptionLabel(d)}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Durasi Penerapan</span>
              <select
                value={monthsCount}
                onChange={(e) => setMonthsCount(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                <option value={1}>1 Bulan ({MONTH_NAMES_TITLE_ID[monthIndex]} {year})</option>
                <option value={2}>2 Bulan berturut-turut</option>
                <option value={3}>3 Bulan berturut-turut</option>
              </select>
            </label>

            <div className="flex flex-col justify-end gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={preserveLeave}
                  onChange={(e) => setPreserveLeave(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                />
                Pertahankan Cuti / Sakit / Izin (C/S/I)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={markHolidayAsPiket}
                  onChange={(e) => setMarkHolidayAsPiket(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                />
                Tandai shift hari libur nasional sbg {piketBadge.label} ({piketBadge.symbol})
              </label>
            </div>
          </div>

          {/* Preset Cards */}
          <div>
            <p className="mb-1.5 font-semibold text-slate-700">
              Pilih Pola Rotasi Shift ({selectedGroup})
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {groupPresets.map((preset) => {
                const active = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPresetId(preset.id);
                      setOffsets({});
                    }}
                    className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#163A6C] bg-[#163A6C]/5 ring-1 ring-[#163A6C]/25'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-bold leading-snug ${
                        active ? 'text-[#163A6C]' : 'text-slate-900'
                      }`}
                    >
                      {preset.name}
                    </p>
                    <p className="mt-1 text-[10px] leading-snug text-slate-500">
                      {preset.description || preset.sequence.join('-')}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setPresetId(CUSTOM_PRESET_ID);
                  setOffsets({});
                }}
                className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                  presetId === CUSTOM_PRESET_ID
                    ? 'border-[#163A6C] bg-[#163A6C]/5 ring-1 ring-[#163A6C]/25'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <p
                  className={`text-[11px] font-bold leading-snug ${
                    presetId === CUSTOM_PRESET_ID ? 'text-[#163A6C]' : 'text-slate-900'
                  }`}
                >
                  Pola Kustom
                </p>
                <p className="mt-1 text-[10px] leading-snug text-slate-500">
                  Ketik urutan kode shift sendiri (1, 2, 3, L, M)
                </p>
              </button>
            </div>

            {presetId === CUSTOM_PRESET_ID && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="min-w-[220px] flex-1">
                  <span className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Urutan Kode Shift (pisahkan koma — gunakan 1, 2, 3, L, M, atau Reg)
                  </span>
                  <input
                    type="text"
                    value={customRaw}
                    onChange={(e) => setCustomRaw(e.target.value)}
                    placeholder="1, 1, 2, 2, L, L"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <div className="text-[11px] text-slate-600">
                  Terbaca:{' '}
                  <strong className="font-mono text-slate-900">
                    {activeSequence.length} hari/siklus
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Empty employees hint */}
          {targetEmployees.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
              <p className="font-semibold text-slate-700">
                Belum ada karyawan aktif di divisi ini.
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Tambahkan personel ke divisi {selectedDivName} melalui menu <strong>Data Karyawan</strong> agar pola shift rutin dapat digenerate otomatis.
              </p>
            </div>
          ) : (
            <>
              {/* Coverage summary bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-800">
                    Pratinjau {MONTH_NAMES_TITLE_ID[monthIndex]} {year} ({targetEmployees.length} karyawan)
                  </span>
                  {coverageInfo && (
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                        coverageInfo.ok
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {coverageInfo.ok ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {coverageInfo.text}
                    </span>
                  )}
                </div>
                {!isWeekdayFixed && (
                  <button
                    type="button"
                    onClick={() => setOffsets({})}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset Pergeseran Grup
                  </button>
                )}
              </div>

              {/* Preview Matrix */}
              <div className="roster-scroll overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[780px] border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="sticky left-0 z-10 min-w-[140px] border border-slate-200 bg-slate-100 px-2.5 py-2 text-left font-bold">
                        Karyawan
                      </th>
                      {!isWeekdayFixed && (
                        <th className="w-16 border border-slate-200 px-1.5 py-2 text-center font-bold">
                          Geser
                        </th>
                      )}
                      {previewDays.map((d) => (
                        <th
                          key={d.day}
                          className={`w-6 border border-slate-200 px-0.5 py-1 text-center font-mono ${
                            holidaySet.has(d.dateISO)
                              ? 'bg-[#163A6C] text-white'
                              : d.isSunday
                                ? 'bg-rose-50 text-rose-700'
                                : d.isSaturday
                                  ? 'bg-slate-200/70 text-slate-700'
                                  : ''
                          }`}
                        >
                          <div className="leading-none">{d.day}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {targetEmployees.map((emp, idx) => {
                      const offsetVal = getEffectiveOffset(emp.id, idx);
                      return (
                        <tr key={emp.id}>
                          <td className="sticky left-0 z-10 border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-800">
                            <div className="max-w-[140px] truncate" title={emp.name}>
                              {emp.name}
                            </div>
                          </td>
                          {!isWeekdayFixed && (
                            <td className="border border-slate-200 bg-white px-1 py-0.5 text-center">
                              <input
                                type="number"
                                min={0}
                                max={Math.max(1, activeSequence.length - 1)}
                                value={offsetVal}
                                onChange={(e) =>
                                  setOffsets((prev) => ({
                                    ...prev,
                                    [emp.id]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                aria-label={`Geser pola ${emp.name}`}
                                className="h-6 w-12 rounded border border-slate-200 bg-slate-50 px-1 text-center font-mono text-[10px] font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
                              />
                            </td>
                          )}
                          {previewDays.map((d) => {
                            const code = generatedData.previewMap[emp.id]?.[d.day] ?? '';
                            const badge = isShiftBadgeCode(code) ? shiftBadges[code] : null;
                            return (
                              <td
                                key={d.day}
                                title={badge?.label}
                                style={
                                  badge
                                    ? {
                                        backgroundColor: badge.bgColor,
                                        color: badge.textColor,
                                        borderColor: badge.bgColor,
                                      }
                                    : undefined
                                }
                                className={`border px-0.5 py-1 text-center font-mono font-bold ${
                                  badge ? '' : shiftCellTone(code)
                                }`}
                              >
                                {badge ? badge.symbol : (code || '·')}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
          <p className="text-[11px] text-slate-500">
            {generatedData.updates.length > 0
              ? `${generatedData.updates.length} sel jadwal akan diisi pada ${targetMonths.length} bulan.`
              : 'Pilih divisi dengan karyawan aktif untuk menerapkan jadwal.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={generatedData.updates.length === 0}
              onClick={handleApply}
              className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              Terapkan Jadwal Rutin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
