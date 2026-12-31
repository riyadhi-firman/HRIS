import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CalendarOff,
  CheckCircle2,
  Clock,
  PackageCheck,
  Radio,
  Wrench,
} from 'lucide-react';
import { NavPage } from '../types';

export interface NotificationItem {
  id: string;
  category:
    | 'overdue'
    | 'conflict'
    | 'loan'
    | 'stock'
    | 'warehouse'
    | 'leave'
    | 'overtime'
    | 'swap'
    | 'noc_request';
  title: string;
  detail: string;
  page: NavPage;
}

interface NotificationBellProps {
  items: NotificationItem[];
  onNavigate: (page: NavPage, category?: NotificationItem['category']) => void;
}

const CATEGORY_META: Record<
  NotificationItem['category'],
  { label: string; icon: React.FC<{ className?: string }>; tone: string }
> = {
  overdue: {
    label: 'Terlambat',
    icon: AlertTriangle,
    tone: 'bg-rose-50 text-rose-700',
  },
  conflict: {
    label: 'Bentrok',
    icon: Clock,
    tone: 'bg-orange-50 text-orange-700',
  },
  loan: {
    label: 'Alat',
    icon: Wrench,
    tone: 'bg-purple-50 text-purple-700',
  },
  stock: {
    label: 'Stok',
    icon: Wrench,
    tone: 'bg-amber-50 text-amber-800',
  },
  warehouse: {
    label: 'Gudang',
    icon: PackageCheck,
    tone: 'bg-sky-50 text-sky-700',
  },
  leave: {
    label: 'Cuti',
    icon: CalendarOff,
    tone: 'bg-indigo-50 text-indigo-700',
  },
  overtime: {
    label: 'Lembur',
    icon: Clock,
    tone: 'bg-violet-50 text-violet-700',
  },
  swap: {
    label: 'Tukar Shift',
    icon: ArrowLeftRight,
    tone: 'bg-sky-50 text-sky-700',
  },
  noc_request: {
    label: 'Pengajuan NOC',
    icon: Radio,
    tone: 'bg-amber-50 text-amber-800',
  },
};

export const NotificationBell: React.FC<NotificationBellProps> = ({
  items,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Pusat notifikasi"
        title="Pusat Notifikasi"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {items.length > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold leading-[18px] text-white tabular-nums ring-2 ring-white">
            {items.length > 99 ? '99+' : items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-40 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <h3 className="text-xs font-bold text-slate-900">Pusat Notifikasi</h3>
            <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
              {items.length} peringatan
            </span>
          </div>

          <div className="roster-scroll max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                <p className="text-xs font-semibold text-slate-700">Semua aman terkendali</p>
                <p className="text-[11px] text-slate-500">
                  Tidak ada tugas terlambat, bentrok, atau stok kritis.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.slice(0, 20).map((item) => {
                  const meta = CATEGORY_META[item.category];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.page, item.category);
                        setOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${meta.tone}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 break-words text-[11px] leading-snug text-slate-500">
                          {item.detail}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
