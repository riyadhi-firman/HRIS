import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'selfie_camera_page.dart';

class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key});

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  Timer? _ticker;
  DateTime _now = DateTime.now();
  Position? _pos;
  double? _distance;
  String? _error;
  bool _loading = false;
  bool _mockDetected = false;
  String? _photoB64;
  bool _selfiePromptOpen = false;
  bool _autoSelfieTried = false;
  bool _verifyingFace = false;
  bool? _faceMatched;
  String _faceReason = '';
  int _faceConfidence = 0;

  // Default kantor; ditimpa config server (set_geofence) bila ada.
  double _lat = -6.2400;
  double _lng = 106.8600;
  double _radius = 100.0;
  String _label = 'Kantor Pusat';

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    _applyGeofence();
    _locate();
    Repo.I.addListener(_onRepoChanged);
  }

  void _onRepoChanged() {
    if (!mounted) return;
    final before = '$_lat,$_lng,$_radius,$_label';
    _applyGeofence();
    final after = '$_lat,$_lng,$_radius,$_label';
    if (before != after) {
      setState(() {});
      _locate();
    }
  }

  void _applyGeofence() {
    final g = Repo.I.geofence;
    if (g == null) return;
    final lat = (g['lat'] as num?)?.toDouble();
    final lng = (g['lng'] as num?)?.toDouble();
    final rad = (g['radiusMeters'] as num?)?.toDouble();
    if (lat != null && lng != null) {
      _lat = lat;
      _lng = lng;
      _radius = rad ?? _radius;
      _label = (g['label'] ?? _label).toString();
    }
  }

  @override
  void dispose() {
    Repo.I.removeListener(_onRepoChanged);
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _locate() async {
    setState(() {
      _loading = true;
      _error = null;
      _mockDetected = false;
    });
    try {
      final svc = await Geolocator.isLocationServiceEnabled();
      if (!svc) throw StateError('GPS tidak aktif');
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        throw StateError('Izin lokasi ditolak');
      }
      final p = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      final d = Geolocator.distanceBetween(_lat, _lng, p.latitude, p.longitude);
      if (!mounted) return;
      setState(() {
        _pos = p;
        _distance = d;
        _mockDetected = p.isMocked;
        _loading = false;
      });
      // GPS valid (untuk check-out boleh dari mana saja setelah jam kerja berakhir).
      final isOut = _isCheckOutToday(_now);
      final outStatus = _checkOutStatus(_now);
      final canAutoSelfie = !p.isMocked &&
          (isOut ? outStatus.allowed : d <= _radius) &&
          _photoB64 == null &&
          !_autoSelfieTried;
      if (canAutoSelfie) {
        _autoSelfieTried = true;
        await _selfie(auto: true);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString().replaceFirst('Bad state: ', '');
        _loading = false;
      });
    }
  }

  String _isoDate(DateTime dt) => '${dt.year}-${IdFmt.two(dt.month)}-${IdFmt.two(dt.day)}';

  bool _isCheckOutToday(DateTime now) {
    final today = _isoDate(now);
    return Repo.I.attendance.any((a) => (a['date'] ?? '').toString() == today && (a['kind'] ?? 'in') == 'in');
  }

  int? _parseHhmmMinutes(String raw) {
    final parts = raw.trim().split(':');
    if (parts.length < 2) return null;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (h == null || m == null || h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }

  ({bool allowed, String label, String reason}) _checkOutStatus(DateTime now) {
    final todayIso = _isoDate(now);
    final yesterdayIso = _isoDate(now.subtract(const Duration(days: 1)));
    final shift = Repo.I.myShift;
    final nowMin = now.hour * 60 + now.minute;

    // 1. Cek shift malam dari kemarin yang mungkin sedang diselesaikan pagi ini
    if (shift != null && shift['date']?.toString() == todayIso && shift['yesterdayOvernight'] is Map) {
      final yShift = (shift['yesterdayOvernight'] as Map).cast<String, dynamic>();
      final hasYIn = Repo.I.attendance.any(
        (a) => (a['date'] ?? '').toString() == yesterdayIso && (a['kind'] ?? 'in') == 'in',
      );
      if (hasYIn && nowMin < 12 * 60) {
        final yEnd = (yShift['end'] ?? '').toString();
        final yEndMin = _parseHhmmMinutes(yEnd);
        final yLabel = (yShift['label'] ?? 'Shift Malam').toString();
        if (yEndMin != null && nowMin < yEndMin) {
          return (
            allowed: false,
            label: yLabel,
            reason: 'Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul $yEnd · $yLabel).',
          );
        }
        return (allowed: true, label: yLabel, reason: '');
      }
    }

    // 2. Gunakan shift resmi hari ini dari server bila tersedia
    if (shift != null && shift['date']?.toString() == todayIso) {
      if (shift['isOff'] == true) {
        return (allowed: true, label: (shift['label'] ?? 'Libur').toString(), reason: '');
      }
      final endStr = (shift['end'] ?? '').toString();
      final label = (shift['label'] ?? 'Shift').toString();
      final overnight = shift['overnight'] == true;
      final endMin = _parseHhmmMinutes(endStr);
      if (endMin != null) {
        final endDt = DateTime(now.year, now.month, now.day + (overnight ? 1 : 0), endMin ~/ 60, endMin % 60);
        if (now.isBefore(endDt)) {
          final nextDayHint = overnight ? ' hari berikutnya' : '';
          return (
            allowed: false,
            label: label,
            reason: 'Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul $endStr$nextDayHint · $label).',
          );
        }
        return (allowed: true, label: label, reason: '');
      }
    }

    // 3. Fallback ke konfigurasi workHourSettings (default reguler 08:00 - 17:00)
    final wh = Repo.I.workHours;
    String startStr = '08:00';
    String endStr = '17:00';
    String label = 'Reguler (08:00–17:00)';
    if (wh != null) {
      final reg = wh['reguler'];
      if (reg is Map) {
        final s = (reg['start'] ?? '08:00').toString();
        final e = (reg['end'] ?? '17:00').toString();
        final lbl = (reg['label'] ?? 'Reguler').toString();
        startStr = s;
        endStr = e;
        label = '$lbl ($s–$e)';
      }
    }
    final startMin = _parseHhmmMinutes(startStr) ?? 8 * 60;
    final endMin = _parseHhmmMinutes(endStr) ?? 17 * 60;
    final overnight = endMin <= startMin;
    final endDt = DateTime(now.year, now.month, now.day + (overnight ? 1 : 0), endMin ~/ 60, endMin % 60);
    if (now.isBefore(endDt)) {
      final nextDayHint = overnight ? ' hari berikutnya' : '';
      return (
        allowed: false,
        label: label,
        reason: 'Absen pulang baru dapat dilakukan setelah jam kerja berakhir (pukul $endStr$nextDayHint · $label).',
      );
    }
    return (allowed: true, label: label, reason: '');
  }

  bool get _gpsValidInRadius => _pos != null && !_mockDetected && _distance != null && _distance! <= _radius;

  bool get _gpsValidForCurrentAction =>
      _isCheckOutToday(_now) ? (_pos != null && !_mockDetected) : _gpsValidInRadius;

  /// Foto profil terdaftar (referensi verifikasi wajah).
  String get _referencePhoto => (Repo.I.profile?['photoDataUrl'] ?? '').toString();

  bool get _hasReference => _referencePhoto.startsWith('data:image/');

  /// Wajah harus cocok bila foto referensi tersedia; bila belum ada foto referensi, selfie cukup.
  bool get _faceValid => !_hasReference || _faceMatched == true;

  bool get _canSubmit {
    final isOut = _isCheckOutToday(_now);
    final timeOk = !isOut || _checkOutStatus(_now).allowed;
    return _gpsValidForCurrentAction && timeOk && _photoB64 != null && _faceValid && !_verifyingFace;
  }

  Future<void> _selfie({bool auto = false}) async {
    if (_selfiePromptOpen) return;
    if (_mockDetected) {
      if (!auto) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Absensi ditolak: lokasi palsu (mock GPS) terdeteksi.')),
        );
      }
      return;
    }
    final isOut = _isCheckOutToday(_now);
    if (isOut) {
      final outStatus = _checkOutStatus(_now);
      if (!outStatus.allowed) {
        if (!auto) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(outStatus.reason)));
        }
        return;
      }
    }
    if (!_gpsValidForCurrentAction) {
      if (!auto) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              isOut
                  ? 'GPS belum terdeteksi. Pastikan lokasi aktif.'
                  : 'GPS belum valid (di luar radius / belum terdeteksi).',
            ),
          ),
        );
      }
      return;
    }
    _selfiePromptOpen = true;
    try {
      // Kamera depan in-app (bukan aplikasi kamera bawaan yang bisa jadi kamera belakang).
      final dataUrl = await Navigator.of(context).push<String>(
        MaterialPageRoute<String>(builder: (_) => const SelfieCameraPage()),
      );
      if (dataUrl == null || !mounted) return;
      setState(() {
        _photoB64 = dataUrl.split(',').last;
        _faceMatched = null;
        _faceReason = '';
        _faceConfidence = 0;
      });
      await _verifyFace();
    } finally {
      _selfiePromptOpen = false;
    }
  }

  /// Cocokkan selfie dengan foto profil terdaftar (endpoint sama dengan web).
  Future<void> _verifyFace() async {
    if (_photoB64 == null) return;
    if (!_hasReference) {
      setState(() {
        _faceMatched = true;
        _faceReason = 'Belum ada foto profil referensi — verifikasi wajah dilewati.';
      });
      return;
    }
    setState(() {
      _verifyingFace = true;
      _faceReason = '';
    });
    try {
      final res = await Api.verifyFace(
        referencePhotoDataUrl: _referencePhoto,
        livePhotoDataUrl: 'data:image/jpeg;base64,$_photoB64',
        employeeName: (Repo.I.profile?['name'] ?? Api.displayName ?? '').toString(),
      );
      if (!mounted) return;
      setState(() {
        _faceMatched = res['matched'] == true;
        _faceConfidence = (res['confidence'] as num?)?.toInt() ?? 0;
        _faceReason = (res['reason'] ?? '').toString();
        _verifyingFace = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _faceMatched = false;
        _faceReason = e.toString().replaceFirst('ApiException: ', '');
        _verifyingFace = false;
      });
    }
  }

  Future<void> _submit() async {
    if (!_canSubmit) return;
    if (_mockDetected) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Absensi ditolak: lokasi palsu (mock GPS) terdeteksi.')),
      );
      return;
    }
    if (_pos == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Lokasi GPS belum tersedia.')));
      return;
    }
    if (_photoB64 == null) {
      await _selfie();
      if (_photoB64 == null || !mounted) return;
    }
    if (!_faceValid) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_faceReason.isEmpty ? 'Wajah belum cocok dengan foto profil.' : _faceReason)),
      );
      return;
    }
    final now = DateTime.now();
    final today = _isoDate(now);
    final clock = '${IdFmt.two(now.hour)}:${IdFmt.two(now.minute)}';
    final existing = Repo.I.attendance.any((a) => (a['date'] ?? '').toString() == today && (a['kind'] ?? 'in') == 'in');
    if (existing) {
      final outStatus = _checkOutStatus(now);
      if (!outStatus.allowed) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(outStatus.reason)));
        return;
      }
    }
    final insideNow = _distance != null && _distance! <= _radius;
    final locLabel = insideNow
        ? _label
        : existing && _distance != null
            ? 'Di luar kantor (${_distance!.round()} m dari $_label)'
            : _label;
    final payload = {
      'kind': existing ? 'out' : 'in',
      'date': today,
      'clock': clock,
      'lat': _pos!.latitude,
      'lng': _pos!.longitude,
      'accuracy': _pos!.accuracy,
      'distanceM': _distance,
      'locationLabel': locLabel,
      'photo': _photoB64,
    };
    await Repo.I.checkInOut(payload);
    HapticFeedback.mediumImpact();
    if (!mounted) return;
    setState(() {
      _photoB64 = null;
      _autoSelfieTried = false;
      _faceMatched = null;
      _faceReason = '';
      _faceConfidence = 0;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          existing
              ? 'Check-out tersimpan${SyncQueue.pendingCount > 0 ? ' · ${SyncQueue.pendingCount} tertunda' : ''}'
              : 'Check-in tersimpan${SyncQueue.pendingCount > 0 ? ' · ${SyncQueue.pendingCount} tertunda' : ''}',
        ),
      ),
    );
    _locate();
  }

  /// Label shift dari konfigurasi jam kerja server (fallback: Shift 1 08:00 - 17:00).
  String _shiftLabel() {
    final shift = Repo.I.myShift;
    final todayIso = _isoDate(_now);
    if (shift != null && shift['date']?.toString() == todayIso) {
      final lbl = (shift['label'] ?? '').toString().trim();
      if (lbl.isNotEmpty) return lbl;
    }
    final wh = Repo.I.workHours;
    if (wh == null) return 'Shift 1 (08:00 - 17:00)';
    final now = DateTime.now();
    final minutes = now.hour * 60 + now.minute;
    String slotLabel(String key) {
      final slot = wh[key];
      if (slot is! Map) return '';
      final label = (slot['label'] ?? key).toString();
      final start = (slot['start'] ?? '').toString();
      final end = (slot['end'] ?? '').toString();
      return '$label ($start - $end)';
    }

    bool inSlot(String key) {
      final slot = wh[key];
      if (slot is! Map) return false;
      final start = (slot['start'] ?? '').toString();
      final end = (slot['end'] ?? '').toString();
      final sp = start.split(':');
      final ep = end.split(':');
      if (sp.length < 2 || ep.length < 2) return false;
      final sh = int.tryParse(sp[0]);
      final sm = int.tryParse(sp[1]);
      final eh = int.tryParse(ep[0]);
      final em = int.tryParse(ep[1]);
      if (sh == null || sm == null || eh == null || em == null) return false;
      final sMin = sh * 60 + sm;
      final eMin = eh * 60 + em;
      if (eMin >= sMin) return minutes >= sMin && minutes <= eMin;
      return minutes >= sMin || minutes <= eMin;
    }

    for (final key in ['shift1', 'shift2', 'shift3', 'piket1', 'piket2', 'piket3', 'piket', 'reguler']) {
      if (inSlot(key)) return slotLabel(key);
    }
    final fallback = slotLabel('reguler');
    return fallback.isEmpty ? 'Shift 1 (08:00 - 17:00)' : fallback;
  }

  void _showFullHistory() {
    final all = Repo.I.attendance;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surfaceContainer,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.7,
        maxChildSize: 0.92,
        expand: false,
        builder: (_, ctrl) => Column(
          children: [
            const SizedBox(height: 10),
            Container(width: 36, height: 4, decoration: BoxDecoration(color: NK.outline, borderRadius: BorderRadius.circular(2))),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
              child: Row(
                children: [
                  const Expanded(child: Text('Semua Riwayat Absensi', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                  IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(ctx).pop()),
                ],
              ),
            ),
            const Divider(),
            Expanded(
              child: all.isEmpty
                  ? Center(child: Text('Belum ada riwayat absensi.', style: TextStyle(fontSize: 13, color: NK.textSecondary)))
                  : ListView.separated(
                      controller: ctrl,
                      padding: const EdgeInsets.all(16),
                      itemCount: all.length,
                      separatorBuilder: (_, __) => const Divider(height: 16),
                      itemBuilder: (_, i) {
                        final a = all[i];
                        final isOut = a['kind'] == 'out';
                        return Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(IdFmt.formatIsoDate((a['date'] ?? '').toString()),
                                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${isOut ? 'Check-out' : 'Check-in'} ${a['clock'] ?? ''} WIB · ${a['locationLabel'] ?? _label}',
                                    style: mono(11, w: FontWeight.w500, c: NK.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            StatusBadge(
                              label: isOut ? 'Check-out' : 'Tepat Waktu',
                              fg: isOut ? NK.teal : NK.success,
                              bg: isOut ? NK.tealBg : NK.successBg,
                              pill: true,
                            ),
                          ],
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  /// Kelompokkan riwayat per tanggal (maks 3 hari terakhir).
  List<_DaySummary> _recentDays(List<Map<String, dynamic>> records) {
    final map = <String, _DaySummary>{};
    for (final a in records) {
      final d = (a['date'] ?? '').toString();
      if (d.isEmpty) continue;
      final sum = map.putIfAbsent(d, () => _DaySummary(d));
      final clock = (a['clock'] ?? '').toString();
      final status = (a['status'] ?? '').toString();
      if (a['kind'] == 'out') {
        sum.checkOut ??= clock;
      } else {
        sum.checkIn ??= clock;
        if (status.isNotEmpty) sum.status = status;
      }
    }
    final list = map.values.toList()..sort((a, b) => b.date.compareTo(a.date));
    return list.take(3).toList();
  }

  @override
  Widget build(BuildContext context) {
    final time = IdFmt.clockWib(_now);
    final inside = _distance != null && _distance! <= _radius;
    final today = '${_now.year}-${IdFmt.two(_now.month)}-${IdFmt.two(_now.day)}';

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Absensi GPS & Selfie'),
        actions: [
          IconButton(
            icon: const Icon(Icons.history_rounded),
            tooltip: 'Riwayat Lengkap',
            onPressed: _showFullHistory,
          ),
        ],
      ),
      body: ListenableBuilder(
        listenable: Repo.I,
        builder: (context, _) {
          final todayEvents = Repo.I.attendance.where((a) => (a['date'] ?? '').toString() == today).toList();
          final checkedIn = todayEvents.any((a) => (a['kind'] ?? 'in') == 'in');
          final checkOutInfo = _checkOutStatus(_now);
          final recent = _recentDays(Repo.I.attendance);

          return ListView(
            padding: EdgeInsets.zero,
            children: [
              // Navy header overlap with floating Live Clock Card
              Stack(
                children: [
                  Container(
                    height: 68,
                    width: double.infinity,
                    decoration: BoxDecoration(color: NK.headerBg),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                    child: Card(
                      elevation: NK.dark ? 0 : 1.5,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(18),
                        side: BorderSide(color: NK.outline),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 18),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.baseline,
                              textBaseline: TextBaseline.alphabetic,
                              children: [
                                Text(time, style: mono(32, w: FontWeight.w700, c: NK.textPrimary)),
                                const SizedBox(width: 6),
                                Text(
                                  'WIB',
                                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: NK.textSecondary),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              IdFmt.fullDate(_now),
                              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: NK.textSecondary),
                            ),
                            const SizedBox(height: 10),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                              decoration: BoxDecoration(
                                color: NK.navyContainer,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                _shiftLabel(),
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: NK.dark ? NK.textPrimary : NK.navy,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Map Geofence Card
                    Card(
                      clipBehavior: Clip.antiAlias,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                        side: BorderSide(color: NK.outline),
                      ),
                      child: Stack(
                        children: [
                          AspectRatio(
                            aspectRatio: 1.78,
                            child: CustomPaint(
                              painter: _GeofencePainter(
                                inside: inside,
                                hasFix: _pos != null,
                                label: _label,
                                isDark: NK.dark,
                              ),
                              child: _loading
                                  ? const Center(child: CircularProgressIndicator())
                                  : _error != null
                                      ? Center(
                                          child: Container(
                                            margin: const EdgeInsets.all(16),
                                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                            decoration: BoxDecoration(
                                              color: NK.dangerBg.withValues(alpha: 0.92),
                                              borderRadius: BorderRadius.circular(10),
                                            ),
                                            child: Text(
                                              'Lokasi tidak tersedia: $_error',
                                              textAlign: TextAlign.center,
                                              style: TextStyle(fontSize: 12, color: NK.danger, fontWeight: FontWeight.w600),
                                            ),
                                          ),
                                        )
                                      : const SizedBox.shrink(),
                            ),
                          ),
                          if (_distance != null)
                            Positioned(
                              bottom: 10,
                              left: 0,
                              right: 0,
                              child: Center(
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: checkedIn
                                        ? const Color(0xFF059669)
                                        : inside
                                            ? const Color(0xFF059669)
                                            : const Color(0xFFE11D48),
                                    borderRadius: BorderRadius.circular(999),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withValues(alpha: 0.14),
                                        blurRadius: 8,
                                        offset: const Offset(0, 2),
                                      ),
                                    ],
                                  ),
                                  child: Text(
                                    checkedIn
                                        ? 'Absen Pulang Bebas Lokasi · ${_distance!.round()} m'
                                        : inside
                                            ? 'Dalam Radius · ${_distance!.round()} m'
                                            : 'Di Luar Radius · ${_distance!.round()} m',
                                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (checkedIn && !checkOutInfo.allowed) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: NK.warningBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: NK.warning.withValues(alpha: 0.35)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.schedule_outlined, size: 18, color: NK.warning),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                checkOutInfo.reason,
                                style: TextStyle(fontSize: 12, color: NK.warning, fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (_mockDetected) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: NK.dangerBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: NK.danger.withValues(alpha: 0.3)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.gpp_bad_outlined, size: 18, color: NK.danger),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Lokasi palsu (mock GPS) terdeteksi — absensi diblokir.',
                                style: TextStyle(fontSize: 12, color: NK.danger, fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (_photoB64 != null && (_verifyingFace || _faceMatched == false || _faceMatched == true)) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: _verifyingFace
                              ? NK.infoBg
                              : _faceMatched == true
                                  ? NK.successBg
                                  : NK.dangerBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: (_verifyingFace
                                    ? NK.info
                                    : _faceMatched == true
                                        ? NK.success
                                        : NK.danger)
                                .withValues(alpha: 0.3),
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              _verifyingFace
                                  ? Icons.face_retouching_natural
                                  : _faceMatched == true
                                      ? Icons.verified_user_outlined
                                      : Icons.gpp_bad_outlined,
                              size: 18,
                              color: _verifyingFace
                                  ? NK.info
                                  : _faceMatched == true
                                      ? NK.success
                                      : NK.danger,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _verifyingFace
                                    ? 'Memverifikasi wajah dengan foto profil...'
                                    : _faceMatched == true
                                        ? 'Wajah cocok${_faceConfidence > 0 ? ' ($_faceConfidence%)' : ''}${_faceReason.isNotEmpty ? ' · $_faceReason' : ''}'
                                        : (_faceReason.isEmpty ? 'Wajah tidak cocok dengan foto profil.' : _faceReason),
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: _verifyingFace
                                      ? NK.info
                                      : _faceMatched == true
                                          ? NK.success
                                          : NK.danger,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    // 2-Column Selfie & Coordinates row (exact mockup 5.2 layout)
                    Row(
                      children: [
                        Expanded(
                          child: Card(
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: _selfie,
                              child: Padding(
                                padding: const EdgeInsets.all(10),
                                child: Row(
                                  children: [
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(10),
                                      child: _photoB64 != null
                                          ? Image.memory(
                                              base64Decode(_photoB64!),
                                              width: 44,
                                              height: 44,
                                              fit: BoxFit.cover,
                                            )
                                          : Container(
                                              width: 44,
                                              height: 44,
                                              color: NK.surfaceMuted,
                                              child: Icon(Icons.camera_alt_outlined, color: NK.navy, size: 22),
                                            ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        _verifyingFace
                                            ? 'Memeriksa\nwajah...'
                                            : _photoB64 == null
                                                ? 'Ambil Foto\nSelfie'
                                                : _faceMatched == true
                                                    ? 'Selfie\nTerverifikasi'
                                                    : _faceMatched == false
                                                        ? 'Wajah tidak\ncocok'
                                                        : 'Selfie\nTersimpan',
                                        style: TextStyle(
                                          fontSize: 12,
                                          height: 1.25,
                                          fontWeight: FontWeight.w600,
                                          color: _verifyingFace
                                              ? NK.info
                                              : _photoB64 == null
                                                  ? NK.textPrimary
                                                  : _faceMatched == true
                                                      ? NK.success
                                                      : _faceMatched == false
                                                          ? NK.danger
                                                          : NK.textPrimary,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Card(
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: _locate,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 16),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: NK.navyContainer,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Flexible(
                                        child: Text(
                                          _pos != null
                                              ? '${_pos!.latitude.toStringAsFixed(4)}, ${_pos!.longitude.toStringAsFixed(4)}'
                                              : 'Perbarui GPS',
                                          style: mono(11, w: FontWeight.w600, c: NK.textPrimary),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                      const SizedBox(width: 4),
                                      Icon(Icons.refresh, size: 13, color: NK.navy),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    // Full-width Emerald Pill CTA — nonaktif bila GPS/selfie belum valid
                    FilledButton.icon(
                      onPressed: _canSubmit ? _submit : null,
                      icon: Icon(_photoB64 == null ? Icons.camera_front_outlined : Icons.check_circle_outline, size: 20),
                      label: Text(
                        _photoB64 == null
                            ? (checkedIn ? 'Selfie & Check-Out' : 'Selfie & Check-In')
                            : (checkedIn ? 'Check-Out Sekarang' : 'Check-In Sekarang'),
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                      ),
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                        disabledBackgroundColor: NK.outline,
                        disabledForegroundColor: NK.textSecondary,
                        minimumSize: const Size.fromHeight(52),
                        shape: const StadiumBorder(),
                      ),
                    ),
                    if (!_canSubmit) ...[
                      const SizedBox(height: 8),
                      Text(
                        _mockDetected
                            ? 'Tombol absen nonaktif: lokasi palsu (mock GPS) terdeteksi.'
                            : (checkedIn && !checkOutInfo.allowed)
                                ? checkOutInfo.reason
                                : _pos == null
                                    ? 'Tombol absen nonaktif: menunggu deteksi GPS.'
                                    : (!checkedIn && !inside)
                                        ? 'Tombol absen nonaktif: Anda di luar radius kantor (${_distance!.round()} m).'
                                        : _photoB64 == null
                                            ? 'Tombol absen nonaktif: selfie belum diambil.'
                                            : _verifyingFace
                                                ? 'Tombol absen nonaktif: memverifikasi wajah...'
                                                : 'Tombol absen nonaktif: wajah belum cocok dengan foto profil.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 12, color: NK.danger, fontWeight: FontWeight.w600),
                      ),
                    ],
                    const SizedBox(height: 18),
                    // Riwayat 3 Hari Terakhir card
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Riwayat 3 Hari Terakhir',
                              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 10),
                            if (recent.isEmpty)
                              Padding(
                                padding: const EdgeInsets.symmetric(vertical: 12),
                                child: Text(
                                  'Belum ada riwayat absensi.',
                                  style: TextStyle(fontSize: 12, color: NK.textSecondary),
                                ),
                              )
                            else
                              for (var i = 0; i < recent.length; i++) ...[
                                if (i > 0) const Divider(height: 18),
                                _historyRow(recent[i]),
                              ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _historyRow(_DaySummary d) {
    final isLate = d.status.toLowerCase().contains('terlambat');
    final badgeFg = isLate ? NK.warning : NK.success;
    final badgeBg = isLate ? NK.warningBg : NK.successBg;
    final badgeLabel = d.status.isNotEmpty ? d.status : (d.checkIn != null ? 'Tepat Waktu' : 'Check-out');
    return Row(
      children: [
        SizedBox(
          width: 78,
          child: Text(
            IdFmt.formatIsoDate(d.date),
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: NK.textPrimary),
          ),
        ),
        Expanded(
          child: Row(
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Check-in', style: TextStyle(fontSize: 10, color: NK.textSecondary)),
                  Text(d.checkIn != null ? '${d.checkIn} WIB' : '—', style: mono(11, w: FontWeight.w600)),
                ],
              ),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Check-out', style: TextStyle(fontSize: 10, color: NK.textSecondary)),
                  Text(d.checkOut != null ? '${d.checkOut} WIB' : '—', style: mono(11, w: FontWeight.w600)),
                ],
              ),
            ],
          ),
        ),
        StatusBadge(label: badgeLabel, fg: badgeFg, bg: badgeBg, pill: true),
      ],
    );
  }
}

class _DaySummary {
  final String date;
  String? checkIn;
  String? checkOut;
  String status = '';
  _DaySummary(this.date);
}

class _GeofencePainter extends CustomPainter {
  final bool inside;
  final bool hasFix;
  final String label;
  final bool isDark;

  _GeofencePainter({
    required this.inside,
    required this.hasFix,
    required this.label,
    required this.isDark,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final bg = isDark ? const Color(0xFF132035) : const Color(0xFFEAF0F6);
    final road = isDark ? const Color(0xFF213452) : const Color(0xFFFFFFFF);
    final park = isDark ? const Color(0xFF182A44) : const Color(0xFFDEE7F2);
    canvas.drawRect(Offset.zero & size, Paint()..color = bg);

    // Subtle city-block shapes
    final blockPaint = Paint()..color = park;
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(size.width * 0.04, size.height * 0.08, size.width * 0.2, size.height * 0.3), const Radius.circular(6)), blockPaint);
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(size.width * 0.72, size.height * 0.1, size.width * 0.24, size.height * 0.28), const Radius.circular(6)), blockPaint);
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(size.width * 0.06, size.height * 0.56, size.width * 0.26, size.height * 0.32), const Radius.circular(6)), blockPaint);
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(size.width * 0.68, size.height * 0.54, size.width * 0.26, size.height * 0.34), const Radius.circular(6)), blockPaint);

    // Clean street lines
    final roadPaint = Paint()
      ..color = road
      ..strokeWidth = 8
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(0, size.height * 0.44), Offset(size.width, size.height * 0.48), roadPaint);
    canvas.drawLine(Offset(size.width * 0.34, 0), Offset(size.width * 0.26, size.height), roadPaint);
    canvas.drawLine(Offset(size.width * 0.66, 0), Offset(size.width * 0.62, size.height), roadPaint);
    final minorRoad = Paint()
      ..color = road.withValues(alpha: 0.75)
      ..strokeWidth = 4;
    canvas.drawLine(Offset(0, size.height * 0.18), Offset(size.width, size.height * 0.26), minorRoad);
    canvas.drawLine(Offset(size.width * 0.48, 0), Offset(size.width * 0.52, size.height), minorRoad);

    // Geofence circle
    final center = Offset(size.width * 0.5, size.height * 0.46);
    final r = size.height * 0.34;
    canvas.drawCircle(center, r, Paint()..color = const Color(0xFF2563EB).withValues(alpha: 0.14));
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..color = const Color(0xFF2563EB).withValues(alpha: 0.6)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6,
    );

    // Red office pin
    final pinCenter = center + const Offset(0, -18);
    final pinPath = Path()
      ..moveTo(center.dx, center.dy - 4)
      ..quadraticBezierTo(pinCenter.dx - 11, pinCenter.dy + 4, pinCenter.dx - 9, pinCenter.dy)
      ..arcToPoint(Offset(pinCenter.dx + 9, pinCenter.dy), radius: const Radius.circular(9))
      ..quadraticBezierTo(pinCenter.dx + 11, pinCenter.dy + 4, center.dx, center.dy - 4)
      ..close();
    canvas.drawPath(pinPath, Paint()..color = const Color(0xFFE11D48));
    canvas.drawCircle(pinCenter, 3.5, Paint()..color = Colors.white);

    // Office label beside pin
    final tp = TextPainter(
      text: TextSpan(
        text: label,
        style: TextStyle(
          color: isDark ? Colors.white : const Color(0xFF0F172A),
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout(maxWidth: size.width * 0.4);
    tp.paint(canvas, Offset(center.dx + 12, pinCenter.dy - 6));

    // User location blue dot
    if (hasFix) {
      final me = inside ? center + const Offset(0, 10) : center + Offset(r * 1.15, 6);
      canvas.drawCircle(me, 10, Paint()..color = (inside ? const Color(0xFF2563EB) : const Color(0xFFE11D48)).withValues(alpha: 0.2));
      canvas.drawCircle(me, 6, Paint()..color = inside ? const Color(0xFF2563EB) : const Color(0xFFE11D48));
      canvas.drawCircle(
        me,
        6,
        Paint()
          ..color = Colors.white
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2,
      );
    }
  }

  @override
  bool shouldRepaint(_GeofencePainter old) =>
      old.inside != inside || old.hasFix != hasFix || old.label != label || old.isDark != isDark;
}
