import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  CalendarOff,
  Camera,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Download,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  Pin,
  Play,
  Printer,
  Receipt,
  RotateCcw,
  UserCircle2,
  Wrench,
  X,
} from 'lucide-react';
import {
  Announcement,
  AttendanceCorrectionRequest,
  AttendanceMap,
  AttendanceRecord,
  AttendanceStatus,
  CompanyProfile,
  Division,
  Employee,
  EmployeeSalaryOverride,
  GeofenceSettings,
  Holiday,
  LeaveRequest,
  LeaveType,
  OvertimeRequest,
  PayrollPeriodArchive,
  PayrollSettings,
  ScheduleMap,
  ShiftCode,
  TaskToolRequest,
  TaskToolReturnRequestItem,
  ToolLoan,
  WorkHourSettings,
  WorkTask,
  WorkTaskStatus,
} from '../types';
import { cloneDefaultWorkHourSettings } from '../data/seed';
import {
  MONTH_NAMES_TITLE_ID,
  countDaysInclusive,
  formatDateISO,
  formatDisplayDateID,
} from '../utils/date';
import {
  computeLateMinutes,
  findNearestGeofenceLocation,
  formatDistanceMeters,
  getAllowedGeofenceLocations,
  getCheckOutAvailability,
  getShiftDisplayName,
  hasAttendanceGps,
  hasAttendancePhoto,
  isSafeImageDataUrl,
  isShiftBadgeCode,
  requestBrowserGps,
  resolvePiketBadge,
  resolveShiftBadge,
  resolveShiftHours,
} from '../utils/attendance';
import {
  computeMonthlyPayroll,
  formatRupiah,
  formatTerbilangRupiah,
  getSlipStatus,
} from '../utils/payroll';
import { exportSinglePayslipPdf } from '../utils/payslipPdf';
import { formatPayslipSummaryMessage } from '../utils/messaging';
import { resolveGoogleMapsUrl } from '../utils/maps';
import { QuickMessageModal, QuickMessagePayload } from './QuickMessageModal';
import { LiveCameraCaptureModal } from './LiveCameraCaptureModal';
import { GeofenceMiniMap } from './GeofenceMiniMap';
import type { FaceVerificationResult } from '../utils/faceVerify';

interface EmployeePortalViewProps {
  employees: Employee[];
  divisions: Division[];
  selectedEmployeeId: string;
  onSelectEmployee: (employeeId: string) => void;
  lockProfileSelect?: boolean;
  schedules: ScheduleMap;
  holidays: Holiday[];
  attendance: AttendanceMap;
  workTasks: WorkTask[];
  toolLoans: ToolLoan[];
  taskToolRequests?: TaskToolRequest[];
  leaveRequests: LeaveRequest[];
  geofenceSettings?: GeofenceSettings;
  workHourSettings?: WorkHourSettings;
  announcements?: Announcement[];
  attendanceCorrections?: AttendanceCorrectionRequest[];
  payrollSettings?: PayrollSettings;
  salaryOverrides?: Record<string, EmployeeSalaryOverride>;
  payrollArchives?: Record<string, PayrollPeriodArchive>;
  overtimeRequests?: OvertimeRequest[];
  company?: CompanyProfile;
  onUpdateAttendance: (record: AttendanceRecord) => void;
  onUpdateWorkTaskStatus: (taskId: string, status: WorkTaskStatus) => void;
  onAddLeave: (req: Omit<LeaveRequest, 'id' | 'createdAt' | 'status'>) => void;
  onAddAttendanceCorrection?: (
    req: Omit<AttendanceCorrectionRequest, 'id' | 'createdAt' | 'status'>,
  ) => void;
  onRequestToolReturn?: (
    requestId: string,
    note: string,
    partialItems?: TaskToolReturnRequestItem[],
  ) => void;
  onEditProfile?: () => void;
}

const SHIFT_LABEL: Record<ShiftCode, { text: string; tone: string }> = {
  '': { text: 'Reguler', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
  '1': { text: 'Shift 1', tone: 'bg-sky-50 text-sky-800 border-sky-200' },
  '2': { text: 'Shift 2', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  '3': { text: 'Shift 3', tone: 'bg-violet-50 text-violet-800 border-violet-200' },
  L: { text: 'Libur', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  M: { text: 'Piket', tone: 'bg-blue-600 text-white border-blue-600' },
  M1: { text: 'Piket Shift 1', tone: 'bg-sky-600 text-white border-sky-600' },
  M2: { text: 'Piket Shift 2', tone: 'bg-orange-600 text-white border-orange-600' },
  M3: { text: 'Piket Shift 3', tone: 'bg-indigo-700 text-white border-indigo-700' },
  C: { text: 'Cuti', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  S: { text: 'Sakit', tone: 'bg-orange-50 text-orange-800 border-orange-200' },
  I: { text: 'Izin', tone: 'bg-slate-200 text-slate-700 border-slate-300' },
};

function getNowHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

const DEFAULT_PORTAL_GEO: GeofenceSettings = {
  enabled: false,
  label: '',
  lat: 0,
  lng: 0,
  radiusMeters: 200,
  locations: [],
};

const DEFAULT_PORTAL_WORK_HOURS: WorkHourSettings = cloneDefaultWorkHourSettings();

const ANNOUNCEMENT_TONE: Record<Announcement['category'], string> = {
  Penting: 'border-rose-200 bg-rose-50 text-rose-700',
  Operasional: 'border-blue-200 bg-blue-50 text-blue-800',
  HR: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Umum: 'border-slate-200 bg-slate-100 text-slate-700',
};

export const EmployeePortalView: React.FC<EmployeePortalViewProps> = ({
  employees,
  divisions,
  selectedEmployeeId,
  onSelectEmployee,
  lockProfileSelect = false,
  schedules,
  holidays,
  attendance,
  workTasks,
  toolLoans,
  taskToolRequests = [],
  leaveRequests,
  geofenceSettings = DEFAULT_PORTAL_GEO,
  workHourSettings = DEFAULT_PORTAL_WORK_HOURS,
  announcements = [],
  attendanceCorrections = [],
  payrollSettings,
  salaryOverrides = {},
  payrollArchives = {},
  overtimeRequests = [],
  company,
  onUpdateAttendance,
  onUpdateWorkTaskStatus,
  onAddLeave,
  onAddAttendanceCorrection,
  onRequestToolReturn,
  onEditProfile,
}) => {
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Aktif').sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const employee = useMemo(
    () =>
      activeEmployees.find((e) => e.id === selectedEmployeeId) ?? activeEmployees[0] ?? null,
    [activeEmployees, selectedEmployeeId],
  );

  const [nowDate, setNowDate] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const todayISO = useMemo(
    () => formatDateISO(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()),
    [nowDate],
  );

  const [leaveType, setLeaveType] = useState<LeaveType>('Cuti Tahunan');
  const [leaveStart, setLeaveStart] = useState(todayISO);
  const [leaveEnd, setLeaveEnd] = useState(todayISO);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveError, setLeaveError] = useState('');

  // Live GPS & Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [selfieDataUrl, setSelfieDataUrl] = useState('');
  const [selfieVerification, setSelfieVerification] = useState<FaceVerificationResult | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    distanceM?: number;
    locationLabel?: string;
    locationRadiusM?: number;
    insideGeofence?: boolean;
  } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [checkMsg, setCheckMsg] = useState('');
  const [checkError, setCheckError] = useState('');

  // Correction request state
  const [corrDate, setCorrDate] = useState(todayISO);
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Hadir');
  const [corrCheckIn, setCorrCheckIn] = useState(workHourSettings.reguler.start);
  const [corrCheckOut, setCorrCheckOut] = useState(workHourSettings.reguler.end);
  const [corrReason, setCorrReason] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrSuccess, setCorrSuccess] = useState('');

  // Personal payslip state
  const [payslipMonth, setPayslipMonth] = useState(todayISO.slice(0, 7));
  const [msgPayload, setMsgPayload] = useState<QuickMessagePayload | null>(null);

  // Technician warehouse return request state
  const [whFilter, setWhFilter] = useState<'active' | 'history'>('active');
  const [returnModalReq, setReturnModalReq] = useState<TaskToolRequest | null>(null);
  const [returnQtyDraft, setReturnQtyDraft] = useState<Record<string, string>>({});
  const [returnReqNote, setReturnReqNote] = useState('');

  const divisionMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const holidayMap = useMemo(() => {
    const m = new Map<string, string>();
    holidays.forEach((h) => m.set(h.date, h.name));
    return m;
  }, [holidays]);

  const upcoming7Days = useMemo(() => {
    if (!employee) return [];
    const now = new Date();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const iso = formatDateISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const mk = iso.slice(0, 7);
      const dayKey = String(dt.getDate());
      const code: ShiftCode = schedules[mk]?.[employee.id]?.[dayKey] ?? '';
      days.push({
        iso,
        dayName: dt.toLocaleDateString('id-ID', { weekday: 'short' }),
        dateNum: dt.getDate(),
        code,
        holidayName: holidayMap.get(iso),
      });
    }
    return days;
  }, [employee, schedules, holidayMap]);

  if (!employee) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <UserCircle2 className="mx-auto h-10 w-10 text-slate-300" />
        <h3 className="mt-3 text-sm font-bold text-slate-800">Belum ada data karyawan aktif</h3>
        <p className="mt-1 text-xs text-slate-500">
          Tambahkan karyawan di menu Data Karyawan untuk menggunakan Portal Karyawan Mandiri.
        </p>
      </div>
    );
  }

  const todayRecord = attendance[todayISO]?.[employee.id];
  const todayShiftCode: ShiftCode =
    schedules[todayISO.slice(0, 7)]?.[employee.id]?.[String(Number(todayISO.slice(8, 10)))] ?? '';
  const todayShiftHours = resolveShiftHours(todayShiftCode, workHourSettings);
  const myLeaves = leaveRequests
    .filter((r) => r.employeeId === employee.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const usedAnnualLeaveDays = myLeaves
    .filter((r) => r.type === 'Cuti Tahunan' && r.status === 'Disetujui')
    .reduce((acc, r) => acc + r.days, 0);
  const remainingLeave = Math.max(0, employee.annualLeaveQuota - usedAnnualLeaveDays);

  const myTasks = workTasks
    .filter((t) => t.assigneeIds.includes(employee.id))
    .sort((a, b) => {
      const doneA = a.status === 'Selesai' ? 1 : 0;
      const doneB = b.status === 'Selesai' ? 1 : 0;
      return doneA - doneB || a.date.localeCompare(b.date);
    });

  const myLoans = toolLoans.filter(
    (l) => l.borrowerEmployeeId === employee.id && l.status === 'Dipinjam',
  );

  const empNameLower = employee.name.trim().toLowerCase();
  const myWarehouseRequests = taskToolRequests
    .filter(
      (r) =>
        r.assigneeIds.includes(employee.id) ||
        (r.receivedByName ?? '').trim().toLowerCase() === empNameLower,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activeWhRequests = myWarehouseRequests.filter(
    (r) => r.status === 'Keluar' || r.status === 'Sebagian Kembali',
  );
  const historyWhRequests = myWarehouseRequests.filter(
    (r) => r.status === 'Selesai',
  );
  const visibleWhRequests = whFilter === 'active' ? activeWhRequests : historyWhRequests;

  const openTechReturnModal = (req: TaskToolRequest) => {
    const draft: Record<string, string> = {};
    for (const line of req.items) {
      if (line.qtyIssued <= 0) continue;
      const remaining = Math.max(
        0,
        Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100,
      );
      draft[line.id] = line.returnType === 'kembali' ? String(remaining) : '0';
    }
    setReturnQtyDraft(draft);
    setReturnReqNote(req.returnRequestNote ?? '');
    setReturnModalReq(req);
  };

  const handleSubmitTechReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalReq || !onRequestToolReturn) return;
    const partialItems: TaskToolReturnRequestItem[] = returnModalReq.items
      .filter((line) => line.qtyIssued > 0)
      .map((line) => {
        const remaining = Math.max(
          0,
          Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100,
        );
        const qty = Math.min(
          remaining,
          Math.max(0, Math.round((Number(returnQtyDraft[line.id]) || 0) * 100) / 100),
        );
        return { lineId: line.id, qtyToReturn: qty };
      });
    onRequestToolReturn(returnModalReq.id, returnReqNote.trim(), partialItems);
    setReturnModalReq(null);
  };

  const myCorrections = attendanceCorrections
    .filter((c) => c.employeeId === employee.id)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const sortedAnnouncements = announcements
    .slice()
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));

  const activePayslipArchive = payrollArchives[payslipMonth];
  const myPayslip = useMemo(() => {
    if (!payrollSettings) return null;
    const rows = computeMonthlyPayroll(
      payslipMonth,
      [employee],
      divisions,
      attendance,
      schedules,
      payrollSettings,
      salaryOverrides,
      overtimeRequests,
      activePayslipArchive,
    );
    return rows.find((r) => r.employeeId === employee.id) ?? rows[0] ?? null;
  }, [
    payrollSettings,
    payslipMonth,
    employee,
    divisions,
    attendance,
    schedules,
    salaryOverrides,
    overtimeRequests,
    activePayslipArchive,
  ]);
  const myPayslipStatus = getSlipStatus(employee.id, activePayslipArchive);

  const allowedLocations = useMemo(
    () => getAllowedGeofenceLocations(geofenceSettings, employee.id),
    [geofenceSettings, employee.id],
  );

  const handleCaptureGps = async () => {
    setGpsBusy(true);
    setGpsError('');
    setCheckError('');
    setCheckMsg('');
    setGpsStatus('Mengambil lokasi GPS...');
    const res = await requestBrowserGps();
    setGpsBusy(false);
    if (!res.ok) {
      setGpsCoords(null);
      setGpsStatus('');
      setGpsError(res.error);
      return;
    }
    const { lat, lng, accuracy } = res;
    const match = geofenceSettings.enabled
      ? findNearestGeofenceLocation(lat, lng, geofenceSettings, employee.id)
      : null;
    setGpsCoords({
      lat,
      lng,
      accuracy,
      distanceM: match?.distanceM,
      locationLabel: match?.location.label,
      locationRadiusM: match?.location.radiusMeters,
      insideGeofence: geofenceSettings.enabled ? Boolean(match?.inside) : undefined,
    });
    setGpsStatus(
      match
        ? `GPS aktif · ${formatDistanceMeters(match.distanceM)} dari ${match.location.label} (±${accuracy} m)`
        : geofenceSettings.enabled && allowedLocations.length === 0
          ? 'Belum ada lokasi kantor yang ditetapkan untuk Anda.'
          : `GPS aktif (${lat}, ${lng}) · akurasi ±${accuracy} m`,
    );
  };

  const hasLiveSelfie = hasAttendancePhoto(selfieDataUrl);
  const hasLiveGps = gpsCoords !== null && hasAttendanceGps(gpsCoords.lat, gpsCoords.lng);
  const liveGeoMatch = useMemo(() => {
    if (!hasLiveGps || !gpsCoords || !geofenceSettings.enabled) return null;
    return findNearestGeofenceLocation(
      gpsCoords.lat,
      gpsCoords.lng,
      geofenceSettings,
      employee.id,
    );
  }, [hasLiveGps, gpsCoords, geofenceSettings, employee.id]);
  const isOutsideGeofence =
    geofenceSettings.enabled &&
    hasLiveGps &&
    (liveGeoMatch ? !liveGeoMatch.inside : allowedLocations.length > 0);
  const geofenceBlocked =
    geofenceSettings.enabled &&
    (allowedLocations.length === 0 || isOutsideGeofence);
  const hasRegisteredPhoto = isSafeImageDataUrl(employee.photoDataUrl);
  const hasVerifiedFace = !hasRegisteredPhoto || Boolean(selfieVerification?.matched);
  const checkOutAvailability = getCheckOutAvailability(
    todayISO,
    todayShiftCode,
    workHourSettings,
    nowDate,
  );
  const canSubmitCheckIn = hasLiveSelfie && hasVerifiedFace && hasLiveGps && !geofenceBlocked;
  const canSubmitCheckOut =
    hasLiveSelfie && hasVerifiedFace && hasLiveGps && checkOutAvailability.allowed;

  const validatePresenceProof = (mode: 'checkIn' | 'checkOut'): boolean => {
    if (!hasLiveSelfie) {
      setCheckError('Wajib ambil foto kamera depan langsung terlebih dahulu.');
      return false;
    }
    if (hasRegisteredPhoto && !selfieVerification?.matched) {
      setCheckError('Foto selfie belum cocok dengan foto profil yang terdaftar. Silakan foto ulang.');
      return false;
    }
    if (!hasLiveGps || !gpsCoords) {
      setCheckError('Wajib ambil lokasi GPS terlebih dahulu.');
      return false;
    }
    if (mode === 'checkOut') {
      if (!checkOutAvailability.allowed) {
        setCheckError(checkOutAvailability.reason);
        return false;
      }
      return true;
    }
    if (geofenceSettings.enabled) {
      if (allowedLocations.length === 0) {
        setCheckError('Belum ada lokasi kantor yang diizinkan untuk akun Anda.');
        return false;
      }
      const match = findNearestGeofenceLocation(
        gpsCoords.lat,
        gpsCoords.lng,
        geofenceSettings,
        employee.id,
      );
      if (!match?.inside) {
        setCheckError('Lokasi Anda berada di luar radius kantor yang diizinkan.');
        return false;
      }
    }
    return true;
  };

  const resetPresenceProof = () => {
    setSelfieDataUrl('');
    setSelfieVerification(null);
    setGpsCoords(null);
    setGpsStatus('');
    setGpsError('');
    setCheckError('');
  };

  const handleCheckIn = () => {
    if (!validatePresenceProof('checkIn') || !gpsCoords) return;
    const nowTime = getNowHHMM();
    const isLate =
      computeLateMinutes(
        nowTime,
        todayShiftCode,
        workHourSettings.lateToleranceMinutes,
        workHourSettings,
      ) > 0;
    const matchedLabel = gpsCoords.locationLabel;
    onUpdateAttendance({
      ...(todayRecord ?? {}),
      employeeId: employee.id,
      date: todayISO,
      status: isLate ? 'Terlambat' : 'Hadir',
      checkIn: nowTime,
      checkOut: todayRecord?.checkOut ?? '',
      note:
        todayRecord?.note ||
        (matchedLabel
          ? `Absen mandiri (GPS & Kamera) di ${matchedLabel}`
          : 'Absen mandiri via Portal (GPS & Kamera)'),
      checkInPhotoDataUrl: selfieDataUrl,
      checkInLat: gpsCoords.lat,
      checkInLng: gpsCoords.lng,
      checkInAccuracy: gpsCoords.accuracy,
      checkInDistanceM: gpsCoords.distanceM,
      checkInLocationLabel: matchedLabel,
      ...(selfieVerification
        ? {
            checkInFaceMatched: selfieVerification.matched,
            checkInFaceConfidence: selfieVerification.confidence,
            checkInFaceNote: selfieVerification.reason,
          }
        : {}),
    });
    resetPresenceProof();
    setCheckMsg(`Check In berhasil dicatat pukul ${nowTime}.`);
  };

  const handleCheckOut = () => {
    if (!validatePresenceProof('checkOut') || !gpsCoords) return;
    const nowTime = getNowHHMM();
    const matchedLabel = gpsCoords.locationLabel;
    const hasExistingCheckIn = Boolean(todayRecord?.checkIn);
    const hasExistingCheckInProof =
      hasAttendancePhoto(todayRecord?.checkInPhotoDataUrl) &&
      hasAttendanceGps(todayRecord?.checkInLat, todayRecord?.checkInLng);
    onUpdateAttendance({
      ...(todayRecord ?? {}),
      employeeId: employee.id,
      date: todayISO,
      status: todayRecord?.status ?? 'Hadir',
      checkIn: hasExistingCheckIn ? todayRecord!.checkIn : nowTime,
      checkOut: nowTime,
      note: todayRecord?.note ?? 'Absen mandiri via Portal (GPS & Kamera)',
      ...(hasExistingCheckInProof
        ? {}
        : {
            checkInPhotoDataUrl: selfieDataUrl,
            checkInLat: gpsCoords.lat,
            checkInLng: gpsCoords.lng,
            checkInAccuracy: gpsCoords.accuracy,
            checkInDistanceM: gpsCoords.distanceM,
            checkInLocationLabel: matchedLabel,
            ...(selfieVerification
              ? {
                  checkInFaceMatched: selfieVerification.matched,
                  checkInFaceConfidence: selfieVerification.confidence,
                  checkInFaceNote: selfieVerification.reason,
                }
              : {}),
          }),
      checkOutPhotoDataUrl: selfieDataUrl,
      checkOutLat: gpsCoords.lat,
      checkOutLng: gpsCoords.lng,
      checkOutAccuracy: gpsCoords.accuracy,
      checkOutDistanceM: gpsCoords.distanceM,
      checkOutLocationLabel: matchedLabel,
      ...(selfieVerification
        ? {
            checkOutFaceMatched: selfieVerification.matched,
            checkOutFaceConfidence: selfieVerification.confidence,
            checkOutFaceNote: selfieVerification.reason,
          }
        : {}),
    });
    resetPresenceProof();
    setCheckMsg(`Check Out berhasil dicatat pukul ${nowTime}.`);
  };

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    setCorrError('');
    setCorrSuccess('');
    if (!onAddAttendanceCorrection) return;
    if (!corrDate) {
      setCorrError('Tanggal wajib dipilih.');
      return;
    }
    if (!corrReason.trim()) {
      setCorrError('Alasan koreksi wajib diisi.');
      return;
    }
    onAddAttendanceCorrection({
      employeeId: employee.id,
      date: corrDate,
      requestedStatus: corrStatus,
      requestedCheckIn: corrCheckIn,
      requestedCheckOut: corrCheckOut,
      reason: corrReason.trim(),
    });
    setCorrReason('');
    setCorrSuccess('Pengajuan koreksi berhasil dikirim dan menunggu persetujuan.');
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const days = countDaysInclusive(leaveStart, leaveEnd);
    if (days <= 0) {
      setLeaveError('Tanggal selesai harus sama atau setelah tanggal mulai.');
      return;
    }
    if (!leaveReason.trim()) {
      setLeaveError('Alasan pengajuan wajib diisi.');
      return;
    }
    onAddLeave({
      employeeId: employee.id,
      type: leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      days,
      reason: leaveReason.trim(),
    });
    setLeaveReason('');
    setLeaveError('');
  };

  const division = divisionMap.get(employee.divisionId);

  return (
    <div className="space-y-5">
      {/* Personal Profile Banner */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {isSafeImageDataUrl(employee.photoDataUrl) ? (
            <img
              src={employee.photoDataUrl}
              alt={`Foto profil ${employee.name}`}
              className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#163A6C] text-base font-extrabold text-white">
              {employee.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-slate-900">
              {employee.name}
            </h2>
            <p className="text-xs text-slate-500">
              {employee.nik || '-'} · {employee.position}
              {division ? ` · ${division.name}` : ''}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-600">
              Pola: {employee.shiftPattern} · Sisa cuti tahunan:{' '}
              <strong className="font-mono text-[#163A6C]">{remainingLeave} hari</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onEditProfile && (
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#163A6C]/40 hover:bg-[#163A6C]/5 hover:text-[#163A6C] whitespace-nowrap cursor-pointer"
            >
              <UserCircle2 className="h-4 w-4" />
              Ubah Profil
            </button>
          )}

          {!lockProfileSelect && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                Profil:
              </label>
              <select
                value={employee.id}
                onChange={(e) => {
                  resetPresenceProof();
                  setCheckMsg('');
                  onSelectEmployee(e.target.value);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
              >
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Internal Announcements */}
      {sortedAnnouncements.length > 0 && (
        <section className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
            <Megaphone className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">
              Pengumuman Internal ({sortedAnnouncements.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {sortedAnnouncements.slice(0, 4).map((ann) => (
              <div key={ann.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {ann.pinned && <Pin className="h-3.5 w-3.5 text-[#163A6C]" />}
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${ANNOUNCEMENT_TONE[ann.category]}`}
                  >
                    {ann.category}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900">{ann.title}</h4>
                  <span className="ml-auto text-[10px] text-slate-400">
                    {formatDisplayDateID(ann.createdAt.slice(0, 10))} · {ann.authorName}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{ann.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Row: Self Check-in + 7-day shift */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">Absen Mandiri Hari Ini</h3>
          </div>
          <p className="text-xs text-slate-500">{formatDisplayDateID(todayISO)}</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
            Jadwal:{' '}
            {todayShiftHours ? (
              <>
                <span className="font-semibold text-[#163A6C]">{todayShiftHours.label}</span>
                <span className="text-slate-400">
                  {' '}
                  · Toleransi {workHourSettings.lateToleranceMinutes} mnt
                </span>
              </>
            ) : (
              <span className="text-slate-500">
                {SHIFT_LABEL[todayShiftCode]?.text ?? 'Libur / Tidak terjadwal'}
              </span>
            )}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Jam Masuk</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-slate-900">
                {todayRecord?.checkIn || '--:--'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Jam Pulang</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-slate-900">
                {todayRecord?.checkOut || '--:--'}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCheckError('');
                  setCameraOpen(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#163A6C]" />
                {hasLiveSelfie ? 'Foto Ulang Kamera' : 'Buka Kamera'}
              </button>
              <button
                type="button"
                disabled={gpsBusy}
                onClick={() => void handleCaptureGps()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-[#163A6C]" />
                {gpsBusy ? 'Mencari GPS...' : hasLiveGps ? 'Perbarui GPS' : 'Ambil GPS'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1 pt-0.5 text-[11px] sm:grid-cols-2">
              <div
                className={`flex items-center gap-1.5 font-medium ${
                  hasLiveSelfie ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hasLiveSelfie ? 'text-emerald-600' : 'text-slate-300'
                  }`}
                />
                <span>Kamera langsung {hasLiveSelfie ? 'siap' : 'wajib'}</span>
              </div>
              <div
                className={`flex items-center gap-1.5 font-medium ${
                  hasLiveGps && !geofenceBlocked ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hasLiveGps && !geofenceBlocked ? 'text-emerald-600' : 'text-slate-300'
                  }`}
                />
                <span>
                  Lokasi GPS {hasLiveGps ? (isOutsideGeofence ? 'di luar radius' : 'siap') : 'wajib'}
                </span>
              </div>
            </div>

            {isSafeImageDataUrl(selfieDataUrl) && (
              <div className="flex items-center gap-2 border-t border-slate-200/70 pt-2">
                <img
                  src={selfieDataUrl}
                  alt="Preview kamera langsung"
                  className="h-12 w-12 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold text-emerald-700">
                    {selfieVerification?.matched
                      ? `Wajah cocok · ${selfieVerification.confidence}%`
                      : 'Foto kamera depan siap dikirim'}
                  </span>
                  {selfieVerification?.reason && (
                    <span className="block truncate text-[10px] text-slate-500">
                      {selfieVerification.reason}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelfieDataUrl('');
                    setSelfieVerification(null);
                  }}
                  title="Hapus foto"
                  className="ml-auto text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {gpsError && (
              <p className="text-[11px] font-medium text-rose-600">{gpsError}</p>
            )}

            {!gpsError && gpsStatus && (
              <p
                className={`text-[11px] font-medium ${
                  isOutsideGeofence || (geofenceSettings.enabled && allowedLocations.length === 0)
                    ? 'text-rose-600'
                    : hasLiveGps
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                }`}
              >
                {gpsStatus}
                {isOutsideGeofence
                  ? allowedLocations.length === 0
                    ? ''
                    : allowedLocations.length > 1
                      ? ` (di luar semua radius kantor Anda)`
                      : ` (di luar radius ${liveGeoMatch?.location.radiusMeters ?? gpsCoords?.locationRadiusM ?? geofenceSettings.radiusMeters} m)`
                  : liveGeoMatch?.inside
                    ? ' (dalam radius)'
                    : ''}
              </p>
            )}
            {(geofenceSettings.enabled || hasLiveGps) && (
              <GeofenceMiniMap
                geofenceSettings={geofenceSettings}
                employeeId={employee.id}
                userCoords={
                  hasLiveGps && gpsCoords
                    ? {
                        lat: gpsCoords.lat,
                        lng: gpsCoords.lng,
                        accuracy: gpsCoords.accuracy,
                      }
                    : null
                }
                heightClass="h-44"
                userLabel="Posisi Anda"
              />
            )}
            {geofenceSettings.enabled && !gpsCoords && !gpsError && (
              <p
                className={`text-[10px] ${
                  allowedLocations.length === 0 ? 'font-medium text-amber-700' : 'text-slate-500'
                }`}
              >
                {allowedLocations.length === 0
                  ? 'Belum ada lokasi kantor yang diizinkan untuk akun Anda.'
                  : `Area kantor Anda: ${allowedLocations
                      .map((loc) => `${loc.label} (${loc.radiusMeters} m)`)
                      .join(' · ')}`}
              </p>
            )}
          </div>

          <p className="mt-2 text-[10px] text-slate-500">
            Absen masuk wajib di dalam radius kantor. Absen pulang dapat dilakukan di mana saja setelah jam kerja berakhir.
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canSubmitCheckIn}
              onClick={handleCheckIn}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              Check In
            </button>
            <button
              type="button"
              disabled={!canSubmitCheckOut}
              onClick={handleCheckOut}
              title={!checkOutAvailability.allowed ? checkOutAvailability.reason : 'Check Out dapat dilakukan di mana saja'}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#0F2A50] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Check Out
            </button>
          </div>
          {!checkOutAvailability.allowed && (
            <p className="mt-2 text-center text-[11px] font-medium text-amber-700">
              {checkOutAvailability.reason}
            </p>
          )}
          {checkError && (
            <p className="mt-2 text-center text-[11px] font-semibold text-rose-600">
              {checkError}
            </p>
          )}
          {checkMsg && (
            <p className="mt-2 text-center text-[11px] font-semibold text-emerald-700">
              {checkMsg}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="mb-3 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">
              Jadwal Shift 7 Hari ke Depan
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {upcoming7Days.map((d) => {
              const meta = SHIFT_LABEL[d.code];
              const badge = isShiftBadgeCode(d.code)
                ? resolveShiftBadge(d.code, workHourSettings)
                : null;
              const displayName = getShiftDisplayName(d.code, workHourSettings);
              const shiftHours = resolveShiftHours(d.code, workHourSettings);
              const isToday = d.iso === todayISO;
              return (
                <div
                  key={d.iso}
                  title={shiftHours?.label ?? displayName}
                  className={`flex flex-col items-center rounded-lg border p-2.5 text-center ${
                    isToday ? 'border-[#163A6C] bg-[#163A6C]/5' : 'border-slate-200 bg-white'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    {d.dayName}
                  </span>
                  <span className="mt-0.5 font-mono text-base font-extrabold text-slate-900">
                    {d.dateNum}
                  </span>
                  <span
                    style={
                      badge
                        ? {
                            backgroundColor: badge.bgColor,
                            color: badge.textColor,
                            borderColor: badge.bgColor,
                          }
                        : undefined
                    }
                    className={`mt-1.5 max-w-full truncate rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                      badge ? '' : meta.tone
                    }`}
                  >
                    {badge ? `${badge.symbol} · ${displayName}` : displayName}
                  </span>
                  {d.holidayName && (
                    <span className="mt-1 line-clamp-1 text-[9px] font-semibold text-rose-600">
                      {d.holidayName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Middle: My Tasks & My Active Tool Loans */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              <h3 className="text-sm font-bold">Daftar Tugas Saya ({myTasks.length})</h3>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {myTasks.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                Belum ada tugas yang ditugaskan kepada Anda.
              </p>
            ) : (
              myTasks.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900">{t.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {formatDisplayDateID(t.date)}
                      {t.customerName ? ` · ${t.customerName}` : ''} · {t.status}
                    </p>
                    {resolveGoogleMapsUrl(t.customerMapsUrl) && (
                      <a
                        href={resolveGoogleMapsUrl(t.customerMapsUrl) ?? undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#163A6C] hover:bg-blue-100"
                      >
                        <MapPin className="h-3 w-3" />
                        Buka Google Maps
                      </a>
                    )}
                  </div>
                  {t.status !== 'Selesai' && (
                    <div className="flex items-center gap-1.5">
                      {t.status === 'Belum Mulai' && (
                        <button
                          type="button"
                          onClick={() => onUpdateWorkTaskStatus(t.id, 'Berjalan')}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          Mulai
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateWorkTaskStatus(t.id, 'Selesai')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Selesai
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-800 px-4 py-3 text-white">
            <Wrench className="h-4 w-4" />
            <h3 className="text-sm font-bold">Alat Sedang Dipinjam ({myLoans.length})</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {myLoans.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                Tidak ada alat yang sedang Anda pinjam.
              </p>
            ) : (
              myLoans.map((loan) => {
                const isOverdue = loan.dueDate < todayISO;
                return (
                  <div key={loan.id} className="px-4 py-3">
                    <p className="text-xs font-bold text-slate-900">
                      {loan.itemName} ({loan.qty} {loan.unit})
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        isOverdue ? 'text-rose-600' : 'text-slate-500'
                      }`}
                    >
                      Batas kembali: {formatDisplayDateID(loan.dueDate)}
                      {isOverdue ? ' (Terlambat!)' : ''}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Alat & Material Lapangan (Gudang) — Check-in / Ajukan Pengembalian */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#163A6C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4" />
            <h3 className="text-sm font-bold">
              Alat &amp; Material Lapangan dari Gudang ({activeWhRequests.length} aktif)
            </h3>
          </div>
          <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setWhFilter('active')}
              className={`rounded-md px-2.5 py-1 cursor-pointer ${
                whFilter === 'active'
                  ? 'bg-white text-[#163A6C]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Sedang Dibawa ({activeWhRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setWhFilter('history')}
              className={`rounded-md px-2.5 py-1 cursor-pointer ${
                whFilter === 'history'
                  ? 'bg-white text-[#163A6C]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Riwayat Selesai ({historyWhRequests.length})
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {visibleWhRequests.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              {whFilter === 'active'
                ? 'Tidak ada alat atau material gudang yang sedang Anda bawa.'
                : 'Belum ada riwayat pengembalian gudang yang selesai.'}
            </p>
          ) : (
            visibleWhRequests.map((req) => {
              const hasPendingReturn = req.items.some(
                (it) => it.qtyIssued > it.qtyReturned,
              );
              const isOverdue =
                req.status !== 'Selesai' &&
                req.taskDate < todayISO &&
                req.items.some(
                  (it) => it.returnType === 'kembali' && it.qtyIssued > it.qtyReturned,
                );
              return (
                <div key={req.id} className="space-y-2.5 px-4 py-3.5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#163A6C]">
                          {req.requestNumber}
                        </span>
                        <span className="font-bold text-slate-900">{req.taskTitle}</span>
                        {isOverdue && (
                          <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            Terlambat Kembali
                          </span>
                        )}
                        {req.returnRequestedAt && req.status !== 'Selesai' && (
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                            Menunggu Admin Terima
                          </span>
                        )}
                        {req.status === 'Selesai' && (
                          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            Selesai
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {req.customerName ? `${req.customerName} · ` : ''}
                        Tugas: {formatDisplayDateID(req.taskDate)}
                        {req.issuedDate ? ` · Keluar: ${formatDisplayDateID(req.issuedDate)}` : ''}
                        {req.returnedDate ? ` · Kembali: ${formatDisplayDateID(req.returnedDate)}` : ''}
                      </p>
                    </div>
                    {onRequestToolReturn &&
                      req.status !== 'Selesai' &&
                      hasPendingReturn && (
                        <button
                          type="button"
                          onClick={() => openTechReturnModal(req)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {req.returnRequestedAt
                            ? 'Ubah Pengajuan Kembali'
                            : 'Ajukan Pengembalian'}
                        </button>
                      )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {req.items
                      .filter((it) => it.qtyIssued > 0)
                      .map((it) => {
                        const sisa = Math.max(
                          0,
                          Math.round((it.qtyIssued - it.qtyReturned) * 100) / 100,
                        );
                        return (
                          <div
                            key={it.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5"
                          >
                            <p className="font-semibold text-slate-900">{it.itemName}</p>
                            <p className="font-mono text-[10px] text-slate-600 tabular-nums">
                              Keluar: <strong>{it.qtyIssued}</strong> · Balik:{' '}
                              <strong className="text-emerald-700">{it.qtyReturned}</strong> · Sisa:{' '}
                              <strong
                                className={
                                  sisa > 0 && it.returnType === 'kembali'
                                    ? 'text-rose-700'
                                    : 'text-slate-700'
                                }
                              >
                                {sisa} {it.unit}
                              </strong>
                            </p>
                          </div>
                        );
                      })}
                  </div>
                  {req.returnRequestNote && req.status !== 'Selesai' && (
                    <p className="rounded bg-amber-50 px-2.5 py-1 text-[11px] text-amber-900">
                      Catatan pengajuan Anda: <strong>{req.returnRequestNote}</strong>
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Bottom: Quick Leave Request */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-[#163A6C]" />
            <h3 className="text-sm font-bold text-slate-900">Ajukan Cuti / Izin Mandiri</h3>
          </div>
          <form onSubmit={handleSubmitLeave} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Jenis</span>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                >
                  <option value="Cuti Tahunan">Cuti Tahunan</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Izin Khusus">Izin Khusus</option>
                  <option value="Cuti Penting">Cuti Penting</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Mulai</span>
                <input
                  type="date"
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Selesai</span>
                <input
                  type="date"
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Alasan</span>
              <textarea
                rows={2}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Tuliskan alasan singkat pengajuan..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            {leaveError && (
              <p className="text-[11px] font-semibold text-rose-600">{leaveError}</p>
            )}
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              Kirim Pengajuan
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h3 className="text-sm font-bold text-slate-900">Riwayat Pengajuan Saya</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {myLeaves.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                Belum ada riwayat pengajuan cuti atau izin.
              </p>
            ) : (
              myLeaves.slice(0, 6).map((lv) => (
                <div key={lv.id} className="flex items-center justify-between gap-2 px-5 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {lv.type} ({lv.days} hari)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatDisplayDateID(lv.startDate)}
                      {lv.endDate !== lv.startDate ? ` s/d ${formatDisplayDateID(lv.endDate)}` : ''}
                    </p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      lv.status === 'Disetujui'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : lv.status === 'Ditolak'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {lv.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Attendance Correction Request */}
      {onAddAttendanceCorrection && (
        <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <ClipboardEdit className="h-4 w-4 text-[#163A6C]" />
              <h3 className="text-sm font-bold text-slate-900">Ajukan Koreksi Absensi</h3>
            </div>
            <form onSubmit={handleSubmitCorrection} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="col-span-2 block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
                  <input
                    type="date"
                    value={corrDate}
                    onChange={(e) => setCorrDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="col-span-2 block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">Status Diajukan</span>
                  <select
                    value={corrStatus}
                    onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    <option value="Hadir">Hadir</option>
                    <option value="Terlambat">Terlambat</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Izin">Izin</option>
                    <option value="Cuti">Cuti</option>
                    <option value="Libur">Libur</option>
                  </select>
                </label>
                <label className="col-span-1 block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">Jam Masuk</span>
                  <input
                    type="time"
                    value={corrCheckIn}
                    onChange={(e) => setCorrCheckIn(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="col-span-1 block sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-700">Jam Pulang</span>
                  <input
                    type="time"
                    value={corrCheckOut}
                    onChange={(e) => setCorrCheckOut(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Alasan Koreksi</span>
                <input
                  type="text"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="Misal: Lupa check out, kendala jaringan di site..."
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                />
              </label>
              {corrError && <p className="text-[11px] font-semibold text-rose-600">{corrError}</p>}
              {corrSuccess && (
                <p className="text-[11px] font-semibold text-emerald-700">{corrSuccess}</p>
              )}
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                Kirim Koreksi
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">Riwayat Koreksi Absensi</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {myCorrections.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate-500">
                  Belum ada pengajuan koreksi absensi.
                </p>
              ) : (
                myCorrections.slice(0, 6).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 px-5 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {formatDisplayDateID(c.date)} · {c.requestedStatus}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {c.requestedCheckIn || '--:--'}–{c.requestedCheckOut || '--:--'} · {c.reason}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold ${
                        c.status === 'Disetujui'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : c.status === 'Ditolak'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Personal Payslip */}
      {payrollSettings && myPayslip && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold">Slip Gaji Pribadi</h3>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      myPayslipStatus === 'Dibayar'
                        ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/40'
                        : myPayslipStatus === 'Final'
                          ? 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-300/40'
                          : 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/40'
                    }`}
                  >
                    {myPayslipStatus}
                  </span>
                </div>
                <p className="text-[11px] text-blue-100">
                  {company?.name || 'Perusahaan'} · {myPayslip.slipNumber} · Periode{' '}
                  {MONTH_NAMES_TITLE_ID[(Number(payslipMonth.split('-')[1]) || 1) - 1]}{' '}
                  {payslipMonth.split('-')[0]}
                </p>
              </div>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={payslipMonth}
                onChange={(e) => e.target.value && setPayslipMonth(e.target.value)}
                aria-label="Pilih bulan slip gaji"
                className="h-8 rounded-lg border border-white/25 bg-white/10 px-2 text-xs font-semibold text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const periodLabel = `${MONTH_NAMES_TITLE_ID[(Number(payslipMonth.split('-')[1]) || 1) - 1]} ${payslipMonth.split('-')[0]}`;
                  const msg = formatPayslipSummaryMessage(
                    company?.name || 'Perusahaan',
                    periodLabel,
                    myPayslip,
                  );
                  setMsgPayload({
                    title: 'Kirim Ringkasan Slip Gaji',
                    recipientName: employee?.name,
                    phone: employee?.phone,
                    email: employee?.email,
                    subject: msg.subject,
                    body: msg.body,
                  });
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-white hover:bg-emerald-600 cursor-pointer"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Kirim WA / Email
              </button>
              <button
                type="button"
                onClick={() =>
                  exportSinglePayslipPdf({
                    row: myPayslip,
                    company,
                    monthKey: payslipMonth,
                    status: myPayslipStatus,
                    signatoryName: payrollSettings.payrollSignatoryName || company?.directorName,
                    signatoryTitle: payrollSettings.payrollSignatoryTitle || 'HR & Finance',
                  })
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-500 px-3 text-xs font-bold text-white hover:bg-sky-600 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3 text-xs">
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-bold text-slate-900">Ringkasan &amp; Info Pembayaran</p>
              <div className="flex justify-between text-slate-600">
                <span>Hadir / Telat / Alpha</span>
                <span className="font-mono font-semibold">
                  {myPayslip.presentDays}H · {myPayslip.lateDays}T · {myPayslip.alphaDays}A
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Jam Lembur</span>
                <span className="font-mono font-semibold">{myPayslip.overtimeHours} jam</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {resolvePiketBadge(workHourSettings).label} (
                  {resolvePiketBadge(workHourSettings).symbol})
                </span>
                <span className="font-mono font-semibold">{myPayslip.holidayDutyDays} hari</span>
              </div>
              <div className="border-t border-slate-200 pt-1.5 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Tgl. Gajian</span>
                  <span className="font-semibold text-slate-800">
                    {formatDisplayDateID(myPayslip.payDate)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>PTKP / NPWP</span>
                  <span className="font-mono text-slate-800">
                    {myPayslip.ptkpStatus}
                    {myPayslip.npwp ? ` · ${myPayslip.npwp}` : ''}
                  </span>
                </div>
                {myPayslip.bankName && (
                  <div className="flex justify-between text-slate-600">
                    <span>Transfer ke</span>
                    <span className="font-mono text-slate-800">
                      {myPayslip.bankName} {myPayslip.bankAccountNumber}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-3.5">
              <p className="font-bold text-slate-900">Pendapatan</p>
              <div className="flex justify-between text-slate-600">
                <span>Gaji Pokok</span>
                <span className="font-mono font-semibold">{formatRupiah(myPayslip.baseSalary)}</span>
              </div>
              {myPayslip.positionAllowance > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tunj. Jabatan</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.positionAllowance)}
                  </span>
                </div>
              )}
              {myPayslip.mealAllowance > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tunj. Makan</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.mealAllowance)}
                  </span>
                </div>
              )}
              {myPayslip.transportAllowance > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tunj. Transport</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.transportAllowance)}
                  </span>
                </div>
              )}
              {myPayslip.otherAllowance > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tunj. Lainnya</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.otherAllowance)}
                  </span>
                </div>
              )}
              {myPayslip.overtimePay > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Uang Lembur</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.overtimePay)}
                  </span>
                </div>
              )}
              {myPayslip.holidayDutyPay > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Bonus Piket Libur</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.holidayDutyPay)}
                  </span>
                </div>
              )}
              {myPayslip.bonusThr > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Bonus / THR</span>
                  <span className="font-mono font-semibold">{formatRupiah(myPayslip.bonusThr)}</span>
                </div>
              )}
              {myPayslip.reimbursement > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Reimbursement</span>
                  <span className="font-mono font-semibold">
                    {formatRupiah(myPayslip.reimbursement)}
                  </span>
                </div>
              )}
              {myPayslip.extraEarnings.map((it) => (
                <div key={it.id} className="flex justify-between text-slate-600">
                  <span>{it.label}</span>
                  <span className="font-mono font-semibold">{formatRupiah(it.amount)}</span>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-1.5 flex justify-between font-bold text-emerald-700">
                <span>Total Kotor (Bruto)</span>
                <span className="font-mono">{formatRupiah(myPayslip.grossPay)}</span>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="space-y-1.5">
                <p className="font-bold text-slate-900">Potongan</p>
                {myPayslip.lateDeduction > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pot. Terlambat</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.lateDeduction)}
                    </span>
                  </div>
                )}
                {myPayslip.alphaDeduction > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pot. Alpha</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.alphaDeduction)}
                    </span>
                  </div>
                )}
                {myPayslip.bpjsEmployeeTotal > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>BPJS (Kes + JHT + JP)</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.bpjsEmployeeTotal)}
                    </span>
                  </div>
                )}
                {myPayslip.pph21Amount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>PPh 21 ({myPayslip.pph21RatePct}%)</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.pph21Amount)}
                    </span>
                  </div>
                )}
                {myPayslip.cashAdvanceDeduction > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pot. Kasbon</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.cashAdvanceDeduction)}
                    </span>
                  </div>
                )}
                {myPayslip.otherDeduction > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pot. Lainnya</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(myPayslip.otherDeduction)}
                    </span>
                  </div>
                )}
                {myPayslip.extraDeductions.map((it) => (
                  <div key={it.id} className="flex justify-between text-slate-600">
                    <span>{it.label}</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -{formatRupiah(it.amount)}
                    </span>
                  </div>
                ))}
                {myPayslip.totalDeductions === 0 && (
                  <p className="text-[11px] text-slate-400">Tidak ada potongan.</p>
                )}
                <div className="border-t border-slate-100 pt-1 flex justify-between font-bold text-rose-700">
                  <span>Total Potongan</span>
                  <span className="font-mono">-{formatRupiah(myPayslip.totalDeductions)}</span>
                </div>
              </div>
              <div className="rounded-lg bg-[#163A6C]/5 p-3 text-right">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  Gaji Bersih (Take Home Pay)
                </p>
                <p className="font-mono text-lg font-extrabold text-[#163A6C]">
                  {formatRupiah(myPayslip.netPay)}
                </p>
                <p className="mt-0.5 text-[10px] italic text-slate-500">
                  {formatTerbilangRupiah(myPayslip.netPay)}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      <QuickMessageModal
        open={Boolean(msgPayload)}
        onClose={() => setMsgPayload(null)}
        initial={msgPayload}
      />

      {/* Modal: Ajukan Pengembalian Alat / Sisa Material (Teknisi) */}
      {returnModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <RotateCcw className="h-4 w-4 text-[#163A6C]" />
                  Ajukan Pengembalian ke Gudang
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {returnModalReq.requestNumber} · {returnModalReq.taskTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalReq(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTechReturn} className="flex flex-1 flex-col overflow-hidden text-xs">
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                <p className="text-[11px] text-slate-600">
                  Tentukan jumlah alat atau sisa material yang akan Anda serahkan kembali ke admin gudang (boleh pengembalian sebagian).
                </p>
                <div className="space-y-2">
                  {returnModalReq.items
                    .filter((line) => line.qtyIssued > 0)
                    .map((line) => {
                      const remaining = Math.max(
                        0,
                        Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100,
                      );
                      return (
                        <div
                          key={line.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{line.itemName}</p>
                            <p className="text-[10px] text-slate-500">
                              {line.returnType === 'kembali' ? 'Wajib Kembali' : 'Habis Pakai'} · Sisa dibawa:{' '}
                              <strong className="font-mono text-slate-800">
                                {remaining} {line.unit}
                              </strong>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={remaining}
                              step="any"
                              value={returnQtyDraft[line.id] ?? '0'}
                              onChange={(e) =>
                                setReturnQtyDraft((prev) => ({
                                  ...prev,
                                  [line.id]: e.target.value,
                                }))
                              }
                              className="h-8 w-20 rounded-md border border-slate-300 bg-white px-2 text-center font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
                            />
                            <span className="w-10 text-[10px] text-slate-500">{line.unit}</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Catatan untuk Admin Gudang
                  </span>
                  <textarea
                    rows={2}
                    value={returnReqNote}
                    onChange={(e) => setReturnReqNote(e.target.value)}
                    placeholder="Mis. Sisa kabel 20 meter, splicer lengkap kondisi baik..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setReturnModalReq(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Kirim ke Admin Gudang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <LiveCameraCaptureModal
        open={cameraOpen}
        title="Foto Selfie Absensi"
        defaultFacingMode="user"
        lockFrontCamera
        referencePhotoDataUrl={employee.photoDataUrl}
        referenceName={employee.name}
        requireFaceMatch={hasRegisteredPhoto}
        hintText={
          hasRegisteredPhoto
            ? 'Kamera depan aktif otomatis. Foto akan langsung dicocokkan dengan foto profil terdaftar Anda.'
            : 'Kamera depan aktif otomatis. Lengkapi foto selfie profil untuk mengaktifkan verifikasi wajah otomatis.'
        }
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl, verification) => {
          setSelfieDataUrl(dataUrl);
          setSelfieVerification(verification ?? null);
          setCheckError('');
          setCheckMsg('');
          setCameraOpen(false);
        }}
      />
    </div>
  );
};
