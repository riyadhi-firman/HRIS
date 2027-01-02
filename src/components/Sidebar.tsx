import React, { useEffect } from 'react';
import {
  ArrowLeftRight,
  Award,
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Car,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Database,
  FileSpreadsheet,
  FolderOpen,
  GitBranch,
  Globe,
  HardHat,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  PackageX,
  PanelLeftClose,
  PanelLeftOpen,
  RadioTower,
  Receipt,
  Repeat,
  Scale,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  Waypoints,
  Wrench,
  X,
} from 'lucide-react';
import { NavPage, RolePermissionMatrix, UserAccount, UserRole } from '../types';
import { formatRolesLabel, getUserRoles, hasAnyPermission } from '../utils/rbac';

export interface NavItemConfig {
  id: NavPage;
  label: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
}

export interface NavGroupConfig {
  label: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    label: 'Utama',
    items: [
      {
        id: 'ringkasan',
        label: 'Ringkasan',
        title: 'Ringkasan Harian & Pengingat',
        subtitle:
          'Pantau pekerjaan terlambat, bentrok jadwal, stok menipis, alat dipinjam, dan cuti menunggu',
        icon: LayoutDashboard,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'portal',
        label: 'Portal Karyawan',
        title: 'Portal Karyawan Mandiri',
        subtitle:
          'Absen check-in/out hari ini, jadwal shift pribadi, daftar tugas, alat dipinjam, dan pengajuan cuti',
        icon: UserCircle2,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'approval',
        label: 'Persetujuan',
        title: 'Pusat Persetujuan Berjenjang',
        subtitle:
          'Kotak masuk approval berjenjang lintas modul (Cuti, Lembur, Tukar Shift, Koreksi Absensi, Reimbursement, PO) beserta pengaturan alur',
        icon: CheckSquare,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
    ],
  },
  {
    label: 'Operasional Lapangan',
    items: [
      {
        id: 'jadwal',
        label: 'Jadwal Kerja',
        title: 'Jadwal Kerja Bulanan',
        subtitle: 'Matriks shift, libur nasional, dan piket seluruh divisi',
        icon: CalendarDays,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'pekerjaan',
        label: 'Jadwal Pekerjaan',
        title: 'Jadwal Pekerjaan',
        subtitle:
          'Penjadwalan tugas, pelanggan, tim, tool/material, deteksi bentrok, dan status kerja',
        icon: Briefcase,
        roles: ['Admin', 'Supervisor'],
      },
      {
        id: 'lembur',
        label: 'Lembur & Tukar Shift',
        title: 'Pengajuan Lembur & Tukar Shift',
        subtitle:
          'Ajukan dan setujui lembur (masuk otomatis ke Payroll) serta tukar shift (tersinkron ke Jadwal Kerja)',
        icon: ArrowLeftRight,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'tiket',
        label: 'Tiket & SLA',
        title: 'Tiket Gangguan & SLA Pelanggan',
        subtitle:
          'Catat insiden jaringan NOC & MS/EOS, pantau MTTR, eskalasi prioritas, dan rekap SLA pelanggan',
        icon: LifeBuoy,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
      {
        id: 'pm',
        label: 'PM & BAST Digital',
        title: 'Preventive Maintenance & BAST Digital',
        subtitle:
          'Checklist pemeliharaan POP/ODP/CPE/AC, tanda tangan digital teknisi & pelanggan, serta cetak berita acara',
        icon: ClipboardList,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
      {
        id: 'k3',
        label: 'K3 & Izin Kerja',
        title: 'K3, Work Permit & Log Insiden (HSE)',
        subtitle:
          'Izin kerja berisiko tinggi (tower, listrik, galian FO), checklist APD, dan laporan near-miss',
        icon: HardHat,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
    ],
  },
  {
    label: 'Keuangan & Proyek',
    items: [
      {
        id: 'penjualan',
        label: 'Penjualan & BoQ',
        title: 'BoQ, Penawaran, PO & Laba Proyek',
        subtitle:
          'Susun BoQ dari katalog inventory, terbitkan penawaran harga, catat PO pelanggan, tagih termin invoice, dan pantau laba proyek vs HPP',
        icon: FileSpreadsheet,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'pengajuan_pembelian',
        label: 'Pembelian Perangkat',
        title: 'Pengajuan Pembelian Perangkat (PR)',
        subtitle:
          'Pengajuan kebutuhan perangkat/material oleh leader tiap divisi dengan approval berjenjang & konversi ke PO',
        icon: ShoppingCart,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'reimburse',
        label: 'Reimbursement',
        title: 'Reimbursement, Kasbon & Biaya Lapangan',
        subtitle:
          'Ajukan dan setujui klaim BBM, tol, makan lembur, material darurat, dan kasbon dengan foto struk',
        icon: Receipt,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'kas',
        label: 'Kas Operasional',
        title: 'Buku Kas Kecil & Arus Kas Operasional',
        subtitle:
          'Catat kas masuk/keluar non-proyek (utilitas, upstream, BBM, reimbursement) beserta saldo',
        icon: Wallet,
        roles: ['Admin', 'Finance'],
      },
      {
        id: 'payroll',
        label: 'Rekap Payroll',
        title: 'Rekap Lembur & Estimasi Payroll',
        subtitle:
          'Hitung otomatis jam kerja, lembur, piket libur (M), potongan telat/alpha, dan slip gaji',
        icon: Banknote,
        roles: ['Admin', 'Finance'],
      },
      {
        id: 'akuntansi',
        label: 'Akuntansi',
        title: 'Akuntansi, Jurnal Umum & Laporan Keuangan',
        subtitle:
          'Daftar akun (COA), jurnal debit-kredit, buku besar, neraca saldo, laba rugi, neraca & tutup buku',
        icon: Scale,
        roles: ['Admin', 'Finance'],
      },
    ],
  },
  {
    label: 'Infrastruktur & ISP',
    items: [
      {
        id: 'infrastruktur',
        label: 'Aset POP / ODP',
        title: 'Aset Infrastruktur Jaringan (POP / ODC / ODP / Tower)',
        subtitle:
          'Pantau kapasitas port terpakai, sumber daya listrik, masa sewa lokasi, dan jadwal PM node',
        icon: RadioTower,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
      {
        id: 'ipam',
        label: 'IPAM & VLAN',
        title: 'Alokasi IP & VLAN (IPAM Ringan)',
        subtitle:
          'Kelola blok subnet IP publik/privat, VLAN, gateway, dan deteksi konflik alamat IP',
        icon: Waypoints,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
      {
        id: 'upstream',
        label: 'Vendor Upstream',
        title: 'Manajemen Vendor & Sewa Link Upstream',
        subtitle:
          'Kontrak bandwidth transit/IIX/colocation, SLA vendor, jatuh tempo sewa, dan log gangguan',
        icon: Globe,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'armada',
        label: 'Armada & BBM',
        title: 'Manajemen Armada & Logbook BBM',
        subtitle:
          'Pantau kendaraan operasional, jatuh tempo STNK/KIR/servis, odometer, serta konsumsi BBM',
        icon: Car,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'rma',
        label: 'RMA & Garansi',
        title: 'RMA & Klaim Garansi Vendor',
        subtitle:
          'Lacak perangkat rusak ke vendor, nomor RMA, unit pengganti sementara (loaner), dan SN baru',
        icon: PackageX,
        roles: ['Admin', 'Supervisor', 'Karyawan'],
      },
    ],
  },
  {
    label: 'Master & Laporan',
    items: [
      {
        id: 'pelanggan',
        label: 'Data Pelanggan',
        title: 'Master Data Pelanggan',
        subtitle:
          'Katalog pelanggan yang bisa langsung dipilih di Jadwal Pekerjaan beserta riwayatnya',
        icon: Building2,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'tool',
        label: 'Inventory & Aset',
        title: 'Manajemen Inventory & Aset',
        subtitle:
          'Katalog barang, multi-gudang, supplier, Purchase Order, stock opname, barcode/QR, dan peminjaman aset',
        icon: Wrench,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
      {
        id: 'preset',
        label: 'Preset Jadwal Rutin',
        title: 'Master Data Preset Jadwal Rutin',
        subtitle:
          'Kelola template pola rotasi shift (NOC, MS/EOS, dll.) dan template pekerjaan rutin harian/mingguan/bulanan',
        icon: Repeat,
        roles: ['Admin', 'Supervisor'],
      },
      {
        id: 'dokumen',
        label: 'Dokumen & SOP',
        title: 'Manajemen Dokumen, SOP & Topologi',
        subtitle:
          'Pustaka terpusat SOP NOC/lapangan, form K3, panduan perangkat, topologi, dan arsip kontrak pelanggan',
        icon: FolderOpen,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'laporan',
        label: 'Laporan',
        title: 'Laporan & Rekap Bulanan',
        subtitle:
          'Ringkasan pekerjaan per status, divisi, pelanggan, tim, dan pemakaian material',
        icon: BarChart3,
        roles: ['Admin', 'Supervisor', 'Finance'],
      },
    ],
  },
  {
    label: 'SDM & Organisasi',
    items: [
      {
        id: 'struktur',
        label: 'Struktur & Divisi',
        title: 'Struktur Perusahaan & Divisi',
        subtitle: 'Bagan organisasi, profil perusahaan, dan pengelompokan divisi',
        icon: GitBranch,
        roles: ['Admin'],
      },
      {
        id: 'karyawan',
        label: 'Data Karyawan',
        title: 'Direktori Karyawan',
        subtitle: 'Kelola data personel, penempatan divisi, dan kuota cuti tahunan',
        icon: Users,
        roles: ['Admin'],
      },
      {
        id: 'onboarding',
        label: 'Onboarding',
        title: 'Onboarding & Offboarding Karyawan',
        subtitle:
          'Checklist terstruktur karyawan masuk & keluar: seragam, akun, alat kerja, K3, dan arsip kontrak',
        icon: UserCheck,
        roles: ['Admin', 'Supervisor'],
      },
      {
        id: 'kpi',
        label: 'KPI & Kontrak',
        title: 'Kontrak, Sertifikasi & KPI Karyawan',
        subtitle:
          'Pantau masa berlaku PKWT, sertifikasi teknis (MTCNA/CCNA/K3), serta skor KPI otomatis',
        icon: Award,
        roles: ['Admin', 'Supervisor'],
      },
      {
        id: 'cuti',
        label: 'Manajemen Cuti',
        title: 'Manajemen Cuti & Izin',
        subtitle: 'Pengajuan, persetujuan otomatis ke jadwal, dan saldo cuti',
        icon: CalendarOff,
        roles: ['Admin', 'Supervisor', 'Finance', 'Karyawan'],
      },
      {
        id: 'absensi',
        label: 'Absensi',
        title: 'Absensi & Rekap Kehadiran',
        subtitle: 'Pencatatan kehadiran harian tersinkron jadwal dan laporan bulanan',
        icon: CalendarCheck,
        roles: ['Admin', 'Supervisor'],
      },
      {
        id: 'audit',
        label: 'Log Audit',
        title: 'Log Audit Aktivitas',
        subtitle: 'Riwayat otomatis perubahan jadwal, pekerjaan, cuti, lembur, stok, dan pengaturan',
        icon: History,
        roles: ['Admin', 'Finance'],
      },
      {
        id: 'rbac',
        label: 'Hak Akses (RBAC)',
        title: 'Manajemen Hak Akses (RBAC)',
        subtitle: 'Atur matriks izin per peran (Admin, Supervisor, Finance, Karyawan) dan penetapan peran karyawan',
        icon: ShieldCheck,
        roles: ['Admin'],
      },
    ],
  },
];

export const NAV_ITEMS: NavItemConfig[] = NAV_GROUPS.flatMap((g) => g.items);

export function getAllowedNavItems(
  role: UserRole | UserRole[],
  rolePermissions?: RolePermissionMatrix,
): NavItemConfig[] {
  const roleList = Array.isArray(role) ? role : [role];
  return NAV_ITEMS.filter((item) =>
    rolePermissions
      ? hasAnyPermission(rolePermissions, roleList, item.id, 'view')
      : roleList.some((r) => item.roles.includes(r)),
  );
}

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  companyName: string;
  divisionCount: number;
  activeEmployeeCount: number;
  overdueTaskCount: number;
  pendingNocRequestCount?: number;
  pendingLeaveCount: number;
  pendingOvertimeSwapCount: number;
  overdueLoanCount: number;
  pendingWarehouseRequestCount?: number;
  openTicketCount?: number;
  expiringContractCount?: number;
  pendingReimburseCount?: number;
  pendingPurchaseRequestCount?: number;
  pendingApprovalCount?: number;
  activeOnboardingCount?: number;
  role: UserRole;
  roles?: UserRole[];
  rolePermissions: RolePermissionMatrix;
  currentUser: UserAccount;
  canSwitchRole: boolean;
  onChangeRole: (role: UserRole) => void;
  onLogout: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
}

interface SidebarContentProps {
  isCollapsed: boolean;
  isMobile: boolean;
  activePage: NavPage;
  companyName: string;
  divisionCount: number;
  activeEmployeeCount: number;
  overdueTaskCount: number;
  pendingNocRequestCount?: number;
  pendingLeaveCount: number;
  pendingOvertimeSwapCount: number;
  overdueLoanCount: number;
  pendingWarehouseRequestCount?: number;
  openTicketCount?: number;
  expiringContractCount?: number;
  pendingReimburseCount?: number;
  pendingPurchaseRequestCount?: number;
  pendingApprovalCount?: number;
  activeOnboardingCount?: number;
  role: UserRole;
  roles: UserRole[];
  rolePermissions: RolePermissionMatrix;
  currentUser: UserAccount;
  canSwitchRole: boolean;
  onChangeRole: (role: UserRole) => void;
  onLogout: () => void;
  onSelect: (page: NavPage) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
}

const ROLE_OPTIONS: UserRole[] = ['Admin', 'Supervisor', 'Finance', 'Karyawan'];

const SidebarContent: React.FC<SidebarContentProps> = ({
  isCollapsed,
  isMobile,
  activePage,
  companyName,
  divisionCount,
  activeEmployeeCount,
  overdueTaskCount,
  pendingNocRequestCount = 0,
  pendingLeaveCount,
  pendingOvertimeSwapCount,
  overdueLoanCount,
  pendingWarehouseRequestCount = 0,
  openTicketCount = 0,
  expiringContractCount = 0,
  pendingReimburseCount = 0,
  pendingPurchaseRequestCount = 0,
  pendingApprovalCount = 0,
  activeOnboardingCount = 0,
  role,
  roles,
  rolePermissions,
  currentUser,
  canSwitchRole,
  onChangeRole,
  onLogout,
  onSelect,
  onToggleCollapse,
  onCloseMobile,
  onOpenSettings,
}) => {
  const getBadge = (id: NavPage): { count: number; tone: 'rose' | 'amber' } | null => {
    if (id === 'ringkasan' && overdueTaskCount > 0) {
      return { count: overdueTaskCount, tone: 'rose' };
    }
    if (id === 'pekerjaan' && pendingNocRequestCount > 0) {
      return { count: pendingNocRequestCount, tone: 'amber' };
    }
    if (id === 'approval' && pendingApprovalCount > 0) {
      return { count: pendingApprovalCount, tone: 'amber' };
    }
    if (id === 'tiket' && openTicketCount > 0) {
      return { count: openTicketCount, tone: 'rose' };
    }
    if (id === 'reimburse' && pendingReimburseCount > 0) {
      return { count: pendingReimburseCount, tone: 'amber' };
    }
    if (id === 'pengajuan_pembelian' && (pendingPurchaseRequestCount ?? 0) > 0) {
      return { count: pendingPurchaseRequestCount ?? 0, tone: 'amber' };
    }
    if (id === 'onboarding' && activeOnboardingCount > 0) {
      return { count: activeOnboardingCount, tone: 'amber' };
    }
    if (id === 'kpi' && expiringContractCount > 0) {
      return { count: expiringContractCount, tone: 'amber' };
    }
    if (id === 'cuti' && pendingLeaveCount > 0) {
      return { count: pendingLeaveCount, tone: 'amber' };
    }
    if (id === 'lembur' && pendingOvertimeSwapCount > 0) {
      return { count: pendingOvertimeSwapCount, tone: 'amber' };
    }
    if (id === 'tool') {
      const total = overdueLoanCount + pendingWarehouseRequestCount;
      if (total > 0) {
        return { count: total, tone: overdueLoanCount > 0 ? 'rose' : 'amber' };
      }
    }
    return null;
  };

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => hasAnyPermission(rolePermissions, roles, it.id, 'view')),
  })).filter((g) => g.items.length > 0);

  const activeGroupLabel =
    visibleGroups.find((g) => g.items.some((it) => it.id === activePage))?.label ?? 'Utama';

  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>(() => ({
    Utama: true,
    [activeGroupLabel]: true,
  }));

  useEffect(() => {
    setOpenGroups((prev) =>
      prev[activeGroupLabel] ? prev : { ...prev, [activeGroupLabel]: true },
    );
  }, [activeGroupLabel]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <>
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-200 ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!isCollapsed && (
          <span className="truncate text-lg font-extrabold tracking-tight text-[#163A6C]">
            KelolaKerja
          </span>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            title={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Company Info */}
      {!isCollapsed && (
        <div className="shrink-0 border-b border-slate-100 px-4 py-3">
          <p
            className="truncate text-xs font-bold leading-snug text-slate-900"
            title={companyName}
          >
            {companyName}
          </p>
          <p className="mt-0.5 truncate text-[11px] leading-snug text-slate-500">
            {divisionCount} divisi · {activeEmployeeCount} karyawan
          </p>
        </div>
      )}

      {/* Scrollable Navigation */}
      <nav
        aria-label="Navigasi utama"
        className={`roster-scroll flex-1 overflow-y-auto overflow-x-hidden ${
          isCollapsed ? 'px-2 py-3' : 'px-3 py-3'
        }`}
      >
        <div className="space-y-3">
          {visibleGroups.map((group, groupIndex) => {
            const isExpanded = isCollapsed || Boolean(openGroups[group.label]);
            const groupBadge = group.items.reduce<{ count: number; tone: 'rose' | 'amber' } | null>(
              (acc, it) => {
                const b = getBadge(it.id);
                if (!b) return acc;
                if (!acc) return { ...b };
                return {
                  count: acc.count + b.count,
                  tone: acc.tone === 'rose' || b.tone === 'rose' ? 'rose' : 'amber',
                };
              },
              null,
            );

            return (
              <div key={group.label}>
                {isCollapsed ? (
                  groupIndex > 0 && <div className="mx-1 mb-2 border-t border-slate-200/80" />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={isExpanded}
                    className="mb-1 flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 cursor-pointer"
                  >
                    <span className="truncate">{group.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {!isExpanded && groupBadge && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums ${
                            groupBadge.tone === 'rose'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {groupBadge.count}
                        </span>
                      )}
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-150 ${
                          isExpanded ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                    </span>
                  </button>
                )}

                {isExpanded && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activePage === item.id;
                      const badge = getBadge(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelect(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          title={isCollapsed ? item.label : undefined}
                          className={`group relative flex w-full items-center rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            isCollapsed
                              ? 'justify-center px-2 py-2.5'
                              : 'justify-between gap-2 px-2.5 py-2 text-left'
                          } ${
                            isActive
                              ? 'bg-[#163A6C] text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <span
                            className={`flex min-w-0 items-center ${
                              isCollapsed ? 'justify-center' : 'gap-2.5'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </span>

                          {badge && !isCollapsed && (
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none tabular-nums ${
                                isActive
                                  ? badge.tone === 'rose'
                                    ? 'bg-rose-500/25 text-rose-100'
                                    : 'bg-white/20 text-white'
                                  : badge.tone === 'rose'
                                    ? 'bg-rose-50 text-rose-600'
                                    : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {badge.count}
                            </span>
                          )}

                          {badge && isCollapsed && (
                            <span
                              className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ${
                                isActive ? 'ring-[#163A6C]' : 'ring-white'
                              } ${badge.tone === 'rose' ? 'bg-rose-500' : 'bg-amber-500'}`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Pinned Footer: Active User + Admin Role Preview + Backup + Logout */}
      <div
        className={`shrink-0 space-y-2 border-t border-slate-200 ${
          isCollapsed ? 'p-2' : 'p-3'
        }`}
      >
        {!isCollapsed ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  {currentUser.displayName}
                </p>
                <p className="truncate font-mono text-[10px] text-slate-500">
                  @{currentUser.username} · {formatRolesLabel(getUserRoles(currentUser))}
                </p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Keluar dari akun"
                aria-label="Keluar dari akun"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            {canSwitchRole && (
              <div className="mt-2 border-t border-slate-200/80 pt-2">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <ShieldCheck className="h-3 w-3 text-[#163A6C]" />
                  <span>Pratinjau Peran</span>
                </div>
                <select
                  value={role}
                  onChange={(e) => onChangeRole(e.target.value as UserRole)}
                  aria-label="Pilih pratinjau peran"
                  className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {canSwitchRole && (
              <button
                type="button"
                onClick={() => {
                  const nextIdx = (ROLE_OPTIONS.indexOf(role) + 1) % ROLE_OPTIONS.length;
                  onChangeRole(ROLE_OPTIONS[nextIdx]);
                }}
                title={`Pratinjau Peran: ${role} (klik untuk ganti)`}
                className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-[#163A6C] hover:bg-slate-100 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              title={`Keluar (@${currentUser.username})`}
              aria-label="Keluar dari akun"
              className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}

        {role === 'Admin' && (
          <button
            type="button"
            onClick={onOpenSettings}
            title={isCollapsed ? 'Pengaturan & Telegram' : undefined}
            className={`flex w-full items-center rounded-lg text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer ${
              isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-2.5 py-2'
            }`}
          >
            <Database className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="truncate">Pengaturan &amp; Telegram</span>}
          </button>
        )}
      </div>
    </>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  companyName,
  divisionCount,
  activeEmployeeCount,
  overdueTaskCount,
  pendingNocRequestCount = 0,
  pendingLeaveCount,
  pendingOvertimeSwapCount,
  overdueLoanCount,
  pendingWarehouseRequestCount = 0,
  openTicketCount = 0,
  expiringContractCount = 0,
  pendingReimburseCount = 0,
  pendingPurchaseRequestCount = 0,
  pendingApprovalCount = 0,
  activeOnboardingCount = 0,
  role,
  roles,
  rolePermissions,
  currentUser,
  canSwitchRole,
  onChangeRole,
  onLogout,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenSettings,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleDesktopSelect = (page: NavPage) => {
    onSelectPage(page);
  };

  const handleMobileSelect = (page: NavPage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  const handleMobileSettings = () => {
    onCloseMobile();
    onOpenSettings();
  };

  const effectiveRoles = roles && roles.length > 0 ? roles : [role];

  return (
    <>
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out lg:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <SidebarContent
          isCollapsed={collapsed}
          isMobile={false}
          activePage={activePage}
          companyName={companyName}
          divisionCount={divisionCount}
          activeEmployeeCount={activeEmployeeCount}
          overdueTaskCount={overdueTaskCount}
          pendingNocRequestCount={pendingNocRequestCount}
          pendingLeaveCount={pendingLeaveCount}
          pendingOvertimeSwapCount={pendingOvertimeSwapCount}
          overdueLoanCount={overdueLoanCount}
          pendingWarehouseRequestCount={pendingWarehouseRequestCount}
          openTicketCount={openTicketCount}
          expiringContractCount={expiringContractCount}
          pendingReimburseCount={pendingReimburseCount}
          pendingPurchaseRequestCount={pendingPurchaseRequestCount}
          pendingApprovalCount={pendingApprovalCount}
          activeOnboardingCount={activeOnboardingCount}
          role={role}
          roles={effectiveRoles}
          rolePermissions={rolePermissions}
          currentUser={currentUser}
          canSwitchRole={canSwitchRole}
          onChangeRole={onChangeRole}
          onLogout={onLogout}
          onSelect={handleDesktopSelect}
          onToggleCollapse={onToggleCollapse}
          onCloseMobile={onCloseMobile}
          onOpenSettings={onOpenSettings}
        />
      </aside>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <SidebarContent
              isCollapsed={false}
              isMobile={true}
              activePage={activePage}
              companyName={companyName}
              divisionCount={divisionCount}
              activeEmployeeCount={activeEmployeeCount}
              overdueTaskCount={overdueTaskCount}
              pendingNocRequestCount={pendingNocRequestCount}
              pendingLeaveCount={pendingLeaveCount}
              pendingOvertimeSwapCount={pendingOvertimeSwapCount}
              overdueLoanCount={overdueLoanCount}
              pendingWarehouseRequestCount={pendingWarehouseRequestCount}
              openTicketCount={openTicketCount}
              expiringContractCount={expiringContractCount}
              pendingReimburseCount={pendingReimburseCount}
              pendingPurchaseRequestCount={pendingPurchaseRequestCount}
              pendingApprovalCount={pendingApprovalCount}
              activeOnboardingCount={activeOnboardingCount}
              role={role}
              roles={effectiveRoles}
              rolePermissions={rolePermissions}
              currentUser={currentUser}
              canSwitchRole={canSwitchRole}
              onChangeRole={onChangeRole}
              onLogout={onLogout}
              onSelect={handleMobileSelect}
              onToggleCollapse={onToggleCollapse}
              onCloseMobile={onCloseMobile}
              onOpenSettings={handleMobileSettings}
            />
          </aside>
        </div>
      )}
    </>
  );
};
