import { AttendanceStatus, ShiftCode } from '../types';

export interface ShiftScheduleHours {
  label: string;
  start: string; // HH:mm
  end: string; // HH:mm
  overnight: boolean;
}

export const SHIFT_DEFAULT_HOURS: Record<ShiftCode, ShiftScheduleHours | null> = {
  '': { label: 'Reguler (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  '1': { label: 'Shift 1 (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  '2': { label: 'Shift 2 (14:00–22:00)', start: '14:00', end: '22:00', overnight: false },
  '3': { label: 'Shift 3 (22:00–06:00)', start: '22:00', end: '06:00', overnight: true },
  M: { label: 'Piket (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  L: null,
  C: null,
  S: null,
  I: null,
};

export function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/**
 * Computes late minutes relative to expected shift start time.
 * For Shift 3 (22:00), times between 00:00 and 06:00 are treated as after midnight (+1440 min).
 */
export function computeLateMinutes(
  checkIn: string,
  schedCode: ShiftCode,
  toleranceMinutes = 15,
): number {
  const shift = SHIFT_DEFAULT_HOURS[schedCode];
  if (!shift) return 0;
  const startMin = parseTimeToMinutes(shift.start);
  let actualMin = parseTimeToMinutes(checkIn);
  if (startMin === null || actualMin === null) return 0;

  if (shift.overnight && actualMin < 12 * 60) {
    actualMin += 24 * 60;
  }

  const diff = actualMin - startMin;
  if (diff <= toleranceMinutes) return 0;
  return diff;
}

/**
 * Computes worked duration in minutes (supports overnight shifts such as 22:00 -> 06:00).
 */
export function computeWorkDurationMinutes(checkIn: string, checkOut: string): number {
  const inMin = parseTimeToMinutes(checkIn);
  const outMin = parseTimeToMinutes(checkOut);
  if (inMin === null || outMin === null) return 0;
  let diff = outMin - inMin;
  if (diff < 0) diff += 24 * 60;
  return diff;
}

export function formatDurationShort(totalMinutes: number): string {
  if (totalMinutes <= 0) return '—';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (m === 0) return `${h}j`;
  return `${h}j ${m}m`;
}

export function shiftCodeToDefaultAttendance(schedCode: ShiftCode): {
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  note: string;
} {
  if (schedCode === 'L') return { status: 'Libur', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'C') return { status: 'Cuti', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'S') return { status: 'Sakit', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'I') return { status: 'Izin', checkIn: '', checkOut: '', note: '' };
  const shift = SHIFT_DEFAULT_HOURS[schedCode] ?? SHIFT_DEFAULT_HOURS[''];
  return {
    status: 'Hadir',
    checkIn: shift?.start ?? '08:00',
    checkOut: shift?.end ?? '17:00',
    note: schedCode === 'M' ? 'Piket / Lembur Libur' : '',
  };
}

export function addDaysISO(dateISO: string, delta: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export const ATTENDANCE_SHORT_CODE: Record<AttendanceStatus, string> = {
  Hadir: 'H',
  Terlambat: 'T',
  Sakit: 'S',
  Izin: 'I',
  Cuti: 'C',
  Alpha: 'A',
  Libur: 'L',
};

export const ATTENDANCE_MATRIX_STYLE: Record<AttendanceStatus, string> = {
  Hadir: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Terlambat: 'bg-amber-100 text-amber-800 border-amber-200',
  Sakit: 'bg-violet-100 text-violet-800 border-violet-200',
  Izin: 'bg-teal-100 text-teal-800 border-teal-200',
  Cuti: 'bg-orange-100 text-orange-800 border-orange-200',
  Alpha: 'bg-rose-100 text-rose-800 border-rose-200',
  Libur: 'bg-slate-200/80 text-slate-600 border-slate-300',
};

/**
 * Computes great-circle distance in meters between two GPS coordinates (Haversine formula).
 */
export function computeDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceMeters(meters?: number): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function isSafeImageDataUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function buildOpenStreetMapUrl(lat: number, lng: number): string {
  const safeLat = Number(lat).toFixed(6);
  const safeLng = Number(lng).toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${safeLat}&mlon=${safeLng}#map=17/${safeLat}/${safeLng}`;
}

export function compressSelfieFile(file: File, maxSize = 480, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
