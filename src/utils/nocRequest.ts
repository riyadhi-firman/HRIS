import { NocJobRequest, NocJobRequestStatus } from '../types';

export const NOC_REQUEST_STATUSES: NocJobRequestStatus[] = [
  'Menunggu Jadwal',
  'Dijadwalkan',
  'Selesai',
  'Ditolak',
];

export const NOC_REQUEST_STATUS_STYLE: Record<
  NocJobRequestStatus,
  { badge: string; label: string }
> = {
  'Menunggu Jadwal': {
    badge: 'border-amber-300 bg-amber-50 text-amber-900',
    label: 'Menunggu Jadwal',
  },
  Dijadwalkan: {
    badge: 'border-blue-300 bg-blue-50 text-blue-800',
    label: 'Dijadwalkan',
  },
  Selesai: {
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    label: 'Selesai',
  },
  Ditolak: {
    badge: 'border-rose-300 bg-rose-50 text-rose-800',
    label: 'Ditolak',
  },
};

export const NOC_PREFERRED_WINDOWS: string[] = [
  'Segera / Urgent',
  'Pagi (08:00 - 12:00)',
  'Siang (12:00 - 17:00)',
  'Malam (18:00 - 22:00)',
  'Fleksibel',
];

export function generateNocRequestNumber(
  existing: NocJobRequest[],
  dateISO: string,
): string {
  const ym = /^\d{4}-\d{2}/.test(dateISO)
    ? dateISO.slice(0, 7).replace('-', '')
    : new Date().toISOString().slice(0, 7).replace('-', '');
  const prefix = `NOC-${ym}-`;
  let maxSeq = 0;
  for (const r of existing) {
    if (r.requestNumber.startsWith(prefix)) {
      const seq = Number(r.requestNumber.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function countPendingNocRequests(requests: NocJobRequest[]): number {
  return requests.filter((r) => r.status === 'Menunggu Jadwal').length;
}
