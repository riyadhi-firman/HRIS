import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  GitBranch,
  HelpCircle,
  Keyboard,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { NavPage, RolePermissionMatrix, UserRole } from '../types';
import { hasPermission } from '../utils/rbac';
import {
  GUIDE_FAQS,
  GUIDE_MODULES,
  GUIDE_WORKFLOWS,
  GuideGroup,
  ROLE_QUICK_STARTS,
} from '../data/userGuideData';

type GuideTab = 'mulai' | 'modul' | 'alur' | 'faq';

interface AppGuideModalProps {
  open: boolean;
  onClose: () => void;
  activePage: NavPage;
  role: UserRole;
  rolePermissions: RolePermissionMatrix;
  onNavigate: (page: NavPage) => void;
}

const GROUP_OPTIONS: Array<'Semua' | GuideGroup> = [
  'Semua',
  'Utama',
  'Operasional',
  'Master Data',
  'SDM & Organisasi',
];

export const AppGuideModal: React.FC<AppGuideModalProps> = ({
  open,
  onClose,
  activePage,
  role,
  rolePermissions,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('mulai');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<'Semua' | GuideGroup>('Semua');
  const [onlyMyRole, setOnlyMyRole] = useState(false);
  const [expandedModuleId, setExpandedModuleId] = useState<NavPage | null>(activePage);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [selectedQuickRole, setSelectedQuickRole] = useState<UserRole>(role);

  useEffect(() => {
    if (!open) return;
    setSelectedQuickRole(role);
    setExpandedModuleId(activePage);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose, role, activePage]);

  const currentModuleGuide = useMemo(
    () => GUIDE_MODULES.find((m) => m.id === activePage) ?? null,
    [activePage],
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredModules = useMemo(() => {
    return GUIDE_MODULES.filter((m) => {
      if (selectedGroup !== 'Semua' && m.group !== selectedGroup) return false;
      if (onlyMyRole && !m.roles.includes(role)) return false;
      if (!query) return true;
      return (
        m.title.toLowerCase().includes(query) ||
        m.summary.toLowerCase().includes(query) ||
        m.group.toLowerCase().includes(query) ||
        m.steps.some((s) => s.toLowerCase().includes(query)) ||
        m.tips.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [selectedGroup, onlyMyRole, role, query]);

  const filteredFaqs = useMemo(() => {
    if (!query) return GUIDE_FAQS;
    return GUIDE_FAQS.filter(
      (f) =>
        f.q.toLowerCase().includes(query) ||
        f.a.toLowerCase().includes(query) ||
        f.category.toLowerCase().includes(query),
    );
  }, [query]);

  const filteredWorkflows = useMemo(() => {
    if (!query) return GUIDE_WORKFLOWS;
    return GUIDE_WORKFLOWS.filter(
      (wf) =>
        wf.title.toLowerCase().includes(query) ||
        wf.subtitle.toLowerCase().includes(query) ||
        wf.steps.some(
          (st) =>
            st.label.toLowerCase().includes(query) || st.detail.toLowerCase().includes(query),
        ),
    );
  }, [query]);

  if (!open) return null;

  const canGoTo = (pageId: NavPage): boolean =>
    hasPermission(rolePermissions, role, pageId, 'view');

  const handleJump = (pageId: NavPage) => {
    if (!canGoTo(pageId)) return;
    onNavigate(pageId);
    onClose();
  };

  const quickStart =
    ROLE_QUICK_STARTS.find((q) => q.role === selectedQuickRole) ?? ROLE_QUICK_STARTS[0];

  const hasSearch = query.length > 0;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Aplikasi NetKerja"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 bg-[#163A6C] px-5 py-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold tracking-tight">
                    Panduan Aplikasi NetKerja
                  </h2>
                  <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-100">
                    Peran: {role}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-blue-100/90">
                  Petunjuk langkah demi langkah seluruh modul HRIS, Jadwal, SLA/PM, Penjualan, dan Inventory ISP
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panduan"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Search bar */}
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-200" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && activeTab === 'mulai') {
                  setActiveTab('modul');
                }
              }}
              placeholder="Cari modul, fitur, alur kerja, atau pertanyaan (contoh: FIFO, BAST, GPS, PDF)..."
              className="h-9 w-full rounded-lg border border-white/20 bg-white/10 pl-9 pr-9 text-xs text-white placeholder:text-blue-200/80 focus:border-white/50 focus:bg-white/15 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-blue-200 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'mulai', label: 'Mulai Cepat', icon: Compass },
                {
                  id: 'modul',
                  label: hasSearch ? `Panduan Modul (${filteredModules.length})` : `Panduan Modul (${GUIDE_MODULES.length})`,
                  icon: Layers,
                },
                {
                  id: 'alur',
                  label: hasSearch ? `Alur Kerja (${filteredWorkflows.length})` : 'Alur Kerja Terpadu',
                  icon: GitBranch,
                },
                {
                  id: 'faq',
                  label: hasSearch ? `FAQ (${filteredFaqs.length})` : 'FAQ & Pintasan',
                  icon: HelpCircle,
                },
              ] as Array<{ id: GuideTab; label: string; icon: React.FC<{ className?: string }> }>
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#163A6C] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {currentModuleGuide && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('modul');
                setSelectedGroup('Semua');
                setOnlyMyRole(false);
                setSearchQuery('');
                setExpandedModuleId(currentModuleGuide.id);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Panduan Halaman Ini: {currentModuleGuide.title}
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="roster-scroll flex-1 overflow-y-auto p-5">
          {activeTab === 'mulai' && (
            <div className="space-y-5">
              {/* Role selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Langkah Awal Berdasarkan Peran
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">{quickStart.tagline}</p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                  {(['Admin', 'Supervisor', 'Finance', 'Karyawan'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedQuickRole(r)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        selectedQuickRole === r
                          ? 'bg-[#163A6C] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Start Steps */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {quickStart.checklist.map((item, idx) => {
                  const allowed = canGoTo(item.pageId);
                  return (
                    <div
                      key={`${selectedQuickRole}-${item.title}`}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-[#163A6C]/30"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#163A6C] font-mono text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <h4 className="text-xs font-bold text-slate-900">{item.title}</h4>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-100">
                        {allowed ? (
                          <button
                            type="button"
                            onClick={() => handleJump(item.pageId)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C] hover:underline cursor-pointer"
                          >
                            Buka Modul
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Dibatasi untuk peran {role}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Keyboard shortcuts & tips */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#163A6C]">
                    <Keyboard className="h-4 w-4" />
                    Navigasi Cepat
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    <li className="flex items-center justify-between gap-2">
                      <span>Cari modul / karyawan / pelanggan</span>
                      <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                        Ctrl + K
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Tutup modal / panduan</span>
                      <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                        Esc
                      </kbd>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Praktik Terbaik
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-emerald-900/90">
                    <li>• Lakukan backup rutin JSON melalui menu Pengaturan &amp; Telegram.</li>
                    <li>• Gunakan tombol <strong>Export PDF / Excel</strong> di tiap modul untuk arsip bulanan.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'modul' && (
            <div className="space-y-4">
              {/* Group filters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {GROUP_OPTIONS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setSelectedGroup(grp)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                        selectedGroup === grp
                          ? 'border-[#163A6C] bg-[#163A6C] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyMyRole}
                    onChange={(e) => setOnlyMyRole(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#163A6C]"
                  />
                  Hanya sesuai peran ({role})
                </label>
              </div>

              {filteredModules.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <Search className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    Tidak ada modul yang cocok dengan pencarian Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGroup('Semua');
                      setOnlyMyRole(false);
                    }}
                    className="mt-3 rounded-lg bg-[#163A6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredModules.map((mod) => {
                    const isOpen = hasSearch || expandedModuleId === mod.id;
                    const allowed = canGoTo(mod.id);
                    const isCurrent = mod.id === activePage;
                    return (
                      <div
                        key={mod.id}
                        className={`overflow-hidden rounded-xl border transition-colors ${
                          isCurrent
                            ? 'border-[#163A6C]/40 bg-blue-50/20'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedModuleId((prev) => (prev === mod.id ? null : mod.id))
                          }
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/70 cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                                {mod.group}
                              </span>
                              <h4 className="text-xs font-extrabold text-slate-900">
                                {mod.title}
                              </h4>
                              {isCurrent && (
                                <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#163A6C]">
                                  Halaman Aktif
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                              {mod.summary}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <div className="hidden sm:flex items-center gap-1">
                              {mod.roles.map((r) => (
                                <span
                                  key={r}
                                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                        </button>

                        {isOpen && (
                          <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-3.5 text-xs">
                            <p className="leading-relaxed text-slate-700">{mod.summary}</p>
                            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                              <div className="rounded-lg border border-slate-200 bg-white p-3">
                                <p className="font-bold text-[#163A6C]">Langkah Penggunaan</p>
                                <ol className="mt-1.5 space-y-1.5 text-slate-700">
                                  {mod.steps.map((step, i) => (
                                    <li key={i} className="flex gap-2">
                                      <span className="font-mono font-bold text-[#163A6C]">
                                        {i + 1}.
                                      </span>
                                      <span>{step}</span>
                                    </li>
                                  ))}
                                </ol>
                              </div>
                              <div className="flex flex-col justify-between gap-3">
                                <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                                  <p className="font-bold text-amber-900">Tips &amp; Catatan</p>
                                  <ul className="mt-1.5 space-y-1.5 text-amber-900/90">
                                    {mod.tips.map((tip, i) => (
                                      <li key={i}>• {tip}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1 sm:hidden">
                                    {mod.roles.map((r) => (
                                      <span
                                        key={r}
                                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                                      >
                                        {r}
                                      </span>
                                    ))}
                                  </div>
                                  {allowed ? (
                                    <button
                                      type="button"
                                      onClick={() => handleJump(mod.id)}
                                      className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                                    >
                                      Buka {mod.title}
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </button>
                                  ) : (
                                    <span className="ml-auto text-[11px] text-slate-400">
                                      Akses dibatasi untuk peran {role}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'alur' && (
            <div className="space-y-4">
              {filteredWorkflows.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Tidak ada alur kerja yang cocok dengan pencarian Anda.
                </p>
              ) : (
                filteredWorkflows.map((wf) => (
                  <div
                    key={wf.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="mb-3">
                      <h3 className="text-sm font-bold text-slate-900">{wf.title}</h3>
                      <p className="text-xs text-slate-500">{wf.subtitle}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {wf.steps.map((st, idx) => {
                        const allowed = canGoTo(st.pageId);
                        return (
                          <button
                            key={`${wf.id}-${idx}`}
                            type="button"
                            disabled={!allowed}
                            onClick={() => handleJump(st.pageId)}
                            className={`flex flex-col rounded-lg border p-3 text-left transition-colors ${
                              allowed
                                ? 'border-slate-200 bg-slate-50/70 hover:border-[#163A6C]/40 hover:bg-blue-50/40 cursor-pointer'
                                : 'border-slate-100 bg-slate-50/40 opacity-70 cursor-not-allowed'
                            }`}
                          >
                            <span className="flex items-center justify-between gap-2 text-xs font-bold text-[#163A6C]">
                              <span>{st.label}</span>
                              {allowed && <ArrowRight className="h-3.5 w-3.5 shrink-0" />}
                            </span>
                            <span className="mt-1 text-[11px] leading-snug text-slate-600">
                              {st.detail}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="space-y-4">
              {/* Shortcuts card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Keyboard className="h-4 w-4 text-[#163A6C]" />
                  Pintasan Keyboard &amp; Kontrol Umum
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <span className="text-slate-600">Pencarian Cepat</span>
                    <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      Ctrl + K
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <span className="text-slate-600">Tutup Jendela</span>
                    <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      Esc
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <span className="text-slate-600">Cetak Halaman</span>
                    <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      Ctrl + P
                    </kbd>
                  </div>
                </div>
              </div>

              {/* FAQ Accordion */}
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {filteredFaqs.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">
                    Tidak ada pertanyaan yang cocok dengan pencarian Anda.
                  </p>
                ) : (
                  filteredFaqs.map((faq, idx) => {
                    const isOpen = hasSearch || openFaqIndex === idx;
                    return (
                      <div key={idx}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFaqIndex((prev) => (prev === idx ? null : idx))
                          }
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              {faq.category}
                            </span>
                            <span className="text-xs font-bold text-slate-900">{faq.q}</span>
                          </div>
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                          ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs leading-relaxed text-slate-700">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <p className="text-[11px] text-slate-500">
            Klik tombol <strong>Panduan</strong> di bagian atas aplikasi kapan saja untuk membuka kembali pusat bantuan ini.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 items-center rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
};
