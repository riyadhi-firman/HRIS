import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Search,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  CustomerItem,
  Employee,
  NavPage,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { NavItemConfig } from './Sidebar';
import { formatDisplayDateID } from '../utils/date';

interface SearchResult {
  id: string;
  group: 'Menu' | 'Karyawan' | 'Pelanggan' | 'Pekerjaan' | 'Inventory & Aset';
  title: string;
  subtitle: string;
  page: NavPage;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: NavItemConfig[];
  employees: Employee[];
  customers: CustomerItem[];
  workTasks: WorkTask[];
  tools: ToolMaterialItem[];
  onNavigate: (page: NavPage, hint?: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  navItems,
  employees,
  customers,
  workTasks,
  tools,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    const allowedIds = new Set(navItems.map((n) => n.id));

    // Menu items
    navItems.forEach((n) => {
      if (
        !q ||
        n.label.toLowerCase().includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.subtitle.toLowerCase().includes(q)
      ) {
        out.push({
          id: `nav-${n.id}`,
          group: 'Menu',
          title: n.label,
          subtitle: n.title,
          page: n.id,
        });
      }
    });

    if (!q) {
      return out.slice(0, 8);
    }

    if (allowedIds.has('karyawan')) {
      employees
        .filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.nik.toLowerCase().includes(q) ||
            e.position.toLowerCase().includes(q),
        )
        .slice(0, 6)
        .forEach((e) => {
          out.push({
            id: `emp-${e.id}`,
            group: 'Karyawan',
            title: e.name,
            subtitle: `${e.nik || '-'} · ${e.position}`,
            page: 'karyawan',
          });
        });
    }

    if (allowedIds.has('pelanggan')) {
      customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.pic.toLowerCase().includes(q) ||
            c.service.toLowerCase().includes(q),
        )
        .slice(0, 6)
        .forEach((c) => {
          out.push({
            id: `cust-${c.id}`,
            group: 'Pelanggan',
            title: c.name,
            subtitle: [c.pic, c.service].filter(Boolean).join(' · ') || 'Pelanggan',
            page: 'pelanggan',
          });
        });
    }

    if (allowedIds.has('pekerjaan')) {
      workTasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.customerName.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.date.includes(q),
        )
        .slice(0, 8)
        .forEach((t) => {
          out.push({
            id: `task-${t.id}`,
            group: 'Pekerjaan',
            title: t.title,
            subtitle: `${formatDisplayDateID(t.date)} · ${t.customerName || t.status}`,
            page: 'pekerjaan',
          });
        });
    }

    if (allowedIds.has('tool')) {
      tools
        .filter(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            it.code.toLowerCase().includes(q) ||
            it.type.toLowerCase().includes(q) ||
            (it.barcode ?? '').toLowerCase().includes(q) ||
            (it.serialNumber ?? '').toLowerCase().includes(q),
        )
        .slice(0, 6)
        .forEach((it) => {
          out.push({
            id: `tool-${it.id}`,
            group: 'Inventory & Aset',
            title: it.name,
            subtitle: `${it.code || it.type} · Stok ${it.stock} ${it.unit}${it.serialNumber ? ` · SN ${it.serialNumber}` : ''}`,
            page: 'tool',
          });
        });
    }

    return out;
  }, [query, navItems, employees, customers, workTasks, tools]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0,
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        const item = results[activeIndex];
        onNavigate(item.page, item.group === 'Menu' ? undefined : item.title);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, results, activeIndex, onNavigate, onClose]);

  if (!open) return null;

  const groupIcon = (group: SearchResult['group']) => {
    if (group === 'Karyawan') return <Users className="h-3.5 w-3.5 text-indigo-600" />;
    if (group === 'Pelanggan') return <Building2 className="h-3.5 w-3.5 text-emerald-600" />;
    if (group === 'Pekerjaan') return <Briefcase className="h-3.5 w-3.5 text-blue-600" />;
    if (group === 'Inventory & Aset') return <Wrench className="h-3.5 w-3.5 text-amber-600" />;
    return <ArrowRight className="h-3.5 w-3.5 text-slate-400" />;
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 px-4 pt-[12vh] backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian global"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu, karyawan, pelanggan, tugas, atau tool/material..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="roster-scroll max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-0.5">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onNavigate(item.page, item.group === 'Menu' ? undefined : item.title);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#163A6C] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                          isSelected ? 'bg-white/15 text-white' : 'bg-slate-100'
                        }`}
                      >
                        {isSelected ? (
                          <ArrowRight className="h-3.5 w-3.5" />
                        ) : (
                          groupIcon(item.group)
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{item.title}</p>
                        <p
                          className={`truncate text-[11px] ${
                            isSelected ? 'text-white/80' : 'text-slate-500'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.group}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-500">
          <span>Gunakan ↑ ↓ untuk memilih, Enter untuk membuka</span>
          <span className="font-mono font-semibold">Esc</span>
        </div>
      </div>
    </div>
  );
};
