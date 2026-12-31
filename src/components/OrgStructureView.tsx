import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Users,
  X,
  Check,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  GripVertical,
  Star,
  UserPlus,
  Search,
  RotateCcw,
} from 'lucide-react';
import { CompanyProfile, Division, Employee } from '../types';
import { INITIAL_DIVISIONS } from '../data/seed';
import {
  DIVISION_LEVEL_LABELS,
  DIVISION_LEVEL_SHORT,
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';

interface OrgStructureViewProps {
  company: CompanyProfile;
  divisions: Division[];
  employees: Employee[];
  onUpdateCompany: (next: CompanyProfile) => void;
  onAddDivision: (division: Omit<Division, 'id'>) => void;
  onLoadDefaultDivisions?: () => void;
  onUpdateDivision: (division: Division) => void;
  onDeleteDivision: (divisionId: string) => void;
  onReorderDivision: (divisionId: string, direction: 'up' | 'down') => void;
  onAddEmployee: (emp: Omit<Employee, 'id'>) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onDeleteEmployee: (employeeId: string) => void;
  onMoveEmployeeToDivision: (employeeId: string, targetDivisionId: string) => void;
  onBulkMoveEmployeesToDivision: (employeeIds: string[], targetDivisionId: string) => void;
  onReorderEmployeeInDivision: (employeeId: string, direction: 'up' | 'down') => void;
}

const COLOR_OPTIONS = ['#163A6C', '#1E4E8C', '#4F8A47', '#2B6CB0', '#475569', '#B45309'];

export const OrgStructureView: React.FC<OrgStructureViewProps> = ({
  company,
  divisions,
  employees,
  onUpdateCompany,
  onAddDivision,
  onLoadDefaultDivisions,
  onUpdateDivision,
  onDeleteDivision,
  onReorderDivision,
  onUpdateEmployee,
  onDeleteEmployee,
  onMoveEmployeeToDivision,
  onBulkMoveEmployeesToDivision,
  onReorderEmployeeInDivision,
}) => {
  // Company / Director edit state
  const [editingCompany, setEditingCompany] = useState(false);
  const [editingDirectorInline, setEditingDirectorInline] = useState(false);
  const [companyDraft, setCompanyDraft] = useState<CompanyProfile>(company);

  // Division add/edit modal state
  const [divModalOpen, setDivModalOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<Division | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formLevel, setFormLevel] = useState<1 | 2 | 3>(1);
  const [formParentId, setFormParentId] = useState<string>('');
  const [formDesc, setFormDesc] = useState('');
  const [formHeadId, setFormHeadId] = useState('');
  const [formColor, setFormColor] = useState(COLOR_OPTIONS[0]);
  const [formError, setFormError] = useState('');

  // Pick existing members from Data Karyawan modal state
  const [pickerDivisionId, setPickerDivisionId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSelectedIds, setPickerSelectedIds] = useState<string[]>([]);

  // Member edit modal state
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Employee | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPosition, setMemberPosition] = useState('');
  const [memberDivisionId, setMemberDivisionId] = useState('');
  const [memberShiftPattern, setMemberShiftPattern] = useState<Employee['shiftPattern']>('Reguler');
  const [memberHighlighted, setMemberHighlighted] = useState(false);
  const [memberAsHead, setMemberAsHead] = useState(false);
  const [memberError, setMemberError] = useState('');
  const [confirmDeleteMember, setConfirmDeleteMember] = useState(false);

  // Drag & drop state
  const [draggingEmpId, setDraggingEmpId] = useState<string | null>(null);
  const [dropTargetDivId, setDropTargetDivId] = useState<string | null>(null);

  // Optional level filter on table
  const [tableLevelFilter, setTableLevelFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);

  const treeDivisions = useMemo(() => getTreeOrderedDivisions(divisions), [divisions]);

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [employees]);

  const activeEmployees = useMemo(
    () => employees.filter((x) => x.status === 'Aktif').sort((a, b) => a.order - b.order),
    [employees],
  );

  const level1Divisions = useMemo(
    () => divisions.filter((d) => d.level === 1).sort((a, b) => a.order - b.order),
    [divisions],
  );

  const childrenOf = (parentId: string) =>
    divisions
      .filter((d) => d.parentId === parentId)
      .sort((a, b) => a.order - b.order);

  const membersInDivision = (divId: string) =>
    activeEmployees.filter((e) => e.divisionId === divId);

  const subtreeMemberCount = (divId: string) => {
    const ids = getDivisionSubtreeIds(divisions, divId);
    return activeEmployees.filter((e) => ids.has(e.divisionId)).length;
  };

  const countByLevel = useMemo(() => {
    return {
      1: divisions.filter((d) => d.level === 1).length,
      2: divisions.filter((d) => d.level === 2).length,
      3: divisions.filter((d) => d.level === 3).length,
    };
  }, [divisions]);

  const missingDefaultCount = useMemo(() => {
    const existingIds = new Set(divisions.map((d) => d.id));
    const existingCodes = new Set(divisions.map((d) => d.code.trim().toUpperCase()));
    return INITIAL_DIVISIONS.filter(
      (d) => !existingIds.has(d.id) && !existingCodes.has(d.code.trim().toUpperCase()),
    ).length;
  }, [divisions]);

  // Division modal helpers
  const openAddDivision = (level: 1 | 2 | 3 = 1, parentId: string | null = null) => {
    setEditingDivision(null);
    setFormCode('');
    setFormName('');
    setFormLevel(level);
    if (level === 1) {
      setFormParentId('');
    } else if (parentId) {
      setFormParentId(parentId);
    } else {
      const candidates = divisions.filter((d) => d.level === level - 1).sort((a, b) => a.order - b.order);
      setFormParentId(candidates[0]?.id ?? '');
    }
    setFormDesc('');
    setFormHeadId('');
    setFormColor(
      level === 1 ? '#163A6C' : level === 2 ? '#1E4E8C' : COLOR_OPTIONS[divisions.length % COLOR_OPTIONS.length],
    );
    setFormError('');
    setDivModalOpen(true);
  };

  const openEditDivision = (div: Division) => {
    setEditingDivision(div);
    setFormCode(div.code);
    setFormName(div.name);
    setFormLevel(div.level);
    setFormParentId(div.parentId ?? '');
    setFormDesc(div.description);
    setFormHeadId(div.headEmployeeId);
    setFormColor(div.color);
    setFormError('');
    setDivModalOpen(true);
  };

  const handleChangeFormLevel = (nextLevel: 1 | 2 | 3) => {
    setFormLevel(nextLevel);
    if (nextLevel === 1) {
      setFormParentId('');
    } else {
      const candidates = divisions
        .filter((d) => d.level === nextLevel - 1 && d.id !== editingDivision?.id)
        .sort((a, b) => a.order - b.order);
      setFormParentId(candidates[0]?.id ?? '');
    }
  };

  const validParentOptions = useMemo(() => {
    if (formLevel === 1) return [];
    return divisions
      .filter((d) => d.level === formLevel - 1 && d.id !== editingDivision?.id)
      .sort((a, b) => a.order - b.order);
  }, [divisions, formLevel, editingDivision]);

  const handleSaveDivision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) {
      setFormError('Kode dan nama divisi wajib diisi.');
      return;
    }
    if (formLevel > 1 && !formParentId) {
      setFormError(`Divisi Level ${formLevel} wajib memilih induk Level ${formLevel - 1}.`);
      return;
    }

    const parentIdVal = formLevel === 1 ? null : formParentId;

    if (editingDivision) {
      // Prevent changing level if it has child divisions below it
      const hasChildren = divisions.some((d) => d.parentId === editingDivision.id);
      if (hasChildren && formLevel !== editingDivision.level) {
        setFormError('Tidak dapat mengubah level karena divisi ini masih memiliki sub-divisi.');
        return;
      }
      onUpdateDivision({
        ...editingDivision,
        code: formCode.trim().toUpperCase().slice(0, 6),
        name: formName.trim(),
        level: formLevel,
        parentId: parentIdVal,
        description: formDesc.trim(),
        headEmployeeId: formHeadId,
        color: formColor,
      });
    } else {
      const siblings = divisions.filter(
        (d) => d.level === formLevel && d.parentId === parentIdVal,
      );
      const maxOrder = siblings.reduce((acc, d) => Math.max(acc, d.order), 0);
      onAddDivision({
        code: formCode.trim().toUpperCase().slice(0, 6),
        name: formName.trim(),
        level: formLevel,
        parentId: parentIdVal,
        description: formDesc.trim(),
        headEmployeeId: formHeadId,
        color: formColor,
        order: maxOrder + 1,
      });
    }
    setDivModalOpen(false);
  };

  const handleTryDeleteDivision = (div: Division) => {
    const childDivs = divisions.filter((d) => d.parentId === div.id);
    if (childDivs.length > 0) {
      setDeleteWarning(
        `Divisi "${div.name}" masih memiliki ${childDivs.length} sub-divisi di bawahnya. Hapus atau pindahkan sub-divisi terlebih dahulu.`,
      );
      return;
    }
    const memberCount = employees.filter((e) => e.divisionId === div.id).length;
    if (memberCount > 0) {
      setDeleteWarning(
        `Divisi "${div.name}" masih memiliki ${memberCount} karyawan. Pindahkan (seret/edit) karyawan ke unit lain terlebih dahulu.`,
      );
      return;
    }
    setDeleteWarning(null);
    onDeleteDivision(div.id);
  };

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCompany(companyDraft);
    setEditingCompany(false);
    setEditingDirectorInline(false);
  };

  // Pick existing employees from Data Karyawan
  const openAddMemberToDivision = (divisionId: string) => {
    setPickerDivisionId(divisionId);
    setPickerSearch('');
    setPickerSelectedIds([]);
  };

  const togglePickerEmployee = (empId: string) => {
    setPickerSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const handleConfirmPickMembers = () => {
    if (!pickerDivisionId || pickerSelectedIds.length === 0) return;
    onBulkMoveEmployeesToDivision(pickerSelectedIds, pickerDivisionId);
    setPickerDivisionId(null);
    setPickerSelectedIds([]);
  };

  const pickerDivision = pickerDivisionId ? divisionMap.get(pickerDivisionId) ?? null : null;

  const pickerCandidates = useMemo(() => {
    if (!pickerDivisionId) return [];
    const q = pickerSearch.trim().toLowerCase();
    return activeEmployees
      .filter((e) =>
        q
          ? e.name.toLowerCase().includes(q) ||
            e.nik.toLowerCase().includes(q) ||
            e.position.toLowerCase().includes(q)
          : true,
      )
      .slice()
      .sort((a, b) => {
        const aIn = a.divisionId === pickerDivisionId ? 1 : 0;
        const bIn = b.divisionId === pickerDivisionId ? 1 : 0;
        if (aIn !== bIn) return aIn - bIn;
        return a.name.localeCompare(b.name);
      });
  }, [activeEmployees, pickerDivisionId, pickerSearch]);

  // Member edit modal helpers
  const openEditMember = (emp: Employee) => {
    const div = divisionMap.get(emp.divisionId);
    setEditingMember(emp);
    setMemberName(emp.name);
    setMemberPosition(emp.position);
    setMemberDivisionId(emp.divisionId);
    setMemberShiftPattern(emp.shiftPattern);
    setMemberHighlighted(emp.highlighted);
    setMemberAsHead(div?.headEmployeeId === emp.id);
    setMemberError('');
    setConfirmDeleteMember(false);
    setMemberModalOpen(true);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    if (!memberName.trim() || !memberDivisionId) {
      setMemberError('Nama anggota dan divisi wajib diisi.');
      return;
    }

    onUpdateEmployee({
      ...editingMember,
      name: memberName.trim().toUpperCase(),
      position: memberPosition.trim() || 'Anggota',
      divisionId: memberDivisionId,
      shiftPattern: memberShiftPattern,
      highlighted: memberHighlighted,
    });

    const targetDiv = divisionMap.get(memberDivisionId);
    const oldDiv = divisionMap.get(editingMember.divisionId);
    if (memberDivisionId !== editingMember.divisionId && oldDiv?.headEmployeeId === editingMember.id) {
      onUpdateDivision({ ...oldDiv, headEmployeeId: '' });
    }
    if (targetDiv) {
      if (memberAsHead && targetDiv.headEmployeeId !== editingMember.id) {
        onUpdateDivision({ ...targetDiv, headEmployeeId: editingMember.id });
      } else if (!memberAsHead && targetDiv.headEmployeeId === editingMember.id) {
        onUpdateDivision({ ...targetDiv, headEmployeeId: '' });
      }
    }
    setMemberModalOpen(false);
  };

  const handleSetDivisionHead = (div: Division, empId: string) => {
    const nextHead = div.headEmployeeId === empId ? '' : empId;
    onUpdateDivision({ ...div, headEmployeeId: nextHead });
  };

  const filteredTableDivisions = useMemo(() => {
    if (tableLevelFilter === 'all') return treeDivisions;
    return treeDivisions.filter((d) => d.level === tableLevelFilter);
  }, [treeDivisions, tableLevelFilter]);

  const getSiblings = (div: Division) =>
    divisions
      .filter((d) => d.level === div.level && d.parentId === div.parentId)
      .sort((a, b) => a.order - b.order);

  // Reusable draggable member list rendered inside Level 3 units (or any division with direct members)
  const renderMemberList = (div: Division, members: Employee[]) => (
    <div className="mt-2.5 space-y-1 border-t border-slate-200 pt-2">
      {members.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-300 py-2.5 text-center text-[11px] text-slate-400">
          Seret atau pilih karyawan
        </p>
      ) : (
        members.map((m, mIdx) => {
          const isHead = m.id === div.headEmployeeId;
          const isDragging = draggingEmpId === m.id;
          return (
            <div
              key={m.id}
              draggable
              onDragStart={(e) => {
                setDraggingEmpId(m.id);
                e.dataTransfer.setData('text/plain', m.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragEnd={() => {
                setDraggingEmpId(null);
                setDropTargetDivId(null);
              }}
              className={`group flex items-start justify-between gap-1 rounded-md px-1.5 py-1 text-xs transition-colors ${
                m.highlighted
                  ? 'bg-[#78B159]/30 font-semibold text-slate-950'
                  : 'bg-white text-slate-800 hover:bg-slate-100/80'
              } ${isDragging ? 'opacity-40' : ''}`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-1">
                <span
                  title="Seret untuk pindah unit"
                  className="mt-0.5 shrink-0 cursor-grab text-slate-300 active:cursor-grabbing group-hover:text-slate-500"
                >
                  <GripVertical className="h-3 w-3" />
                </span>
                <button
                  type="button"
                  onClick={() => openEditMember(m)}
                  className="min-w-0 flex-1 break-words whitespace-normal text-left leading-snug cursor-pointer hover:underline"
                  title={`${m.name} — ${m.position} (Klik untuk edit)`}
                >
                  {m.name}
                </button>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleSetDivisionHead(div, m.id)}
                  title={isHead ? 'Lepas status Kepala/PIC' : 'Jadikan Kepala/PIC'}
                  className={`rounded p-0.5 cursor-pointer ${
                    isHead
                      ? 'text-amber-500'
                      : 'text-slate-300 opacity-0 hover:text-amber-500 group-hover:opacity-100'
                  }`}
                >
                  <Star className="h-3 w-3" fill={isHead ? 'currentColor' : 'none'} />
                </button>
                <div className="hidden items-center group-hover:flex">
                  <button
                    type="button"
                    disabled={mIdx === 0}
                    onClick={() => onReorderEmployeeInDivision(m.id, 'up')}
                    title="Naikkan urutan"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={mIdx === members.length - 1}
                    onClick={() => onReorderEmployeeInDivision(m.id, 'down')}
                    title="Turunkan urutan"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditMember(m)}
                    title={`Edit ${m.name}`}
                    className="rounded p-0.5 text-slate-400 hover:text-[#163A6C] cursor-pointer"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                </div>
                <span className="ml-0.5 text-[10px] text-slate-400 group-hover:hidden">
                  {isHead ? 'PIC' : m.shiftPattern === 'Reguler' ? 'Reg' : 'Shift'}
                </span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  const renderUnitDropCard = (div: Division, idx: number, total: number) => {
    const head = employeeMap.get(div.headEmployeeId);
    const members = membersInDivision(div.id);
    const isDropTarget = dropTargetDivId === div.id && draggingEmpId !== null;

    return (
      <div
        key={div.id}
        onDragOver={(e) => {
          e.preventDefault();
          if (dropTargetDivId !== div.id) setDropTargetDivId(div.id);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setDropTargetDivId((prev) => (prev === div.id ? null : prev));
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          const empId = e.dataTransfer.getData('text/plain') || draggingEmpId;
          if (empId) onMoveEmployeeToDivision(empId, div.id);
          setDraggingEmpId(null);
          setDropTargetDivId(null);
        }}
        className={`flex w-[248px] flex-col rounded-xl border p-3 transition-colors ${
          isDropTarget
            ? 'border-[#163A6C] bg-[#163A6C]/5 ring-2 ring-[#163A6C]/20'
            : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between gap-1">
          <span
            className="font-mono text-[10px] font-bold tracking-wide"
            style={{ color: div.color }}
          >
            L3 · {div.code}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => onReorderDivision(div.id, 'up')}
              title="Geser ke kiri"
              className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-25 cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={idx === total - 1}
              onClick={() => onReorderDivision(div.id, 'down')}
              title="Geser ke kanan"
              className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-25 cursor-pointer"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => openEditDivision(div)}
              title={`Edit ${div.name}`}
              className="rounded p-0.5 text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => handleTryDeleteDivision(div)}
              title={`Hapus ${div.name}`}
              className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openEditDivision(div)}
          className="text-left group cursor-pointer"
        >
          <h5 className="text-xs font-bold text-slate-900 group-hover:text-[#163A6C]">
            {div.name}
          </h5>
        </button>

        <div className="mt-1 flex items-start justify-between gap-2 text-[11px] leading-snug text-slate-600">
          <span className="min-w-0 flex-1 break-words whitespace-normal">
            PIC: <strong className="font-semibold text-slate-900">{head ? head.name : '-'}</strong>
          </span>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 text-[11px] text-slate-500 tabular-nums">
            <Users className="h-3 w-3" />
            {members.length}
          </span>
        </div>

        {renderMemberList(div, members)}

        <button
          type="button"
          onClick={() => openAddMemberToDivision(div.id)}
          className="mt-2 inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white/80 text-[11px] font-semibold text-slate-600 transition-colors hover:border-[#163A6C] hover:bg-white hover:text-[#163A6C] cursor-pointer"
        >
          <UserPlus className="h-3 w-3" />
          Pilih Anggota
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Company Profile Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#163A6C] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{company.name}</h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                <span>{company.unit}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{countByLevel[1]} Level 1</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{countByLevel[2]} Level 2</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{countByLevel[3]} Level 3</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeEmployees.length} karyawan aktif</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onLoadDefaultDivisions && missingDefaultCount > 0 && (
              <button
                type="button"
                onClick={onLoadDefaultDivisions}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Muat Divisi Default ({missingDefaultCount})
              </button>
            )}
            {!editingCompany && (
              <button
                type="button"
                onClick={() => {
                  setCompanyDraft(company);
                  setEditingCompany(true);
                  setEditingDirectorInline(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Profil
              </button>
            )}
            <button
              type="button"
              onClick={() => openAddDivision(1, null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Divisi
            </button>
          </div>
        </div>

        {editingCompany && (
          <form
            onSubmit={handleSaveCompany}
            className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nama Perusahaan
              </label>
              <input
                type="text"
                value={companyDraft.name}
                onChange={(e) => setCompanyDraft({ ...companyDraft, name: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Unit / Cabang
              </label>
              <input
                type="text"
                value={companyDraft.unit}
                onChange={(e) => setCompanyDraft({ ...companyDraft, unit: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Lokasi / Alamat
              </label>
              <input
                type="text"
                value={companyDraft.address}
                onChange={(e) => setCompanyDraft({ ...companyDraft, address: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nama Pimpinan Tertinggi
              </label>
              <input
                type="text"
                value={companyDraft.directorName}
                onChange={(e) =>
                  setCompanyDraft({ ...companyDraft, directorName: e.target.value })
                }
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Jabatan Pimpinan
              </label>
              <input
                type="text"
                value={companyDraft.directorTitle}
                onChange={(e) =>
                  setCompanyDraft({ ...companyDraft, directorTitle: e.target.value })
                }
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setEditingCompany(false)}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </section>

      {deleteWarning && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <span>{deleteWarning}</span>
          <button
            type="button"
            onClick={() => setDeleteWarning(null)}
            className="text-amber-700 hover:text-amber-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Visual 3-Level Org Chart Tree */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Bagan Struktur Organisasi (3 Level Divisi)
            </h3>
            <p className="text-xs text-slate-500">
              Level 1 (Divisi Utama) → Level 2 (Departemen / Sub-Divisi) → Level 3 (Tim / Unit). Klik tiap kotak untuk edit atau seret karyawan antar unit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => openAddDivision(1, null)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3 w-3 text-[#163A6C]" />
              Level 1
            </button>
            <button
              type="button"
              onClick={() => openAddDivision(2, level1Divisions[0]?.id ?? null)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3 w-3 text-[#1E4E8C]" />
              Level 2
            </button>
            <button
              type="button"
              onClick={() => openAddDivision(3, null)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3 w-3 text-[#4F8A47]" />
              Level 3
            </button>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="flex w-max min-w-full flex-col items-center">
            {/* Top Director Node */}
            {editingDirectorInline ? (
              <form
                onSubmit={handleSaveCompany}
                className="w-80 space-y-2 rounded-xl border-2 border-[#163A6C] bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#163A6C]">
                    Edit Pimpinan Tertinggi
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingDirectorInline(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={companyDraft.directorTitle}
                  onChange={(e) =>
                    setCompanyDraft({ ...companyDraft, directorTitle: e.target.value })
                  }
                  placeholder="Jabatan pimpinan"
                  className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                />
                <select
                  value={
                    employees.some((e) => e.name === companyDraft.directorName)
                      ? companyDraft.directorName
                      : ''
                  }
                  onChange={(e) => {
                    const selected = employees.find((emp) => emp.name === e.target.value);
                    if (selected) {
                      setCompanyDraft({
                        ...companyDraft,
                        directorName: selected.name,
                        directorTitle: selected.position || companyDraft.directorTitle,
                      });
                    }
                  }}
                  aria-label="Pilih pimpinan dari data karyawan"
                  className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="">— Pilih dari Data Karyawan —</option>
                  {activeEmployees
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.position})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={companyDraft.directorName}
                  onChange={(e) =>
                    setCompanyDraft({ ...companyDraft, directorName: e.target.value })
                  }
                  placeholder="Nama pimpinan"
                  className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-xs font-bold uppercase focus:border-[#163A6C] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={companyDraft.name}
                  onChange={(e) =>
                    setCompanyDraft({ ...companyDraft, name: e.target.value })
                  }
                  placeholder="Nama perusahaan"
                  className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                  required
                />
                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingDirectorInline(false)}
                    className="h-7 rounded-md border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="h-7 rounded-md bg-[#163A6C] px-3 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            ) : (
              <div
                onClick={() => {
                  setCompanyDraft(company);
                  setEditingDirectorInline(true);
                }}
                title="Klik untuk mengedit pimpinan & perusahaan"
                className="group relative w-76 cursor-pointer rounded-xl border border-[#163A6C] bg-[#163A6C] px-5 py-3.5 text-center text-white transition-colors hover:bg-[#0F2A50]"
              >
                <span className="absolute right-2.5 top-2.5 rounded-md bg-white/10 p-1 text-white/80 opacity-80 group-hover:bg-white/20 group-hover:opacity-100">
                  <Pencil className="h-3 w-3" />
                </span>
                <p className="text-[11px] font-medium text-white/80">
                  {company.directorTitle || 'Pimpinan'}
                </p>
                <p className="mt-0.5 text-sm font-bold tracking-wide">
                  {company.directorName || company.name}
                </p>
                <p className="mt-0.5 text-[11px] text-white/75">{company.name}</p>
              </div>
            )}

            {/* Vertical connector to Level 1 row */}
            <div className="h-6 w-px bg-slate-300" />

            {/* LEVEL 1 ROW — Side-by-side branches for multiple L1 divisions */}
            {level1Divisions.length === 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {onLoadDefaultDivisions && (
                  <button
                    type="button"
                    onClick={onLoadDefaultDivisions}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#163A6C] px-5 py-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Muat Data Divisi Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openAddDivision(1, null)}
                  className="rounded-xl border border-dashed border-slate-300 px-6 py-3 text-xs font-semibold text-slate-500 hover:border-[#163A6C] hover:text-[#163A6C] cursor-pointer"
                >
                  + Tambah Divisi Level 1
                </button>
              </div>
            ) : (
              <div className="flex w-max min-w-full items-start justify-center">
                {level1Divisions.map((l1, l1Idx) => {
                  const l1Head = employeeMap.get(l1.headEmployeeId);
                  const l1TotalMembers = subtreeMemberCount(l1.id);
                  const l2Children = childrenOf(l1.id);
                  const totalL1 = level1Divisions.length;

                  return (
                    <div
                      key={l1.id}
                      className="relative flex flex-col items-center px-3 pt-5"
                    >
                      {/* Exact horizontal connector joining sibling L1 divisions */}
                      {totalL1 > 1 && (
                        <div
                          className={`absolute top-0 h-px bg-slate-300 ${
                            l1Idx === 0
                              ? 'left-1/2 right-0'
                              : l1Idx === totalL1 - 1
                                ? 'left-0 right-1/2'
                                : 'left-0 right-0'
                          }`}
                        />
                      )}
                      {/* Vertical stem into L1 node */}
                      <div className="absolute left-1/2 top-0 h-5 w-px -translate-x-1/2 bg-slate-300" />

                      {/* Level 1 Node */}
                      <div className="w-[320px] rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-xs">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11px]">
                            <span
                              className="font-mono font-bold break-all"
                              style={{ color: l1.color }}
                            >
                              L1 · {l1.code}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="whitespace-nowrap text-slate-500 tabular-nums">
                              {l1TotalMembers} orang
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openAddDivision(2, l1.id)}
                              title="Tambah Departemen / Sub-Divisi (Level 2)"
                              className="inline-flex h-6 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              L2
                            </button>
                            <button
                              type="button"
                              disabled={l1Idx === 0}
                              onClick={() => onReorderDivision(l1.id, 'up')}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                              title="Geser divisi L1 ke kiri"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={l1Idx === totalL1 - 1}
                              onClick={() => onReorderDivision(l1.id, 'down')}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                              title="Geser divisi L1 ke kanan"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDivision(l1)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              title={`Edit ${l1.name}`}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTryDeleteDivision(l1)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title={`Hapus ${l1.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <h4 className="break-words whitespace-normal text-sm font-bold leading-snug text-slate-900">
                          {l1.name}
                        </h4>
                        <p className="mt-0.5 break-words whitespace-normal text-xs leading-snug text-slate-600">
                          Kepala:{' '}
                          <strong className="font-semibold text-slate-900">
                            {l1Head ? l1Head.name : '-'}
                          </strong>
                        </p>
                        {membersInDivision(l1.id).length > 0 &&
                          renderMemberList(l1, membersInDivision(l1.id))}
                      </div>

                      {/* Vertical connector to Level 2 row */}
                      <div className="h-5 w-px bg-slate-300" />

                      {/* LEVEL 2 ROW under this L1 */}
                      {l2Children.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => openAddDivision(2, l1.id)}
                          className="max-w-[280px] rounded-lg border border-dashed border-slate-300 px-4 py-2 text-center text-xs font-medium text-slate-500 hover:border-[#1E4E8C] hover:text-[#1E4E8C] cursor-pointer"
                        >
                          + Tambah L2 di {l1.code}
                        </button>
                      ) : (
                        <div className="flex items-start justify-center">
                          {l2Children.map((l2, l2Idx) => {
                            const l2Head = employeeMap.get(l2.headEmployeeId);
                            const l2Total = subtreeMemberCount(l2.id);
                            const l3Children = childrenOf(l2.id);
                            const totalL2 = l2Children.length;

                            return (
                              <div
                                key={l2.id}
                                className="relative flex flex-col items-center px-2 pt-5"
                              >
                                {/* Horizontal connector joining sibling L2 divisions */}
                                {totalL2 > 1 && (
                                  <div
                                    className={`absolute top-0 h-px bg-slate-300 ${
                                      l2Idx === 0
                                        ? 'left-1/2 right-0'
                                        : l2Idx === totalL2 - 1
                                          ? 'left-0 right-1/2'
                                          : 'left-0 right-0'
                                    }`}
                                  />
                                )}
                                {/* Vertical stem into L2 node */}
                                <div className="absolute left-1/2 top-0 h-5 w-px -translate-x-1/2 bg-slate-300" />

                                {/* Level 2 Node */}
                                <div className="w-[272px] rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5">
                                  <div className="mb-1.5 flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[10px]">
                                      <span
                                        className="font-mono font-bold break-all"
                                        style={{ color: l2.color }}
                                      >
                                        L2 · {l2.code}
                                      </span>
                                      <span className="text-slate-300">·</span>
                                      <span className="whitespace-nowrap text-slate-500 tabular-nums">
                                        {l2Total} orang
                                      </span>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => openAddDivision(3, l2.id)}
                                        title="Tambah Tim / Unit (Level 3)"
                                        className="inline-flex h-6 items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        <Plus className="h-2.5 w-2.5" />
                                        L3
                                      </button>
                                      <button
                                        type="button"
                                        disabled={l2Idx === 0}
                                        onClick={() => onReorderDivision(l2.id, 'up')}
                                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                                        title="Geser kiri"
                                      >
                                        <ArrowLeft className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={l2Idx === totalL2 - 1}
                                        onClick={() => onReorderDivision(l2.id, 'down')}
                                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                                        title="Geser kanan"
                                      >
                                        <ArrowRight className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditDivision(l2)}
                                        className="rounded p-0.5 text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer"
                                        title={`Edit ${l2.name}`}
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleTryDeleteDivision(l2)}
                                        className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                        title={`Hapus ${l2.name}`}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                  <h4 className="break-words whitespace-normal text-xs font-bold leading-snug text-slate-900">
                                    {l2.name}
                                  </h4>
                                  <p className="mt-0.5 break-words whitespace-normal text-[11px] leading-snug text-slate-600">
                                    Kepala:{' '}
                                    <strong className="font-semibold text-slate-800">
                                      {l2Head ? l2Head.name : '-'}
                                    </strong>
                                  </p>
                                  {membersInDivision(l2.id).length > 0 &&
                                    renderMemberList(l2, membersInDivision(l2.id))}
                                </div>

                                {/* Vertical connector to Level 3 row */}
                                <div className="h-4 w-px bg-slate-300" />

                                {/* LEVEL 3 UNITS under this L2 */}
                                {l3Children.length === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => openAddDivision(3, l2.id)}
                                    className="w-[248px] rounded-lg border border-dashed border-slate-300 px-3 py-3 text-[11px] font-medium text-slate-500 hover:border-[#4F8A47] hover:text-[#4F8A47] cursor-pointer"
                                  >
                                    + Tambah Tim / Unit (Level 3)
                                  </button>
                                ) : (
                                  <div className="flex items-start justify-center">
                                    {l3Children.map((l3, l3Idx) => {
                                      const totalL3 = l3Children.length;
                                      return (
                                        <div
                                          key={l3.id}
                                          className="relative flex flex-col items-center px-1.5 pt-4"
                                        >
                                          {totalL3 > 1 && (
                                            <div
                                              className={`absolute top-0 h-px bg-slate-300 ${
                                                l3Idx === 0
                                                  ? 'left-1/2 right-0'
                                                  : l3Idx === totalL3 - 1
                                                    ? 'left-0 right-1/2'
                                                    : 'left-0 right-0'
                                              }`}
                                            />
                                          )}
                                          <div className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-slate-300" />
                                          {renderUnitDropCard(l3, l3Idx, totalL3)}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer quick action for adding another L1 branch */}
        {level1Divisions.length > 0 && (
          <div className="mt-4 flex justify-center border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => openAddDivision(1, null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:border-[#163A6C] hover:bg-white hover:text-[#163A6C] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Divisi Level 1 Lainnya
            </button>
          </div>
        )}
      </section>

      {/* Hierarchical 3-Level Division Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Struktur Divisi 3 Level
            </h3>
            <p className="text-xs text-slate-500">
              Urutan unit Level 3 menentukan pengelompokan garis tebal pada tabel Jadwal Kerja.
            </p>
          </div>
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(['all', 1, 2, 3] as const).map((lv) => (
              <button
                key={String(lv)}
                type="button"
                onClick={() => setTableLevelFilter(lv)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tableLevelFilter === lv
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lv === 'all' ? 'Semua' : `Level ${lv}`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="w-20 px-4 py-3 text-center">Urutan</th>
                <th className="w-16 px-3 py-3">Level</th>
                <th className="w-20 px-3 py-3">Kode</th>
                <th className="px-4 py-3">Nama Divisi / Unit</th>
                <th className="px-4 py-3">Induk</th>
                <th className="px-4 py-3">Kepala / PIC</th>
                <th className="w-24 px-4 py-3 text-right">Anggota</th>
                <th className="w-28 px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTableDivisions.map((div) => {
                const head = employeeMap.get(div.headEmployeeId);
                const parent = div.parentId ? divisionMap.get(div.parentId) : null;
                const siblings = getSiblings(div);
                const sibIdx = siblings.findIndex((s) => s.id === div.id);
                const count =
                  div.level === 3
                    ? membersInDivision(div.id).length
                    : subtreeMemberCount(div.id);

                return (
                  <tr key={div.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-center">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={sibIdx <= 0}
                          onClick={() => onReorderDivision(div.id, 'up')}
                          aria-label="Naikkan urutan"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={sibIdx === siblings.length - 1}
                          onClick={() => onReorderDivision(div.id, 'down')}
                          aria-label="Turunkan urutan"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-700">
                      {DIVISION_LEVEL_SHORT[div.level]}
                    </td>
                    <td
                      className="px-3 py-2.5 font-mono text-xs font-bold"
                      style={{ color: div.color }}
                    >
                      {div.code}
                    </td>
                    <td className="px-4 py-2.5">
                      <div
                        style={{
                          paddingLeft:
                            tableLevelFilter === 'all' ? `${(div.level - 1) * 18}px` : '0px',
                        }}
                      >
                        <p className="font-semibold text-slate-900">
                          {tableLevelFilter === 'all' && div.level > 1 && (
                            <span className="mr-1.5 font-mono text-slate-300">└</span>
                          )}
                          {div.name}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {parent ? parent.name : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">
                      {head ? head.name : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-800">
                      {count}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {div.level < 3 && (
                          <button
                            type="button"
                            onClick={() => openAddDivision((div.level + 1) as 2 | 3, div.id)}
                            title={`Tambah Level ${div.level + 1} di bawah ${div.name}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditDivision(div)}
                          aria-label={`Edit ${div.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTryDeleteDivision(div)}
                          aria-label={`Hapus ${div.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add/Edit Division Modal (3-Level Aware) */}
      {divModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingDivision ? 'Edit Divisi' : 'Tambah Divisi / Unit Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setDivModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDivision} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Level Struktur
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => handleChangeFormLevel(lv)}
                      className={`h-8 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        formLevel === lv
                          ? 'border-[#163A6C] bg-[#163A6C] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Level {lv}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {DIVISION_LEVEL_LABELS[formLevel]}
                </p>
              </div>

              {formLevel > 1 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Induk Divisi (Level {formLevel - 1})
                  </label>
                  <select
                    value={formParentId}
                    onChange={(e) => setFormParentId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">— Pilih Induk Level {formLevel - 1} —</option>
                    {validParentOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Kode</label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    placeholder="OPS"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm uppercase focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nama Divisi / Unit
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Mis. Tim Lapangan C"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Kepala / PIC (dari Data Karyawan)
                </label>
                <select
                  value={formHeadId}
                  onChange={(e) => setFormHeadId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="">— Belum ditentukan —</option>
                  {activeEmployees
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.position})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Deskripsi Singkat
                </label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={2}
                  placeholder="Tugas dan tanggung jawab..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Warna Identitas
                </label>
                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      style={{ backgroundColor: c }}
                      aria-label={`Pilih warna ${c}`}
                      className={`h-7 w-7 rounded-lg transition-transform cursor-pointer ${
                        formColor === c ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDivModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  {editingDivision ? 'Simpan Perubahan' : 'Tambah Divisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pick Existing Members from Data Karyawan Modal */}
      {pickerDivision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pilih Anggota dari Data Karyawan
                </h3>
                <p className="text-xs text-slate-500">
                  Tujuan:{' '}
                  <strong className="font-semibold text-[#163A6C]">
                    {pickerDivision.name} ({pickerDivision.code})
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerDivisionId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Cari nama, NIK, atau jabatan karyawan..."
                autoFocus
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-[#163A6C] focus:outline-none"
              />
            </div>

            <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
              <span className="tabular-nums">{pickerSelectedIds.length} karyawan dipilih</span>
              {pickerSelectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickerSelectedIds([])}
                  className="font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Kosongkan pilihan
                </button>
              )}
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/40 p-2">
              {pickerCandidates.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Tidak ada karyawan aktif yang cocok.
                </p>
              ) : (
                pickerCandidates.map((emp) => {
                  const alreadyHere = emp.divisionId === pickerDivision.id;
                  const checked = pickerSelectedIds.includes(emp.id);
                  const currentDiv = divisionMap.get(emp.divisionId);
                  return (
                    <label
                      key={emp.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs transition-colors select-none ${
                        alreadyHere
                          ? 'cursor-default border-transparent bg-slate-100/80 text-slate-400'
                          : checked
                            ? 'cursor-pointer border-[#163A6C] bg-[#163A6C]/5 text-slate-900'
                            : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          disabled={alreadyHere}
                          checked={alreadyHere ? true : checked}
                          onChange={() => !alreadyHere && togglePickerEmployee(emp.id)}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C] disabled:opacity-50"
                        />
                        <div className="min-w-0">
                          <p className="break-words font-bold leading-snug">{emp.name}</p>
                          <p className="break-words text-[11px] leading-snug text-slate-500">
                            {emp.nik} · {emp.position}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          alreadyHere ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {alreadyHere
                          ? 'Sudah di sini'
                          : currentDiv
                            ? `Dari: ${currentDiv.code}`
                            : '-'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-400">
                Tambah karyawan baru lewat menu Data Karyawan.
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerDivisionId(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={pickerSelectedIds.length === 0}
                  onClick={handleConfirmPickMembers}
                  className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Masukkan ({pickerSelectedIds.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Member Position / Transfer Modal */}
      {memberModalOpen && editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Edit Posisi & Anggota</h3>
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm uppercase focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Divisi / Unit
                  </label>
                  <select
                    value={memberDivisionId}
                    onChange={(e) => setMemberDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">— Belum ditempatkan —</option>
                    {treeDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatDivisionOptionLabel(d)} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Pola Shift
                  </label>
                  <select
                    value={memberShiftPattern}
                    onChange={(e) =>
                      setMemberShiftPattern(e.target.value as Employee['shiftPattern'])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="Shift 1-2-3">Shift 1-2-3</option>
                    <option value="Shift 2 Tetap">Shift 2 Tetap</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Jabatan / Posisi
                </label>
                <input
                  type="text"
                  value={memberPosition}
                  onChange={(e) => setMemberPosition(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={memberAsHead}
                  onChange={(e) => setMemberAsHead(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                />
                <Star className="h-3.5 w-3.5 text-amber-500" />
                <span>Tetapkan sebagai Kepala / PIC Unit</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={memberHighlighted}
                  onChange={(e) => setMemberHighlighted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#4F8A47] focus:ring-[#4F8A47]"
                />
                <span className="inline-block h-3.5 w-4 border border-black bg-[#78B159]" />
                <span>Sorot nama warna hijau pada Jadwal Kerja</span>
              </label>

              {memberError && <p className="text-xs font-medium text-red-600">{memberError}</p>}

              <div className="flex items-center justify-between gap-2 pt-2">
                {!confirmDeleteMember ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteMember(true)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteEmployee(editingMember.id);
                      setMemberModalOpen(false);
                    }}
                    className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                  >
                    Konfirmasi Hapus
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMemberModalOpen(false)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
