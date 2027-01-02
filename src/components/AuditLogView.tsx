import React, { useMemo, useState } from 'react';
import { Download, History, Search, Trash2 } from 'lucide-react';
import { AuditCategory, AuditLogEntry, UserRole } from '../types';
import { downloadCSV } from '../utils/date';

interface AuditLogViewProps {
  logs: AuditLogEntry[];
  onClearLogs: () => void;
  canExport?: boolean;
  canDelete?: boolean;
}

const CATEGORIES: AuditCategory[] = [
  'Jadwal',
  'Pekerjaan',
  'Cuti',
  'Lembur & Shift',
  'Absensi',
  'Stok & Alat',
  'Karyawan',
  'Pelanggan',
  'Penjualan',
  'Tiket & SLA',
  'KPI & Kontrak',
  'PM & BAST',
  'Reimbursement',
  'Persetujuan',
  'Onboarding',
  'Dokumen',
  'Payroll',
  'Armada & BBM',
  'Infrastruktur',
  'IPAM',
  'RMA & Garansi',
  'Kas Operasional',
  'Akuntansi',
  'Vendor Upstream',
  'K3 & HSE',
  'Sistem',
];

const CATEGORY_STYLE: Record<AuditCategory, string> = {
  Jadwal: 'bg-sky-50 text-sky-800 border-sky-200',
  Pekerjaan: 'bg-blue-50 text-blue-800 border-blue-200',
  Cuti: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Lembur & Shift': 'bg-violet-50 text-violet-800 border-violet-200',
  Absensi: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Stok & Alat': 'bg-amber-50 text-amber-800 border-amber-200',
  Karyawan: 'bg-slate-100 text-slate-800 border-slate-200',
  Pelanggan: 'bg-teal-50 text-teal-800 border-teal-200',
  Penjualan: 'bg-sky-50 text-sky-900 border-sky-200',
  'Tiket & SLA': 'bg-rose-50 text-rose-700 border-rose-200',
  'KPI & Kontrak': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  'PM & BAST': 'bg-blue-50 text-blue-900 border-blue-200',
  Reimbursement: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Persetujuan: 'bg-amber-50 text-amber-800 border-amber-200',
  Onboarding: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Dokumen: 'bg-slate-100 text-slate-800 border-slate-300',
  Payroll: 'bg-rose-50 text-rose-800 border-rose-200',
  'Armada & BBM': 'bg-amber-50 text-amber-800 border-amber-200',
  Infrastruktur: 'bg-blue-50 text-blue-800 border-blue-200',
  IPAM: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  'RMA & Garansi': 'bg-rose-50 text-rose-800 border-rose-200',
  'Kas Operasional': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Akuntansi: 'bg-violet-50 text-violet-800 border-violet-200',
  'Vendor Upstream': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'K3 & HSE': 'bg-amber-50 text-amber-900 border-amber-300',
  Sistem: 'bg-slate-100 text-slate-700 border-slate-300',
};

function formatTimeID(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({
  logs,
  onClearLogs,
  canExport = true,
  canDelete = true,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AuditCategory>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (roleFilter !== 'all' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [logs, query, categoryFilter, roleFilter]);

  const handleExportCSV = () => {
    const header = ['Waktu', 'Peran', 'Pelaku', 'Kategori', 'Aksi', 'Detail'];
    const rows = filtered.map((e) => [
      formatTimeID(e.timestamp),
      e.actorRole,
      e.actorName,
      e.category,
      e.action,
      e.detail,
    ]);
    const today = new Date().toISOString().slice(0, 10);
    downloadCSV(`log-audit-netkerja-${today}.csv`, [header, ...rows]);
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aktivitas, detail, atau pelaku..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | AuditCategory)}
            aria-label="Filter kategori audit"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            aria-label="Filter peran pelaku"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Peran</option>
            <option value="Admin">Admin</option>
            <option value="Supervisor">Supervisor</option>
            <option value="Karyawan">Karyawan</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportCSV}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}

          {canDelete &&
            (confirmClear ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearLogs();
                    setConfirmClear(false);
                  }}
                  className="h-9 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Ya, Bersihkan
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={logs.length === 0}
                onClick={() => setConfirmClear(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Bersihkan
              </button>
            ))}
        </div>
      </div>

      {/* Audit Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4" />
            <h3 className="text-sm font-bold">Riwayat Aktivitas &amp; Perubahan</h3>
          </div>
          <span className="font-mono text-[11px] text-white/80 tabular-nums">
            {filtered.length} catatan (maks. 400 terbaru)
          </span>
        </div>

        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="w-40 border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Waktu
                </th>
                <th className="w-36 border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Pelaku
                </th>
                <th className="w-32 border border-slate-200 px-2.5 py-2.5 text-center font-bold">
                  Kategori
                </th>
                <th className="w-44 border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Aksi
                </th>
                <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                  Detail Perubahan
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    Belum ada catatan aktivitas yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-3 py-2 font-mono text-[11px] tabular-nums text-slate-600">
                      {formatTimeID(entry.timestamp)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2">
                      <p className="font-semibold text-slate-900">{entry.actorName}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        {entry.actorRole}
                      </p>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${CATEGORY_STYLE[entry.category]}`}
                      >
                        {entry.category}
                      </span>
                    </td>
                    <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-800">
                      {entry.action}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 break-words text-slate-600">
                      {entry.detail}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
