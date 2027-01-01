import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { CompanyProfile, Employee, UserAccount } from '../types';
import {
  normalizeUsername,
  validatePassword,
  validateUsername,
} from '../utils/auth';

interface LoginViewProps {
  company: CompanyProfile;
  employees: Employee[];
  hasAccounts: boolean;
  onLogin: (username: string, password: string) => Promise<string | null>;
  onSetupFirstAdmin: (payload: {
    displayName: string;
    username: string;
    password: string;
    employeeId: string;
  }) => Promise<string | null>;
  lastCreatedAccount?: Pick<UserAccount, 'username'> | null;
}

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'Jadwal Shift & Pekerjaan',
    desc: 'Roster bulanan, preset rotasi NOC & MS/EOS, serta SPK lapangan.',
  },
  {
    icon: Users,
    title: 'SDM, Cuti & Payroll',
    desc: 'Absensi harian, pengajuan cuti/lembur, tukar shift, dan rekap gaji.',
  },
  {
    icon: ShieldCheck,
    title: 'Hak Akses Berbasis Peran',
    desc: 'Kontrol izin Admin, Supervisor, dan Karyawan hingga tingkat aksi.',
  },
];

function isSafeImageDataUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(url.trim());
}

export const LoginView: React.FC<LoginViewProps> = ({
  company,
  employees,
  hasAccounts,
  onLogin,
  onSetupFirstAdmin,
  lastCreatedAccount,
}) => {
  const isSetupMode = !hasAccounts;

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState(lastCreatedAccount?.username ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const safeLogo = isSafeImageDataUrl(company.logoDataUrl)
    ? company.logoDataUrl
    : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const uErr = validateUsername(username);
    if (uErr) {
      setError(uErr);
      return;
    }

    if (isSetupMode) {
      if (!displayName.trim()) {
        setError('Nama lengkap admin wajib diisi.');
        return;
      }
      const pErr = validatePassword(password);
      if (pErr) {
        setError(pErr);
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await onSetupFirstAdmin({
          displayName: displayName.trim(),
          username: normalizeUsername(username),
          password,
          employeeId,
        });
        if (res) setError(res);
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal membuat akun admin. Silakan coba lagi.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onLogin(normalizeUsername(username), password);
      if (res) setError(res);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memproses login. Silakan coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#163A6C] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07] bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] bg-[size:36px_36px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-sky-400/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          {safeLogo ? (
            <img
              src={safeLogo}
              alt={company.name}
              className="h-10 w-10 rounded-lg bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xl font-extrabold tracking-tight text-white">
              NetKerja
            </p>
            {company.name && company.name !== 'Nama Perusahaan' && (
              <p className="truncate text-xs text-blue-100/80">{company.name}</p>
            )}
          </div>
        </div>

        <div className="relative z-10 my-10 space-y-6">
          <div>
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
              Operasional tim & SDM dalam satu ruang kerja.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-blue-100/85">
              Kelola jadwal shift NOC &amp; lapangan, tugas operasional, tiket SLA, inventory perangkat ISP, absensi, cuti, lembur, dan hak akses peran dalam satu sistem.
            </p>
          </div>

          <div className="space-y-4 border-t border-white/15 pt-6">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                    <Icon className="h-4 w-4 text-sky-200" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{feat.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-blue-100/75">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-blue-100/75">
          <Lock className="h-3.5 w-3.5 shrink-0 text-sky-200" />
          <span>
            Mode lokal browser: kata sandi disimpan dalam bentuk hash terenkripsi (PBKDF2) di perangkat ini.
          </span>
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            {safeLogo ? (
              <img
                src={safeLogo}
                alt={company.name}
                className="h-9 w-9 rounded-lg border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#163A6C] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}
            <div>
              <p className="text-lg font-extrabold tracking-tight text-[#163A6C]">
                NetKerja
              </p>
              {company.name && company.name !== 'Nama Perusahaan' && (
                <p className="text-xs text-slate-500">{company.name}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#163A6C]/8 text-[#163A6C]">
                {isSetupMode ? (
                  <UserCheck className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {isSetupMode ? 'Buat Akun Admin Pertama' : 'Masuk ke NetKerja'}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                {isSetupMode
                  ? 'Belum ada akun terdaftar. Buat akun Administrator untuk mulai mengelola data dan pengguna.'
                  : 'Masukkan username dan kata sandi akun Anda untuk melanjutkan.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSetupMode && employees.length > 0 && (
                <label className="block rounded-lg border border-slate-200 bg-slate-50/80 p-3">
                  <span className="mb-1.5 block text-xs font-bold text-slate-800">
                    Muat dari Data Karyawan (Opsional)
                  </span>
                  <select
                    value={employeeId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setEmployeeId(id);
                      const emp = employees.find((x) => x.id === id);
                      if (emp) {
                        setDisplayName(emp.name);
                        const emailPrefix = emp.email?.includes('@')
                          ? emp.email.split('@')[0]
                          : '';
                        const slug = (emailPrefix || emp.name)
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '.')
                          .replace(/^\.+|\.+$/g, '')
                          .slice(0, 24);
                        if (slug.length >= 3) setUsername(slug);
                      }
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15 cursor-pointer"
                  >
                    <option value="">-- Pilih karyawan untuk isi otomatis --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.nik || emp.position})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {isSetupMode && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">
                    Nama Lengkap Admin
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    autoComplete="name"
                    required
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                  />
                </label>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Username
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: admin"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Kata Sandi
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isSetupMode ? 'Minimal 6 karakter' : 'Masukkan kata sandi'
                    }
                    autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                    required
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              {isSetupMode && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-slate-700">
                      Konfirmasi Kata Sandi
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      autoComplete="new-password"
                      required
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                    />
                  </label>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#163A6C] px-4 text-sm font-bold text-white transition-colors hover:bg-[#0F2A50] disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSetupMode ? 'Buat Akun Admin & Masuk' : 'Masuk'}
              </button>
            </form>

            <p className="mt-5 border-t border-slate-100 pt-4 text-center text-xs leading-relaxed text-slate-500">
              {isSetupMode
                ? 'Setelah masuk, Anda dapat menambah akun Supervisor atau Karyawan di menu Hak Akses (RBAC) → Akun User.'
                : 'Butuh akun baru atau lupa kata sandi? Hubungi Administrator untuk mengatur di menu Hak Akses (RBAC) → Akun User.'}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 text-center">
            <p className="text-xs font-bold text-slate-700">Unduh Aplikasi Android (NetKerja)</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <a
                href="/downloads/netkerja-android-arm64.apk"
                download
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white no-underline hover:bg-[#0F2A50]"
              >
                <Download className="h-4 w-4" />
                Android ARM64 (64-bit)
              </a>
              <a
                href="/downloads/netkerja-android-arm32.apk"
                download
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 no-underline hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Android ARM32 (32-bit)
              </a>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-400 lg:hidden">
            Mode lokal browser: kata sandi di-hash (PBKDF2) dan disimpan di perangkat ini.
          </p>
        </div>
      </main>
    </div>
  );
};
