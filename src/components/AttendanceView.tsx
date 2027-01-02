import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CalendarCheck2,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceCorrectionRequest,
  AttendanceMap,
  AttendanceRecord,
  AttendanceStatus,
  Division,
  Employee,
  GeofenceLocation,
  GeofenceSettings,
  Holiday,
  RequestApprovalStatus,
  ScheduleMap,
  ShiftCode,
  WorkHourSettings,
  WorkHourSlot,
} from '../types';
import { cloneDefaultWorkHourSettings } from '../data/seed';
import {
  MONTH_NAMES_TITLE_ID,
  downloadCSV,
  formatDateISO,
  formatDisplayDateID,
  formatMonthKey,
  getMonthDays,
} from '../utils/date';
import {
  formatDivisionOptionLabel,
  getDivisionSubtreeIds,
  getTreeOrderedDivisions,
} from '../utils/division';
import {
  ATTENDANCE_MATRIX_STYLE,
  ATTENDANCE_SHORT_CODE,
  addDaysISO,
  buildOpenStreetMapUrl,
  computeLateMinutes,
  computeWorkDurationMinutes,
  findNearestGeofenceLocation,
  formatDistanceMeters,
  formatDurationShort,
  getAllowedGeofenceLocations,
  getCheckOutAvailability,
  getCurrentTimeHHMM,
  getGeofenceLocations,
  hasAttendanceGps,
  hasAttendancePhoto,
  hasVerifiedCheckInProof,
  isSafeImageDataUrl,
  isShiftBadgeCode,
  normalizeHexColor,
  requestBrowserGps,
  resolveAllShiftBadges,
  resolveShiftBadge,
  resolveShiftHours,
  shiftCodeToDefaultAttendance,
} from '../utils/attendance';
import { LiveCameraCaptureModal } from './LiveCameraCaptureModal';
import { GeofenceMiniMap } from './GeofenceMiniMap';
import type { FaceVerificationResult } from '../utils/faceVerify';
import {
  exportAttendanceDailyPdf,
  exportAttendanceMatrixPdf,
  exportAttendanceMonthlyRecapPdf,
} from '../utils/pdfExport';
import {
  exportAttendanceDailyExcel,
  exportAttendanceMatrixExcel,
  exportAttendanceMonthlyRecapExcel,
} from '../utils/attendanceExcel';

interface AttendanceViewProps {
  divisions: Division[];
  employees: Employee[];
  schedules: ScheduleMap;
  holidays?: Holiday[];
  attendance: AttendanceMap;
  selectedDate: string;
  onChangeDate: (dateISO: string) => void;
  onUpdateAttendance: (record: AttendanceRecord) => void;
  onSyncFromSchedule: (dateISO: string) => void;
  onSyncMonthFromSchedule?: (year: number, monthIndex: number) => void;
  onBulkUpdateAttendance?: (
    dateISO: string,
    records: AttendanceRecord[],
    summary: string,
  ) => void;
  onClearDate?: (dateISO: string) => void;
  geofenceSettings?: GeofenceSettings;
  onUpdateGeofenceSettings?: (settings: GeofenceSettings) => void;
  workHourSettings?: WorkHourSettings;
  onUpdateWorkHourSettings?: (settings: WorkHourSettings) => void;
  attendanceCorrections?: AttendanceCorrectionRequest[];
  onUpdateCorrectionStatus?: (id: string, status: RequestApprovalStatus) => void;
  onDeleteCorrection?: (id: string) => void;
  onImportAttendanceRecords?: (records: AttendanceRecord[], summary: string) => void;
  canEdit?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
  companyName?: string;
}

import {
  ATTENDANCE_STATUS_OPTIONS as STATUS_OPTIONS,
  AttendanceSubTab as SubTab,
  DailyStatusFilter,
  DEFAULT_GEO,
  DEFAULT_WORK_HOURS,
  normalizeDateInput,
  normalizeStatusInput,
  TOLERANCE_STORAGE_KEY,
  WORK_HOUR_ROWS,
} from '../modules/hr/attendanceHelpers';

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  divisions,
  employees,
  schedules,
  holidays = [],
  attendance,
  selectedDate,
  onChangeDate,
  onUpdateAttendance,
  onSyncFromSchedule,
  onSyncMonthFromSchedule,
  onBulkUpdateAttendance,
  onClearDate,
  geofenceSettings = DEFAULT_GEO,
  onUpdateGeofenceSettings,
  workHourSettings = DEFAULT_WORK_HOURS,
  onUpdateWorkHourSettings,
  attendanceCorrections = [],
  onUpdateCorrectionStatus,
  onDeleteCorrection,
  onImportAttendanceRecords,
  canEdit = true,
  canApprove = true,
  canDelete = true,
  canExport = true,
  companyName = 'NetKerja',
}) => {
  const [subTab, setSubTab] = useState<SubTab>('harian');
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<DailyStatusFilter>('all');
  const [confirmClearDay, setConfirmClearDay] = useState(false);
  const [confirmSyncMonth, setConfirmSyncMonth] = useState(false);
  const [proofModalEmpId, setProofModalEmpId] = useState<string | null>(null);
  const [geoModalOpen, setGeoModalOpen] = useState(false);
  const [geoDraftEnabled, setGeoDraftEnabled] = useState<boolean>(geofenceSettings.enabled);
  const [geoDraftLocations, setGeoDraftLocations] = useState<GeofenceLocation[]>(() =>
    getGeofenceLocations(geofenceSettings),
  );
  const [geoMessage, setGeoMessage] = useState('');
  const [geoBusyLocId, setGeoBusyLocId] = useState<string | null>(null);
  const [expandedGeoLocId, setExpandedGeoLocId] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    records: AttendanceRecord[];
    skipped: number;
  } | null>(null);
  const [importError, setImportError] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);
  const [correctionFilter, setCorrectionFilter] = useState<'all' | RequestApprovalStatus>('all');
  const [workHourModalOpen, setWorkHourModalOpen] = useState(false);

  // Live GPS + Camera verification modal state (mandatory for Hadir / Terlambat)
  const [liveCaptureTarget, setLiveCaptureTarget] = useState<{
    empId: string;
    mode: 'checkIn' | 'checkOut';
  } | null>(null);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [liveSelfieDataUrl, setLiveSelfieDataUrl] = useState('');
  const [liveSelfieVerification, setLiveSelfieVerification] =
    useState<FaceVerificationResult | null>(null);
  const [liveGpsCoords, setLiveGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    distanceM?: number;
    locationLabel?: string;
    locationRadiusM?: number;
    insideGeofence?: boolean;
  } | null>(null);
  const [liveGpsBusy, setLiveGpsBusy] = useState(false);
  const [liveGpsStatus, setLiveGpsStatus] = useState('');
  const [liveGpsError, setLiveGpsError] = useState('');
  const [liveCaptureError, setLiveCaptureError] = useState('');
  const [nowDate, setNowDate] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);
  const shiftBadges = useMemo(
    () => resolveAllShiftBadges(workHourSettings),
    [workHourSettings],
  );
  const buildWorkHourDraft = (src: WorkHourSettings): WorkHourSettings => ({
    lateToleranceMinutes: src.lateToleranceMinutes,
    reguler: { ...src.reguler },
    shift1: { ...src.shift1 },
    shift2: { ...src.shift2 },
    shift3: { ...src.shift3 },
    piket: { ...src.piket },
    piket1: { ...(src.piket1 ?? DEFAULT_WORK_HOURS.piket1!) },
    piket2: { ...(src.piket2 ?? DEFAULT_WORK_HOURS.piket2!) },
    piket3: { ...(src.piket3 ?? DEFAULT_WORK_HOURS.piket3!) },
  });
  const [workHourDraft, setWorkHourDraft] = useState<WorkHourSettings>(() =>
    buildWorkHourDraft(workHourSettings),
  );
  const [lateTolerance, setLateTolerance] = useState<number>(() => {
    if (Number.isFinite(workHourSettings.lateToleranceMinutes)) {
      return Math.max(0, Math.min(120, workHourSettings.lateToleranceMinutes));
    }
    try {
      const saved = Number(window.localStorage.getItem(TOLERANCE_STORAGE_KEY));
      return Number.isFinite(saved) && saved >= 0 && saved <= 120 ? saved : 15;
    } catch {
      return 15;
    }
  });

  useEffect(() => {
    setGeoDraftEnabled(geofenceSettings.enabled);
    setGeoDraftLocations(getGeofenceLocations(geofenceSettings));
  }, [geofenceSettings]);

  useEffect(() => {
    if (Number.isFinite(workHourSettings.lateToleranceMinutes)) {
      setLateTolerance(Math.max(0, Math.min(120, workHourSettings.lateToleranceMinutes)));
    }
    setWorkHourDraft(buildWorkHourDraft(workHourSettings));
  }, [workHourSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOLERANCE_STORAGE_KEY, String(lateTolerance));
    } catch {
      // ignore storage errors
    }
  }, [lateTolerance]);

  const parsedParts = selectedDate.split('-').map(Number);
  const year = parsedParts[0] || new Date().getFullYear();
  const monthIndex = (parsedParts[1] || 1) - 1;
  const dayNum = parsedParts[2] || 1;
  const monthKey = formatMonthKey(year, monthIndex);

  const holidayMap = useMemo(() => {
    const m = new Map<string, string>();
    holidays.forEach((h) => m.set(h.date, h.name));
    return m;
  }, [holidays]);

  const sortedDivisions = useMemo(
    () => getTreeOrderedDivisions(divisions),
    [divisions],
  );

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    for (const d of divisions) map.set(d.id, d);
    return map;
  }, [divisions]);

  const orderedEmployees = useMemo(() => {
    const divOrder = new Map<string, number>();
    sortedDivisions.forEach((d, idx) => divOrder.set(d.id, idx));
    const allowedDivIds =
      divisionFilter === 'all' ? null : getDivisionSubtreeIds(divisions, divisionFilter);
    const q = searchQuery.trim().toLowerCase();

    return employees
      .filter((e) => e.status === 'Aktif')
      .filter((e) => (allowedDivIds ? allowedDivIds.has(e.divisionId) : true))
      .filter((e) =>
        q
          ? e.name.toLowerCase().includes(q) || (e.nik ?? '').toLowerCase().includes(q)
          : true,
      )
      .slice()
      .sort((a, b) => {
        const da = divOrder.get(a.divisionId) ?? 999;
        const db = divOrder.get(b.divisionId) ?? 999;
        if (da !== db) return da - db;
        return a.order - b.order;
      });
  }, [employees, divisions, sortedDivisions, divisionFilter, searchQuery]);

  const dayAttendance = attendance[selectedDate] ?? {};
  const monthSchedule = schedules[monthKey] ?? {};

  const filteredDailyEmployees = useMemo(() => {
    if (statusFilter === 'all') return orderedEmployees;
    return orderedEmployees.filter((emp) => {
      const rec = dayAttendance[emp.id];
      if (statusFilter === 'belum') return !rec;
      if (!rec) return false;
      if (statusFilter === 'CSI') {
        return rec.status === 'Cuti' || rec.status === 'Sakit' || rec.status === 'Izin';
      }
      return rec.status === statusFilter;
    });
  }, [orderedEmployees, dayAttendance, statusFilter]);

  const dailySummary = useMemo(() => {
    const counts = {
      Hadir: 0,
      Terlambat: 0,
      Sakit: 0,
      Izin: 0,
      Cuti: 0,
      Alpha: 0,
      Libur: 0,
      Belum: 0,
      totalLateMinutes: 0,
    };
    for (const emp of orderedEmployees) {
      const rec = dayAttendance[emp.id];
      if (!rec) {
        counts.Belum += 1;
        continue;
      }
      counts[rec.status] += 1;
      if (rec.status === 'Hadir' || rec.status === 'Terlambat') {
        const schedCode = monthSchedule[emp.id]?.[String(dayNum)] ?? '';
        counts.totalLateMinutes += computeLateMinutes(
          rec.checkIn,
          schedCode,
          lateTolerance,
          workHourSettings,
        );
      }
    }
    const workLogged = counts.Hadir + counts.Terlambat + counts.Alpha;
    const rate =
      workLogged > 0
        ? Math.round(((counts.Hadir + counts.Terlambat) / workLogged) * 100)
        : null;
    return { ...counts, rate };
  }, [orderedEmployees, dayAttendance, monthSchedule, dayNum, lateTolerance, workHourSettings]);

  const monthDays = useMemo(() => getMonthDays(year, monthIndex), [year, monthIndex]);

  const monthlyRecap = useMemo(() => {
    return orderedEmployees.map((emp) => {
      const counts = {
        Hadir: 0,
        Terlambat: 0,
        Sakit: 0,
        Izin: 0,
        Cuti: 0,
        Alpha: 0,
        Libur: 0,
      };
      let totalWorkMinutes = 0;
      let totalLateMinutes = 0;
      for (const d of monthDays) {
        const rec = attendance[d.dateISO]?.[emp.id];
        if (!rec) continue;
        counts[rec.status] += 1;
        if (rec.status === 'Hadir' || rec.status === 'Terlambat') {
          totalWorkMinutes += computeWorkDurationMinutes(rec.checkIn, rec.checkOut);
          const schedCode = monthSchedule[emp.id]?.[String(d.day)] ?? '';
          totalLateMinutes += computeLateMinutes(
            rec.checkIn,
            schedCode,
            lateTolerance,
            workHourSettings,
          );
        }
      }
      const totalLoggedWork = counts.Hadir + counts.Terlambat + counts.Alpha;
      const pct =
        totalLoggedWork > 0
          ? Math.round(((counts.Hadir + counts.Terlambat) / totalLoggedWork) * 100)
          : null;
      return { emp, counts, totalWorkMinutes, totalLateMinutes, pct };
    });
  }, [orderedEmployees, monthDays, attendance, monthSchedule, lateTolerance, workHourSettings]);

  const openLiveCaptureModal = (empId: string, mode: 'checkIn' | 'checkOut') => {
    setLiveCaptureTarget({ empId, mode });
    setLiveSelfieDataUrl('');
    setLiveSelfieVerification(null);
    setLiveGpsCoords(null);
    setLiveGpsBusy(false);
    setLiveGpsStatus('');
    setLiveGpsError('');
    setLiveCaptureError('');
    setLiveCameraOpen(false);
  };

  const closeLiveCaptureModal = () => {
    setLiveCaptureTarget(null);
    setLiveCameraOpen(false);
    setLiveSelfieDataUrl('');
    setLiveSelfieVerification(null);
    setLiveGpsCoords(null);
    setLiveGpsBusy(false);
    setLiveGpsStatus('');
    setLiveGpsError('');
    setLiveCaptureError('');
  };

  const handleCaptureLiveGps = async () => {
    if (!liveCaptureTarget) return;
    setLiveGpsBusy(true);
    setLiveGpsError('');
    setLiveCaptureError('');
    setLiveGpsStatus('Mengambil lokasi GPS...');
    const res = await requestBrowserGps();
    setLiveGpsBusy(false);
    if (!res.ok) {
      setLiveGpsCoords(null);
      setLiveGpsStatus('');
      setLiveGpsError(res.error);
      return;
    }
    const { lat, lng, accuracy } = res;
    const allowedLocs = getAllowedGeofenceLocations(geofenceSettings, liveCaptureTarget.empId);
    const match = geofenceSettings.enabled
      ? findNearestGeofenceLocation(lat, lng, geofenceSettings, liveCaptureTarget.empId)
      : null;
    setLiveGpsCoords({
      lat,
      lng,
      accuracy,
      distanceM: match?.distanceM,
      locationLabel: match?.location.label,
      locationRadiusM: match?.location.radiusMeters,
      insideGeofence: geofenceSettings.enabled ? Boolean(match?.inside) : undefined,
    });
    setLiveGpsStatus(
      match
        ? `GPS aktif · ${formatDistanceMeters(match.distanceM)} dari ${match.location.label} (±${accuracy} m)`
        : geofenceSettings.enabled && allowedLocs.length === 0
          ? 'Belum ada lokasi kantor yang ditetapkan untuk karyawan ini.'
          : `GPS aktif (${lat}, ${lng}) · akurasi ±${accuracy} m`,
    );
  };

  const handleConfirmLiveCapture = () => {
    if (!liveCaptureTarget || !canEdit) return;
    const { empId, mode } = liveCaptureTarget;
    if (!hasAttendancePhoto(liveSelfieDataUrl)) {
      setLiveCaptureError('Wajib ambil foto kamera langsung terlebih dahulu.');
      return;
    }
    const targetEmpForVerify = employeeMap.get(empId);
    if (
      isSafeImageDataUrl(targetEmpForVerify?.photoDataUrl) &&
      !liveSelfieVerification?.matched
    ) {
      setLiveCaptureError('Foto selfie belum cocok dengan foto profil yang terdaftar.');
      return;
    }
    if (!liveGpsCoords || !hasAttendanceGps(liveGpsCoords.lat, liveGpsCoords.lng)) {
      setLiveCaptureError('Wajib ambil lokasi GPS terlebih dahulu.');
      return;
    }
    const allowedLocs = getAllowedGeofenceLocations(geofenceSettings, empId);
    const schedCodeForCheck = (monthSchedule[empId]?.[String(dayNum)] ?? '') as ShiftCode;
    if (mode === 'checkOut') {
      const checkOutAvail = getCheckOutAvailability(
        selectedDate,
        schedCodeForCheck,
        workHourSettings,
      );
      if (!checkOutAvail.allowed) {
        setLiveCaptureError(checkOutAvail.reason);
        return;
      }
    } else if (geofenceSettings.enabled) {
      if (allowedLocs.length === 0) {
        setLiveCaptureError('Belum ada lokasi kantor yang diizinkan untuk karyawan ini.');
        return;
      }
      const match = findNearestGeofenceLocation(
        liveGpsCoords.lat,
        liveGpsCoords.lng,
        geofenceSettings,
        empId,
      );
      if (!match?.inside) {
        setLiveCaptureError('Lokasi berada di luar radius kantor yang diizinkan.');
        return;
      }
    }

    const nowTime = getCurrentTimeHHMM();
    const existing = dayAttendance[empId];
    const schedCode = schedCodeForCheck;
    const matchedLabel = liveGpsCoords.locationLabel;

    if (mode === 'checkIn') {
      const lm = computeLateMinutes(nowTime, schedCode, lateTolerance, workHourSettings);
      onUpdateAttendance({
        ...(existing ?? {}),
        employeeId: empId,
        date: selectedDate,
        status: lm > 0 ? 'Terlambat' : 'Hadir',
        checkIn: nowTime,
        checkOut: existing?.checkOut ?? '',
        note:
          existing?.note ||
          (matchedLabel
            ? `Absen GPS & Kamera di ${matchedLabel}`
            : 'Absen GPS & Kamera'),
        checkInPhotoDataUrl: liveSelfieDataUrl,
        checkInLat: liveGpsCoords.lat,
        checkInLng: liveGpsCoords.lng,
        checkInAccuracy: liveGpsCoords.accuracy,
        checkInDistanceM: liveGpsCoords.distanceM,
        checkInLocationLabel: matchedLabel,
        ...(liveSelfieVerification
          ? {
              checkInFaceMatched: liveSelfieVerification.matched,
              checkInFaceConfidence: liveSelfieVerification.confidence,
              checkInFaceNote: liveSelfieVerification.reason,
            }
          : {}),
      });
    } else {
      const hasExistingInProof = existing ? hasVerifiedCheckInProof(existing) : false;
      onUpdateAttendance({
        ...(existing ?? {}),
        employeeId: empId,
        date: selectedDate,
        status: existing?.status === 'Terlambat' ? 'Terlambat' : 'Hadir',
        checkIn: existing?.checkIn || nowTime,
        checkOut: nowTime,
        note:
          existing?.note ||
          (matchedLabel
            ? `Absen GPS & Kamera di ${matchedLabel}`
            : 'Absen GPS & Kamera'),
        ...(hasExistingInProof
          ? {}
          : {
              checkInPhotoDataUrl: liveSelfieDataUrl,
              checkInLat: liveGpsCoords.lat,
              checkInLng: liveGpsCoords.lng,
              checkInAccuracy: liveGpsCoords.accuracy,
              checkInDistanceM: liveGpsCoords.distanceM,
              checkInLocationLabel: matchedLabel,
              ...(liveSelfieVerification
                ? {
                    checkInFaceMatched: liveSelfieVerification.matched,
                    checkInFaceConfidence: liveSelfieVerification.confidence,
                    checkInFaceNote: liveSelfieVerification.reason,
                  }
                : {}),
            }),
        checkOutPhotoDataUrl: liveSelfieDataUrl,
        checkOutLat: liveGpsCoords.lat,
        checkOutLng: liveGpsCoords.lng,
        checkOutAccuracy: liveGpsCoords.accuracy,
        checkOutDistanceM: liveGpsCoords.distanceM,
        checkOutLocationLabel: matchedLabel,
        ...(liveSelfieVerification
          ? {
              checkOutFaceMatched: liveSelfieVerification.matched,
              checkOutFaceConfidence: liveSelfieVerification.confidence,
              checkOutFaceNote: liveSelfieVerification.reason,
            }
          : {}),
      });
    }

    closeLiveCaptureModal();
  };

  const handleShiftMonth = (delta: number) => {
    const dt = new Date(year, monthIndex + delta, 1);
    onChangeDate(formatDateISO(dt.getFullYear(), dt.getMonth(), 1));
  };

  const handleGoToday = () => {
    const now = new Date();
    onChangeDate(formatDateISO(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  const handleExportRecapCSV = () => {
    const rows: string[][] = [
      [`REKAP ABSENSI ${MONTH_NAMES_TITLE_ID[monthIndex].toUpperCase()} ${year}`],
      [`Toleransi keterlambatan: ${lateTolerance} menit`],
      [],
      [
        'NO',
        'NIK',
        'NAMA',
        'DIVISI',
        'HADIR',
        'TERLAMBAT',
        'SAKIT',
        'IZIN',
        'CUTI',
        'ALPHA',
        'LIBUR',
        'TOTAL JAM KERJA',
        'TOTAL TELAT (MENIT)',
        '% KEHADIRAN',
      ],
    ];
    monthlyRecap.forEach(({ emp, counts, totalWorkMinutes, totalLateMinutes, pct }, i) => {
      rows.push([
        String(i + 1),
        emp.nik,
        emp.name,
        divisionMap.get(emp.divisionId)?.name ?? '',
        String(counts.Hadir),
        String(counts.Terlambat),
        String(counts.Sakit),
        String(counts.Izin),
        String(counts.Cuti),
        String(counts.Alpha),
        String(counts.Libur),
        String(Math.round((totalWorkMinutes / 60) * 100) / 100),
        String(totalLateMinutes),
        pct === null ? '-' : `${pct}%`,
      ]);
    });
    downloadCSV(`rekap-absensi-${monthKey}.csv`, rows);
  };

  const handleExportMatrixCSV = () => {
    const header = [
      'NO',
      'NIK',
      'NAMA',
      'DIVISI',
      ...monthDays.map((d) => String(d.day)),
      'H',
      'T',
      'S',
      'I',
      'C',
      'A',
      'L',
      '%',
    ];
    const rows: string[][] = [
      [`MATRIKS ABSENSI ${MONTH_NAMES_TITLE_ID[monthIndex].toUpperCase()} ${year}`],
      [],
      header,
    ];
    monthlyRecap.forEach(({ emp, counts, pct }, idx) => {
      const cells = monthDays.map((d) => {
        const rec = attendance[d.dateISO]?.[emp.id];
        return rec ? ATTENDANCE_SHORT_CODE[rec.status] : '';
      });
      rows.push([
        String(idx + 1),
        emp.nik,
        emp.name,
        divisionMap.get(emp.divisionId)?.name ?? '',
        ...cells,
        String(counts.Hadir),
        String(counts.Terlambat),
        String(counts.Sakit),
        String(counts.Izin),
        String(counts.Cuti),
        String(counts.Alpha),
        String(counts.Libur),
        pct === null ? '-' : `${pct}%`,
      ]);
    });
    downloadCSV(`matriks-absensi-${monthKey}.csv`, rows);
  };

  const handleExportRecapXLSX = () => {
    void exportAttendanceMonthlyRecapExcel({
      companyName,
      year,
      monthIndex,
      monthDays,
      divisionLabel: activeDivisionLabel,
      lateTolerance,
      divisionMap,
      attendance,
      holidayMap,
      rows: monthlyRecap,
    });
  };

  const handleExportDailyXLSX = () => {
    void exportAttendanceDailyExcel({
      companyName,
      dateISO: selectedDate,
      divisionLabel: activeDivisionLabel,
      lateTolerance,
      employees: filteredDailyEmployees,
      divisionMap,
      dayAttendance,
      monthSchedule,
      workHourSettings,
      holidayName: holidayMap.get(selectedDate),
    });
  };

  const handleExportMatrixXLSX = () => {
    void exportAttendanceMatrixExcel({
      companyName,
      year,
      monthIndex,
      monthDays,
      divisionLabel: activeDivisionLabel,
      attendance,
      holidayMap,
      rows: monthlyRecap,
    });
  };

  const activeDivisionLabel =
    divisionFilter === 'all'
      ? 'Semua Divisi'
      : (divisionMap.get(divisionFilter)?.name ?? 'Semua Divisi');

  const handleExportDailyPdf = () => {
    exportAttendanceDailyPdf({
      companyName,
      dateISO: selectedDate,
      divisionLabel: activeDivisionLabel,
      lateTolerance,
      employees: filteredDailyEmployees,
      divisionMap,
      dayAttendance,
      monthSchedule,
      workHourSettings,
      holidayName: holidayMap.get(selectedDate),
    });
  };

  const handleExportMonthlyRecapPdf = () => {
    const monthHolidayCount = monthDays.filter((d) => holidayMap.has(d.dateISO)).length;
    exportAttendanceMonthlyRecapPdf({
      companyName,
      year,
      monthIndex,
      divisionLabel: activeDivisionLabel,
      lateTolerance,
      divisionMap,
      rows: monthlyRecap,
      totalDaysInMonth: monthDays.length,
      holidayCount: monthHolidayCount,
    });
  };

  const handleExportMatrixPdf = () => {
    exportAttendanceMatrixPdf({
      companyName,
      year,
      monthIndex,
      monthDays,
      divisionLabel: activeDivisionLabel,
      attendance,
      holidayMap,
      rows: monthlyRecap,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        setImportError('File tidak memiliki sheet data.');
        return;
      }
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
        defval: '',
      });
      if (rows.length === 0) {
        setImportError('Tidak ada baris data pada file.');
        return;
      }
      const byNik = new Map<string, Employee>();
      const byName = new Map<string, Employee>();
      employees.forEach((emp) => {
        if (emp.nik) byNik.set(emp.nik.trim().toLowerCase(), emp);
        byName.set(emp.name.trim().toLowerCase(), emp);
      });

      const records: AttendanceRecord[] = [];
      let skipped = 0;
      let skippedPresence = 0;

      for (const row of rows) {
        const normalized: Record<string, unknown> = {};
        Object.keys(row).forEach((k) => {
          normalized[k.trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = row[k];
        });
        const nikVal = String(normalized.nik ?? '').trim().toLowerCase();
        const nameVal = String(normalized.nama ?? normalized.name ?? '').trim().toLowerCase();
        const emp = (nikVal && byNik.get(nikVal)) || (nameVal && byName.get(nameVal)) || undefined;
        const dateISO =
          normalizeDateInput(normalized.tanggal ?? normalized.date ?? selectedDate) ?? selectedDate;
        const statusVal = normalizeStatusInput(
          String(normalized.status ?? normalized.kehadiran ?? ''),
        );
        if (!emp || !statusVal) {
          skipped += 1;
          continue;
        }
        // Hadir & Terlambat require live GPS + Camera verification and cannot be imported via Excel/CSV
        if (statusVal === 'Hadir' || statusVal === 'Terlambat') {
          skipped += 1;
          skippedPresence += 1;
          continue;
        }
        const note = String(normalized.catatan ?? normalized.note ?? normalized.keterangan ?? '').trim();
        records.push({
          employeeId: emp.id,
          date: dateISO,
          status: statusVal,
          checkIn: '',
          checkOut: '',
          note: note || 'Import Excel/CSV',
        });
      }

      if (records.length === 0) {
        setImportError(
          skippedPresence > 0
            ? `${skippedPresence} baris Hadir/Terlambat dilewati karena absensi hadir wajib menggunakan GPS & kamera langsung. Import Excel hanya untuk status Sakit, Izin, Cuti, Alpha, atau Libur.`
            : 'Tidak ada baris valid yang cocok. Pastikan ada kolom NIK/NAMA dan STATUS (Sakit/Izin/Cuti/Alpha/Libur).',
        );
        return;
      }
      setImportPreview({ fileName: file.name, records, skipped });
    } catch {
      setImportError('Gagal membaca file. Gunakan format .xlsx, .xls, atau .csv yang valid.');
    }
  };

  const handleDownloadImportTemplate = () => {
    const sample = employees
      .filter((e) => e.status === 'Aktif')
      .slice(0, 5)
      .map((e) => ({
        NIK: e.nik || '',
        NAMA: e.name,
        TANGGAL: selectedDate,
        STATUS: 'Izin',
        CATATAN: 'Keterangan (Hadir/Terlambat wajib GPS & Kamera)',
      }));
    const ws = XLSX.utils.json_to_sheet(
      sample.length > 0
        ? sample
        : [
            {
              NIK: 'EMP-001',
              NAMA: 'Nama Karyawan',
              TANGGAL: selectedDate,
              STATUS: 'Izin',
              CATATAN: 'Keterangan (Hadir/Terlambat wajib GPS & Kamera)',
            },
          ],
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Absensi');
    XLSX.writeFile(wb, `template-import-absensi-${selectedDate}.xlsx`);
  };

  const handleUseCurrentLocationForGeo = async (locId: string) => {
    setGeoBusyLocId(locId);
    setGeoMessage('Mengambil koordinat GPS...');
    const res = await requestBrowserGps();
    setGeoBusyLocId(null);
    if (!res.ok) {
      setGeoMessage(res.error);
      return;
    }
    setGeoDraftLocations((prev) =>
      prev.map((loc) => (loc.id === locId ? { ...loc, lat: res.lat, lng: res.lng } : loc)),
    );
    setGeoMessage(`Koordinat lokasi saat ini berhasil diambil (±${res.accuracy} m).`);
  };

  const handleAddGeoLocation = () => {
    const nextIdx = geoDraftLocations.length + 1;
    setGeoDraftLocations((prev) => [
      ...prev,
      {
        id: `geo-${Date.now()}`,
        label: `Kantor Cabang ${nextIdx}`,
        lat: prev[0]?.lat ?? -6.2,
        lng: prev[0]?.lng ?? 106.816666,
        radiusMeters: prev[0]?.radiusMeters ?? 200,
      },
    ]);
  };

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const pendingCorrectionsCount = useMemo(
    () => attendanceCorrections.filter((c) => c.status === 'Menunggu').length,
    [attendanceCorrections],
  );

  const filteredCorrections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceCorrections
      .filter((c) => (correctionFilter === 'all' ? true : c.status === correctionFilter))
      .filter((c) => {
        if (!q) return true;
        const emp = employeeMap.get(c.employeeId);
        return (
          (emp?.name ?? '').toLowerCase().includes(q) ||
          c.date.includes(q) ||
          c.reason.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [attendanceCorrections, correctionFilter, searchQuery, employeeMap]);

  const proofEmp = proofModalEmpId ? employeeMap.get(proofModalEmpId) : null;
  const proofRecord = proofModalEmpId ? dayAttendance[proofModalEmpId] : null;

  const getStatusTextClass = (status: AttendanceStatus): string => {
    switch (status) {
      case 'Hadir':
        return 'text-emerald-700 font-semibold';
      case 'Terlambat':
        return 'text-amber-700 font-semibold';
      case 'Alpha':
        return 'text-rose-600 font-semibold';
      case 'Libur':
        return 'text-slate-500';
      case 'Cuti':
        return 'text-orange-700';
      case 'Sakit':
        return 'text-violet-700';
      case 'Izin':
        return 'text-teal-700';
      default:
        return 'text-slate-700';
    }
  };

  const todayHolidayName = holidayMap.get(selectedDate);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'harian', label: 'Absensi Harian' },
                { id: 'matriks', label: 'Matriks Bulanan' },
                { id: 'rekap', label: 'Rekap Bulanan' },
                {
                  id: 'koreksi',
                  label:
                    pendingCorrectionsCount > 0
                      ? `Koreksi (${pendingCorrectionsCount})`
                      : 'Koreksi Absensi',
                },
              ] as Array<{ id: SubTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  subTab === t.id
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'harian' ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChangeDate(addDaysISO(selectedDate, -1))}
                title="Hari sebelumnya"
                aria-label="Hari sebelumnya"
                className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                aria-label="Pilih tanggal absensi"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onChangeDate(addDaysISO(selectedDate, 1))}
                title="Hari berikutnya"
                aria-label="Hari berikutnya"
                className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleGoToday}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hari Ini
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="inline-flex h-9 min-w-[140px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800">
                {MONTH_NAMES_TITLE_ID[monthIndex]} {year}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / NIK..."
              className="h-9 w-44 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter divisi"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {sortedDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {formatDivisionOptionLabel(d)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'harian' && canEdit && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportFile}
                className="hidden"
              />
              {onImportAttendanceRecords && (
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </button>
              )}
              {onUpdateWorkHourSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkHourDraft(buildWorkHourDraft(workHourSettings));
                    setWorkHourModalOpen(true);
                  }}
                  title="Pengaturan Nama & Jam Kerja per Shift"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 text-[#163A6C]" />
                  Jam Kerja
                </button>
              )}
              {onUpdateGeofenceSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setGeoDraftEnabled(geofenceSettings.enabled);
                    setGeoDraftLocations(getGeofenceLocations(geofenceSettings));
                    setExpandedGeoLocId(null);
                    setGeoMessage('');
                    setGeoModalOpen(true);
                  }}
                  title="Pengaturan Geofence GPS Kantor"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    geofenceSettings.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {(() => {
                    const count = getGeofenceLocations(geofenceSettings).length;
                    if (!geofenceSettings.enabled) {
                      return count > 1 ? `Geofence (${count})` : 'Geofence';
                    }
                    return count > 1 ? `Geofence Aktif (${count})` : 'Geofence Aktif';
                  })()}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSyncFromSchedule(selectedDate)}
                title="Sinkronkan status Libur, Cuti, Sakit, Izin dari jadwal (Hadir tetap wajib GPS & Kamera)"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sinkron Libur/Cuti
              </button>

              {onClearDate && Object.keys(dayAttendance).length > 0 && (
                confirmClearDay ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClearDate(selectedDate);
                        setConfirmClearDay(false);
                      }}
                      className="h-9 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Ya, Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearDay(false)}
                      className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearDay(true)}
                    title="Bersihkan absensi tanggal ini"
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </>
          )}
          {subTab === 'harian' && canExport && (
            <>
              <button
                type="button"
                onClick={handleExportDailyXLSX}
                title="Unduh rekap absensi harian dalam format Excel (.xlsx)"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={handleExportDailyPdf}
                title="Unduh rekap absensi harian dalam format PDF"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Export PDF
              </button>
            </>
          )}

          {subTab === 'matriks' && (
            <>
              {canEdit && onSyncMonthFromSchedule && (
                confirmSyncMonth ? (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs">
                    <span className="font-semibold text-blue-950">
                      Isi tanggal kosong sebulan?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSyncMonthFromSchedule(year, monthIndex);
                        setConfirmSyncMonth(false);
                      }}
                      className="rounded bg-[#163A6C] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmSyncMonth(false)}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmSyncMonth(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" />
                    Isi 1 Bulan dari Jadwal
                  </button>
                )
              )}
              {canExport && (
                <>
                  <button
                    type="button"
                    onClick={handleExportMatrixXLSX}
                    title="Unduh matriks absensi bulanan dalam format Excel (.xlsx)"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMatrixPdf}
                    title="Unduh matriks absensi bulanan dalam format PDF"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMatrixCSV}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </>
              )}
            </>
          )}

          {subTab === 'rekap' && (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </button>
              {canExport && (
                <>
                  <button
                    type="button"
                    onClick={handleExportMonthlyRecapPdf}
                    title="Unduh rekapitulasi absensi bulanan dalam format PDF tabel rapi"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportRecapXLSX}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={handleExportRecapCSV}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </>
              )}
            </>
          )}

          {subTab === 'koreksi' && (
            <select
              value={correctionFilter}
              onChange={(e) =>
                setCorrectionFilter(e.target.value as 'all' | RequestApprovalStatus)
              }
              aria-label="Filter status koreksi"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Status ({attendanceCorrections.length})</option>
              <option value="Menunggu">Menunggu ({pendingCorrectionsCount})</option>
              <option value="Disetujui">Disetujui</option>
              <option value="Ditolak">Ditolak</option>
            </select>
          )}
        </div>
      </div>

      {importError && (
        <div className="no-print flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError('')}
            className="text-rose-600 hover:text-rose-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {subTab === 'harian' ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Kehadiran</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#163A6C]">
                {dailySummary.rate === null ? '—' : `${dailySummary.rate}%`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Hadir</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-700">
                {dailySummary.Hadir}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Terlambat</p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <p className="font-mono text-xl font-bold tabular-nums text-amber-700">
                  {dailySummary.Terlambat}
                </p>
                {dailySummary.totalLateMinutes > 0 && (
                  <span className="font-mono text-[10px] font-semibold text-amber-600">
                    +{dailySummary.totalLateMinutes}m
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Cuti / Sakit / Izin</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-800">
                {dailySummary.Cuti + dailySummary.Sakit + dailySummary.Izin}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Alpha</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-rose-600">
                {dailySummary.Alpha}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-medium text-slate-500">Belum Dicatat</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-500">
                {dailySummary.Belum}
              </p>
            </div>
          </div>

          {/* Filter & Tolerance Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-900">
                {formatDisplayDateID(selectedDate)}
              </span>
              {todayHolidayName && (
                <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                  Libur: {todayHolidayName}
                </span>
              )}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as DailyStatusFilter)}
                aria-label="Filter status kehadiran"
                className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Status ({orderedEmployees.length})</option>
                <option value="belum">Belum Dicatat ({dailySummary.Belum})</option>
                <option value="Hadir">Hadir ({dailySummary.Hadir})</option>
                <option value="Terlambat">Terlambat ({dailySummary.Terlambat})</option>
                <option value="CSI">
                  Cuti/Sakit/Izin ({dailySummary.Cuti + dailySummary.Sakit + dailySummary.Izin})
                </option>
                <option value="Alpha">Alpha ({dailySummary.Alpha})</option>
                <option value="Libur">Libur ({dailySummary.Libur})</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Toleransi telat:</span>
              <input
                type="number"
                min={0}
                max={120}
                value={lateTolerance}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(120, Number(e.target.value) || 0));
                  setLateTolerance(val);
                  if (onUpdateWorkHourSettings && canEdit) {
                    onUpdateWorkHourSettings({
                      ...workHourSettings,
                      lateToleranceMinutes: val,
                    });
                  }
                }}
                className="h-7 w-14 rounded-md border border-slate-200 bg-white px-2 text-center font-mono text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none"
              />
              <span>menit</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-[#163A6C]">
            <Camera className="h-4 w-4 shrink-0" />
            <MapPin className="h-4 w-4 shrink-0" />
            <span>
              <strong>Wajib GPS &amp; Kamera Langsung:</strong> Status <strong>Hadir</strong> &amp;{' '}
              <strong>Terlambat</strong> hanya bisa dicatat melalui verifikasi foto kamera langsung
              dan lokasi GPS aktif. Status Libur, Cuti, Sakit, Izin, dan Alpha tetap dapat dicatat
              langsung.
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="w-12 px-3 py-3 text-center">No</th>
                    <th className="px-4 py-3">Karyawan</th>
                    <th className="w-24 px-3 py-3 text-center">Jadwal</th>
                    <th className="w-36 px-3 py-3">Status Kehadiran</th>
                    <th className="w-36 px-3 py-3">Jam Masuk</th>
                    <th className="w-32 px-3 py-3">Jam Pulang</th>
                    <th className="w-24 px-3 py-3 text-center">Durasi</th>
                    <th className="w-24 px-3 py-3 text-center">Bukti</th>
                    <th className="px-4 py-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDailyEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-xs text-slate-500">
                        Tidak ada data karyawan sesuai filter yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    filteredDailyEmployees.map((emp, idx) => {
                      const schedCode = (monthSchedule[emp.id]?.[String(dayNum)] ?? '') as ShiftCode;
                      const shiftMeta = resolveShiftHours(schedCode, workHourSettings);
                      const existing = dayAttendance[emp.id];
                      const rec: AttendanceRecord = existing ?? {
                        employeeId: emp.id,
                        date: selectedDate,
                        status: shiftCodeToDefaultAttendance(schedCode, workHourSettings).status,
                        checkIn: '',
                        checkOut: '',
                        note: '',
                      };
                      const isRecorded = Boolean(existing);
                      const lateMin =
                        isRecorded && (rec.status === 'Hadir' || rec.status === 'Terlambat')
                          ? computeLateMinutes(rec.checkIn, schedCode, lateTolerance, workHourSettings)
                          : 0;
                      const workMin =
                        isRecorded && (rec.status === 'Hadir' || rec.status === 'Terlambat')
                          ? computeWorkDurationMinutes(rec.checkIn, rec.checkOut)
                          : 0;

                      const patch = (partial: Partial<AttendanceRecord>) => {
                        if (!canEdit) return;
                        onUpdateAttendance({
                          ...rec,
                          ...partial,
                          employeeId: emp.id,
                          date: selectedDate,
                        });
                      };

                      const hasInProof = isRecorded && hasVerifiedCheckInProof(rec);

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 text-center font-mono text-xs tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-2">
                            <p className="text-xs font-bold text-slate-900">{emp.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {divisionMap.get(emp.divisionId)?.name ?? '-'}
                            </p>
                          </td>
                          <td className="px-3 py-2 text-center">
                            {(() => {
                              const badge = isShiftBadgeCode(schedCode) ? shiftBadges[schedCode] : null;
                              return (
                                <span
                                  title={shiftMeta?.label ?? schedCode}
                                  style={
                                    badge
                                      ? { backgroundColor: badge.bgColor, color: badge.textColor }
                                      : undefined
                                  }
                                  className={`inline-flex h-6 min-w-8 items-center justify-center rounded px-1 font-mono text-[11px] font-bold ${
                                    schedCode === 'L'
                                      ? 'bg-[#F03E3E] text-white'
                                      : badge
                                        ? ''
                                        : schedCode === 'C'
                                          ? 'bg-amber-500 text-white'
                                          : schedCode === 'S'
                                            ? 'bg-violet-600 text-white'
                                            : schedCode === 'I'
                                              ? 'bg-teal-600 text-white'
                                              : 'border border-slate-200 bg-slate-50 text-slate-700'
                                  }`}
                                >
                                  {badge ? badge.symbol : (schedCode || 'Reg')}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              disabled={!canEdit}
                              value={isRecorded ? rec.status : ''}
                              onChange={(e) => {
                                const nextStatus = e.target.value as AttendanceStatus;
                                if (!nextStatus) return;
                                if (
                                  (nextStatus === 'Hadir' || nextStatus === 'Terlambat') &&
                                  !hasInProof
                                ) {
                                  openLiveCaptureModal(emp.id, 'checkIn');
                                  return;
                                }
                                const isOffLike =
                                  nextStatus === 'Libur' ||
                                  nextStatus === 'Cuti' ||
                                  nextStatus === 'Sakit' ||
                                  nextStatus === 'Izin' ||
                                  nextStatus === 'Alpha';
                                patch({
                                  status: nextStatus,
                                  checkIn: isOffLike ? '' : rec.checkIn,
                                  checkOut: isOffLike ? '' : rec.checkOut,
                                });
                              }}
                              className={`h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none disabled:opacity-60 cursor-pointer ${
                                isRecorded ? getStatusTextClass(rec.status) : 'text-slate-400'
                              }`}
                            >
                              <option value="">— Pilih —</option>
                              {STATUS_OPTIONS.map((st) => {
                                const isPresence = st === 'Hadir' || st === 'Terlambat';
                                const lockedWithoutProof = isPresence && !hasInProof;
                                return (
                                  <option key={st} value={st} disabled={lockedWithoutProof}>
                                    {lockedWithoutProof ? `${st} (Wajib GPS & Kamera)` : st}
                                  </option>
                                );
                              })}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <span className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-xs tabular-nums text-slate-700">
                                {isRecorded && rec.checkIn ? rec.checkIn : '--:--'}
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openLiveCaptureModal(emp.id, 'checkIn')}
                                  title="Check In menggunakan GPS & Kamera langsung"
                                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  <Camera className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            {lateMin > 0 && (
                              <p className="mt-0.5 font-mono text-[10px] font-bold text-amber-700">
                                Telat +{lateMin} mnt
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <span className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-xs tabular-nums text-slate-700">
                                {isRecorded && rec.checkOut ? rec.checkOut : '--:--'}
                              </span>
                              {canEdit && (() => {
                                const checkOutAvail = getCheckOutAvailability(
                                  selectedDate,
                                  schedCode,
                                  workHourSettings,
                                  nowDate,
                                );
                                return (
                                  <button
                                    type="button"
                                    disabled={!checkOutAvail.allowed}
                                    onClick={() => openLiveCaptureModal(emp.id, 'checkOut')}
                                    title={
                                      checkOutAvail.allowed
                                        ? 'Check Out menggunakan GPS & Kamera langsung (bisa dari mana saja)'
                                        : checkOutAvail.reason
                                    }
                                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                                  >
                                    <Camera className="h-3.5 w-3.5" />
                                  </button>
                                );
                              })()}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-xs font-semibold tabular-nums text-slate-700">
                            {formatDurationShort(workMin)}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {(() => {
                              const hasPhoto =
                                hasAttendancePhoto(rec.checkInPhotoDataUrl) ||
                                hasAttendancePhoto(rec.checkOutPhotoDataUrl);
                              const hasGps =
                                hasAttendanceGps(rec.checkInLat, rec.checkInLng) ||
                                hasAttendanceGps(rec.checkOutLat, rec.checkOutLng);
                              if (!hasPhoto && !hasGps) {
                                return <span className="text-[11px] text-slate-300">—</span>;
                              }
                              return (
                                <button
                                  type="button"
                                  onClick={() => setProofModalEmpId(emp.id)}
                                  title="Lihat bukti foto selfie & lokasi GPS"
                                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                                >
                                  {hasPhoto && <Camera className="h-3 w-3" />}
                                  {hasGps && <MapPin className="h-3 w-3" />}
                                </button>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={isRecorded ? rec.note : ''}
                              onChange={(e) => patch({ note: e.target.value })}
                              placeholder="Opsional..."
                              className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none disabled:opacity-60"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : subTab === 'matriks' ? (
        <div className="space-y-3">
          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              {STATUS_OPTIONS.map((st) => (
                <span key={st} className="inline-flex items-center gap-1">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded border font-mono text-[10px] font-bold ${ATTENDANCE_MATRIX_STYLE[st]}`}
                  >
                    {ATTENDANCE_SHORT_CODE[st]}
                  </span>
                  <span>{st}</span>
                </span>
              ))}
            </div>
            <span className="text-slate-500">
              Klik sel tanggal untuk membuka & mengubah di Absensi Harian
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="roster-scroll overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600">
                    <th className="sticky left-0 z-10 w-10 border-b border-r border-slate-200 bg-slate-50 px-2 py-2.5 text-center font-semibold">
                      No
                    </th>
                    <th className="sticky left-10 z-10 min-w-[180px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-left font-semibold">
                      Karyawan
                    </th>
                    {monthDays.map((d) => {
                      const isHoliday = holidayMap.has(d.dateISO);
                      const isWeekend = d.isWeekend;
                      return (
                        <th
                          key={d.dateISO}
                          title={holidayMap.get(d.dateISO) || d.dateISO}
                          className={`w-8 border-b border-r border-slate-200 px-0.5 py-2 text-center font-mono text-[10px] font-bold ${
                            isHoliday || isWeekend
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-50 text-slate-600'
                          }`}
                        >
                          <div>{d.day}</div>
                          <div className="text-[9px] font-normal opacity-75">
                            {d.abbr}
                          </div>
                        </th>
                      );
                    })}
                    <th className="w-9 border-b border-r border-slate-200 bg-emerald-50 px-1 py-2 text-center text-[10px] font-bold text-emerald-800">
                      H
                    </th>
                    <th className="w-9 border-b border-r border-slate-200 bg-amber-50 px-1 py-2 text-center text-[10px] font-bold text-amber-800">
                      T
                    </th>
                    <th className="w-9 border-b border-r border-slate-200 bg-rose-50 px-1 py-2 text-center text-[10px] font-bold text-rose-800">
                      A
                    </th>
                    <th className="w-12 border-b border-slate-200 bg-slate-100 px-1.5 py-2 text-center text-[10px] font-bold text-slate-800">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyRecap.length === 0 ? (
                    <tr>
                      <td
                        colSpan={monthDays.length + 6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        Belum ada data karyawan aktif.
                      </td>
                    </tr>
                  ) : (
                    monthlyRecap.map(({ emp, counts, pct }, idx) => (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="sticky left-0 z-10 border-b border-r border-slate-100 bg-white px-2 py-1.5 text-center font-mono text-[11px] text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="sticky left-10 z-10 border-b border-r border-slate-200 bg-white px-3 py-1.5">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {emp.name}
                          </p>
                          <p className="truncate text-[10px] text-slate-500">
                            {divisionMap.get(emp.divisionId)?.name ?? '-'}
                          </p>
                        </td>
                        {monthDays.map((d) => {
                          const rec = attendance[d.dateISO]?.[emp.id];
                          const isOff = d.isWeekend || holidayMap.has(d.dateISO);
                          return (
                            <td
                              key={d.dateISO}
                              className={`border-b border-r border-slate-100 p-0.5 text-center ${
                                isOff ? 'bg-rose-50/40' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onChangeDate(d.dateISO);
                                  setSearchQuery(emp.name);
                                  setSubTab('harian');
                                }}
                                title={
                                  rec
                                    ? `${emp.name} · ${formatDisplayDateID(d.dateISO)}: ${rec.status}${rec.checkIn ? ` (${rec.checkIn}–${rec.checkOut || '-'})` : ''}`
                                    : `${emp.name} · ${formatDisplayDateID(d.dateISO)}: Belum dicatat`
                                }
                                className={`flex h-6 w-full items-center justify-center rounded border font-mono text-[10px] font-bold transition-transform hover:scale-105 cursor-pointer ${
                                  rec
                                    ? ATTENDANCE_MATRIX_STYLE[rec.status]
                                    : 'border-transparent text-slate-300 hover:border-slate-300 hover:bg-white'
                                }`}
                              >
                                {rec ? ATTENDANCE_SHORT_CODE[rec.status] : '·'}
                              </button>
                            </td>
                          );
                        })}
                        <td className="border-b border-r border-slate-100 bg-emerald-50/40 px-1 py-1.5 text-center font-mono text-[11px] font-bold text-emerald-800">
                          {counts.Hadir}
                        </td>
                        <td className="border-b border-r border-slate-100 bg-amber-50/40 px-1 py-1.5 text-center font-mono text-[11px] font-bold text-amber-800">
                          {counts.Terlambat}
                        </td>
                        <td className="border-b border-r border-slate-100 bg-rose-50/40 px-1 py-1.5 text-center font-mono text-[11px] font-bold text-rose-700">
                          {counts.Alpha}
                        </td>
                        <td className="border-b border-slate-100 bg-slate-50 px-1.5 py-1.5 text-center font-mono text-[11px] font-bold text-slate-900">
                          {pct === null ? '-' : `${pct}%`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : subTab === 'rekap' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              Rekap Absensi — {MONTH_NAMES_TITLE_ID[monthIndex]} {year}
            </h3>
            <span className="text-xs text-slate-500">
              Toleransi telat {lateTolerance} menit · dihitung dari log absensi harian
            </span>
          </div>
          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3">Divisi</th>
                  <th className="w-14 px-2 py-3 text-right">Hadir</th>
                  <th className="w-14 px-2 py-3 text-right">Telat</th>
                  <th className="w-14 px-2 py-3 text-right">Sakit</th>
                  <th className="w-14 px-2 py-3 text-right">Izin</th>
                  <th className="w-14 px-2 py-3 text-right">Cuti</th>
                  <th className="w-14 px-2 py-3 text-right">Alpha</th>
                  <th className="w-14 px-2 py-3 text-right">Libur</th>
                  <th className="w-24 px-3 py-3 text-right">Jam Kerja</th>
                  <th className="w-24 px-3 py-3 text-right">Total Telat</th>
                  <th className="w-24 px-4 py-3 text-right">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyRecap.map(
                  ({ emp, counts, totalWorkMinutes, totalLateMinutes, pct }, idx) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 text-center font-mono text-xs tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-bold text-slate-900">
                        {emp.name}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {divisionMap.get(emp.divisionId)?.name ?? '-'}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                        {counts.Hadir}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-amber-700">
                        {counts.Terlambat}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-violet-700">
                        {counts.Sakit}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-teal-700">
                        {counts.Izin}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-orange-700">
                        {counts.Cuti}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-rose-600">
                        {counts.Alpha}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-500">
                        {counts.Libur}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-700">
                        {formatDurationShort(totalWorkMinutes)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-amber-700">
                        {totalLateMinutes > 0 ? `${totalLateMinutes}m` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                        {pct === null ? '-' : `${pct}%`}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
              {monthlyRecap.length > 0 && (() => {
                const sum = monthlyRecap.reduce(
                  (acc, row) => ({
                    Hadir: acc.Hadir + row.counts.Hadir,
                    Terlambat: acc.Terlambat + row.counts.Terlambat,
                    Sakit: acc.Sakit + row.counts.Sakit,
                    Izin: acc.Izin + row.counts.Izin,
                    Cuti: acc.Cuti + row.counts.Cuti,
                    Alpha: acc.Alpha + row.counts.Alpha,
                    Libur: acc.Libur + row.counts.Libur,
                    workMin: acc.workMin + row.totalWorkMinutes,
                    lateMin: acc.lateMin + row.totalLateMinutes,
                  }),
                  {
                    Hadir: 0,
                    Terlambat: 0,
                    Sakit: 0,
                    Izin: 0,
                    Cuti: 0,
                    Alpha: 0,
                    Libur: 0,
                    workMin: 0,
                    lateMin: 0,
                  },
                );
                const logged = sum.Hadir + sum.Terlambat + sum.Alpha;
                const totalPct =
                  logged > 0 ? `${Math.round(((sum.Hadir + sum.Terlambat) / logged) * 100)}%` : '-';
                return (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-900">
                      <td colSpan={3} className="px-4 py-2.5 text-right text-[#163A6C]">
                        Total Keseluruhan ({monthlyRecap.length} karyawan)
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                        {sum.Hadir}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {sum.Terlambat}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-violet-700">
                        {sum.Sakit}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-teal-700">
                        {sum.Izin}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-orange-700">
                        {sum.Cuti}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-rose-600">
                        {sum.Alpha}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {sum.Libur}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#163A6C]">
                        {formatDurationShort(sum.workMin)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {sum.lateMin > 0 ? `${sum.lateMin}m` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#163A6C]">
                        {totalPct}
                      </td>
                    </tr>
                  </tfoot>
                );
              })()}
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Pengajuan Koreksi Absensi Mandiri
              </h3>
              <p className="text-xs text-slate-500">
                Menyetujui koreksi otomatis memperbarui log absensi pada tanggal terkait.
              </p>
            </div>
            {onImportAttendanceRecords && canEdit && (
              <button
                type="button"
                onClick={handleDownloadImportTemplate}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Template Excel Import
              </button>
            )}
          </div>
          <div className="roster-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Pengajuan Status</th>
                  <th className="px-3 py-3">Jam Diajukan</th>
                  <th className="px-3 py-3">Alasan</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCorrections.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada pengajuan koreksi absensi.
                    </td>
                  </tr>
                ) : (
                  filteredCorrections.map((req) => {
                    const emp = employeeMap.get(req.employeeId);
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-slate-900">{emp?.name ?? 'Karyawan'}</p>
                          <p className="text-[11px] text-slate-500">
                            {emp ? (divisionMap.get(emp.divisionId)?.name ?? '-') : '-'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">
                          {formatDisplayDateID(req.date)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={getStatusTextClass(req.requestedStatus)}>
                            {req.requestedStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">
                          {req.requestedCheckIn || '--:--'} – {req.requestedCheckOut || '--:--'}
                        </td>
                        <td className="max-w-[260px] px-3 py-2.5 text-slate-600">
                          {req.reason}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`badge-transition inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                              req.status === 'Disetujui'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : req.status === 'Ditolak'
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-800 badge-pulse-pending'
                            }`}
                          >
                            {req.status === 'Menunggu' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                            )}
                            {req.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {req.status === 'Menunggu' &&
                              canApprove &&
                              onUpdateCorrectionStatus && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateCorrectionStatus(req.id, 'Disetujui')}
                                    title="Setujui koreksi"
                                    className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Setujui
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateCorrectionStatus(req.id, 'Ditolak')}
                                    title="Tolak koreksi"
                                    className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    Tolak
                                  </button>
                                </>
                              )}
                            {canDelete && onDeleteCorrection && (
                              <button
                                type="button"
                                onClick={() => onDeleteCorrection(req.id)}
                                title="Hapus pengajuan"
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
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
      )}

      {/* Proof Modal: Selfie & GPS */}
      {proofModalEmpId && proofEmp && proofRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setProofModalEmpId(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Bukti Selfie & GPS Absensi</h3>
                <p className="text-[11px] text-blue-100">
                  {proofEmp.name} · {formatDisplayDateID(selectedDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofModalEmpId(null)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
              {(['checkIn', 'checkOut'] as const).map((kind) => {
                const isIn = kind === 'checkIn';
                const label = isIn ? 'Check In (Masuk)' : 'Check Out (Pulang)';
                const time = isIn ? proofRecord.checkIn : proofRecord.checkOut;
                const photo = isIn
                  ? proofRecord.checkInPhotoDataUrl
                  : proofRecord.checkOutPhotoDataUrl;
                const lat = isIn ? proofRecord.checkInLat : proofRecord.checkOutLat;
                const lng = isIn ? proofRecord.checkInLng : proofRecord.checkOutLng;
                const dist = isIn
                  ? proofRecord.checkInDistanceM
                  : proofRecord.checkOutDistanceM;
                const savedLabel = isIn
                  ? proofRecord.checkInLocationLabel
                  : proofRecord.checkOutLocationLabel;
                const hasCoords = typeof lat === 'number' && typeof lng === 'number';
                const matchedGeo = hasCoords
                  ? findNearestGeofenceLocation(lat, lng, geofenceSettings, proofEmp.id)
                  : null;
                const displayLabel =
                  savedLabel || matchedGeo?.location.label || geofenceSettings.label;
                const displayDist =
                  typeof dist === 'number' ? dist : matchedGeo?.distanceM;
                const outsideFence =
                  geofenceSettings.enabled &&
                  (matchedGeo
                    ? !matchedGeo.inside
                    : typeof dist === 'number' && dist > geofenceSettings.radiusMeters);

                return (
                  <div
                    key={kind}
                    className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{label}</span>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {time || '--:--'}
                      </span>
                    </div>
                    {isSafeImageDataUrl(photo) ? (
                      <div className="space-y-1.5">
                        <img
                          src={photo}
                          alt={`Foto ${label}`}
                          className="h-48 w-full rounded-lg border border-slate-200 object-cover bg-white"
                        />
                        {typeof (isIn ? proofRecord.checkInFaceMatched : proofRecord.checkOutFaceMatched) === 'boolean' && (
                          <div
                            className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                              (isIn ? proofRecord.checkInFaceMatched : proofRecord.checkOutFaceMatched)
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {(isIn ? proofRecord.checkInFaceMatched : proofRecord.checkOutFaceMatched)
                              ? `Wajah cocok (${isIn ? proofRecord.checkInFaceConfidence ?? 0 : proofRecord.checkOutFaceConfidence ?? 0}%)`
                              : 'Wajah tidak cocok'}
                            {(isIn ? proofRecord.checkInFaceNote : proofRecord.checkOutFaceNote)
                              ? ` · ${isIn ? proofRecord.checkInFaceNote : proofRecord.checkOutFaceNote}`
                              : ''}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-400">
                        Tidak ada foto selfie
                      </div>
                    )}
                    {hasCoords ? (
                      <div className="space-y-2 text-xs">
                        <GeofenceMiniMap
                          geofenceSettings={geofenceSettings}
                          employeeId={proofEmp.id}
                          userCoords={{
                            lat,
                            lng,
                            accuracy: isIn
                              ? proofRecord.checkInAccuracy
                              : proofRecord.checkOutAccuracy,
                          }}
                          heightClass="h-36"
                          userLabel={isIn ? 'Check In' : 'Check Out'}
                        />
                        <p className="font-mono text-[11px] text-slate-600">
                          {lat.toFixed(6)}, {lng.toFixed(6)}
                        </p>
                        {typeof displayDist === 'number' && (
                          <p
                            className={`text-[11px] font-semibold ${
                              outsideFence ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            Jarak dari {displayLabel}: {formatDistanceMeters(displayDist)}{' '}
                            {outsideFence ? '(di luar radius!)' : '(dalam radius)'}
                          </p>
                        )}
                        <a
                          href={buildOpenStreetMapUrl(lat, lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Buka di Peta OpenStreetMap
                        </a>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">Lokasi GPS tidak direkam.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Geofence Settings Modal */}
      {geoModalOpen && onUpdateGeofenceSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setGeoModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <h3 className="text-sm font-bold">
                  Pengaturan Lokasi Absen ({geoDraftLocations.length} Kantor)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGeoModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 cursor-pointer">
                <div>
                  <span className="block font-semibold text-slate-800">
                    Aktifkan Validasi Radius GPS
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Karyawan dianggap dalam radius jika berada di salah satu lokasi kantor di bawah.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={geoDraftEnabled}
                  onChange={(e) => setGeoDraftEnabled(e.target.checked)}
                  className="ml-3 h-4 w-4 shrink-0 accent-[#163A6C]"
                />
              </label>

              <div className="space-y-3">
                {geoDraftLocations.map((loc, idx) => (
                  <div
                    key={loc.id}
                    className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#163A6C]">
                        Lokasi {idx + 1}
                        {idx === 0 ? ' (Utama)' : ''}
                      </span>
                      {geoDraftLocations.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setGeoDraftLocations((prev) =>
                              prev.filter((item) => item.id !== loc.id),
                            )
                          }
                          title={`Hapus ${loc.label}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Nama Kantor / Lokasi
                        </span>
                        <input
                          type="text"
                          value={loc.label}
                          onChange={(e) =>
                            setGeoDraftLocations((prev) =>
                              prev.map((item) =>
                                item.id === loc.id ? { ...item, label: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Mis. Kantor Cabang Bandung"
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">
                          Radius (meter)
                        </span>
                        <input
                          type="number"
                          min={20}
                          max={50000}
                          value={loc.radiusMeters}
                          onChange={(e) =>
                            setGeoDraftLocations((prev) =>
                              prev.map((item) =>
                                item.id === loc.id
                                  ? {
                                      ...item,
                                      radiusMeters: Math.max(20, Number(e.target.value) || 200),
                                    }
                                  : item,
                              ),
                            )
                          }
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">Latitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={loc.lat}
                          onChange={(e) =>
                            setGeoDraftLocations((prev) =>
                              prev.map((item) =>
                                item.id === loc.id
                                  ? { ...item, lat: Number(e.target.value) || 0 }
                                  : item,
                              ),
                            )
                          }
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-slate-700">Longitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={loc.lng}
                          onChange={(e) =>
                            setGeoDraftLocations((prev) =>
                              prev.map((item) =>
                                item.id === loc.id
                                  ? { ...item, lng: Number(e.target.value) || 0 }
                                  : item,
                              ),
                            )
                          }
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleUseCurrentLocationForGeo(loc.id)}
                        className="col-span-2 inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer whitespace-nowrap sm:col-span-1"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        {geoBusyLocId === loc.id ? 'Mengambil...' : 'Lokasi Saat Ini'}
                      </button>
                    </div>

                    {/* Per-office allowed employees */}
                    {(() => {
                      const activeList = employees
                        .filter((e) => e.status === 'Aktif')
                        .slice()
                        .sort((a, b) => a.name.localeCompare(b.name));
                      const assignedIds = Array.isArray(loc.allowedEmployeeIds)
                        ? loc.allowedEmployeeIds
                        : [];
                      const isRestricted = assignedIds.length > 0;
                      const isExpanded = expandedGeoLocId === loc.id;
                      const assignedNames = assignedIds
                        .map((id) => employeeMap.get(id)?.name)
                        .filter(Boolean) as string[];

                      return (
                        <div className="border-t border-slate-200/80 pt-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-700">
                              <Users className="h-3.5 w-3.5 shrink-0 text-[#163A6C]" />
                              {isRestricted ? (
                                <span className="truncate font-semibold text-[#163A6C]">
                                  {assignedIds.length} karyawan dipilih
                                  {assignedNames.length > 0
                                    ? `: ${assignedNames.slice(0, 2).join(', ')}${assignedNames.length > 2 ? ` +${assignedNames.length - 2}` : ''}`
                                    : ''}
                                </span>
                              ) : (
                                <span className="font-medium text-slate-600">
                                  Semua karyawan boleh absen di sini
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedGeoLocId((prev) => (prev === loc.id ? null : loc.id))
                              }
                              className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              {isExpanded
                                ? 'Tutup Daftar'
                                : isRestricted
                                  ? 'Ubah Karyawan'
                                  : 'Pilih Karyawan'}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                <span className="text-slate-500">
                                  Kosongkan centang agar semua karyawan boleh absen di lokasi ini.
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGeoDraftLocations((prev) =>
                                        prev.map((item) =>
                                          item.id === loc.id
                                            ? {
                                                ...item,
                                                allowedEmployeeIds: activeList.map((e) => e.id),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="font-bold text-[#163A6C] hover:underline cursor-pointer"
                                  >
                                    Pilih Semua
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGeoDraftLocations((prev) =>
                                        prev.map((item) =>
                                          item.id === loc.id
                                            ? { ...item, allowedEmployeeIds: undefined }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="font-bold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                                  >
                                    Semua Boleh
                                  </button>
                                </div>
                              </div>

                              {activeList.length === 0 ? (
                                <p className="py-2 text-center text-[11px] text-slate-400">
                                  Belum ada karyawan aktif.
                                </p>
                              ) : (
                                <div className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                                  {activeList.map((emp) => {
                                    const checked = assignedIds.includes(emp.id);
                                    const divCode = divisionMap.get(emp.divisionId)?.code;
                                    return (
                                      <label
                                        key={emp.id}
                                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-[11px] transition-colors select-none ${
                                          checked
                                            ? 'border-[#163A6C] bg-blue-50/70 font-semibold text-slate-900'
                                            : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() =>
                                            setGeoDraftLocations((prev) =>
                                              prev.map((item) => {
                                                if (item.id !== loc.id) return item;
                                                const cur = Array.isArray(item.allowedEmployeeIds)
                                                  ? item.allowedEmployeeIds
                                                  : [];
                                                const next = cur.includes(emp.id)
                                                  ? cur.filter((id) => id !== emp.id)
                                                  : [...cur, emp.id];
                                                return {
                                                  ...item,
                                                  allowedEmployeeIds:
                                                    next.length > 0 ? next : undefined,
                                                };
                                              }),
                                            )
                                          }
                                          className="h-3.5 w-3.5 shrink-0 accent-[#163A6C]"
                                        />
                                        <span className="truncate">{emp.name}</span>
                                        {divCode && (
                                          <span className="ml-auto shrink-0 font-mono text-[9px] font-bold text-slate-400">
                                            {divCode}
                                          </span>
                                        )}
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddGeoLocation}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#163A6C]/40 bg-blue-50/50 text-xs font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Lokasi Kantor
              </button>

              {geoMessage && <p className="text-[11px] text-slate-600">{geoMessage}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setGeoModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cleaned: GeofenceLocation[] = geoDraftLocations.map((loc, idx) => {
                      const allowed = Array.isArray(loc.allowedEmployeeIds)
                        ? Array.from(new Set(loc.allowedEmployeeIds.filter(Boolean)))
                        : [];
                      return {
                        ...loc,
                        label: loc.label.trim() || `Kantor ${idx + 1}`,
                        radiusMeters: Math.max(20, Number(loc.radiusMeters) || 200),
                        allowedEmployeeIds: allowed.length > 0 ? allowed : undefined,
                      };
                    });
                    const primary = cleaned[0];
                    onUpdateGeofenceSettings({
                      enabled: geoDraftEnabled,
                      label: primary.label,
                      lat: primary.lat,
                      lng: primary.lng,
                      radiusMeters: primary.radiusMeters,
                      locations: cleaned,
                    });
                    setGeoModalOpen(false);
                  }}
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Preview Modal */}
      {importPreview && onImportAttendanceRecords && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setImportPreview(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4" />
                <h3 className="text-sm font-bold">Konfirmasi Import Absensi</h3>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <p className="text-slate-700">
                File: <strong>{importPreview.fileName}</strong>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-center">
                  <p className="text-[11px] font-medium text-emerald-700">Siap Diimpor</p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold text-emerald-800">
                    {importPreview.records.length}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center">
                  <p className="text-[11px] font-medium text-amber-700">Baris Dilewati</p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold text-amber-800">
                    {importPreview.skipped}
                  </p>
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Tanggal</th>
                      <th className="px-2.5 py-1.5">Karyawan</th>
                      <th className="px-2.5 py-1.5">Status</th>
                      <th className="px-2.5 py-1.5">Jam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importPreview.records.slice(0, 12).map((r, i) => (
                      <tr key={`${r.employeeId}-${r.date}-${i}`}>
                        <td className="px-2.5 py-1.5 font-mono">{r.date}</td>
                        <td className="px-2.5 py-1.5 font-semibold">
                          {employeeMap.get(r.employeeId)?.name ?? r.employeeId}
                        </td>
                        <td className="px-2.5 py-1.5">{r.status}</td>
                        <td className="px-2.5 py-1.5 font-mono">
                          {r.checkIn || '-'}–{r.checkOut || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadImportTemplate}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Template
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImportAttendanceRecords(
                        importPreview.records,
                        `Import ${importPreview.records.length} data absensi dari ${importPreview.fileName}`,
                      );
                      setImportPreview(null);
                    }}
                    className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Impor Sekarang
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {workHourModalOpen && onUpdateWorkHourSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setWorkHourModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <h3 className="text-sm font-bold">Pengaturan Nama &amp; Jam Kerja per Shift</h3>
              </div>
              <button
                type="button"
                onClick={() => setWorkHourModalOpen(false)}
                className="rounded p-1 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <p className="text-slate-600">
                Ubah <strong>nama shift</strong> maupun jam masuk &amp; pulang di bawah ini. Perubahan
                langsung diterapkan di <strong>Jadwal Kerja</strong>, <strong>Absensi</strong>,{' '}
                <strong>Lembur &amp; Tukar Shift</strong>, serta <strong>Portal Karyawan</strong>.
              </p>

              <div className="space-y-2.5">
                {WORK_HOUR_ROWS.map((row) => {
                  const slot: WorkHourSlot = workHourDraft[row.key] ?? DEFAULT_WORK_HOURS[row.key]!;
                  const durMin = computeWorkDurationMinutes(slot.start, slot.end);
                  const isOvernight =
                    slot.start && slot.end && slot.end <= slot.start;
                  return (
                    <div
                      key={row.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-[165px] flex-1">
                        <input
                          type="text"
                          value={slot.label ?? ''}
                          placeholder={row.label}
                          maxLength={40}
                          disabled={!canEdit}
                          onChange={(e) =>
                            setWorkHourDraft((prev) => ({
                              ...prev,
                              [row.key]: { ...prev[row.key], label: e.target.value },
                            }))
                          }
                          aria-label={`Nama ${row.label}`}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                        />
                        <p className="mt-1 text-[10px] text-slate-500">{row.hint}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                          <span>Masuk</span>
                          <input
                            type="time"
                            value={slot.start}
                            disabled={!canEdit}
                            onChange={(e) =>
                              setWorkHourDraft((prev) => ({
                                ...prev,
                                [row.key]: { ...prev[row.key], start: e.target.value },
                              }))
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                          />
                        </label>
                        <span className="text-slate-400">–</span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                          <span>Pulang</span>
                          <input
                            type="time"
                            value={slot.end}
                            disabled={!canEdit}
                            onChange={(e) =>
                              setWorkHourDraft((prev) => ({
                                ...prev,
                                [row.key]: { ...prev[row.key], end: e.target.value },
                              }))
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                          />
                        </label>
                        <span
                          className={`inline-flex min-w-[74px] items-center justify-center rounded-md border px-2 py-1 font-mono text-[10px] font-semibold ${
                            isOvernight
                              ? 'border-violet-200 bg-violet-50 text-violet-800'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {formatDurationShort(durMin)}
                          {isOvernight ? ' · +1h' : ''}
                        </span>
                      </div>
                      {row.key !== 'reguler' && (() => {
                        const badgeCode =
                          row.key === 'shift1'
                            ? '1'
                            : row.key === 'shift2'
                              ? '2'
                              : row.key === 'shift3'
                                ? '3'
                                : row.key === 'piket1'
                                  ? 'M1'
                                  : row.key === 'piket2'
                                    ? 'M2'
                                    : row.key === 'piket3'
                                      ? 'M3'
                                      : 'M';
                        const preview = resolveShiftBadge(badgeCode, workHourDraft);
                        return (
                          <div className="flex w-full flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2">
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                              <span>Simbol</span>
                              <input
                                type="text"
                                maxLength={4}
                                disabled={!canEdit}
                                value={slot.symbol ?? badgeCode}
                                onChange={(e) =>
                                  setWorkHourDraft((prev) => ({
                                    ...prev,
                                    [row.key]: { ...prev[row.key], symbol: e.target.value },
                                  }))
                                }
                                aria-label={`Simbol ${row.label}`}
                                className="h-7 w-16 rounded-md border border-slate-200 bg-white px-2 text-center font-mono text-xs font-bold text-slate-900 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                              <span>Warna</span>
                              <input
                                type="color"
                                disabled={!canEdit}
                                value={normalizeHexColor(slot.color, preview.bgColor)}
                                onChange={(e) =>
                                  setWorkHourDraft((prev) => ({
                                    ...prev,
                                    [row.key]: { ...prev[row.key], color: e.target.value.toUpperCase() },
                                  }))
                                }
                                aria-label={`Warna ${row.label}`}
                                className="h-7 w-10 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5 disabled:opacity-50"
                              />
                            </label>
                            <span
                              className="inline-flex h-6 min-w-8 items-center justify-center rounded px-1.5 font-mono text-[11px] font-bold"
                              style={{
                                backgroundColor: preview.bgColor,
                                color: preview.textColor,
                              }}
                            >
                              {preview.symbol}
                            </span>
                            <span className="text-[11px] text-slate-500">{preview.label}</span>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-amber-900">Toleransi Keterlambatan</p>
                  <p className="text-[11px] text-amber-800/80">
                    Batas waktu setelah jam masuk sebelum status berubah menjadi Terlambat.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <input
                    type="number"
                    min={0}
                    max={120}
                    disabled={!canEdit}
                    value={workHourDraft.lateToleranceMinutes}
                    onChange={(e) =>
                      setWorkHourDraft((prev) => ({
                        ...prev,
                        lateToleranceMinutes: Math.max(
                          0,
                          Math.min(120, Number(e.target.value) || 0),
                        ),
                      }))
                    }
                    className="h-8 w-16 rounded-lg border border-amber-300 bg-white px-2 text-center font-mono text-xs font-bold text-slate-900 focus:border-[#163A6C] focus:outline-none disabled:bg-slate-100"
                  />
                  <span>menit</span>
                </label>
              </div>

            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setWorkHourDraft(cloneDefaultWorkHourSettings())}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setWorkHourModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    onUpdateWorkHourSettings(workHourDraft);
                    setLateTolerance(workHourDraft.lateToleranceMinutes);
                    setWorkHourModalOpen(false);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Simpan Jam Kerja
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Live GPS + Camera Capture Modal */}
      {liveCaptureTarget && (() => {
        const targetEmp = employeeMap.get(liveCaptureTarget.empId);
        const allowedLocs = getAllowedGeofenceLocations(geofenceSettings, liveCaptureTarget.empId);
        const hasPhotoReady = hasAttendancePhoto(liveSelfieDataUrl);
        const hasGpsReady =
          liveGpsCoords !== null && hasAttendanceGps(liveGpsCoords.lat, liveGpsCoords.lng);
        const liveMatch =
          hasGpsReady && liveGpsCoords && geofenceSettings.enabled
            ? findNearestGeofenceLocation(
                liveGpsCoords.lat,
                liveGpsCoords.lng,
                geofenceSettings,
                liveCaptureTarget.empId,
              )
            : null;
        const isCheckOutMode = liveCaptureTarget.mode === 'checkOut';
        const modalSchedCode = (monthSchedule[liveCaptureTarget.empId]?.[String(dayNum)] ?? '') as ShiftCode;
        const modalCheckOutAvail = isCheckOutMode
          ? getCheckOutAvailability(selectedDate, modalSchedCode, workHourSettings, nowDate)
          : null;
        const outsideGeo =
          geofenceSettings.enabled &&
          hasGpsReady &&
          (liveMatch ? !liveMatch.inside : allowedLocs.length > 0);
        const geoBlocked =
          !isCheckOutMode && geofenceSettings.enabled && (allowedLocs.length === 0 || outsideGeo);
        const hasRegisteredPhoto = isSafeImageDataUrl(targetEmp?.photoDataUrl);
        const hasFaceReady = !hasRegisteredPhoto || Boolean(liveSelfieVerification?.matched);
        const ready =
          hasPhotoReady &&
          hasFaceReady &&
          hasGpsReady &&
          !geoBlocked &&
          (!isCheckOutMode || Boolean(modalCheckOutAvail?.allowed));

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={closeLiveCaptureModal}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4" />
                  <h3 className="text-sm font-bold">
                    {liveCaptureTarget.mode === 'checkIn'
                      ? 'Check In GPS & Kamera'
                      : 'Check Out GPS & Kamera'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeLiveCaptureModal}
                  className="rounded p-1 hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{targetEmp?.name ?? '-'}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatDisplayDateID(selectedDate)} · Waktu akan dicatat otomatis saat disimpan
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLiveCaptureError('');
                      setLiveCameraOpen(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Camera className="h-4 w-4 text-[#163A6C]" />
                    {hasPhotoReady ? 'Foto Ulang Kamera' : 'Buka Kamera'}
                  </button>
                  <button
                    type="button"
                    disabled={liveGpsBusy}
                    onClick={() => void handleCaptureLiveGps()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    <MapPin className="h-4 w-4 text-[#163A6C]" />
                    {liveGpsBusy ? 'Mencari GPS...' : hasGpsReady ? 'Perbarui GPS' : 'Ambil GPS'}
                  </button>
                </div>

                <GeofenceMiniMap
                  geofenceSettings={geofenceSettings}
                  employeeId={liveCaptureTarget.empId}
                  userCoords={
                    hasGpsReady && liveGpsCoords
                      ? {
                          lat: liveGpsCoords.lat,
                          lng: liveGpsCoords.lng,
                          accuracy: liveGpsCoords.accuracy,
                        }
                      : null
                  }
                  heightClass="h-48"
                  userLabel={targetEmp?.name ?? 'Posisi Karyawan'}
                />

                {isSafeImageDataUrl(liveSelfieDataUrl) && (
                  <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
                    <img
                      src={liveSelfieDataUrl}
                      alt="Foto kamera langsung"
                      className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block font-semibold text-emerald-700">
                        {liveSelfieVerification?.matched
                          ? `Wajah cocok · ${liveSelfieVerification.confidence}%`
                          : 'Foto kamera depan siap'}
                      </span>
                      {liveSelfieVerification?.reason && (
                        <span className="block truncate text-[10px] text-emerald-800/80">
                          {liveSelfieVerification.reason}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveSelfieDataUrl('');
                        setLiveSelfieVerification(null);
                      }}
                      className="ml-auto text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {liveGpsError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                    {liveGpsError}
                  </p>
                )}

                {!liveGpsError && liveGpsStatus && (
                  <p
                    className={`rounded-lg border px-3 py-2 text-[11px] font-medium ${
                      !isCheckOutMode &&
                      (outsideGeo || (geofenceSettings.enabled && allowedLocs.length === 0))
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : hasGpsReady
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {liveGpsStatus}
                    {isCheckOutMode
                      ? ' (absen pulang bebas lokasi)'
                      : outsideGeo
                        ? ' (di luar radius kantor)'
                        : liveMatch?.inside
                          ? ' (dalam radius)'
                          : ''}
                  </p>
                )}

                {isCheckOutMode && modalCheckOutAvail && !modalCheckOutAvail.allowed && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                    {modalCheckOutAvail.reason}
                  </p>
                )}

                {liveCaptureError && (
                  <p className="text-[11px] font-semibold text-rose-600">{liveCaptureError}</p>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={closeLiveCaptureModal}
                    className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={handleConfirmLiveCapture}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    {liveCaptureTarget.mode === 'checkIn'
                      ? 'Simpan Check In'
                      : 'Simpan Check Out'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <LiveCameraCaptureModal
        open={liveCameraOpen}
        title="Foto Kamera Depan Absensi"
        defaultFacingMode="user"
        lockFrontCamera
        referencePhotoDataUrl={
          liveCaptureTarget ? employeeMap.get(liveCaptureTarget.empId)?.photoDataUrl : undefined
        }
        referenceName={
          liveCaptureTarget ? employeeMap.get(liveCaptureTarget.empId)?.name : undefined
        }
        requireFaceMatch={
          liveCaptureTarget
            ? isSafeImageDataUrl(employeeMap.get(liveCaptureTarget.empId)?.photoDataUrl)
            : false
        }
        hintText={
          liveCaptureTarget && isSafeImageDataUrl(employeeMap.get(liveCaptureTarget.empId)?.photoDataUrl)
            ? 'Kamera depan aktif otomatis. Foto akan langsung dicocokkan dengan foto profil terdaftar.'
            : 'Kamera depan aktif otomatis. Lengkapi foto selfie profil untuk mengaktifkan pencocokan wajah otomatis.'
        }
        onClose={() => setLiveCameraOpen(false)}
        onCapture={(dataUrl, verification) => {
          setLiveSelfieDataUrl(dataUrl);
          setLiveSelfieVerification(verification ?? null);
          setLiveCaptureError('');
          setLiveCameraOpen(false);
        }}
      />
    </div>
  );
};
