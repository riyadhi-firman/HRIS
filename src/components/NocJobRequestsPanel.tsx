import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  LifeBuoy,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  CustomerItem,
  Division,
  Employee,
  IncidentTicket,
  NocJobRequest,
  NocJobRequestStatus,
  ToolMaterialItem,
  WorkTask,
  WorkTaskPriority,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';
import { getGoogleMapsLabel, resolveGoogleMapsUrl } from '../utils/maps';
import {
  NOC_PREFERRED_WINDOWS,
  NOC_REQUEST_STATUS_STYLE,
  NOC_REQUEST_STATUSES,
} from '../utils/nocRequest';

export interface NocRequestFormPayload {
  title: string;
  category: string;
  description: string;
  customerName: string;
  customerPic: string;
  customerAddress: string;
  customerMapsUrl?: string;
  customerService: string;
  targetDivisionId: string;
  sourceTicketId?: string;
  sourceTicketNumber?: string;
  requestedDate: string;
  preferredWindow?: string;
  priority: WorkTaskPriority;
  toolsHint?: string;
  notes: string;
}

export interface ScheduleNocRequestPayload {
  date: string;
  divisionId: string;
  assigneeIds: string[];
  priority: WorkTaskPriority;
  toolsMaterials: string;
  notes: string;
}

interface NocJobRequestsPanelProps {
  requests: NocJobRequest[];
  allDivisions: Division[];
  leaderScopeDivisionIds?: Set<string> | null;
  employees: Employee[];
  workTasks: WorkTask[];
  customersCatalog: CustomerItem[];
  incidentTickets: IncidentTicket[];
  toolsCatalog: ToolMaterialItem[];
  todayISO: string;
  getEmployeeConflicts: (
    empId: string,
    dateISO: string,
    excludeTaskId?: string,
  ) => string[];
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onAddRequest: (payload: NocRequestFormPayload) => void;
  onUpdateRequest: (req: NocJobRequest) => void;
  onDeleteRequest: (id: string) => void;
  onScheduleRequest: (requestId: string, payload: ScheduleNocRequestPayload) => void;
  onRejectRequest: (requestId: string, reason: string) => void;
  onOpenTaskInTable?: (task: WorkTask) => void;
  prefillTicket?: IncidentTicket | null;
  onClearPrefillTicket?: () => void;
}

const PRIORITIES: WorkTaskPriority[] = ['Rendah', 'Sedang', 'Tinggi', 'Mendesak'];

const PRIORITY_STYLE: Record<WorkTaskPriority, string> = {
  Rendah: 'text-slate-700 bg-slate-100 border-slate-300',
  Sedang: 'text-blue-800 bg-blue-50 border-blue-300',
  Tinggi: 'text-amber-900 bg-amber-50 border-amber-300',
  Mendesak: 'text-red-800 bg-red-50 border-red-300',
};

function ticketSeverityToPriority(severity: IncidentTicket['severity']): WorkTaskPriority {
  if (severity === 'P1 - Kritis') return 'Mendesak';
  if (severity === 'P2 - Tinggi') return 'Tinggi';
  if (severity === 'P3 - Sedang') return 'Sedang';
  return 'Rendah';
}

export const NocJobRequestsPanel: React.FC<NocJobRequestsPanelProps> = ({
  requests,
  allDivisions,
  leaderScopeDivisionIds = null,
  employees,
  workTasks,
  customersCatalog,
  incidentTickets,
  toolsCatalog,
  todayISO,
  getEmployeeConflicts,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  onAddRequest,
  onUpdateRequest,
  onDeleteRequest,
  onScheduleRequest,
  onRejectRequest,
  onOpenTaskInTable,
  prefillTicket,
  onClearPrefillTicket,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | NocJobRequestStatus>('all');
  const [filterDivisionId, setFilterDivisionId] = useState('all');
  const [filterPriority, setFilterPriority] = useState<'all' | WorkTaskPriority>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create / Edit NOC Request Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingReq, setEditingReq] = useState<NocJobRequest | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formTargetDivId, setFormTargetDivId] = useState('');
  const [formRequestedDate, setFormRequestedDate] = useState(todayISO);
  const [formPreferredWindow, setFormPreferredWindow] = useState('Fleksibel');
  const [formPriority, setFormPriority] = useState<WorkTaskPriority>('Sedang');
  const [formTicketId, setFormTicketId] = useState('');
  const [formCustomerName, setFormCustomerName] = useState('');
  const [formCustomerPic, setFormCustomerPic] = useState('');
  const [formCustomerAddress, setFormCustomerAddress] = useState('');
  const [formCustomerMapsUrl, setFormCustomerMapsUrl] = useState('');
  const [formCustomerService, setFormCustomerService] = useState('');
  const [formToolsHint, setFormToolsHint] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Leader Divisi Scheduling Modal
  const [schedulingReq, setSchedulingReq] = useState<NocJobRequest | null>(null);
  const [schedDate, setSchedDate] = useState(todayISO);
  const [schedDivisionId, setSchedDivisionId] = useState('');
  const [schedAssigneeIds, setSchedAssigneeIds] = useState<string[]>([]);
  const [schedPriority, setSchedPriority] = useState<WorkTaskPriority>('Sedang');
  const [schedTools, setSchedTools] = useState('');
  const [schedNotes, setSchedNotes] = useState('');
  const [schedTeamSearch, setSchedTeamSearch] = useState('');
  const [schedShowAllDivisions, setSchedShowAllDivisions] = useState(false);
  const [schedError, setSchedError] = useState('');

  // Reject Modal
  const [rejectingReq, setRejectingReq] = useState<NocJobRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const orderedDivisions = useMemo(
    () => getTreeOrderedDivisions(allDivisions),
    [allDivisions],
  );

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    allDivisions.forEach((d) => map.set(d.id, d));
    return map;
  }, [allDivisions]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const workTaskMap = useMemo(() => {
    const map = new Map<string, WorkTask>();
    workTasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [workTasks]);

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.status === 'Aktif')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const openTickets = useMemo(
    () =>
      incidentTickets
        .filter((t) => t.status !== 'Selesai')
        .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)),
    [incidentTickets],
  );

  const canScheduleRequest = (req: NocJobRequest): boolean => {
    if (!canEdit) return false;
    if (!leaderScopeDivisionIds) return true; // Admin
    if (!req.targetDivisionId) return true;
    return leaderScopeDivisionIds.has(req.targetDivisionId);
  };

  const getDivisionLeaderName = (divId: string): string => {
    const div = divisionMap.get(divId);
    if (!div) return '';
    if (div.headEmployeeId) {
      return employeeMap.get(div.headEmployeeId)?.name ?? '';
    }
    if (div.parentId) {
      const parent = divisionMap.get(div.parentId);
      if (parent?.headEmployeeId) {
        return employeeMap.get(parent.headEmployeeId)?.name ?? '';
      }
    }
    return '';
  };

  const openCreateModal = (ticket?: IncidentTicket | null) => {
    setEditingReq(null);
    if (ticket) {
      const cust = customersCatalog.find(
        (c) => c.name.trim().toLowerCase() === ticket.customerName.trim().toLowerCase(),
      );
      setFormTitle(ticket.title);
      setFormCategory(ticket.category || 'Gangguan / Maintenance');
      setFormDescription(ticket.description || '');
      setFormTargetDivId(ticket.divisionId || '');
      setFormRequestedDate(ticket.reportedAt?.slice(0, 10) || todayISO);
      setFormPreferredWindow(
        ticket.severity === 'P1 - Kritis' || ticket.severity === 'P2 - Tinggi'
          ? 'Segera / Urgent'
          : 'Fleksibel',
      );
      setFormPriority(ticketSeverityToPriority(ticket.severity));
      setFormTicketId(ticket.id);
      setFormCustomerName(ticket.customerName || cust?.name || '');
      setFormCustomerPic(cust?.pic || '');
      setFormCustomerAddress(cust?.address || '');
      setFormCustomerMapsUrl(cust?.mapsUrl || '');
      setFormCustomerService(cust?.service || '');
      setFormToolsHint('');
      setFormNotes(
        ticket.rootCause
          ? `Tindak lanjut tiket ${ticket.ticketNumber}. Indikasi awal: ${ticket.rootCause}`
          : `Eskalasi dari tiket ${ticket.ticketNumber}.`,
      );
    } else {
      setFormTitle('');
      setFormCategory('');
      setFormDescription('');
      setFormTargetDivId('');
      setFormRequestedDate(todayISO);
      setFormPreferredWindow('Fleksibel');
      setFormPriority('Sedang');
      setFormTicketId('');
      setFormCustomerName('');
      setFormCustomerPic('');
      setFormCustomerAddress('');
      setFormCustomerMapsUrl('');
      setFormCustomerService('');
      setFormToolsHint('');
      setFormNotes('');
    }
    setFormError('');
    setFormOpen(true);
  };

  // Auto-open form when escalated from Tickets & SLA
  useEffect(() => {
    if (!prefillTicket) return;
    openCreateModal(prefillTicket);
    onClearPrefillTicket?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillTicket]);

  const openEditModal = (req: NocJobRequest) => {
    setEditingReq(req);
    setFormTitle(req.title);
    setFormCategory(req.category);
    setFormDescription(req.description);
    setFormTargetDivId(req.targetDivisionId);
    setFormRequestedDate(req.requestedDate);
    setFormPreferredWindow(req.preferredWindow || 'Fleksibel');
    setFormPriority(req.priority);
    setFormTicketId(req.sourceTicketId || '');
    setFormCustomerName(req.customerName);
    setFormCustomerPic(req.customerPic);
    setFormCustomerAddress(req.customerAddress);
    setFormCustomerMapsUrl(req.customerMapsUrl || '');
    setFormCustomerService(req.customerService);
    setFormToolsHint(req.toolsHint || '');
    setFormNotes(req.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSelectTicket = (ticketId: string) => {
    setFormTicketId(ticketId);
    if (!ticketId) return;
    const ticket = incidentTickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    const cust = customersCatalog.find(
      (c) => c.name.trim().toLowerCase() === ticket.customerName.trim().toLowerCase(),
    );
    if (!formTitle.trim()) setFormTitle(ticket.title);
    if (!formCategory.trim()) setFormCategory(ticket.category || 'Gangguan / Maintenance');
    if (!formDescription.trim()) setFormDescription(ticket.description || '');
    if (!formTargetDivId && ticket.divisionId) setFormTargetDivId(ticket.divisionId);
    setFormPriority(ticketSeverityToPriority(ticket.severity));
    if (ticket.customerName) {
      setFormCustomerName(ticket.customerName);
      if (cust) {
        if (!formCustomerPic) setFormCustomerPic(cust.pic || '');
        if (!formCustomerAddress) setFormCustomerAddress(cust.address || '');
        if (!formCustomerMapsUrl) setFormCustomerMapsUrl(cust.mapsUrl || '');
        if (!formCustomerService) setFormCustomerService(cust.service || '');
      }
    }
  };

  const handleSelectCustomerName = (name: string) => {
    setFormCustomerName(name);
    const match = customersCatalog.find(
      (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    if (match) {
      setFormCustomerPic(match.pic || '');
      setFormCustomerAddress(match.address || '');
      setFormCustomerMapsUrl(match.mapsUrl || '');
      setFormCustomerService(match.service || '');
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Judul pekerjaan wajib diisi.');
      return;
    }
    if (!formTargetDivId) {
      setFormError('Divisi tujuan wajib dipilih.');
      return;
    }
    if (!formRequestedDate) {
      setFormError('Tanggal target usulan wajib diisi.');
      return;
    }
    const ticket = formTicketId
      ? incidentTickets.find((t) => t.id === formTicketId)
      : undefined;

    const payload: NocRequestFormPayload = {
      title: formTitle.trim(),
      category: formCategory.trim() || 'Pengajuan NOC',
      description: formDescription.trim(),
      customerName: formCustomerName.trim(),
      customerPic: formCustomerPic.trim(),
      customerAddress: formCustomerAddress.trim(),
      customerMapsUrl: formCustomerMapsUrl.trim() || undefined,
      customerService: formCustomerService.trim(),
      targetDivisionId: formTargetDivId,
      sourceTicketId: ticket?.id,
      sourceTicketNumber: ticket?.ticketNumber,
      requestedDate: formRequestedDate,
      preferredWindow: formPreferredWindow || undefined,
      priority: formPriority,
      toolsHint: formToolsHint.trim() || undefined,
      notes: formNotes.trim(),
    };

    if (editingReq) {
      onUpdateRequest({
        ...editingReq,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddRequest(payload);
    }
    setFormOpen(false);
  };

  const openScheduleModal = (req: NocJobRequest) => {
    const linkedTask = req.scheduledTaskId ? workTaskMap.get(req.scheduledTaskId) : undefined;
    setSchedulingReq(req);
    setSchedDate(linkedTask?.date || req.scheduledDate || req.requestedDate || todayISO);
    setSchedDivisionId(linkedTask?.divisionId || req.targetDivisionId || '');
    setSchedAssigneeIds(
      linkedTask?.assigneeIds
        ? [...linkedTask.assigneeIds]
        : req.scheduledAssigneeIds
          ? [...req.scheduledAssigneeIds]
          : [],
    );
    setSchedPriority(linkedTask?.priority || req.priority);
    setSchedTools(linkedTask?.toolsMaterials || req.toolsHint || '');
    setSchedNotes(linkedTask?.notes || req.notes || '');
    setSchedTeamSearch('');
    setSchedShowAllDivisions(false);
    setSchedError('');
  };

  const schedTargetSubtree = useMemo(() => {
    if (!schedDivisionId) return null;
    return getDivisionSubtreeIds(allDivisions, schedDivisionId);
  }, [allDivisions, schedDivisionId]);

  const schedCandidates = useMemo(() => {
    const q = schedTeamSearch.trim().toLowerCase();
    const list = activeEmployees.filter((emp) => {
      if (!schedShowAllDivisions && schedTargetSubtree) {
        if (!schedTargetSubtree.has(emp.divisionId)) return false;
      }
      if (!q) return true;
      const divName = divisionMap.get(emp.divisionId)?.name.toLowerCase() ?? '';
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.nik.toLowerCase().includes(q) ||
        emp.position.toLowerCase().includes(q) ||
        divName.includes(q)
      );
    });
    return list.sort((a, b) => {
      const aInDiv = schedTargetSubtree?.has(a.divisionId) ? 0 : 1;
      const bInDiv = schedTargetSubtree?.has(b.divisionId) ? 0 : 1;
      if (aInDiv !== bInDiv) return aInDiv - bInDiv;
      return a.name.localeCompare(b.name);
    });
  }, [activeEmployees, schedShowAllDivisions, schedTargetSubtree, schedTeamSearch, divisionMap]);

  const schedSelectableDivisions = useMemo(() => {
    if (!schedulingReq) return orderedDivisions;
    if (!leaderScopeDivisionIds) return orderedDivisions;
    const targetSub = getDivisionSubtreeIds(allDivisions, schedulingReq.targetDivisionId);
    return orderedDivisions.filter(
      (d) => leaderScopeDivisionIds.has(d.id) || targetSub.has(d.id),
    );
  }, [schedulingReq, orderedDivisions, leaderScopeDivisionIds, allDivisions]);

  const toggleSchedAssignee = (empId: string) => {
    setSchedAssigneeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const handleConfirmSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingReq) return;
    if (!schedDate) {
      setSchedError('Tanggal pelaksanaan wajib diisi.');
      return;
    }
    if (schedAssigneeIds.length === 0) {
      setSchedError('Pilih minimal 1 anggota tim untuk dijadwalkan.');
      return;
    }
    onScheduleRequest(schedulingReq.id, {
      date: schedDate,
      divisionId: schedDivisionId || schedulingReq.targetDivisionId,
      assigneeIds: schedAssigneeIds,
      priority: schedPriority,
      toolsMaterials: schedTools.trim(),
      notes: schedNotes.trim(),
    });
    setSchedulingReq(null);
  };

  const openRejectModal = (req: NocJobRequest) => {
    setRejectingReq(req);
    setRejectReason(req.rejectionReason || '');
    setRejectError('');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingReq) return;
    if (!rejectReason.trim()) {
      setRejectError('Alasan penolakan wajib diisi agar tim NOC mengetahui tindak lanjutnya.');
      return;
    }
    onRejectRequest(rejectingReq.id, rejectReason.trim());
    setRejectingReq(null);
  };

  const stats = useMemo(() => {
    return {
      total: requests.length,
      waiting: requests.filter((r) => r.status === 'Menunggu Jadwal').length,
      scheduled: requests.filter((r) => r.status === 'Dijadwalkan').length,
      done: requests.filter((r) => r.status === 'Selesai').length,
      rejected: requests.filter((r) => r.status === 'Ditolak').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const divSubtree =
      filterDivisionId === 'all'
        ? null
        : getDivisionSubtreeIds(allDivisions, filterDivisionId);

    const priorityRank: Record<WorkTaskPriority, number> = {
      Mendesak: 0,
      Tinggi: 1,
      Sedang: 2,
      Rendah: 3,
    };
    const statusRank: Record<NocJobRequestStatus, number> = {
      'Menunggu Jadwal': 0,
      Dijadwalkan: 1,
      Selesai: 2,
      Ditolak: 3,
    };

    return requests
      .filter((r) => {
        if (filterStatus !== 'all' && r.status !== filterStatus) return false;
        if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
        if (divSubtree && !divSubtree.has(r.targetDivisionId)) return false;
        if (q) {
          const divName = divisionMap.get(r.targetDivisionId)?.name.toLowerCase() ?? '';
          const match =
            r.requestNumber.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q) ||
            r.customerName.toLowerCase().includes(q) ||
            r.customerPic.toLowerCase().includes(q) ||
            r.requestedByName.toLowerCase().includes(q) ||
            (r.sourceTicketNumber ?? '').toLowerCase().includes(q) ||
            r.notes.toLowerCase().includes(q) ||
            divName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sCmp = statusRank[a.status] - statusRank[b.status];
        if (sCmp !== 0) return sCmp;
        const pCmp = priorityRank[a.priority] - priorityRank[b.priority];
        if (pCmp !== 0) return pCmp;
        return a.requestedDate.localeCompare(b.requestedDate);
      });
  }, [
    requests,
    searchQuery,
    filterStatus,
    filterPriority,
    filterDivisionId,
    allDivisions,
    divisionMap,
  ]);

  const appendToolHint = (name: string) => {
    setFormToolsHint((prev) => {
      const existing = prev
        .split(/[\r\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (existing.some((x) => x.toLowerCase().includes(name.toLowerCase()))) return prev;
      return existing.length > 0 ? `${prev}\n${name} x1` : `${name} x1`;
    });
  };

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span>
            <strong className="font-bold text-slate-900 tabular-nums">{stats.total}</strong>{' '}
            total pengajuan
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'Menunggu Jadwal' ? 'all' : 'Menunggu Jadwal')}
            className="cursor-pointer hover:underline"
          >
            <strong className="font-bold text-amber-700 tabular-nums">{stats.waiting}</strong>{' '}
            menunggu dijadwalkan
          </button>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'Dijadwalkan' ? 'all' : 'Dijadwalkan')}
            className="cursor-pointer hover:underline"
          >
            <strong className="font-semibold text-blue-700 tabular-nums">{stats.scheduled}</strong>{' '}
            dijadwalkan
          </button>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'Selesai' ? 'all' : 'Selesai')}
            className="cursor-pointer hover:underline"
          >
            <strong className="font-semibold text-emerald-700 tabular-nums">{stats.done}</strong>{' '}
            selesai
          </button>
          {stats.rejected > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => setFilterStatus(filterStatus === 'Ditolak' ? 'all' : 'Ditolak')}
                className="cursor-pointer hover:underline"
              >
                <strong className="font-semibold text-rose-700 tabular-nums">{stats.rejected}</strong>{' '}
                ditolak
              </button>
            </>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <Radio className="h-3.5 w-3.5 text-[#163A6C]" />
          Alur: Pengajuan NOC → Leader Divisi jadwalkan tim → masuk Tabel Jadwal Pekerjaan
        </span>
      </div>

      {/* Filters & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[260px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari no. pengajuan, judul, pelanggan, tiket..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | NocJobRequestStatus)}
            aria-label="Filter status pengajuan NOC"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            {NOC_REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterDivisionId}
            onChange={(e) => setFilterDivisionId(e.target.value)}
            aria-label="Filter divisi tujuan"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi Tujuan</option>
            {orderedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as 'all' | WorkTaskPriority)}
            aria-label="Filter prioritas"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Prioritas</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => openCreateModal(null)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajukan Pekerjaan dari NOC
          </button>
        )}
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-3.5 py-3">Pengajuan &amp; Target</th>
                <th className="px-3.5 py-3">Pekerjaan</th>
                <th className="px-3.5 py-3">Pelanggan</th>
                <th className="px-3.5 py-3">Divisi Tujuan &amp; Leader</th>
                <th className="px-3 py-3 text-center">Prioritas</th>
                <th className="px-3.5 py-3 text-center">Status</th>
                <th className="px-3.5 py-3">Tim Terjadwal</th>
                <th className="px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <Radio className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">
                      {requests.length === 0
                        ? 'Belum ada pengajuan pekerjaan dari NOC'
                        : 'Tidak ada pengajuan yang cocok dengan filter'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Klik <strong>Ajukan Pekerjaan dari NOC</strong> atau eskalasi langsung dari menu <strong>Tiket &amp; SLA</strong> agar leader divisi dapat menjadwalkannya ke tim.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const targetDiv = divisionMap.get(req.targetDivisionId);
                  const leaderName = getDivisionLeaderName(req.targetDivisionId);
                  const linkedTask = req.scheduledTaskId
                    ? workTaskMap.get(req.scheduledTaskId)
                    : undefined;
                  const assigneeIds = linkedTask?.assigneeIds ?? req.scheduledAssigneeIds ?? [];
                  const assigneeNames = assigneeIds
                    .map((id) => employeeMap.get(id)?.name)
                    .filter((n): n is string => Boolean(n));
                  const mapsUrl = resolveGoogleMapsUrl(req.customerMapsUrl);
                  const statusMeta = NOC_REQUEST_STATUS_STYLE[req.status];
                  const allowedToSchedule = canScheduleRequest(req);
                  const isUrgentWaiting =
                    req.status === 'Menunggu Jadwal' &&
                    (req.priority === 'Mendesak' || req.preferredWindow === 'Segera / Urgent');

                  return (
                    <tr
                      key={req.id}
                      className={`align-top transition-colors hover:bg-slate-50/80 ${
                        isUrgentWaiting ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      <td className="px-3.5 py-3">
                        <p className="font-mono text-[11px] font-bold text-[#163A6C]">
                          {req.requestNumber}
                        </p>
                        <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-slate-700 tabular-nums">
                          <Calendar className="h-3 w-3 shrink-0 text-slate-400" />
                          {formatDisplayDateID(req.requestedDate)}
                        </p>
                        {req.preferredWindow && (
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                            <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                            {req.preferredWindow}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-slate-500">
                          Oleh: <span className="font-semibold text-slate-700">{req.requestedByName}</span>
                        </p>
                        {req.sourceTicketNumber && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                            <LifeBuoy className="h-2.5 w-2.5" />
                            {req.sourceTicketNumber}
                          </span>
                        )}
                      </td>

                      <td className="max-w-[260px] px-3.5 py-3">
                        {req.category && (
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#163A6C]">
                            {req.category}
                          </p>
                        )}
                        <p className="mt-0.5 break-words font-bold leading-snug text-slate-900">
                          {req.title}
                        </p>
                        {req.description && (
                          <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-slate-600">
                            {req.description}
                          </p>
                        )}
                        {req.toolsHint && (
                          <p className="mt-1 break-words text-[10px] text-slate-500">
                            <span className="font-semibold text-slate-700">Saran alat/mat:</span>{' '}
                            {req.toolsHint.replace(/\r?\n/g, ', ')}
                          </p>
                        )}
                        {req.notes && (
                          <p className="mt-1 break-words rounded bg-slate-50 px-2 py-1 text-[10px] text-slate-600">
                            {req.notes}
                          </p>
                        )}
                        {req.status === 'Ditolak' && req.rejectionReason && (
                          <p className="mt-1.5 break-words rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-800">
                            Alasan ditolak: {req.rejectionReason}
                          </p>
                        )}
                      </td>

                      <td className="max-w-[210px] px-3.5 py-3 text-[11px] leading-snug text-slate-700">
                        {req.customerName || req.customerPic || req.customerAddress ? (
                          <div className="space-y-0.5">
                            {req.customerName && (
                              <p className="font-bold text-slate-900">{req.customerName}</p>
                            )}
                            {req.customerPic && (
                              <p>
                                <span className="text-slate-500">PIC:</span> {req.customerPic}
                              </p>
                            )}
                            {req.customerAddress && (
                              <p className="break-words text-slate-600">{req.customerAddress}</p>
                            )}
                            {req.customerService && (
                              <p className="text-slate-500">{req.customerService}</p>
                            )}
                            {mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-blue-100"
                              >
                                <MapPin className="h-3 w-3 shrink-0" />
                                {getGoogleMapsLabel(req.customerMapsUrl)}
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Internal / Non-pelanggan</span>
                        )}
                      </td>

                      <td className="px-3.5 py-3">
                        {targetDiv ? (
                          <div className="space-y-0.5">
                            <span
                              className="inline-flex items-center gap-1 font-mono text-[10px] font-bold"
                              style={{ color: targetDiv.color }}
                            >
                              <Building2 className="h-3 w-3 shrink-0" />
                              {targetDiv.code}
                            </span>
                            <p className="text-[11px] font-semibold text-slate-800">
                              {targetDiv.name}
                            </p>
                            {leaderName && (
                              <p className="text-[10px] text-slate-500">
                                Leader: <span className="font-medium text-slate-700">{leaderName}</span>
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${PRIORITY_STYLE[req.priority]} ${
                            req.status === 'Menunggu Jadwal' || req.status === 'Dijadwalkan'
                              ? req.priority === 'Mendesak'
                                ? 'badge-pulse-critical'
                                : req.priority === 'Tinggi'
                                  ? 'badge-pulse-high'
                                  : ''
                              : ''
                          }`}
                        >
                          {(req.status === 'Menunggu Jadwal' || req.status === 'Dijadwalkan') &&
                            (req.priority === 'Mendesak' || req.priority === 'Tinggi') && (
                              <span
                                className={`h-1.5 w-1.5 rounded-full animate-pulse ${req.priority === 'Mendesak' ? 'bg-rose-500' : 'bg-orange-500'}`}
                                aria-hidden="true"
                              />
                            )}
                          {req.priority}
                        </span>
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <span
                          className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${statusMeta.badge} ${
                            req.status === 'Menunggu Jadwal' ? 'badge-pulse-pending' : ''
                          }`}
                        >
                          {req.status === 'Menunggu Jadwal' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                          )}
                          {statusMeta.label}
                        </span>
                        {linkedTask && req.status === 'Dijadwalkan' && (
                          <p className="mt-1 text-[10px] font-medium text-slate-500">
                            Progres: {linkedTask.status}
                          </p>
                        )}
                      </td>

                      <td className="px-3.5 py-3">
                        {assigneeNames.length > 0 ? (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="font-mono text-[10px] font-semibold text-slate-700 tabular-nums">
                              Tgl: {formatDisplayDateID(linkedTask?.date ?? req.scheduledDate ?? req.requestedDate)}
                            </p>
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {assigneeNames.map((n, i) => (
                                <span
                                  key={`${n}-${i}`}
                                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800"
                                >
                                  {n}
                                </span>
                              ))}
                            </div>
                            {req.scheduledBy && (
                              <p className="pt-0.5 text-[10px] text-slate-500">
                                Dijadwalkan: {req.scheduledBy}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] italic text-slate-400">
                            Belum ditentukan
                          </span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {req.status === 'Menunggu Jadwal' && allowedToSchedule && (
                            <button
                              type="button"
                              onClick={() => openScheduleModal(req)}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#163A6C] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
                            >
                              <CalendarCheck className="h-3.5 w-3.5" />
                              Jadwalkan
                            </button>
                          )}

                          {req.status === 'Menunggu Jadwal' && allowedToSchedule && (
                            <button
                              type="button"
                              onClick={() => openRejectModal(req)}
                              title="Tolak / kembalikan ke NOC"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          )}

                          {req.status === 'Dijadwalkan' && linkedTask && onOpenTaskInTable && (
                            <button
                              type="button"
                              onClick={() => onOpenTaskInTable(linkedTask)}
                              title="Lihat di Tabel Jadwal Pekerjaan"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Lihat
                            </button>
                          )}

                          {req.status === 'Dijadwalkan' && allowedToSchedule && (
                            <button
                              type="button"
                              onClick={() => openScheduleModal(req)}
                              title="Atur ulang jadwal atau ganti tim"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                            >
                              <Users className="h-3 w-3" />
                              Tim
                            </button>
                          )}

                          {req.status === 'Ditolak' && allowedToSchedule && (
                            <button
                              type="button"
                              onClick={() => openScheduleModal(req)}
                              title="Jadwalkan ulang"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              Jadwalkan
                            </button>
                          )}

                          {canEdit && req.status !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => openEditModal(req)}
                              title="Edit pengajuan"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canDelete && (
                            confirmDeleteId === req.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRequest(req.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="h-7 rounded-md bg-rose-600 px-2 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(req.id)}
                                title="Hapus pengajuan"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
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
      </section>

      {/* MODAL: Create / Edit Pengajuan NOC */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingReq ? 'Edit Pengajuan NOC' : 'Ajukan Pekerjaan dari NOC'}
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingReq ? `Edit ${editingReq.requestNumber}` : 'Ajukan Pekerjaan dari NOC'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pengajuan akan dikirim ke leader divisi tujuan untuk dijadwalkan ke anggota timnya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="roster-scroll flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Divisi Tujuan <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formTargetDivId}
                    onChange={(e) => setFormTargetDivId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">-- Pilih divisi pelaksana --</option>
                    {orderedDivisions.map((d) => {
                      const leader = getDivisionLeaderName(d.id);
                      return (
                        <option key={d.id} value={d.id}>
                          {formatDivisionOptionLabel(d)}{leader ? ` (Leader: ${leader})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Judul Pekerjaan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Contoh: Tarik ulang dropcore / Cek link FO putus di Site A"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Contoh: Gangguan FO, Aktivasi, PM"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Prioritas
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as WorkTaskPriority)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tanggal Target Usulan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={formRequestedDate}
                    onChange={(e) => setFormRequestedDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">Waktu / Sesi Usulan</label>
                  <select
                    value={formPreferredWindow}
                    onChange={(e) => setFormPreferredWindow(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {NOC_PREFERRED_WINDOWS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                {openTickets.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-slate-700">
                      Kaitkan Tiket Gangguan (Opsional)
                    </label>
                    <select
                      value={formTicketId}
                      onChange={(e) => handleSelectTicket(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      <option value="">-- Tidak terkait tiket --</option>
                      {openTickets.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.ticketNumber} · [{t.severity}] {t.title} ({t.customerName || 'Tanpa pelanggan'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Deskripsi / Indikasi Awal dari NOC
                  </label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Jelaskan hasil pengecekan awal NOC (redaman, status interface, alarm, dll.)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Data Pelanggan / Lokasi (Opsional)
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Nama Pelanggan</label>
                    <input
                      type="text"
                      list="noc-customer-catalog-list"
                      value={formCustomerName}
                      onChange={(e) => handleSelectCustomerName(e.target.value)}
                      placeholder="Pilih atau ketik nama pelanggan"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                    <datalist id="noc-customer-catalog-list">
                      {customersCatalog.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">PIC / Kontak</label>
                    <input
                      type="text"
                      value={formCustomerPic}
                      onChange={(e) => setFormCustomerPic(e.target.value)}
                      placeholder="Nama & no. HP PIC"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700">Alamat Lokasi</label>
                    <input
                      type="text"
                      value={formCustomerAddress}
                      onChange={(e) => setFormCustomerAddress(e.target.value)}
                      placeholder="Alamat lengkap site / pelanggan"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Layanan / Link</label>
                    <input
                      type="text"
                      value={formCustomerService}
                      onChange={(e) => setFormCustomerService(e.target.value)}
                      placeholder="Contoh: Dedicated 100 Mbps"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Koordinat / Google Maps</label>
                    <input
                      type="text"
                      value={formCustomerMapsUrl}
                      onChange={(e) => setFormCustomerMapsUrl(e.target.value)}
                      placeholder="Link Google Maps atau lat,lng"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Saran Tool / Material (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={formToolsHint}
                    onChange={(e) => setFormToolsHint(e.target.value)}
                    placeholder="Contoh: Splicer x1, Dropcore 100m"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  {toolsCatalog.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {toolsCatalog.slice(0, 6).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => appendToolHint(item.name)}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          + {item.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Catatan Tambahan NOC
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Catatan akses lokasi, izin gedung, downtime window, dll."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {editingReq ? 'Simpan Perubahan' : 'Kirim Pengajuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Leader Divisi Jadwalkan ke Tim Divisi */}
      {schedulingReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Jadwalkan Pekerjaan ke Tim Divisi"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Jadwalkan ke Tim Divisi · {schedulingReq.requestNumber}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pilih tanggal dan anggota tim divisi untuk membuat tugas resmi di Jadwal Pekerjaan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSchedulingReq(null)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSchedule} className="roster-scroll flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* Compact Read-Only Summary */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#163A6C]">
                      {schedulingReq.category || 'Pengajuan NOC'}
                      {schedulingReq.sourceTicketNumber ? ` · Tiket ${schedulingReq.sourceTicketNumber}` : ''}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {schedulingReq.title}
                    </p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${PRIORITY_STYLE[schedulingReq.priority]}`}
                  >
                    {schedulingReq.priority}
                  </span>
                </div>
                {schedulingReq.description && (
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-700">
                    {schedulingReq.description}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                  {schedulingReq.customerName && (
                    <span>
                      Pelanggan: <strong className="text-slate-800">{schedulingReq.customerName}</strong>
                    </span>
                  )}
                  <span>
                    Target NOC:{' '}
                    <strong className="text-slate-800">
                      {formatDisplayDateID(schedulingReq.requestedDate)}
                      {schedulingReq.preferredWindow ? ` (${schedulingReq.preferredWindow})` : ''}
                    </strong>
                  </span>
                  <span>
                    Pengaju: <strong className="text-slate-800">{schedulingReq.requestedByName}</strong>
                  </span>
                </div>
              </div>

              {schedError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {schedError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tanggal Pelaksanaan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Divisi Pelaksana
                  </label>
                  <select
                    value={schedDivisionId}
                    onChange={(e) => setSchedDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {schedSelectableDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatDivisionOptionLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Prioritas</label>
                  <select
                    value={schedPriority}
                    onChange={(e) => setSchedPriority(e.target.value as WorkTaskPriority)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Team Picker with Division Scope + Live Conflict Check */}
              <div className="space-y-2 rounded-lg border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#163A6C]" />
                    <span className="font-bold text-slate-900">
                      Pilih Tim Divisi <span className="text-rose-600">*</span>
                    </span>
                    <span className="rounded bg-[#163A6C]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#163A6C] tabular-nums">
                      {schedAssigneeIds.length} dipilih
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={schedShowAllDivisions}
                      onChange={(e) => setSchedShowAllDivisions(e.target.checked)}
                      className="rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                    />
                    Tampilkan semua divisi
                  </label>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={schedTeamSearch}
                    onChange={(e) => setSchedTeamSearch(e.target.value)}
                    placeholder="Cari nama, NIK, atau jabatan anggota tim..."
                    className="h-8 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>

                <div className="roster-scroll max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {schedCandidates.length === 0 ? (
                    <p className="px-3 py-5 text-center text-[11px] text-slate-500">
                      {schedShowAllDivisions
                        ? 'Tidak ada karyawan aktif yang cocok.'
                        : 'Belum ada karyawan aktif di divisi ini. Centang "Tampilkan semua divisi" untuk memilih personel lintas divisi.'}
                    </p>
                  ) : (
                    schedCandidates.map((emp) => {
                      const checked = schedAssigneeIds.includes(emp.id);
                      const div = divisionMap.get(emp.divisionId);
                      const conflicts = getEmployeeConflicts(
                        emp.id,
                        schedDate,
                        schedulingReq.scheduledTaskId,
                      );
                      return (
                        <label
                          key={emp.id}
                          className={`flex items-start justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                            checked ? 'bg-[#163A6C]/5' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSchedAssignee(emp.id)}
                              className="mt-0.5 rounded border-slate-300 text-[#163A6C] focus:ring-[#163A6C]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {emp.name}
                              </p>
                              <p className="truncate text-[10px] text-slate-500">
                                {emp.position}
                                {div ? ` · ${div.name}` : ''}
                              </p>
                            </div>
                          </div>
                          {conflicts.length > 0 && (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                              title={`Potensi bentrok pada ${formatDisplayDateID(schedDate)}: ${conflicts.join(', ')}`}
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {conflicts.join(', ')}
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tool / Material
                  </label>
                  <textarea
                    rows={2}
                    value={schedTools}
                    onChange={(e) => setSchedTools(e.target.value)}
                    placeholder="Kosongkan jika tidak perlu alat/material"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Catatan Leader / Instruksi Tim
                  </label>
                  <textarea
                    rows={2}
                    value={schedNotes}
                    onChange={(e) => setSchedNotes(e.target.value)}
                    placeholder="Tambahkan arahan teknis atau koordinasi lapangan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setSchedulingReq(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {schedulingReq.scheduledTaskId ? 'Simpan Jadwal Ulang' : 'Jadwalkan & Buat Pekerjaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Tolak / Kembalikan Pengajuan NOC */}
      {rejectingReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tolak Pengajuan NOC"
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-extrabold text-slate-900">
                Tolak Pengajuan · {rejectingReq.requestNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingReq(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="space-y-3 p-5 text-xs">
              <p className="text-slate-600">
                Pengajuan <strong className="text-slate-900">{rejectingReq.title}</strong> akan ditandai ditolak dan alasan akan terlihat oleh tim NOC.
              </p>
              {rejectError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                  {rejectError}
                </p>
              )}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Alasan Penolakan <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Mis. Salah divisi tujuan, data lokasi belum lengkap, atau perlu menunggu izin pelanggan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRejectingReq(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Tolak Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
