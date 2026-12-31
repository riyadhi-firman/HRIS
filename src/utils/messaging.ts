import { Employee, IncidentTicket, WorkTask } from '../types';
import { formatDisplayDateID } from './date';
import { formatRupiah, PayrollRow } from './payroll';

export function normalizeIndoPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function buildWhatsAppUrl(phone?: string, message = ''): string {
  const normalized = normalizeIndoPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) return `https://wa.me/?text=${encoded}`;
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildMailtoUrl(email = '', subject = '', body = ''): string {
  const safeEmail = encodeURIComponent(email.trim()).replace(/%40/g, '@');
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  return `mailto:${safeEmail}?${params.toString()}`;
}

export function formatShiftReminderMessage(
  companyName: string,
  employeeName: string,
  dateISO: string,
  shiftLabel: string,
): { subject: string; body: string } {
  return {
    subject: `[${companyName}] Pengingat Jadwal Shift — ${formatDisplayDateID(dateISO)}`,
    body: [
      `Halo ${employeeName},`,
      '',
      `Ini pengingat jadwal kerja Anda di ${companyName}:`,
      `• Tanggal : ${formatDisplayDateID(dateISO)}`,
      `• Shift   : ${shiftLabel}`,
      '',
      'Mohon hadir tepat waktu dan melakukan absensi via Portal Karyawan. Terima kasih.',
    ].join('\n'),
  };
}

export function formatTaskAssignmentMessage(
  companyName: string,
  task: WorkTask,
  assigneeNames: string[],
): { subject: string; body: string } {
  return {
    subject: `[${companyName}] Penugasan Pekerjaan: ${task.title}`,
    body: [
      `Halo tim ${assigneeNames.length ? assigneeNames.join(', ') : 'Teknisi'},`,
      '',
      `Anda mendapat penugasan pekerjaan dari ${companyName}:`,
      `• Judul     : ${task.title}`,
      `• Tanggal   : ${formatDisplayDateID(task.date)}`,
      `• Prioritas : ${task.priority}`,
      task.customerName ? `• Pelanggan : ${task.customerName}` : '',
      task.customerAddress ? `• Lokasi    : ${task.customerAddress}` : '',
      task.toolsMaterials ? `• Alat/Mat. : ${task.toolsMaterials}` : '',
      task.notes ? `• Catatan   : ${task.notes}` : '',
      '',
      'Mohon perbarui status pekerjaan di sistem setelah selesai. Terima kasih.',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export function formatTicketMessage(
  companyName: string,
  ticket: IncidentTicket,
  recipientType: 'teknisi' | 'pelanggan',
): { subject: string; body: string } {
  if (recipientType === 'pelanggan') {
    return {
      subject: `[${companyName}] Update Tiket ${ticket.ticketNumber} — ${ticket.status}`,
      body: [
        `Yth. PIC ${ticket.customerName || 'Pelanggan'},`,
        '',
        `Berikut pembaruan status tiket gangguan Anda di ${companyName}:`,
        `• No. Tiket : ${ticket.ticketNumber}`,
        `• Keluhan   : ${ticket.title}`,
        `• Prioritas : ${ticket.severity}`,
        `• Status    : ${ticket.status}`,
        ticket.resolutionNote ? `• Penanganan: ${ticket.resolutionNote}` : '',
        '',
        'Tim kami terus memantau hingga layanan kembali normal sepenuhnya. Terima kasih.',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }
  return {
    subject: `[${companyName}] Eskalasi Tiket ${ticket.ticketNumber} (${ticket.severity})`,
    body: [
      `Halo Tim Penanganan,`,
      '',
      `Mohon tindak lanjut tiket gangguan berikut:`,
      `• No. Tiket : ${ticket.ticketNumber}`,
      `• Pelanggan : ${ticket.customerName || '-'}`,
      `• Prioritas : ${ticket.severity} (Target SLA: ${ticket.slaTargetMinutes} mnt)`,
      `• Judul     : ${ticket.title}`,
      ticket.description ? `• Detail    : ${ticket.description}` : '',
      '',
      'Harap segera catat waktu respon & penyelesaian di menu Tiket & SLA.',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export function formatPayslipSummaryMessage(
  companyName: string,
  periodLabel: string,
  row: PayrollRow,
): { subject: string; body: string } {
  return {
    subject: `[${companyName}] Slip Gaji ${periodLabel} — ${row.name}`,
    body: [
      `Halo ${row.name},`,
      '',
      `Berikut ringkasan estimasi slip gaji Anda di ${companyName} periode ${periodLabel}:`,
      `• Kehadiran      : ${row.presentDays} hari (Telat: ${row.lateDays}, Alpha: ${row.alphaDays})`,
      `• Gaji Pokok     : ${formatRupiah(row.baseSalary)}`,
      `• Uang Lembur    : ${formatRupiah(row.overtimePay)} (${row.overtimeHours} jam)`,
      `• Bonus Piket    : ${formatRupiah(row.holidayDutyPay)}`,
      `• Total Potongan : -${formatRupiah(row.lateDeduction + row.alphaDeduction)}`,
      `• Gaji Bersih    : ${formatRupiah(row.netPay)}`,
      '',
      'Silakan cetak detail lengkap melalui Portal Karyawan. Terima kasih.',
    ].join('\n'),
  };
}

export function formatExpiryReminderMessage(
  companyName: string,
  emp: Employee,
  itemLabel: string,
  expiryDate: string,
  daysLeft: number,
): { subject: string; body: string } {
  const statusText =
    daysLeft < 0
      ? `telah berakhir ${Math.abs(daysLeft)} hari yang lalu`
      : `akan berakhir dalam ${daysLeft} hari`;
  return {
    subject: `[${companyName}] Pengingat ${itemLabel} — ${emp.name}`,
    body: [
      `Halo ${emp.name},`,
      '',
      `Kami mengingatkan bahwa ${itemLabel} Anda di ${companyName} ${statusText} (tanggal ${formatDisplayDateID(expiryDate)}).`,
      'Mohon segera berkoordinasi dengan HR/Supervisor untuk proses perpanjangan.',
      '',
      'Terima kasih.',
    ].join('\n'),
  };
}
