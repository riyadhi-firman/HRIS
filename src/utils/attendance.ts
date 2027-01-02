import {
  AttendanceStatus,
  GeofenceLocation,
  GeofenceSettings,
  ShiftCode,
  WorkHourSettings,
} from '../types';

export interface ShiftScheduleHours {
  name: string;
  label: string;
  start: string; // HH:mm
  end: string; // HH:mm
  overnight: boolean;
}

export const SHIFT_DEFAULT_HOURS: Record<ShiftCode, ShiftScheduleHours | null> = {
  '': { name: 'Reguler', label: 'Reguler (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  '1': { name: 'Shift 1', label: 'Shift 1 (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  '2': { name: 'Shift 2', label: 'Shift 2 (14:00–22:00)', start: '14:00', end: '22:00', overnight: false },
  '3': { name: 'Shift 3', label: 'Shift 3 (22:00–06:00)', start: '22:00', end: '06:00', overnight: true },
  M: { name: 'Piket', label: 'Piket (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  M1: { name: 'Piket Shift 1', label: 'Piket Shift 1 (08:00–17:00)', start: '08:00', end: '17:00', overnight: false },
  M2: { name: 'Piket Shift 2', label: 'Piket Shift 2 (14:00–22:00)', start: '14:00', end: '22:00', overnight: false },
  M3: { name: 'Piket Shift 3', label: 'Piket Shift 3 (22:00–06:00)', start: '22:00', end: '06:00', overnight: true },
  L: null,
  C: null,
  S: null,
  I: null,
};

const NON_WORK_SHIFT_LABELS: Partial<Record<ShiftCode, string>> = {
  L: 'Libur',
  C: 'Cuti',
  S: 'Sakit',
  I: 'Izin',
};

export function resolveShiftHours(
  schedCode: ShiftCode,
  settings?: WorkHourSettings,
): ShiftScheduleHours | null {
  if (schedCode === 'L' || schedCode === 'C' || schedCode === 'S' || schedCode === 'I') {
    return null;
  }
  const slotMap: Record<'' | '1' | '2' | '3' | 'M' | 'M1' | 'M2' | 'M3', { name: string; slot?: { label?: string; start: string; end: string } }> = {
    '': { name: 'Reguler', slot: settings?.reguler },
    '1': { name: 'Shift 1', slot: settings?.shift1 },
    '2': { name: 'Shift 2', slot: settings?.shift2 },
    '3': { name: 'Shift 3', slot: settings?.shift3 },
    M: { name: 'Piket', slot: settings?.piket },
    M1: { name: 'Piket Shift 1', slot: settings?.piket1 },
    M2: { name: 'Piket Shift 2', slot: settings?.piket2 },
    M3: { name: 'Piket Shift 3', slot: settings?.piket3 },
  };
  const entry = slotMap[schedCode] ?? slotMap[''];
  const fallback = SHIFT_DEFAULT_HOURS[schedCode] ?? SHIFT_DEFAULT_HOURS['']!;
  const name =
    typeof entry.slot?.label === 'string' && entry.slot.label.trim()
      ? entry.slot.label.trim()
      : entry.name;
  const start = entry.slot?.start && /^\d{2}:\d{2}$/.test(entry.slot.start)
    ? entry.slot.start
    : fallback.start;
  const end = entry.slot?.end && /^\d{2}:\d{2}$/.test(entry.slot.end)
    ? entry.slot.end
    : fallback.end;
  const startMin = parseTimeToMinutes(start) ?? 8 * 60;
  const endMin = parseTimeToMinutes(end) ?? 17 * 60;
  const overnight = endMin <= startMin;
  return {
    name,
    label: `${name} (${start}–${end})`,
    start,
    end,
    overnight,
  };
}

export function getShiftDisplayName(
  schedCode: ShiftCode,
  settings?: WorkHourSettings,
): string {
  const nonWork = NON_WORK_SHIFT_LABELS[schedCode];
  if (nonWork) return nonWork;
  return resolveShiftHours(schedCode, settings)?.name ?? 'Reguler';
}

export type PiketCode = 'M' | 'M1' | 'M2' | 'M3';
export type ShiftBadgeCode = '1' | '2' | '3' | PiketCode;

export const DEFAULT_PIKET_SYMBOL = 'M';
export const DEFAULT_PIKET_COLOR = '#4A86E8';

export const SHIFT_BADGE_CODES: ShiftBadgeCode[] = ['1', '2', '3', 'M', 'M1', 'M2', 'M3'];
export const PIKET_CODES: PiketCode[] = ['M', 'M1', 'M2', 'M3'];

export function isPiketCode(code: ShiftCode): code is PiketCode {
  return code === 'M' || code === 'M1' || code === 'M2' || code === 'M3';
}

export const DEFAULT_SHIFT_BADGES: Record<
  ShiftBadgeCode,
  { symbol: string; label: string; color: string }
> = {
  '1': { symbol: '1', label: 'Shift 1', color: '#BAE6FD' },
  '2': { symbol: '2', label: 'Shift 2', color: '#FED7AA' },
  '3': { symbol: '3', label: 'Shift 3', color: '#C7D2FE' },
  M: { symbol: DEFAULT_PIKET_SYMBOL, label: 'Piket', color: DEFAULT_PIKET_COLOR },
  M1: { symbol: 'M1', label: 'Piket Shift 1', color: '#0284C7' },
  M2: { symbol: 'M2', label: 'Piket Shift 2', color: '#EA580C' },
  M3: { symbol: 'M3', label: 'Piket Shift 3', color: '#4338CA' },
};

export const PIKET_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Biru', hex: '#4A86E8' },
  { label: 'Sky Tua', hex: '#0284C7' },
  { label: 'Oranye Tua', hex: '#EA580C' },
  { label: 'Indigo Tua', hex: '#4338CA' },
  { label: 'Sky Muda', hex: '#BAE6FD' },
  { label: 'Oranye Muda', hex: '#FED7AA' },
  { label: 'Indigo Muda', hex: '#C7D2FE' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Teal', hex: '#0D9488' },
  { label: 'Oranye', hex: '#F97316' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Ungu', hex: '#7C3AED' },
  { label: 'Pink', hex: '#E11D48' },
  { label: 'Slate', hex: '#334155' },
];

export function normalizeShiftSymbol(raw?: string, fallback = DEFAULT_PIKET_SYMBOL): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 4);
  return cleaned || fallback;
}

export function normalizePiketSymbol(raw?: string): string {
  return normalizeShiftSymbol(raw, DEFAULT_PIKET_SYMBOL);
}

export function normalizeHexColor(raw?: string, fallback = DEFAULT_PIKET_COLOR): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const safe = normalizeHexColor(hex);
  const num = parseInt(safe.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getReadableTextColor(hex: string): '#FFFFFF' | '#0F172A' {
  const [r, g, b] = hexToRgbTuple(hex);
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.45 ? '#0F172A' : '#FFFFFF';
}

export function mixRgbWithWhite(
  rgb: [number, number, number],
  whiteRatio: number,
): [number, number, number] {
  const t = Math.max(0, Math.min(1, whiteRatio));
  return [
    Math.round(rgb[0] * (1 - t) + 255 * t),
    Math.round(rgb[1] * (1 - t) + 255 * t),
    Math.round(rgb[2] * (1 - t) + 255 * t),
  ];
}

export interface PiketBadgeMeta {
  symbol: string;
  label: string;
  bgColor: string;
  textColor: '#FFFFFF' | '#0F172A';
  rgb: [number, number, number];
  textRgb: [number, number, number];
  tintRgb: [number, number, number];
  tintHex: string;
}

export type ShiftBadgeMeta = PiketBadgeMeta;

export function resolveShiftBadge(
  code: ShiftBadgeCode,
  settings?: WorkHourSettings,
): ShiftBadgeMeta {
  const def = DEFAULT_SHIFT_BADGES[code];
  const slot =
    code === '1'
      ? settings?.shift1
      : code === '2'
        ? settings?.shift2
        : code === '3'
          ? settings?.shift3
          : code === 'M1'
            ? settings?.piket1
            : code === 'M2'
              ? settings?.piket2
              : code === 'M3'
                ? settings?.piket3
                : settings?.piket;
  const symbol = normalizeShiftSymbol(slot?.symbol, def.symbol);
  const label =
    typeof slot?.label === 'string' && slot.label.trim() ? slot.label.trim() : def.label;
  const bgColor = normalizeHexColor(slot?.color, def.color);
  const textColor = getReadableTextColor(bgColor);
  const rgb = hexToRgbTuple(bgColor);
  const textRgb: [number, number, number] =
    textColor === '#FFFFFF' ? [255, 255, 255] : [15, 23, 42];
  const tintRgb = mixRgbWithWhite(rgb, 0.88);
  const tintHex = `#${tintRgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  return {
    symbol,
    label,
    bgColor,
    textColor,
    rgb,
    textRgb,
    tintRgb,
    tintHex,
  };
}

export function resolveAllShiftBadges(
  settings?: WorkHourSettings,
): Record<ShiftBadgeCode, ShiftBadgeMeta> {
  return {
    '1': resolveShiftBadge('1', settings),
    '2': resolveShiftBadge('2', settings),
    '3': resolveShiftBadge('3', settings),
    M: resolveShiftBadge('M', settings),
    M1: resolveShiftBadge('M1', settings),
    M2: resolveShiftBadge('M2', settings),
    M3: resolveShiftBadge('M3', settings),
  };
}

export function isShiftBadgeCode(code: ShiftCode): code is ShiftBadgeCode {
  return code === '1' || code === '2' || code === '3' || isPiketCode(code);
}

export function resolvePiketBadge(settings?: WorkHourSettings): PiketBadgeMeta {
  return resolveShiftBadge('M', settings);
}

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
 * For overnight shifts (e.g., 22:00–06:00), times between 00:00 and 12:00
 * are treated as after midnight (+1440 min).
 */
export function computeLateMinutes(
  checkIn: string,
  schedCode: ShiftCode,
  toleranceMinutes = 15,
  settings?: WorkHourSettings,
): number {
  const shift = resolveShiftHours(schedCode, settings);
  if (!shift) return 0;
  const startMin = parseTimeToMinutes(shift.start);
  let actualMin = parseTimeToMinutes(checkIn);
  if (startMin === null || actualMin === null) return 0;

  if (shift.overnight && startMin >= 12 * 60 && actualMin < 12 * 60) {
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
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function formatDurationShort(totalMinutes: number): string {
  if (totalMinutes <= 0) return '—';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (m === 0) return `${h}j`;
  return `${h}j ${m}m`;
}

export interface CheckOutAvailability {
  allowed: boolean;
  shiftLabel: string;
  shiftStart: string;
  shiftEnd: string;
  overnight: boolean;
  reason: string;
}

/**
 * Checks whether check-out ("absen pulang") is allowed based on the employee's
 * scheduled shift end time. Supports overnight shifts (e.g. 22:00–06:00).
 * Check-out is only allowed once the current time reaches or passes shift end.
 */
export function getCheckOutAvailability(
  dateISO: string,
  schedCode: ShiftCode,
  settings?: WorkHourSettings,
  now: Date = new Date(),
): CheckOutAvailability {
  const shift = resolveShiftHours(schedCode, settings);
  if (!shift) {
    return {
      allowed: true,
      shiftLabel: NON_WORK_SHIFT_LABELS[schedCode] ?? 'Tanpa Jadwal',
      shiftStart: '',
      shiftEnd: '',
      overnight: false,
      reason: '',
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return {
      allowed: true,
      shiftLabel: shift.label,
      shiftStart: shift.start,
      shiftEnd: shift.end,
      overnight: shift.overnight,
      reason: '',
    };
  }
  const [y, m, d] = dateISO.split('-').map(Number);
  const [endH, endM] = shift.end.split(':').map(Number);
  const endDate = new Date(y, m - 1, d + (shift.overnight ? 1 : 0), endH, endM, 0, 0);
  const allowed = now.getTime() >= endDate.getTime();
  return {
    allowed,
    shiftLabel: shift.label,
    shiftStart: shift.start,
    shiftEnd: shift.end,
    overnight: shift.overnight,
    reason: allowed
      ? ''
      : shift.overnight
        ? `Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul ${shift.end} hari berikutnya · ${shift.label}).`
        : `Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul ${shift.end} · ${shift.label}).`,
  };
}

export function shiftCodeToDefaultAttendance(
  schedCode: ShiftCode,
  settings?: WorkHourSettings,
): {
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  note: string;
} {
  if (schedCode === 'L') return { status: 'Libur', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'C') return { status: 'Cuti', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'S') return { status: 'Sakit', checkIn: '', checkOut: '', note: '' };
  if (schedCode === 'I') return { status: 'Izin', checkIn: '', checkOut: '', note: '' };
  const shift = resolveShiftHours(schedCode, settings) ?? SHIFT_DEFAULT_HOURS[''];
  return {
    status: 'Hadir',
    checkIn: shift?.start ?? '08:00',
    checkOut: shift?.end ?? '17:00',
    note: isPiketCode(schedCode)
      ? schedCode === 'M'
        ? 'Piket / Lembur Libur'
        : `${resolveShiftHours(schedCode, settings)?.name ?? 'Piket'} / Lembur Libur`
      : '',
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

export function getGeofenceLocations(settings: GeofenceSettings): GeofenceLocation[] {
  if (Array.isArray(settings.locations) && settings.locations.length > 0) {
    return settings.locations.filter(
      (loc) =>
        loc &&
        typeof loc.lat === 'number' &&
        typeof loc.lng === 'number' &&
        Number.isFinite(loc.lat) &&
        Number.isFinite(loc.lng),
    );
  }
  return [
    {
      id: 'geo-primary',
      label: settings.label || 'Kantor Pusat',
      lat: Number.isFinite(settings.lat) ? settings.lat : -6.2,
      lng: Number.isFinite(settings.lng) ? settings.lng : 106.816666,
      radiusMeters: Math.max(20, Number(settings.radiusMeters) || 200),
    },
  ];
}

export function getAllowedGeofenceLocations(
  settings: GeofenceSettings,
  employeeId?: string,
): GeofenceLocation[] {
  const locations = getGeofenceLocations(settings);
  if (!employeeId) return locations;
  return locations.filter((loc) => {
    if (!Array.isArray(loc.allowedEmployeeIds) || loc.allowedEmployeeIds.length === 0) {
      return true;
    }
    return loc.allowedEmployeeIds.includes(employeeId);
  });
}

export interface NearestGeofenceMatch {
  location: GeofenceLocation;
  distanceM: number;
  inside: boolean;
}

/**
 * Finds the best matching office location for given GPS coordinates.
 * When employeeId is provided, only evaluates offices allowed for that employee.
 * Prefers the closest location where the user is inside the allowed radius;
 * otherwise returns the nearest allowed location overall.
 */
export function findNearestGeofenceLocation(
  lat: number,
  lng: number,
  settings: GeofenceSettings,
  employeeId?: string,
): NearestGeofenceMatch | null {
  const locations = getAllowedGeofenceLocations(settings, employeeId);
  if (locations.length === 0) return null;

  let bestInside: NearestGeofenceMatch | null = null;
  let bestOverall: NearestGeofenceMatch | null = null;

  for (const location of locations) {
    const distanceM = computeDistanceMeters(lat, lng, location.lat, location.lng);
    const radius = Math.max(20, Number(location.radiusMeters) || 200);
    const inside = distanceM <= radius;
    const candidate: NearestGeofenceMatch = { location, distanceM, inside };

    if (!bestOverall || distanceM < bestOverall.distanceM) {
      bestOverall = candidate;
    }
    if (inside && (!bestInside || distanceM < bestInside.distanceM)) {
      bestInside = candidate;
    }
  }

  return bestInside ?? bestOverall;
}

export function isSafeImageDataUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function hasAttendancePhoto(url?: string): boolean {
  return isSafeImageDataUrl(url);
}

export function hasAttendanceGps(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

export function hasVerifiedCheckInProof(record: {
  checkInPhotoDataUrl?: string;
  checkInLat?: number;
  checkInLng?: number;
}): boolean {
  return (
    hasAttendancePhoto(record.checkInPhotoDataUrl) &&
    hasAttendanceGps(record.checkInLat, record.checkInLng)
  );
}

export function hasVerifiedCheckOutProof(record: {
  checkOutPhotoDataUrl?: string;
  checkOutLat?: number;
  checkOutLng?: number;
}): boolean {
  return (
    hasAttendancePhoto(record.checkOutPhotoDataUrl) &&
    hasAttendanceGps(record.checkOutLat, record.checkOutLng)
  );
}

export type BrowserGpsResult =
  | {
      ok: true;
      lat: number;
      lng: number;
      accuracy: number;
    }
  | {
      ok: false;
      error: string;
    };

function getGeolocationErrorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case 1:
      return 'Izin GPS ditolak. Aktifkan izin lokasi di browser/perangkat Anda lalu coba lagi.';
    case 2:
      return 'Sinyal GPS tidak tersedia. Pastikan layanan lokasi perangkat aktif.';
    case 3:
      return 'Waktu tunggu GPS habis. Coba lagi di area dengan sinyal lebih baik.';
    default:
      return 'Gagal mengambil lokasi GPS. Pastikan izin lokasi aktif.';
  }
}

export function requestBrowserGps(): Promise<BrowserGpsResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      resolve({ ok: false, error: 'Browser ini tidak mendukung geolokasi GPS.' });
      return;
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      resolve({ ok: false, error: 'Akses GPS membutuhkan koneksi aman (HTTPS).' });
      return;
    }

    const onSuccess = (pos: GeolocationPosition) => {
      resolve({
        ok: true,
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracy: Math.round(pos.coords.accuracy || 0),
      });
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        // Fallback to network/standard accuracy when high accuracy times out or is unavailable
        if (err.code === 2 || err.code === 3) {
          navigator.geolocation.getCurrentPosition(
            onSuccess,
            (fallbackErr) =>
              resolve({ ok: false, error: getGeolocationErrorMessage(fallbackErr) }),
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
          );
          return;
        }
        resolve({ ok: false, error: getGeolocationErrorMessage(err) });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  });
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
