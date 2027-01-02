import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CreditCard,
  LogOut,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { CompanyProfile, Employee } from '../types';
import { compressSelfieFile, isSafeImageDataUrl } from '../utils/attendance';
import {
  getEmployeeProfileChecklist,
  getEmployeeProfileCompletionPct,
} from '../utils/employeeProfile';
import { LiveCameraCaptureModal } from './LiveCameraCaptureModal';

interface EmployeeProfileOnboardingModalProps {
  mode?: 'required' | 'edit';
  employee: Employee;
  divisionName?: string;
  company: CompanyProfile;
  onSave: (updated: Employee) => void;
  onLogout?: () => void;
  onClose?: () => void;
}

const RELATION_OPTIONS = ['Orang Tua', 'Pasangan (Suami/Istri)', 'Saudara Kandung', 'Kerabat', 'Lainnya'];
const BANK_SUGGESTIONS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'BTN', 'SeaBank', 'Dana/OVO'];

export const EmployeeProfileOnboardingModal: React.FC<EmployeeProfileOnboardingModalProps> = ({
  mode = 'required',
  employee,
  divisionName,
  company,
  onSave,
  onLogout,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [photoDataUrl, setPhotoDataUrl] = useState(employee.photoDataUrl ?? '');
  const [phone, setPhone] = useState(employee.phone ?? '');
  const [email, setEmail] = useState(employee.email ?? '');
  const [idCardNumber, setIdCardNumber] = useState(employee.idCardNumber ?? '');
  const [birthPlace, setBirthPlace] = useState(employee.birthPlace ?? '');
  const [birthDate, setBirthDate] = useState(employee.birthDate ?? '');
  const [gender, setGender] = useState<'Laki-laki' | 'Perempuan' | ''>(employee.gender ?? '');
  const [address, setAddress] = useState(employee.address ?? '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    employee.emergencyContactName ?? '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    employee.emergencyContactPhone ?? '',
  );
  const [emergencyContactRelation, setEmergencyContactRelation] = useState(
    employee.emergencyContactRelation || 'Orang Tua',
  );
  const [bankName, setBankName] = useState(employee.bankName ?? '');
  const [bankAccountNumber, setBankAccountNumber] = useState(employee.bankAccountNumber ?? '');
  const [bankAccountHolder, setBankAccountHolder] = useState(
    employee.bankAccountHolder || employee.name,
  );
  const [uploadError, setUploadError] = useState('');
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);

  const draftEmployee: Partial<Employee> = useMemo(
    () => ({
      ...employee,
      photoDataUrl: photoDataUrl || undefined,
      phone,
      email,
      idCardNumber,
      birthPlace,
      birthDate,
      gender: gender || undefined,
      address,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
    }),
    [
      employee,
      photoDataUrl,
      phone,
      email,
      idCardNumber,
      birthPlace,
      birthDate,
      gender,
      address,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
    ],
  );

  const checklist = useMemo(() => getEmployeeProfileChecklist(draftEmployee), [draftEmployee]);
  const progress = useMemo(() => getEmployeeProfileCompletionPct(draftEmployee), [draftEmployee]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      const compressed = await compressSelfieFile(file, 480, 0.78);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal memproses foto. Gunakan format JPG/PNG.',
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = checklist.filter((item) => item.required && !item.filled);
    if (missing.length > 0) {
      setSubmitErrors(missing.map((m) => m.label));
      return;
    }
    setSubmitErrors([]);
    const nowISO = new Date().toISOString();
    const updated: Employee = {
      ...employee,
      photoDataUrl,
      phone: phone.trim(),
      email: email.trim(),
      idCardNumber: idCardNumber.replace(/\D/g, ''),
      birthPlace: birthPlace.trim(),
      birthDate: birthDate.trim(),
      gender: gender as 'Laki-laki' | 'Perempuan',
      address: address.trim(),
      emergencyContactName: emergencyContactName.trim(),
      emergencyContactPhone: emergencyContactPhone.trim(),
      emergencyContactRelation: emergencyContactRelation.trim() || 'Keluarga',
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankAccountHolder: bankAccountHolder.trim() || employee.name,
      profileCompletedAt: employee.profileCompletedAt || nowISO,
    };
    onSave(updated);
  };

  const isRequired = mode === 'required';
  const hasValidPhoto = isSafeImageDataUrl(photoDataUrl);

  return (
    <div
      className={
        isRequired
          ? 'min-h-screen bg-slate-100 px-3 py-6 sm:px-6 sm:py-10'
          : 'fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-3 sm:p-5 backdrop-blur-[2px]'
      }
      onClick={!isRequired ? onClose : undefined}
    >
      <div
        className={`mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl ${
          isRequired ? '' : 'max-h-[92vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#163A6C] px-5 py-4 text-white sm:px-6 sm:py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <ShieldCheck className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                  {company.name || 'NetKerja'} · Data Karyawan
                </p>
                <h1 className="text-base font-extrabold sm:text-lg">
                  {isRequired
                    ? 'Lengkapi Profil Anda Terlebih Dahulu'
                    : 'Perbarui Profil & Foto Selfie Karyawan'}
                </h1>
                <p className="mt-0.5 text-xs text-blue-100">
                  {isRequired
                    ? 'Sebelum mengakses Portal Karyawan, silakan lengkapi foto selfie dan data pribadi wajib berikut.'
                    : 'Pastikan foto selfie, kontak darurat, dan data pribadi Anda selalu terbaru.'}
                </p>
              </div>
            </div>
            {!isRequired && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup form profil"
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Progress bar */}
          <div className="mt-4 rounded-xl bg-white/10 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-white">
                Progres Kelengkapan Data Wajib
              </span>
              <span className="font-mono font-bold tabular-nums text-emerald-300">
                {progress.requiredFilled}/{progress.requiredTotal} ({progress.pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress.pct === 100 ? 'bg-emerald-400' : 'bg-amber-300'
                }`}
                style={{ width: `${progress.pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <form
          id="employee-profile-form"
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6"
        >
          {/* Employee Identity Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div>
              <p className="font-bold text-slate-900">{employee.name}</p>
              <p className="text-slate-600">
                NIK: <span className="font-mono font-semibold">{employee.nik || '-'}</span> ·{' '}
                {employee.position}
                {divisionName ? ` · ${divisionName}` : ''}
              </p>
            </div>
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C]">
              Akun Karyawan
            </span>
          </div>

          {/* Validation error alert */}
          {submitErrors.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">Data wajib belum lengkap:</p>
                  <p className="mt-0.5 leading-relaxed">{submitErrors.join(', ')}.</p>
                </div>
              </div>
            </div>
          )}

          {/* Section 1: Foto Selfie Profil */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#163A6C]" />
                <h2 className="text-sm font-bold text-slate-900">
                  1. Foto Selfie Profil <span className="text-rose-600">*</span>
                </h2>
              </div>
              {hasValidPhoto && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Tersedia
                </span>
              )}
            </div>

            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
                {hasValidPhoto ? (
                  <img
                    src={photoDataUrl}
                    alt={`Foto selfie ${employee.name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                    <UserCircle2 className="h-10 w-10" />
                    <span className="mt-1 text-[10px] font-medium">Belum ada foto</span>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left">
                <p className="text-xs leading-relaxed text-slate-600">
                  Ambil foto selfie wajah dengan jelas dan pencahayaan cukup (tanpa masker atau
                  kacamata hitam). Foto ini digunakan sebagai identitas profil karyawan di sistem HR.
                </p>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0F2A50] cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    {hasValidPhoto ? 'Ambil Ulang Selfie' : 'Ambil Foto Selfie'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Unggah Foto
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
                {uploadError && (
                  <p className="text-[11px] font-medium text-rose-600">{uploadError}</p>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Data Pribadi & Kontak */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#163A6C]" />
              <h2 className="text-sm font-bold text-slate-900">
                2. Data Pribadi &amp; Kontak
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  No. HP / WhatsApp Aktif <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Aktif <span className="text-rose-600">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  No. KTP / NIK Kependudukan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={20}
                  value={idCardNumber}
                  onChange={(e) => setIdCardNumber(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="16 digit angka KTP"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jenis Kelamin <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Laki-laki', 'Perempuan'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setGender(opt)}
                      className={`h-10 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        gender === opt
                          ? 'border-[#163A6C] bg-[#163A6C] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tempat Lahir
                </label>
                <input
                  type="text"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Contoh: Bandung"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Lahir <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat Domisili Lengkap <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Kontak Darurat & Rekening Payroll */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-[#163A6C]" />
              <h2 className="text-sm font-bold text-slate-900">
                3. Kontak Darurat <span className="text-rose-600">*</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Kontak <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Nama keluarga terdekat"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Hubungan
                </label>
                <select
                  value={emergencyContactRelation}
                  onChange={(e) => setEmergencyContactRelation(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                >
                  {RELATION_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  No. HP Darurat <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                />
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2.5 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-bold text-slate-800">
                  Rekening Bank untuk Gaji / Reimbursement{' '}
                  <span className="font-normal text-slate-500">(Opsional)</span>
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nama Bank
                  </label>
                  <input
                    type="text"
                    list="bank-suggestions-list"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Contoh: BCA / Mandiri"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                  />
                  <datalist id="bank-suggestions-list">
                    {BANK_SUGGESTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nomor Rekening
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Nomor rekening"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Atas Nama Rekening
                  </label>
                  <input
                    type="text"
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    placeholder="Sesuai buku tabungan"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none focus:ring-2 focus:ring-[#163A6C]/15"
                  />
                </div>
              </div>
            </div>
          </section>
        </form>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          {isRequired && onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
          )}

          <button
            type="submit"
            form="employee-profile-form"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isRequired ? 'Simpan & Masuk ke Aplikasi' : 'Simpan Perubahan Profil'}
          </button>
        </div>
      </div>

      <LiveCameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Selfie Profil"
        defaultFacingMode="user"
        lockFrontCamera
        hintText="Kamera depan aktif otomatis. Posisikan wajah di tengah frame dengan pencahayaan cukup lalu tekan Ambil Foto."
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl) => {
          setPhotoDataUrl(dataUrl);
          setUploadError('');
        }}
      />
    </div>
  );
};
