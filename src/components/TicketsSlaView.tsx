import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileDown,
  FileSpreadsheet,
  LifeBuoy,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomerItem,
  Division,
  Employee,
  IncidentTicket,
  PmBastRecord,
  TicketSeverity,
  TicketStatus,
} from '../types';
import { formatTicketMessage } from '../utils/messaging';
import { exportCustomerMonthlySlaPmPdf } from '../utils/pdfExport';
import { QuickMessageModal, QuickMessagePayload } from './QuickMessageModal';

interface TicketsSlaViewProps {
  companyName: string;
  tickets: IncidentTicket[];
  divisions: Division[];
  employees: Employee[];
  customersCatalog: CustomerItem[];
  pmRecords?: PmBastRecord[];
  onAddTicket: (ticket: Omit<IncidentTicket, 'id' | 'ticketNumber' | 'createdAt'>) => void;
  onUpdateTicket: (ticket: IncidentTicket) => void;
  onDeleteTicket: (id: string) => void;
  onEscalateToSchedule?: (ticket: IncidentTicket) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

const SEVERITIES: TicketSeverity[] = ['P1 - Kritis', 'P2 - Tinggi', 'P3 - Sedang', 'P4 - Rendah'];
const STATUSES: TicketStatus[] = ['Terbuka', 'Ditangani', 'Menunggu', 'Selesai'];

const DEFAULT_SLA_MINUTES: Record<TicketSeverity, number> = {
  'P1 - Kritis': 60,
  'P2 - Tinggi': 240,
  'P3 - Sedang': 480,
  'P4 - Rendah': 1440,
};

const SEVERITY_STYLE: Record<TicketSeverity, string> = {
  'P1 - Kritis': 'border-rose-300 bg-rose-50 text-rose-800',
  'P2 - Tinggi': 'border-orange-300 bg-orange-50 text-orange-800',
  'P3 - Sedang': 'border-amber-300 bg-amber-50 text-amber-800',
  'P4 - Rendah': 'border-slate-300 bg-slate-100 text-slate-700',
};

const STATUS_STYLE: Record<TicketStatus, string> = {
  Terbuka: 'border-rose-200 bg-rose-50 text-rose-700',
  Ditangani: 'border-blue-200 bg-blue-50 text-blue-800',
  Menunggu: 'border-amber-200 bg-amber-50 text-amber-800',
  Selesai: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

function getNowLocalDateTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function diffMinutes(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
  return Math.round((e - s) / 60000);
}

function formatDuration(min: number | null): string {
  if (min === null) return '—';
  if (min < 60) return `${min} mnt`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} jam` : `${h}j ${m}m`;
}

export const TicketsSlaView: React.FC<TicketsSlaViewProps> = ({
  companyName,
  tickets,
  divisions,
  employees,
  customersCatalog,
  pmRecords = [],
  onAddTicket,
  onUpdateTicket,
  onDeleteTicket,
  onEscalateToSchedule,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) => {
  const [slaReportMonth, setSlaReportMonth] = useState('all');
  const [subTab, setSubTab] = useState<'list' | 'sla'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all');
  const [msgPayload, setMsgPayload] = useState<QuickMessagePayload | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IncidentTicket | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [severity, setSeverity] = useState<TicketSeverity>('P2 - Tinggi');
  const [category, setCategory] = useState('Gangguan Link / FO');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TicketStatus>('Terbuka');
  const [reportedAt, setReportedAt] = useState(getNowLocalDateTime());
  const [respondedAt, setRespondedAt] = useState('');
  const [resolvedAt, setResolvedAt] = useState('');
  const [slaTargetMinutes, setSlaTargetMinutes] = useState(240);
  const [rootCause, setRootCause] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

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

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets
      .filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter))
      .filter((t) =>
        q
          ? t.ticketNumber.toLowerCase().includes(q) ||
            t.title.toLowerCase().includes(q) ||
            t.customerName.toLowerCase().includes(q)
          : true,
      )
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [tickets, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.status !== 'Selesai').length;
    const critical = tickets.filter(
      (t) => t.status !== 'Selesai' && t.severity === 'P1 - Kritis',
    ).length;
    const resolved = tickets.filter((t) => t.status === 'Selesai');
    const durations = resolved
      .map((t) => diffMinutes(t.reportedAt, t.resolvedAt))
      .filter((v): v is number => v !== null);
    const avgMttr =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null;
    const slaMetCount = resolved.filter((t) => {
      const d = diffMinutes(t.reportedAt, t.resolvedAt);
      return d !== null && d <= t.slaTargetMinutes;
    }).length;
    const slaPct =
      resolved.length > 0 ? Math.round((slaMetCount / resolved.length) * 100) : null;
    return { open, critical, resolvedCount: resolved.length, avgMttr, slaPct };
  }, [tickets]);

  const customerSlaRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        customer: string;
        total: number;
        open: number;
        resolved: number;
        met: number;
        totalDownMin: number;
      }
    >();
    tickets.forEach((t) => {
      const key = t.customerName.trim() || 'Umum / Tanpa Pelanggan';
      const prev = map.get(key) ?? {
        customer: key,
        total: 0,
        open: 0,
        resolved: 0,
        met: 0,
        totalDownMin: 0,
      };
      prev.total += 1;
      if (t.status === 'Selesai') {
        prev.resolved += 1;
        const d = diffMinutes(t.reportedAt, t.resolvedAt);
        if (d !== null) {
          prev.totalDownMin += d;
          if (d <= t.slaTargetMinutes) prev.met += 1;
        }
      } else {
        prev.open += 1;
      }
      map.set(key, prev);
    });
    return Array.from(map.values())
      .map((r) => ({
        ...r,
        avgMttr: r.resolved > 0 ? Math.round(r.totalDownMin / r.resolved) : null,
        slaPct: r.resolved > 0 ? Math.round((r.met / r.resolved) * 100) : null,
        // Estimate monthly uptime assuming 30 days (43,200 min)
        uptimePct: Math.max(
          0,
          Math.min(100, Math.round(((43200 - r.totalDownMin) / 43200) * 10000) / 100),
        ),
      }))
      .sort((a, b) => b.total - a.total);
  }, [tickets]);

  const openCreate = () => {
    setEditing(null);
    setCustomerName(customersCatalog[0]?.name ?? '');
    setDivisionId(divisions[0]?.id ?? '');
    setAssigneeIds([]);
    setSeverity('P2 - Tinggi');
    setCategory('Gangguan Link / FO');
    setTitle('');
    setDescription('');
    setStatus('Terbuka');
    setReportedAt(getNowLocalDateTime());
    setRespondedAt('');
    setResolvedAt('');
    setSlaTargetMinutes(DEFAULT_SLA_MINUTES['P2 - Tinggi']);
    setRootCause('');
    setResolutionNote('');
    setModalOpen(true);
  };

  const openEdit = (t: IncidentTicket) => {
    setEditing(t);
    setCustomerName(t.customerName);
    setDivisionId(t.divisionId);
    setAssigneeIds(t.assigneeIds);
    setSeverity(t.severity);
    setCategory(t.category);
    setTitle(t.title);
    setDescription(t.description);
    setStatus(t.status);
    setReportedAt(t.reportedAt);
    setRespondedAt(t.respondedAt ?? '');
    setResolvedAt(t.resolvedAt ?? '');
    setSlaTargetMinutes(t.slaTargetMinutes);
    setRootCause(t.rootCause);
    setResolutionNote(t.resolutionNote);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      customerName: customerName.trim(),
      divisionId,
      assigneeIds,
      severity,
      category: category.trim(),
      title: title.trim(),
      description: description.trim(),
      status,
      reportedAt,
      respondedAt: respondedAt || undefined,
      resolvedAt:
        status === 'Selesai' ? resolvedAt || getNowLocalDateTime() : resolvedAt || undefined,
      slaTargetMinutes: Math.max(15, Number(slaTargetMinutes) || 240),
      rootCause: rootCause.trim(),
      resolutionNote: resolutionNote.trim(),
    };
    if (editing) {
      onUpdateTicket({ ...editing, ...payload });
    } else {
      onAddTicket(payload);
    }
    setModalOpen(false);
  };

  const handleExportSlaExcel = () => {
    const data = customerSlaRecap.map((r, i) => ({
      NO: i + 1,
      PELANGGAN: r.customer,
      'TOTAL TIKET': r.total,
      TERBUKA: r.open,
      SELESAI: r.resolved,
      'RATA-RATA MTTR (MNT)': r.avgMttr ?? '-',
      'SLA TERPENUHI (%)': r.slaPct === null ? '-' : `${r.slaPct}%`,
      'EST. UPTIME (%)': `${r.uptimePct}%`,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap SLA');
    XLSX.writeFile(wb, 'rekap-sla-pelanggan.xlsx');
  };

  const toggleAssignee = (empId: string) => {
    setAssigneeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Tiket Aktif / Terbuka</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-[#163A6C]">{stats.open}</p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            stats.critical > 0 ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-[11px] font-medium text-rose-700">Prioritas P1 Kritis</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-rose-800">
            {stats.critical}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Rata-rata MTTR</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-slate-900">
            {formatDuration(stats.avgMttr)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Pencapaian SLA</p>
          <p className="mt-0.5 font-mono text-2xl font-extrabold text-emerald-700">
            {stats.slaPct === null ? '—' : `${stats.slaPct}%`}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'list', label: `Daftar Tiket (${tickets.length})` },
                { id: 'sla', label: 'Rekap SLA Pelanggan' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  subTab === t.id
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'list' && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari tiket / pelanggan..."
                  className="h-9 w-48 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | TicketStatus)}
                aria-label="Filter status tiket"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="all">Semua Status</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'sla' && canExport && (
            <button
              type="button"
              onClick={handleExportSlaExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export SLA Excel
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Tiket Baru
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {subTab === 'list' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Tiket &amp; Judul</th>
                  <th className="px-3 py-3">Pelanggan</th>
                  <th className="px-3 py-3">Prioritas</th>
                  <th className="px-3 py-3">Durasi / SLA</th>
                  <th className="px-3 py-3">Penanganan</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <LifeBuoy className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      Belum ada tiket gangguan. Klik "Buat Tiket Baru" untuk mencatat insiden.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((t) => {
                    const dur =
                      t.status === 'Selesai'
                        ? diffMinutes(t.reportedAt, t.resolvedAt)
                        : diffMinutes(t.reportedAt, getNowLocalDateTime());
                    const isBreach = dur !== null && dur > t.slaTargetMinutes;
                    const teamNames = t.assigneeIds
                      .map((id) => empMap.get(id)?.name)
                      .filter(Boolean)
                      .join(', ');

                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-mono text-[10px] font-bold text-[#163A6C]">
                            {t.ticketNumber} · {t.category || 'Insiden'}
                          </p>
                          <p className="font-bold text-slate-900">{t.title}</p>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {t.customerName || '-'}
                          <span className="block text-[10px] text-slate-400">
                            {divMap.get(t.divisionId)?.name ?? ''}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`badge-transition inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${SEVERITY_STYLE[t.severity]} ${
                              t.status !== 'Selesai' && t.severity === 'P1 - Kritis'
                                ? 'badge-pulse-critical'
                                : t.status !== 'Selesai' && t.severity === 'P2 - Tinggi'
                                  ? 'badge-pulse-high'
                                  : ''
                            }`}
                          >
                            {t.status !== 'Selesai' && t.severity === 'P1 - Kritis' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" aria-hidden="true" />
                            )}
                            {t.status !== 'Selesai' && t.severity === 'P2 - Tinggi' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-orange-500" aria-hidden="true" />
                            )}
                            {t.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span
                              className={`font-bold ${isBreach ? 'text-rose-600' : 'text-emerald-700'}`}
                            >
                              {formatDuration(dur)}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400">
                            Target: {formatDuration(t.slaTargetMinutes)}
                            {t.status === 'Selesai' ? (isBreach ? ' · LEWAT' : ' · TERPENUHI') : ''}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {teamNames || <span className="text-slate-400">Belum ditugaskan</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[t.status]} ${
                              t.status === 'Terbuka' ? 'badge-pulse-critical' : t.status === 'Menunggu' ? 'badge-pulse-pending' : ''
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && t.status === 'Terbuka' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTicket({
                                    ...t,
                                    status: 'Ditangani',
                                    respondedAt: t.respondedAt || getNowLocalDateTime(),
                                  })
                                }
                                title="Mulai tangani"
                                className="inline-flex h-7 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 text-[10px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                              >
                                <Play className="h-3 w-3" />
                                Tangani
                              </button>
                            )}
                            {canEdit && t.status !== 'Selesai' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTicket({
                                    ...t,
                                    status: 'Selesai',
                                    respondedAt: t.respondedAt || getNowLocalDateTime(),
                                    resolvedAt: getNowLocalDateTime(),
                                  })
                                }
                                title="Tandai selesai"
                                className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2 text-[10px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Selesai
                              </button>
                            )}
                            {onEscalateToSchedule && t.status !== 'Selesai' && (
                              <button
                                type="button"
                                onClick={() => onEscalateToSchedule(t)}
                                title="Ajukan penjadwalan pekerjaan ke leader divisi dari tiket ini"
                                className="inline-flex h-7 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 text-[10px] font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                              >
                                <CalendarPlus className="h-3 w-3" />
                                Jadwalkan
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const msg = formatTicketMessage(companyName, t, 'teknisi');
                                const firstEmp = empMap.get(t.assigneeIds[0] ?? '');
                                setMsgPayload({
                                  title: `Kirim Update Tiket ${t.ticketNumber}`,
                                  recipientName: firstEmp?.name || t.customerName,
                                  phone: firstEmp?.phone,
                                  email: firstEmp?.email,
                                  ...msg,
                                });
                              }}
                              title="Kirim template WhatsApp / Email"
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(t)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteTicket(t.id)}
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
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Rekap SLA &amp; MTTR per Pelanggan</h3>
              <p className="text-[11px] text-slate-500">
                Estimasi uptime dihitung berdasarkan basis 30 hari (43.200 menit). Ekspor PDF SLA &amp; PM siap kirim per pelanggan.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-600">Periode PDF:</label>
              <input
                type="month"
                value={slaReportMonth === 'all' ? '' : slaReportMonth}
                onChange={(e) => setSlaReportMonth(e.target.value || 'all')}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none"
              />
              {slaReportMonth !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSlaReportMonth('all')}
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Semua
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-3 py-3 text-right">Total Tiket</th>
                  <th className="px-3 py-3 text-right">Terbuka</th>
                  <th className="px-3 py-3 text-right">Selesai</th>
                  <th className="px-3 py-3 text-right">Rata-rata MTTR</th>
                  <th className="px-3 py-3 text-right">SLA Terpenuhi</th>
                  <th className="px-3 py-3 text-right">Est. Uptime</th>
                  {canExport && <th className="px-4 py-3 text-right">Laporan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerSlaRecap.length === 0 ? (
                  <tr>
                    <td colSpan={canExport ? 8 : 7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data tiket untuk diringkas.
                    </td>
                  </tr>
                ) : (
                  customerSlaRecap.map((r) => (
                    <tr key={r.customer} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-bold text-slate-900">{r.customer}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{r.total}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-rose-600">{r.open}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                        {r.resolved}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {formatDuration(r.avgMttr)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#163A6C]">
                        {r.slaPct === null ? '—' : `${r.slaPct}%`}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                        {r.uptimePct}%
                      </td>
                      {canExport && (
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              exportCustomerMonthlySlaPmPdf({
                                companyName,
                                customerName: r.customer,
                                monthKey: slaReportMonth,
                                tickets,
                                pmRecords,
                              })
                            }
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#163A6C]/30 bg-[#163A6C]/5 px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white cursor-pointer"
                          >
                            <FileDown className="h-3 w-3" />
                            PDF SLA &amp; PM
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ticket Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editing ? `Edit Tiket ${editing.ticketNumber}` : 'Buat Tiket Gangguan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Judul Gangguan</span>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Link backbone site A down / LOS"
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Pelanggan</span>
                  <input
                    list="ticket-customer-options"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Pilih / ketik pelanggan"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="ticket-customer-options">
                    {customersCatalog.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Divisi</span>
                  <select
                    value={divisionId}
                    onChange={(e) => setDivisionId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">— Pilih Divisi —</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Prioritas</span>
                  <select
                    value={severity}
                    onChange={(e) => {
                      const next = e.target.value as TicketSeverity;
                      setSeverity(next);
                      setSlaTargetMinutes(DEFAULT_SLA_MINUTES[next]);
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 cursor-pointer"
                  >
                    {SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Target SLA (menit)
                  </span>
                  <input
                    type="number"
                    min={15}
                    value={slaTargetMinutes}
                    onChange={(e) => setSlaTargetMinutes(Number(e.target.value) || 240)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TicketStatus)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 cursor-pointer"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Waktu Lapor</span>
                  <input
                    type="datetime-local"
                    value={reportedAt}
                    onChange={(e) => setReportedAt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Waktu Selesai</span>
                  <input
                    type="datetime-local"
                    value={resolvedAt}
                    onChange={(e) => setResolvedAt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                  />
                </label>
              </div>

              <div>
                <span className="mb-1 block font-semibold text-slate-700">
                  Tim / Teknisi Penanganan
                </span>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {employees
                    .filter((e) => e.status === 'Aktif')
                    .map((emp) => {
                      const active = assigneeIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => toggleAssignee(emp.id)}
                          className={`rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                            active
                              ? 'border-[#163A6C] bg-[#163A6C] text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {emp.name}
                        </button>
                      );
                    })}
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">
                  Deskripsi / Gejala Gangguan
                </span>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Akar Masalah (Root Cause)
                  </span>
                  <input
                    type="text"
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    placeholder="Contoh: Kabel FO putus / Power mati"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Catatan Penyelesaian
                  </span>
                  <input
                    type="text"
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Contoh: Splicing ulang & test ping normal"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  {editing ? 'Simpan Perubahan' : 'Buat Tiket'}
                </button>
              </div>
            </form>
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
