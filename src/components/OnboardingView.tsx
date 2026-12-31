import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import {
  Division,
  Employee,
  EmployeeLifecyclePlan,
  LifecycleChecklistItem,
  LifecycleType,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { QuickMessageModal, QuickMessagePayload } from './QuickMessageModal';

interface OnboardingViewProps {
  companyName: string;
  divisions: Division[];
  employees: Employee[];
  plans: EmployeeLifecyclePlan[];
  onAddPlan: (plan: Omit<EmployeeLifecyclePlan, 'id' | 'createdAt'>) => void;
  onUpdatePlan: (plan: EmployeeLifecyclePlan) => void;
  onDeletePlan: (id: string) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

const DEFAULT_ONBOARDING_ITEMS: Array<{ category: string; label: string; pic: string }> = [
  { category: 'Administrasi', label: 'Tanda tangan kontrak kerja & pengumpulan berkas (KTP/KK/NPWP/Ijazah)', pic: 'HR' },
  { category: 'Atribut', label: 'Serah terima seragam kerja, ID card, dan APD / perlengkapan K3', pic: 'HR / GA' },
  { category: 'Akses Sistem', label: 'Pembuatan akun email, KelolaKerja, dan akses grup koordinasi', pic: 'Admin IT' },
  { category: 'Aset & Alat', label: 'Serah terima laptop, HP operasional, atau toolset teknisi lapangan', pic: 'Gudang / Supervisor' },
  { category: 'Orientasi', label: 'Pengenalan SOP NOC/lapangan, jalur eskalasi tiket, dan tata tertib K3', pic: 'Supervisor' },
  { category: 'Jadwal', label: 'Penempatan divisi, pola shift, dan penugasan pendamping (buddy)', pic: 'Supervisor' },
];

const DEFAULT_OFFBOARDING_ITEMS: Array<{ category: string; label: string; pic: string }> = [
  { category: 'Administrasi', label: 'Surat pengunduran diri / akhir kontrak & exit interview', pic: 'HR' },
  { category: 'Aset & Alat', label: 'Pengembalian laptop, alat ukur (OTDR/Splicer), dan kendaraan operasional', pic: 'Gudang / Supervisor' },
  { category: 'Atribut', label: 'Pengembalian ID card, seragam, dan kunci POP/kantor', pic: 'HR / GA' },
  { category: 'Akses Sistem', label: 'Nonaktifkan akun KelolaKerja, email, VPN, dan akses perangkat jaringan', pic: 'Admin IT / NOC' },
  { category: 'Serah Terima', label: 'Serah terima tiket terbuka, dokumentasi pekerjaan, dan kontak pelanggan', pic: 'Supervisor' },
  { category: 'Keuangan', label: 'Penyelesaian klaim reimbursement, kasbon, dan hak gaji terakhir', pic: 'HR / Finance' },
];

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  companyName,
  divisions,
  employees,
  plans,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  canCreate = true,
  canEdit = true,
  canDelete = true,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [tab, setTab] = useState<LifecycleType>('Onboarding');
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [formEmpId, setFormEmpId] = useState('');
  const [formDate, setFormDate] = useState(todayISO);
  const [formNote, setFormNote] = useState('');

  // Custom item input keyed by planId
  const [newItemLabel, setNewItemLabel] = useState<Record<string, string>>({});
  const [msgPayload, setMsgPayload] = useState<QuickMessagePayload | null>(null);

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const divisionMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const onboardingCount = plans.filter((p) => p.type === 'Onboarding').length;
  const offboardingCount = plans.filter((p) => p.type === 'Offboarding').length;

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans
      .filter((p) => p.type === tab)
      .filter((p) => {
        if (!q) return true;
        const emp = employeeMap.get(p.employeeId);
        return [emp?.name, emp?.nik, p.note].filter(Boolean).join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [plans, tab, searchQuery, employeeMap]);

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmpId) return;
    const template = tab === 'Onboarding' ? DEFAULT_ONBOARDING_ITEMS : DEFAULT_OFFBOARDING_ITEMS;
    const items: LifecycleChecklistItem[] = template.map((t, idx) => ({
      id: `lc-${Date.now()}-${idx}`,
      category: t.category,
      label: t.label,
      pic: t.pic,
      done: false,
    }));
    onAddPlan({
      employeeId: formEmpId,
      type: tab,
      effectiveDate: formDate,
      note: formNote.trim(),
      items,
    });
    setFormEmpId('');
    setFormNote('');
    setCreateOpen(false);
  };

  const handleToggleItem = (plan: EmployeeLifecyclePlan, itemId: string) => {
    if (!canEdit) return;
    const nextItems = plan.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            done: !item.done,
            doneDate: !item.done ? todayISO : undefined,
          }
        : item,
    );
    onUpdatePlan({
      ...plan,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddCustomItem = (plan: EmployeeLifecyclePlan) => {
    const text = (newItemLabel[plan.id] || '').trim();
    if (!text) return;
    const nextItems: LifecycleChecklistItem[] = [
      ...plan.items,
      {
        id: `lc-${Date.now()}`,
        category: 'Lainnya',
        label: text,
        pic: 'HR / Supervisor',
        done: false,
      },
    ];
    onUpdatePlan({
      ...plan,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
    setNewItemLabel((prev) => ({ ...prev, [plan.id]: '' }));
  };

  const handleRemoveItem = (plan: EmployeeLifecyclePlan, itemId: string) => {
    onUpdatePlan({
      ...plan,
      items: plan.items.filter((i) => i.id !== itemId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSendReminder = (plan: EmployeeLifecyclePlan) => {
    const emp = employeeMap.get(plan.employeeId);
    const pending = plan.items.filter((i) => !i.done);
    const body = [
      `Halo ${emp?.name || 'Rekan'},`,
      '',
      `Berikut status checklist ${plan.type} Anda di ${companyName} (target: ${formatDisplayDateID(plan.effectiveDate)}):`,
      ...pending.map((i) => `• [${i.category}] ${i.label} (PIC: ${i.pic})`),
      pending.length === 0 ? 'Semua item checklist sudah selesai. Terima kasih!' : '',
      '',
      'Mohon berkoordinasi dengan HR/Supervisor terkait item yang belum selesai.',
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    setMsgPayload({
      title: `Pengingat ${plan.type}`,
      recipientName: emp?.name,
      phone: emp?.phone,
      email: emp?.email,
      subject: `[${companyName}] Checklist ${plan.type} — ${emp?.name || ''}`,
      body,
    });
  };

  return (
    <div className="space-y-4">
      {/* Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('Onboarding')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'Onboarding'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Onboarding Masuk ({onboardingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('Offboarding')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'Offboarding'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserMinus className="h-3.5 w-3.5" />
            Offboarding Keluar ({offboardingCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karyawan..."
              className="h-9 w-48 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs focus:border-[#163A6C] focus:outline-none sm:w-56"
            />
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setFormEmpId(employees[0]?.id || '');
                setFormDate(todayISO);
                setFormNote('');
                setCreateOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Checklist {tab}
            </button>
          )}
        </div>
      </div>

      {/* Plans Grid */}
      {filteredPlans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-xs text-slate-500">
          Belum ada checklist {tab.toLowerCase()} aktif. Klik tombol &ldquo;Buat Checklist {tab}&rdquo; untuk membuat daftar tugas terstruktur dari template.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredPlans.map((plan) => {
            const emp = employeeMap.get(plan.employeeId);
            const div = emp ? divisionMap.get(emp.divisionId) : undefined;
            const doneCount = plan.items.filter((i) => i.done).length;
            const totalCount = plan.items.length;
            const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);
            const isComplete = totalCount > 0 && doneCount === totalCount;

            return (
              <div
                key={plan.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {emp?.name || 'Karyawan'}
                      </h3>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                          isComplete
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isComplete ? 'Selesai' : 'Berjalan'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {div?.name || '—'} · Target: {formatDisplayDateID(plan.effectiveDate)}
                      {plan.note ? ` · ${plan.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSendReminder(plan)}
                      title="Kirim Pengingat WA/Email"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <MessageCircle className="h-3 w-3" />
                      Ingatkan
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeletePlan(plan.id)}
                        title="Hapus Checklist"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="px-4 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span>Progres Penyelesaian</span>
                    <span className="font-mono text-[#163A6C]">
                      {doneCount}/{totalCount} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isComplete ? 'bg-emerald-500' : 'bg-[#163A6C]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Checklist items */}
                <ul className="divide-y divide-slate-100 p-4 pt-3 text-xs">
                  {plan.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 py-2"
                    >
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleItem(plan, item.id)}
                        className="flex flex-1 items-start gap-2 text-left disabled:cursor-default cursor-pointer"
                      >
                        {item.done ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                        )}
                        <div>
                          <p
                            className={`font-medium ${
                              item.done ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {item.label}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {item.category} · PIC: {item.pic}
                            {item.doneDate ? ` · Selesai ${formatDisplayDateID(item.doneDate)}` : ''}
                          </p>
                        </div>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(plan, item.id)}
                          title="Hapus baris"
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                {canEdit && (
                  <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
                    <input
                      type="text"
                      value={newItemLabel[plan.id] || ''}
                      onChange={(e) =>
                        setNewItemLabel((prev) => ({ ...prev, [plan.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomItem(plan);
                        }
                      }}
                      placeholder="Tambah tugas checklist baru..."
                      className="h-8 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddCustomItem(plan)}
                      className="h-8 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#102b50] cursor-pointer"
                    >
                      Tambah
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Plan Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <h3 className="text-sm font-bold">Buat Checklist {tab}</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Pilih Karyawan</label>
                <select
                  required
                  value={formEmpId}
                  onChange={(e) => setFormEmpId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                >
                  <option value="">-- Pilih Karyawan --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  {tab === 'Onboarding' ? 'Tanggal Mulai Kerja' : 'Tanggal Efektif Keluar'}
                </label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder={
                    tab === 'Onboarding'
                      ? 'Mis. Penempatan tim NOC Shift 1'
                      : 'Mis. Akhir masa kontrak PKWT'
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <p className="rounded-lg bg-blue-50 p-2.5 text-[11px] text-[#163A6C]">
                6 item checklist standar {tab.toLowerCase()} akan dibuat otomatis dan dapat ditambah atau disesuaikan setelah disimpan.
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#102b50] cursor-pointer"
                >
                  Buat Checklist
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
