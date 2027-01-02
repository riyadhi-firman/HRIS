import {
  NavPage,
  PagePermission,
  PermissionAction,
  RolePermissionMatrix,
  UserRole,
} from '../types';

export const RBAC_ROLES: UserRole[] = ['Admin', 'Supervisor', 'Finance', 'Karyawan'];

export interface RbacPageMeta {
  id: NavPage;
  label: string;
  group: string;
  actions: PermissionAction[];
}

export const RBAC_PAGES: RbacPageMeta[] = [
  { id: 'ringkasan', label: 'Ringkasan', group: 'Utama', actions: ['view'] },
  { id: 'portal', label: 'Portal Karyawan', group: 'Utama', actions: ['view', 'create', 'edit'] },
  { id: 'approval', label: 'Persetujuan Berjenjang', group: 'Operasional', actions: ['view', 'edit', 'approve'] },
  { id: 'jadwal', label: 'Jadwal Kerja', group: 'Operasional', actions: ['view', 'create', 'edit', 'export'] },
  { id: 'pekerjaan', label: 'Jadwal Pekerjaan', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'penjualan', label: 'Penjualan & BoQ', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'tiket', label: 'Tiket & SLA', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'pm', label: 'PM & BAST Digital', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'lembur', label: 'Lembur & Tukar Shift', group: 'Operasional', actions: ['view', 'create', 'approve', 'delete'] },
  { id: 'reimburse', label: 'Reimbursement & Kasbon', group: 'Operasional', actions: ['view', 'create', 'edit', 'approve', 'delete', 'export'] },
  { id: 'pengajuan_pembelian', label: 'Pembelian Perangkat (PR)', group: 'Operasional', actions: ['view', 'create', 'edit', 'approve', 'delete'] },
  { id: 'laporan', label: 'Laporan', group: 'Operasional', actions: ['view', 'export'] },
  { id: 'payroll', label: 'Rekap Payroll', group: 'Operasional', actions: ['view', 'edit', 'export'] },
  { id: 'pelanggan', label: 'Data Pelanggan', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'tool', label: 'Inventory & Aset', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'preset', label: 'Preset Jadwal Rutin', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'dokumen', label: 'Dokumen & SOP', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'armada', label: 'Armada & BBM', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'infrastruktur', label: 'Aset Infrastruktur (POP/ODP)', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'ipam', label: 'IPAM & VLAN', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'rma', label: 'RMA & Garansi Vendor', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'kas', label: 'Kas Operasional', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'akuntansi', label: 'Akuntansi', group: 'Operasional', actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'] },
  { id: 'upstream', label: 'Vendor Upstream', group: 'Master Data', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'k3', label: 'K3 & Izin Kerja', group: 'Operasional', actions: ['view', 'create', 'edit', 'approve', 'delete', 'export'] },
  { id: 'struktur', label: 'Struktur & Divisi', group: 'SDM & Organisasi', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'karyawan', label: 'Data Karyawan', group: 'SDM & Organisasi', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'onboarding', label: 'Onboarding & Offboarding', group: 'SDM & Organisasi', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'kpi', label: 'KPI & Kontrak', group: 'SDM & Organisasi', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'cuti', label: 'Manajemen Cuti', group: 'SDM & Organisasi', actions: ['view', 'create', 'approve', 'delete'] },
  { id: 'absensi', label: 'Absensi', group: 'SDM & Organisasi', actions: ['view', 'edit', 'approve', 'delete', 'export'] },
  { id: 'audit', label: 'Log Audit', group: 'SDM & Organisasi', actions: ['view', 'delete', 'export'] },
  { id: 'rbac', label: 'Hak Akses (RBAC)', group: 'SDM & Organisasi', actions: ['view', 'edit'] },
];

export const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'Lihat',
  create: 'Tambah',
  edit: 'Ubah',
  delete: 'Hapus',
  approve: 'Setujui',
  export: 'Export',
};

function makePerm(partial: Partial<PagePermission>): PagePermission {
  return {
    view: Boolean(partial.view),
    create: Boolean(partial.create),
    edit: Boolean(partial.edit),
    delete: Boolean(partial.delete),
    approve: Boolean(partial.approve),
    export: Boolean(partial.export),
  };
}

const ALL_TRUE: PagePermission = {
  view: true,
  create: true,
  edit: true,
  delete: true,
  approve: true,
  export: true,
};

const ALL_FALSE: PagePermission = {
  view: false,
  create: false,
  edit: false,
  delete: false,
  approve: false,
  export: false,
};

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionMatrix = {
  Admin: {
    ringkasan: { ...ALL_TRUE },
    portal: { ...ALL_TRUE },
    approval: { ...ALL_TRUE },
    jadwal: { ...ALL_TRUE },
    pekerjaan: { ...ALL_TRUE },
    penjualan: { ...ALL_TRUE },
    tiket: { ...ALL_TRUE },
    pm: { ...ALL_TRUE },
    lembur: { ...ALL_TRUE },
    reimburse: { ...ALL_TRUE },
    pengajuan_pembelian: { ...ALL_TRUE },
    laporan: { ...ALL_TRUE },
    payroll: { ...ALL_TRUE },
    pelanggan: { ...ALL_TRUE },
    tool: { ...ALL_TRUE },
    preset: { ...ALL_TRUE },
    dokumen: { ...ALL_TRUE },
    struktur: { ...ALL_TRUE },
    karyawan: { ...ALL_TRUE },
    onboarding: { ...ALL_TRUE },
    kpi: { ...ALL_TRUE },
    cuti: { ...ALL_TRUE },
    absensi: { ...ALL_TRUE },
    audit: { ...ALL_TRUE },
    rbac: { ...ALL_TRUE },
    armada: { ...ALL_TRUE },
    infrastruktur: { ...ALL_TRUE },
    ipam: { ...ALL_TRUE },
    rma: { ...ALL_TRUE },
    kas: { ...ALL_TRUE },
    akuntansi: { ...ALL_TRUE },
    upstream: { ...ALL_TRUE },
    k3: { ...ALL_TRUE },
  },
  Supervisor: {
    ringkasan: makePerm({ view: true }),
    portal: makePerm({ view: true, create: true, edit: true }),
    approval: makePerm({ view: true, approve: true }),
    jadwal: makePerm({ view: true, create: true, edit: true, export: true }),
    pekerjaan: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    penjualan: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    tiket: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    pm: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    lembur: makePerm({ view: true, create: true, approve: true, delete: true }),
    reimburse: makePerm({ view: true, create: true, edit: true, approve: true, export: true }),
    pengajuan_pembelian: makePerm({ view: true, create: true, edit: true, approve: true }),
    laporan: makePerm({ view: true, export: true }),
    payroll: { ...ALL_FALSE },
    pelanggan: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    tool: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    preset: makePerm({ view: true, create: true, edit: true, delete: true }),
    dokumen: makePerm({ view: true, create: true, edit: true, delete: true }),
    struktur: { ...ALL_FALSE },
    karyawan: { ...ALL_FALSE },
    onboarding: makePerm({ view: true, create: true, edit: true }),
    kpi: makePerm({ view: true, create: true, edit: true, export: true }),
    cuti: makePerm({ view: true, create: true, approve: true, delete: true }),
    absensi: makePerm({ view: true, edit: true, approve: true, delete: true, export: true }),
    audit: { ...ALL_FALSE },
    rbac: { ...ALL_FALSE },
    armada: makePerm({ view: true, create: true, edit: true, export: true }),
    infrastruktur: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    ipam: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    rma: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    kas: { ...ALL_FALSE },
    akuntansi: { ...ALL_FALSE },
    upstream: makePerm({ view: true, create: true, edit: true, export: true }),
    k3: makePerm({ view: true, create: true, edit: true, approve: true, export: true }),
  },
  Finance: {
    ringkasan: makePerm({ view: true }),
    portal: makePerm({ view: true, create: true, edit: true }),
    approval: makePerm({ view: true, edit: true, approve: true }),
    jadwal: makePerm({ view: true }),
    pekerjaan: { ...ALL_FALSE },
    penjualan: makePerm({ view: true, create: true, edit: true, export: true }),
    tiket: { ...ALL_FALSE },
    pm: { ...ALL_FALSE },
    lembur: makePerm({ view: true, create: true }),
    reimburse: makePerm({ view: true, create: true, edit: true, approve: true, export: true }),
    pengajuan_pembelian: makePerm({ view: true, create: true, edit: true, approve: true }),
    laporan: makePerm({ view: true, export: true }),
    payroll: makePerm({ view: true, edit: true, export: true }),
    pelanggan: makePerm({ view: true, export: true }),
    tool: makePerm({ view: true, export: true }),
    preset: { ...ALL_FALSE },
    dokumen: makePerm({ view: true }),
    struktur: { ...ALL_FALSE },
    karyawan: { ...ALL_FALSE },
    onboarding: { ...ALL_FALSE },
    kpi: { ...ALL_FALSE },
    cuti: makePerm({ view: true, create: true }),
    absensi: { ...ALL_FALSE },
    audit: makePerm({ view: true, export: true }),
    rbac: { ...ALL_FALSE },
    armada: makePerm({ view: true, export: true }),
    infrastruktur: { ...ALL_FALSE },
    ipam: { ...ALL_FALSE },
    rma: { ...ALL_FALSE },
    kas: makePerm({ view: true, create: true, edit: true, delete: true, export: true }),
    akuntansi: { ...ALL_TRUE },
    upstream: makePerm({ view: true, export: true }),
    k3: { ...ALL_FALSE },
  },
  Karyawan: {
    ringkasan: { ...ALL_FALSE },
    portal: makePerm({ view: true, create: true, edit: true }),
    approval: { ...ALL_FALSE },
    jadwal: makePerm({ view: true }),
    pekerjaan: { ...ALL_FALSE },
    penjualan: { ...ALL_FALSE },
    tiket: makePerm({ view: true, create: true }),
    pm: makePerm({ view: true, create: true, edit: true }),
    lembur: makePerm({ view: true, create: true }),
    reimburse: makePerm({ view: true, create: true }),
    pengajuan_pembelian: { ...ALL_FALSE },
    laporan: { ...ALL_FALSE },
    payroll: { ...ALL_FALSE },
    pelanggan: { ...ALL_FALSE },
    tool: { ...ALL_FALSE },
    preset: { ...ALL_FALSE },
    dokumen: makePerm({ view: true }),
    struktur: { ...ALL_FALSE },
    karyawan: { ...ALL_FALSE },
    onboarding: { ...ALL_FALSE },
    kpi: { ...ALL_FALSE },
    cuti: makePerm({ view: true, create: true }),
    absensi: { ...ALL_FALSE },
    audit: { ...ALL_FALSE },
    rbac: { ...ALL_FALSE },
    armada: makePerm({ view: true, create: true }),
    infrastruktur: makePerm({ view: true }),
    ipam: makePerm({ view: true }),
    rma: makePerm({ view: true, create: true }),
    kas: { ...ALL_FALSE },
    akuntansi: { ...ALL_FALSE },
    upstream: { ...ALL_FALSE },
    k3: makePerm({ view: true, create: true }),
  },
};

export function cloneDefaultRolePermissions(): RolePermissionMatrix {
  const out = {} as RolePermissionMatrix;
  for (const role of RBAC_ROLES) {
    out[role] = {} as Record<NavPage, PagePermission>;
    for (const meta of RBAC_PAGES) {
      out[role][meta.id] = { ...DEFAULT_ROLE_PERMISSIONS[role][meta.id] };
    }
  }
  return out;
}

export function mergeRolePermissions(raw: unknown): RolePermissionMatrix {
  const base = cloneDefaultRolePermissions();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<Record<UserRole, Partial<Record<NavPage, Partial<PagePermission>>>>>;
  for (const role of RBAC_ROLES) {
    const roleObj = src[role];
    if (!roleObj || typeof roleObj !== 'object') continue;
    for (const meta of RBAC_PAGES) {
      const p = roleObj[meta.id];
      if (!p || typeof p !== 'object') continue;
      base[role][meta.id] = {
        view: typeof p.view === 'boolean' ? p.view : base[role][meta.id].view,
        create: typeof p.create === 'boolean' ? p.create : base[role][meta.id].create,
        edit: typeof p.edit === 'boolean' ? p.edit : base[role][meta.id].edit,
        delete: typeof p.delete === 'boolean' ? p.delete : base[role][meta.id].delete,
        approve: typeof p.approve === 'boolean' ? p.approve : base[role][meta.id].approve,
        export: typeof p.export === 'boolean' ? p.export : base[role][meta.id].export,
      };
    }
  }
  // Safety guardrail: Admin can never lock themselves out of RBAC management
  base.Admin.rbac.view = true;
  base.Admin.rbac.edit = true;
  return base;
}

export function isLockedPermission(
  role: UserRole,
  page: NavPage,
  action: PermissionAction,
): boolean {
  return role === 'Admin' && page === 'rbac' && (action === 'view' || action === 'edit');
}

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && RBAC_ROLES.includes(value as UserRole);
}

/**
 * Mengembalikan daftar peran unik yang valid dalam urutan prioritas RBAC
 * (Admin > Supervisor > Finance > Karyawan). Minimal selalu berisi 1 peran.
 */
export function normalizeUserRoles(
  primaryRole?: unknown,
  extraRoles?: unknown,
): UserRole[] {
  const picked = new Set<UserRole>();
  if (Array.isArray(extraRoles)) {
    for (const r of extraRoles) {
      if (isValidRole(r)) picked.add(r);
    }
  }
  if (isValidRole(primaryRole)) {
    picked.add(primaryRole);
  }
  if (picked.size === 0) return ['Karyawan'];
  return RBAC_ROLES.filter((r) => picked.has(r));
}

export function getPrimaryRole(roles: UserRole[]): UserRole {
  const normalized = normalizeUserRoles(undefined, roles);
  return normalized[0] ?? 'Karyawan';
}

export function getUserRoles(
  user?: { role?: UserRole | string; roles?: UserRole[] | string[] } | null,
): UserRole[] {
  if (!user) return ['Karyawan'];
  return normalizeUserRoles(user.role, user.roles);
}

export function getEmployeeRoles(
  emp?: { appRole?: UserRole | string; appRoles?: UserRole[] | string[] } | null,
): UserRole[] {
  if (!emp) return ['Karyawan'];
  return normalizeUserRoles(emp.appRole, emp.appRoles);
}

export function formatRolesLabel(roles: UserRole[]): string {
  return normalizeUserRoles(undefined, roles).join(' + ');
}

export function hasPermission(
  matrix: RolePermissionMatrix | undefined,
  role: UserRole,
  page: NavPage,
  action: PermissionAction,
): boolean {
  if (isLockedPermission(role, page, action)) return true;
  const target = matrix?.[role]?.[page] ?? DEFAULT_ROLE_PERMISSIONS[role][page];
  if (!target) return false;
  // Non-view actions require view permission
  if (action !== 'view' && !target.view) return false;
  return Boolean(target[action]);
}

export function hasAnyPermission(
  matrix: RolePermissionMatrix | undefined,
  roles: UserRole | UserRole[],
  page: NavPage,
  action: PermissionAction,
): boolean {
  const list = Array.isArray(roles) ? roles : [roles];
  const effective = list.length > 0 ? list : (['Karyawan'] as UserRole[]);
  return effective.some((r) => hasPermission(matrix, r, page, action));
}

export function countAccessiblePages(
  matrix: RolePermissionMatrix,
  role: UserRole,
): number {
  return RBAC_PAGES.filter((p) => hasPermission(matrix, role, p.id, 'view')).length;
}

export function countAccessiblePagesForRoles(
  matrix: RolePermissionMatrix,
  roles: UserRole[],
): number {
  return RBAC_PAGES.filter((p) => hasAnyPermission(matrix, roles, p.id, 'view')).length;
}

