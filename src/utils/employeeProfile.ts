import type { Employee } from '../types';
import { isSafeImageDataUrl } from './attendance';

export interface ProfileChecklistItem {
  key: string;
  label: string;
  required: boolean;
  filled: boolean;
}

export function getEmployeeProfileChecklist(emp: Partial<Employee>): ProfileChecklistItem[] {
  const hasPhoto = isSafeImageDataUrl(emp.photoDataUrl);
  const hasPhone = Boolean((emp.phone ?? '').trim().length >= 8);
  const hasEmail = Boolean(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((emp.email ?? '').trim()));
  const cleanIdCard = (emp.idCardNumber ?? '').replace(/\D/g, '');
  const hasIdCard = cleanIdCard.length >= 10;
  const hasBirthDate = Boolean(/^\d{4}-\d{2}-\d{2}$/.test((emp.birthDate ?? '').trim()));
  const hasGender = emp.gender === 'Laki-laki' || emp.gender === 'Perempuan';
  const hasAddress = Boolean((emp.address ?? '').trim().length >= 8);
  const hasEmergencyName = Boolean((emp.emergencyContactName ?? '').trim().length >= 2);
  const hasEmergencyPhone = Boolean((emp.emergencyContactPhone ?? '').trim().length >= 8);
  const hasBank = Boolean(
    (emp.bankName ?? '').trim() && (emp.bankAccountNumber ?? '').trim().length >= 6,
  );

  return [
    { key: 'photoDataUrl', label: 'Foto selfie profil', required: true, filled: hasPhoto },
    { key: 'phone', label: 'No. HP / WhatsApp aktif', required: true, filled: hasPhone },
    { key: 'email', label: 'Email aktif', required: true, filled: hasEmail },
    { key: 'idCardNumber', label: 'No. KTP / Identitas', required: true, filled: hasIdCard },
    { key: 'birthDate', label: 'Tanggal lahir', required: true, filled: hasBirthDate },
    { key: 'gender', label: 'Jenis kelamin', required: true, filled: hasGender },
    { key: 'address', label: 'Alamat domisili lengkap', required: true, filled: hasAddress },
    { key: 'emergencyContactName', label: 'Nama kontak darurat', required: true, filled: hasEmergencyName },
    { key: 'emergencyContactPhone', label: 'No. HP kontak darurat', required: true, filled: hasEmergencyPhone },
    { key: 'bank', label: 'Rekening bank payroll (opsional)', required: false, filled: hasBank },
  ];
}

export function isEmployeeProfileComplete(emp: Employee | null | undefined): boolean {
  if (!emp) return false;
  return getEmployeeProfileChecklist(emp)
    .filter((item) => item.required)
    .every((item) => item.filled);
}

export function getEmployeeProfileCompletionPct(emp: Partial<Employee>): {
  requiredFilled: number;
  requiredTotal: number;
  pct: number;
} {
  const required = getEmployeeProfileChecklist(emp).filter((item) => item.required);
  const requiredFilled = required.filter((item) => item.filled).length;
  const requiredTotal = required.length;
  const pct = requiredTotal > 0 ? Math.round((requiredFilled / requiredTotal) * 100) : 100;
  return { requiredFilled, requiredTotal, pct };
}
