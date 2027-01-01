import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Division,
  Employee,
  NavPage,
  PermissionAction,
  RolePermissionMatrix,
  UserAccount,
  UserRole,
} from '../types';
import {
  ACTION_LABELS,
  countAccessiblePages,
  hasPermission,
  isLockedPermission,
  RBAC_PAGES,
  RBAC_ROLES,
} from '../utils/rbac';
import {
  normalizeUsername,
  validatePassword,
  validateUsername,
} from '../utils/auth';

interface RbacViewProps {
  rolePermissions: RolePermissionMatrix;
  divisions: Division[];
  employees: Employee[];
  userAccounts: UserAccount[];
  currentUserId: string | null;
  activeRole: UserRole;
  activeEmployeeId: string;
  onTogglePermission: (
    role: UserRole,
    page: NavPage,
    action: PermissionAction,
    value: boolean,
  ) => void;
  onSetRowPermissions: (role: UserRole, page: NavPage, enabled: boolean) => void;
  onRestoreDefaults: () => void;
  onChangeEmployeeRole: (employeeId: string, role: UserRole) => void;
  onSimulateEmployee: (employee: Employee) => void;
  onCreateAccount: (payload: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
    employeeId: string;
    status: 'Aktif' | 'Nonaktif';
  }) => Promise<string | null>;
  onUpdateAccount: (payload: {
    id: string;
    username: string;
    displayName: string;
    password?: string;
    role: UserRole;
    employeeId: string;
    status: 'Aktif' | 'Nonaktif';
  }) => Promise<string | null>;
  onDeleteAccount: (accountId: string) => void;
}

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'export',
];

const ROLE_DESC: Record<UserRole, string> = {
  Admin: 'Akses penuh manajemen perusahaan, payroll, audit, dan pengaturan hak akses.',
  Supervisor: 'Akses operasional, penjadwalan, master data, dan persetujuan cuti/lembur.',
  Karyawan: 'Akses mandiri ke portal pribadi, jadwal shift, pengajuan cuti, dan lembur.',
};

const ROLE_BADGE: Record<UserRole, string> = {
  Admin: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  Supervisor: 'border-blue-200 bg-blue-50 text-blue-800',
  Karyawan: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

export const RbacView: React.FC<RbacViewProps> = ({
  rolePermissions,
  divisions,
  employees,
  userAccounts,
  currentUserId,
  activeRole,
  activeEmployeeId,
  onTogglePermission,
  onSetRowPermissions,
  onRestoreDefaults,
  onChangeEmployeeRole,
  onSimulateEmployee,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
}) => {
  const [tab, setTab] = useState<'matrix' | 'users' | 'accounts'>('accounts');
  const [selectedRole, setSelectedRole] = useState<UserRole>('Supervisor');
  const [confirmRestore, setConfirmRestore] = useState(false);

  // Employee role tab filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [divFilter, setDivFilter] = useState('all');

  // Account modal state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [accUsername, setAccUsername] = useState('');
  const [accDisplayName, setAccDisplayName] = useState('');
  const [accRole, setAccRole] = useState<UserRole>('Karyawan');
  const [accEmployeeId, setAccEmployeeId] = useState('');
  const [accStatus, setAccStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [accPassword, setAccPassword] = useState('');
  const [accShowPassword, setAccShowPassword] = useState(false);
  const [accError, setAccError] = useState('');
  const [accSaving, setAccSaving] = useState(false);
  const [accSearch, setAccSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Akun yang tersimpan di server backend (dipakai login aplikasi Android).
  const [serverAccounts, setServerAccounts] = useState<
    Array<{ id: string; username: string; displayName: string; role: string; status: string; lastLoginAt: string | null; createdAt: string }>
  >([]);
  const [serverAccountsError, setServerAccountsError] = useState('');
  const [serverAccountsLoading, setServerAccountsLoading] = useState(false);
  useEffect(() => {
    if (tab !== 'accounts') return;
    let token = '';
    try {
      token = window.localStorage.getItem('nk_api_token') ?? '';
    } catch {
      token = '';
    }
    if (!token) return;
    setServerAccountsLoading(true);
    setServerAccountsError('');
    void fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((body) => {
        if (body && body.ok && Array.isArray(body.users)) setServerAccounts(body.users);
        else setServerAccountsError((body && body.error) || 'Gagal memuat akun server.');
      })
      .catch(() => setServerAccountsError('Tidak dapat menghubungi server.'))
      .finally(() => setServerAccountsLoading(false));
  }, [tab, userAccounts]);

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

  const accountByEmployeeMap = useMemo(() => {
    const m = new Map<string, UserAccount>();
    userAccounts.forEach((a) => {
      if (a.employeeId) m.set(a.employeeId, a);
    });
    return m;
  }, [userAccounts]);

  const sortedEmployeesForPicker = useMemo(
    () =>
      employees.slice().sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Aktif' ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    [employees],
  );

  const suggestUsernameFromEmployee = (emp: Employee, excludeAccountId?: string): string => {
    const taken = new Set(
      userAccounts
        .filter((a) => a.id !== excludeAccountId)
        .map((a) => normalizeUsername(a.username)),
    );
    const emailPrefix = emp.email?.includes('@')
      ? emp.email.split('@')[0]
      : '';
    const rawBase = (emailPrefix || emp.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 24);
    const base = rawBase.length >= 3 ? rawBase : `user.${(emp.nik || 'baru').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (!taken.has(base)) return base;
    let i = 2;
    while (taken.has(`${base}${i}`)) i += 1;
    return `${base}${i}`;
  };

  const applyEmployeeSelection = (empId: string) => {
    setAccEmployeeId(empId);
    const emp = empMap.get(empId);
    if (!emp || editingAccount) return;
    setAccDisplayName(emp.name);
    setAccRole(emp.appRole ?? 'Karyawan');
    setAccUsername(suggestUsernameFromEmployee(emp));
    setAccStatus(emp.status === 'Aktif' ? 'Aktif' : 'Nonaktif');
    setAccError('');
  };

  const activeAdminCount = useMemo(
    () => userAccounts.filter((a) => a.role === 'Admin' && a.status === 'Aktif').length,
    [userAccounts],
  );

  const filteredAccounts = useMemo(() => {
    const q = accSearch.trim().toLowerCase();
    return userAccounts
      .filter((a) => {
        if (!q) return true;
        const empName = empMap.get(a.employeeId)?.name ?? '';
        return (
          a.username.toLowerCase().includes(q) ||
          a.displayName.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q) ||
          empName.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => a.username.localeCompare(b.username));
  }, [userAccounts, accSearch, empMap]);

  const openAddAccount = (preselectEmployee?: Employee) => {
    setEditingAccount(null);
    setAccPassword('');
    setAccShowPassword(false);
    setAccError('');
    if (preselectEmployee) {
      setAccEmployeeId(preselectEmployee.id);
      setAccDisplayName(preselectEmployee.name);
      setAccRole(preselectEmployee.appRole ?? 'Karyawan');
      setAccUsername(suggestUsernameFromEmployee(preselectEmployee));
      setAccStatus(preselectEmployee.status === 'Aktif' ? 'Aktif' : 'Nonaktif');
    } else {
      setAccUsername('');
      setAccDisplayName('');
      setAccRole('Karyawan');
      setAccEmployeeId('');
      setAccStatus('Aktif');
    }
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc: UserAccount) => {
    setEditingAccount(acc);
    setAccUsername(acc.username);
    setAccDisplayName(acc.displayName);
    setAccRole(acc.role);
    setAccEmployeeId(acc.employeeId);
    setAccStatus(acc.status);
    setAccPassword('');
    setAccShowPassword(false);
    setAccError('');
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccError('');

    const uErr = validateUsername(accUsername);
    if (uErr) {
      setAccError(uErr);
      return;
    }
    if (!accDisplayName.trim()) {
      setAccError('Nama tampilan wajib diisi.');
      return;
    }
    if (!editingAccount || accPassword.length > 0) {
      const pErr = validatePassword(accPassword);
      if (pErr) {
        setAccError(pErr);
        return;
      }
    }
    if (
      editingAccount &&
      editingAccount.role === 'Admin' &&
      editingAccount.status === 'Aktif' &&
      activeAdminCount <= 1 &&
      (accRole !== 'Admin' || accStatus !== 'Aktif')
    ) {
      setAccError('Minimal harus ada 1 akun Admin aktif.');
      return;
    }

    setAccSaving(true);
    try {
      const err = editingAccount
        ? await onUpdateAccount({
            id: editingAccount.id,
            username: normalizeUsername(accUsername),
            displayName: accDisplayName.trim(),
            password: accPassword || undefined,
            role: accRole,
            employeeId: accEmployeeId,
            status: accStatus,
          })
        : await onCreateAccount({
            username: normalizeUsername(accUsername),
            displayName: accDisplayName.trim(),
            password: accPassword,
            role: accRole,
            employeeId: accEmployeeId,
            status: accStatus,
          });
      if (err) {
        setAccError(err);
        return;
      }
      setAccountModalOpen(false);
    } finally {
      setAccSaving(false);
    }
  };

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = { Admin: 0, Supervisor: 0, Karyawan: 0 };
    employees.forEach((e) => {
      const r: UserRole = e.appRole ?? 'Karyawan';
      counts[r] += 1;
    });
    return counts;
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .filter((e) => {
        const r: UserRole = e.appRole ?? 'Karyawan';
        if (roleFilter !== 'all' && r !== roleFilter) return false;
        if (divFilter !== 'all' && e.divisionId !== divFilter) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          (e.nik ?? '').toLowerCase().includes(q) ||
          (e.position ?? '').toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, roleFilter, divFilter, search]);

  const groupedPages = useMemo(() => {
    const groups: Array<{ group: string; pages: typeof RBAC_PAGES }> = [];
    for (const page of RBAC_PAGES) {
      let bucket = groups.find((g) => g.group === page.group);
      if (!bucket) {
        bucket = { group: page.group, pages: [] };
        groups.push(bucket);
      }
      bucket.pages.push(page);
    }
    return groups;
  }, []);

  return (
    <div className="space-y-4">
      {/* Local RBAC info banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-blue-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#163A6C]" />
        <p className="leading-relaxed">
          <strong>Akun Login & RBAC Lokal (Browser):</strong> Buat akun login di tab <strong>Akun User</strong>, atur izin halaman & aksi di tab <strong>Matriks Hak Akses</strong>, dan simulasikan peran karyawan. Kata sandi disimpan dalam bentuk hash PBKDF2 di browser perangkat ini (tanpa server cloud).
        </p>
      </div>

      {/* Role KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {RBAC_ROLES.map((role) => {
          const pagesAllowed = countAccessiblePages(rolePermissions, role);
          const isSelected = tab === 'matrix' && selectedRole === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => {
                setTab('matrix');
                setSelectedRole(role);
              }}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#163A6C] bg-[#163A6C]/5 ring-1 ring-[#163A6C]/25'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${ROLE_BADGE[role]}`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {role}
                </span>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-700">
                  {pagesAllowed}/{RBAC_PAGES.length} menu
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-snug text-slate-600">{ROLE_DESC[role]}</p>
              <p className="mt-2 text-[11px] font-semibold text-slate-500">
                {roleCounts[role]} karyawan ditetapkan
              </p>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('accounts')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'accounts'
                ? 'bg-[#163A6C] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Akun User ({userAccounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'matrix'
                ? 'bg-[#163A6C] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Matriks Hak Akses
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'users'
                ? 'bg-[#163A6C] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Peran Karyawan ({employees.length})
          </button>
        </div>

        {tab === 'accounts' && (
          <button
            type="button"
            onClick={() => openAddAccount()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Akun User
          </button>
        )}

        {tab === 'matrix' && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmRestore ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs">
                <span className="font-semibold text-amber-900">Reset semua peran ke bawaan?</span>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaults();
                    setConfirmRestore(false);
                  }}
                  className="rounded bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-amber-700 cursor-pointer"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(false)}
                  className="rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRestore(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Pulihkan Bawaan
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tab 0: User Accounts */}
      {tab === 'accounts' ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={accSearch}
                onChange={(e) => setAccSearch(e.target.value)}
                placeholder="Cari username, nama, peran..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-500">
              {activeAdminCount} Admin aktif · {userAccounts.filter((a) => a.status === 'Aktif').length} akun aktif
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    <th className="w-10 border-b border-slate-200 px-3 py-2.5 text-center">No</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Username</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Nama Tampilan</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Tautan Karyawan</th>
                    <th className="w-28 border-b border-slate-200 px-3 py-2.5 text-center">Peran</th>
                    <th className="w-24 border-b border-slate-200 px-3 py-2.5 text-center">Status</th>
                    <th className="w-36 border-b border-slate-200 px-3 py-2.5">Login Terakhir</th>
                    <th className="w-36 border-b border-slate-200 px-3 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        Belum ada akun user yang cocok. Klik <strong>Buat Akun User</strong> untuk menambah akun baru.
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((acc, idx) => {
                      const isSelf = acc.id === currentUserId;
                      const isLastActiveAdmin =
                        acc.role === 'Admin' && acc.status === 'Aktif' && activeAdminCount <= 1;
                      const linkedEmp = empMap.get(acc.employeeId);
                      const lastLoginText = acc.lastLoginAt
                        ? new Date(acc.lastLoginAt).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Belum pernah';
                      return (
                        <tr key={acc.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-900">
                                {acc.username}
                              </span>
                              {isSelf && (
                                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-[#163A6C]">
                                  Anda
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-800">
                            {acc.displayName}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {linkedEmp ? `${linkedEmp.name} (${linkedEmp.nik || '-'})` : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE[acc.role]}`}
                            >
                              {acc.role}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${
                                acc.status === 'Aktif'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-500'
                              }`}
                            >
                              {acc.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                            {lastLoginText}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {confirmDeleteId === acc.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteAccount(acc.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditAccount(acc)}
                                  title="Edit akun / reset sandi"
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSelf || isLastActiveAdmin}
                                  onClick={() => setConfirmDeleteId(acc.id)}
                                  title={
                                    isSelf
                                      ? 'Tidak bisa menghapus akun yang sedang dipakai'
                                      : isLastActiveAdmin
                                        ? 'Minimal harus ada 1 akun Admin aktif'
                                        : 'Hapus akun'
                                  }
                                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {serverAccountsLoading || serverAccountsError || serverAccounts.length > 0 ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">Akun Server (Aplikasi Android)</h3>
                <span className="text-[11px] text-slate-500">{serverAccounts.length} akun di database</span>
              </div>
              {serverAccountsError ? (
                <p className="text-xs text-rose-600">{serverAccountsError}</p>
              ) : serverAccounts.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada akun di server. Akun lokal disinkronkan otomatis setelah login lewat API.</p>
              ) : (
                <div className="roster-scroll overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <th className="border-b border-slate-200 px-3 py-2">Username</th>
                        <th className="border-b border-slate-200 px-3 py-2">Nama</th>
                        <th className="w-24 border-b border-slate-200 px-3 py-2 text-center">Peran</th>
                        <th className="w-20 border-b border-slate-200 px-3 py-2 text-center">Status</th>
                        <th className="w-40 border-b border-slate-200 px-3 py-2">Login Terakhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {serverAccounts.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-800">@{a.username}</td>
                          <td className="px-3 py-2 text-slate-700">{a.displayName}</td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE[(a.role as UserRole) ?? 'Karyawan'] ?? ROLE_BADGE.Karyawan}`}>
                              {a.role}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${a.status === 'Aktif' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>
                              {a.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{a.lastLoginAt ? a.lastLoginAt.slice(0, 16).replace('T', ' ') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </section>
      ) : tab === 'matrix' ? (
        /* Tab 1: Permission Matrix */
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              <h3 className="text-sm font-bold">
                Konfigurasi Izin untuk Peran: {selectedRole}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {RBAC_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRole(r)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedRole === r
                      ? 'bg-white text-[#163A6C]'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="border-b border-slate-200 px-4 py-2.5 text-left font-bold">
                    Modul / Halaman
                  </th>
                  {ALL_ACTIONS.map((action) => (
                    <th
                      key={action}
                      className="w-20 border-b border-slate-200 px-2 py-2.5 text-center font-bold"
                    >
                      {ACTION_LABELS[action]}
                    </th>
                  ))}
                  <th className="w-28 border-b border-slate-200 px-3 py-2.5 text-center font-bold">
                    Cepat
                  </th>
                </tr>
              </thead>
              <tbody>
                {groupedPages.map((group) => (
                  <React.Fragment key={group.group}>
                    <tr className="bg-slate-50">
                      <td
                        colSpan={ALL_ACTIONS.length + 2}
                        className="border-y border-slate-200 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500"
                      >
                        {group.group}
                      </td>
                    </tr>
                    {group.pages.map((meta) => {
                      const canView = hasPermission(
                        rolePermissions,
                        selectedRole,
                        meta.id,
                        'view',
                      );
                      const allEnabled = meta.actions.every((a) =>
                        hasPermission(rolePermissions, selectedRole, meta.id, a),
                      );
                      const rowHasLock = meta.actions.some((a) =>
                        isLockedPermission(selectedRole, meta.id, a),
                      );

                      return (
                        <tr key={meta.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            <div className="flex items-center gap-2">
                              <span>{meta.label}</span>
                              {rowHasLock && (
                                <span
                                  title="Izin inti Admin dikunci agar tidak terkunci dari pengaturan RBAC"
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600"
                                >
                                  <Lock className="h-2.5 w-2.5" />
                                  Inti
                                </span>
                              )}
                            </div>
                          </td>
                          {ALL_ACTIONS.map((action) => {
                            const supported = meta.actions.includes(action);
                            if (!supported) {
                              return (
                                <td key={action} className="px-2 py-2.5 text-center text-slate-300">
                                  —
                                </td>
                              );
                            }
                            const locked = isLockedPermission(selectedRole, meta.id, action);
                            const checked = hasPermission(
                              rolePermissions,
                              selectedRole,
                              meta.id,
                              action,
                            );
                            const disabled = locked || (action !== 'view' && !canView);

                            return (
                              <td key={action} className="px-2 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={(e) =>
                                    onTogglePermission(
                                      selectedRole,
                                      meta.id,
                                      action,
                                      e.target.checked,
                                    )
                                  }
                                  aria-label={`${selectedRole} ${meta.label} ${ACTION_LABELS[action]}`}
                                  className="h-4 w-4 rounded border-slate-300 accent-[#163A6C] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                onSetRowPermissions(selectedRole, meta.id, !allEnabled)
                              }
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              {allEnabled ? 'Kosongkan' : 'Pilih Semua'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Tab 2: Employee Role Assignment */
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIK, jabatan..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              aria-label="Filter peran"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Peran</option>
              {RBAC_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={divFilter}
              onChange={(e) => setDivFilter(e.target.value)}
              aria-label="Filter divisi"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code ? `${d.code} — ${d.name}` : d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    <th className="w-10 border-b border-slate-200 px-3 py-2.5 text-center">No</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Karyawan</th>
                    <th className="border-b border-slate-200 px-3 py-2.5">Divisi / Jabatan</th>
                    <th className="w-24 border-b border-slate-200 px-3 py-2.5 text-center">Status</th>
                    <th className="w-40 border-b border-slate-200 px-3 py-2.5">Peran RBAC</th>
                    <th className="w-52 border-b border-slate-200 px-3 py-2.5 text-center">
                      Akun & Simulasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Belum ada data karyawan yang sesuai. Tambahkan karyawan di menu <strong>Data Karyawan</strong> terlebih dahulu.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp, idx) => {
                      const assignedRole: UserRole = emp.appRole ?? 'Karyawan';
                      const linkedAcc = accountByEmployeeMap.get(emp.id);
                      const isCurrentSim =
                        activeEmployeeId === emp.id && activeRole === assignedRole;
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-slate-900">{emp.name}</p>
                            <p className="font-mono text-[10px] text-slate-500">{emp.nik || '-'}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-800">
                              {divMap.get(emp.divisionId)?.name ?? '-'}
                            </p>
                            <p className="text-[11px] text-slate-500">{emp.position || '-'}</p>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${
                                emp.status === 'Aktif'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-500'
                              }`}
                            >
                              {emp.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              value={assignedRole}
                              onChange={(e) =>
                                onChangeEmployeeRole(emp.id, e.target.value as UserRole)
                              }
                              aria-label={`Peran ${emp.name}`}
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                            >
                              {RBAC_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              {linkedAcc ? (
                                <button
                                  type="button"
                                  onClick={() => openEditAccount(linkedAcc)}
                                  title={`Edit akun @${linkedAcc.username}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  <KeyRound className="h-3 w-3 text-[#163A6C]" />
                                  @{linkedAcc.username}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openAddAccount(emp)}
                                  title={`Buat akun login untuk ${emp.name}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#163A6C] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  Akun
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSimulateEmployee(emp)}
                                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  isCurrentSim
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-[#163A6C]/25 bg-white text-[#163A6C] hover:bg-[#163A6C] hover:text-white'
                                }`}
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {isCurrentSim ? 'Aktif' : 'Uji'}
                              </button>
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
        </section>
      )}

      {/* Create / Edit User Account Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingAccount ? 'Edit Akun User' : 'Buat Akun User Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {accError && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {accError}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
                <label className="block">
                  <span className="mb-1.5 block font-bold text-slate-800">
                    Muat dari Data Karyawan
                  </span>
                  <select
                    value={accEmployeeId}
                    onChange={(e) => applyEmployeeSelection(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="">
                      {employees.length === 0
                        ? '-- Belum ada data karyawan --'
                        : '-- Pilih karyawan untuk isi otomatis --'}
                    </option>
                    {sortedEmployeesForPicker.map((emp) => {
                      const existing = accountByEmployeeMap.get(emp.id);
                      const isLinkedElsewhere =
                        Boolean(existing) && existing?.id !== editingAccount?.id;
                      const divName = divMap.get(emp.divisionId)?.name;
                      return (
                        <option
                          key={emp.id}
                          value={emp.id}
                          disabled={!editingAccount && isLinkedElsewhere}
                        >
                          {emp.name}
                          {divName ? ` — ${divName}` : ''}
                          {emp.nik ? ` (${emp.nik})` : ''}
                          {isLinkedElsewhere
                            ? ` [Sudah punya akun @${existing?.username}]`
                            : emp.status === 'Nonaktif'
                              ? ' [Nonaktif]'
                              : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>

                {accEmployeeId && empMap.get(accEmployeeId) ? (
                  (() => {
                    const emp = empMap.get(accEmployeeId)!;
                    const divName = divMap.get(emp.divisionId)?.name ?? '-';
                    return (
                      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                        <p className="truncate">
                          <span className="text-slate-400">NIK:</span>{' '}
                          <span className="font-mono font-semibold text-slate-800">
                            {emp.nik || '-'}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="text-slate-400">Divisi:</span>{' '}
                          <span className="font-semibold text-slate-800">{divName}</span>
                        </p>
                        <p className="truncate">
                          <span className="text-slate-400">Jabatan:</span>{' '}
                          <span className="font-semibold text-slate-800">
                            {emp.position || '-'}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="text-slate-400">Email:</span>{' '}
                          <span className="font-semibold text-slate-800">
                            {emp.email || '-'}
                          </span>
                        </p>
                      </div>
                    );
                  })()
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {employees.length === 0
                      ? 'Belum ada data karyawan. Anda tetap bisa mengisi manual, atau tambahkan di menu Data Karyawan.'
                      : 'Memilih karyawan otomatis mengisi Nama Tampilan, Username, Peran RBAC, dan Status.'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Username</span>
                  <input
                    type="text"
                    value={accUsername}
                    onChange={(e) => setAccUsername(e.target.value)}
                    placeholder="cth: budi.santoso"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Peran RBAC</span>
                  <select
                    value={accRole}
                    onChange={(e) => setAccRole(e.target.value as UserRole)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-semibold focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {RBAC_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Nama Tampilan</span>
                <input
                  type="text"
                  value={accDisplayName}
                  onChange={(e) => setAccDisplayName(e.target.value)}
                  placeholder="Nama lengkap pengguna"
                  required
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">
                    {editingAccount ? 'Kata Sandi Baru (opsional)' : 'Kata Sandi'}
                  </span>
                  <div className="relative">
                    <input
                      type={accShowPassword ? 'text' : 'password'}
                      value={accPassword}
                      onChange={(e) => setAccPassword(e.target.value)}
                      placeholder={
                        editingAccount ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'
                      }
                      autoComplete="new-password"
                      required={!editingAccount}
                      className="h-9 w-full rounded-lg border border-slate-300 pl-3 pr-9 focus:border-[#163A6C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setAccShowPassword((prev) => !prev)}
                      aria-label="Lihat atau sembunyikan kata sandi"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {accShowPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Status</span>
                  <select
                    value={accStatus}
                    onChange={(e) => setAccStatus(e.target.value as 'Aktif' | 'Nonaktif')}
                    disabled={editingAccount?.id === currentUserId}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none disabled:opacity-50 cursor-pointer"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={accSaving}
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] disabled:opacity-60 cursor-pointer"
                >
                  {accSaving ? 'Menyimpan...' : editingAccount ? 'Simpan Perubahan' : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
