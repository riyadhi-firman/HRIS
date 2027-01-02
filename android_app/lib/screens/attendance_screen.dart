import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:geolocator/geolocator.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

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

  // Default kantor; ditimpa config server (set_geofence) bila ada.
  double _lat = -6.2400;
  double _lng = 106.8600;
  double _radius = 100.0;
  String _label = 'Kantor';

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
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString().replaceFirst('Bad state: ', '');
        _loading = false;
      });
    }
  }

  Future<void> _selfie() async {
    if (_mockDetected) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Absensi ditolak: lokasi palsu (mock GPS) terdeteksi.')),
      );
      return;
    }
    final picker = ImagePicker();
    final x = await picker.pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front, maxWidth: 480, imageQuality: 72);
    if (x == null) return;
    final bytes = await x.readAsBytes();
    if (!mounted) return;
    setState(() => _photoB64 = base64Encode(bytes));
  }

  Future<void> _submit() async {
    if (_pos == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Lokasi belum tersedia.')));
      return;
    }
    if (_photoB64 == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Ambil selfie terlebih dahulu.')));
      return;
    }
    final now = DateTime.now();
    final today = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final clock = '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
    final existing = Repo.I.attendance.any((a) => (a['date'] ?? '').toString() == today && (a['kind'] ?? 'in') == 'in');
    final payload = {
      'kind': existing ? 'out' : 'in',
      'date': today,
      'clock': clock,
      'lat': _pos!.latitude,
      'lng': _pos!.longitude,
      'accuracy': _pos!.accuracy,
      'distanceM': _distance,
      'locationLabel': _label,
      'photo': _photoB64,
    };
    await Repo.I.checkInOut(payload);
    HapticFeedback.mediumImpact();
    if (!mounted) return;
    setState(() => _photoB64 = null);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(existing ? 'Check-out tersimpan · ${SyncQueue.pendingCount} tertunda' : 'Check-in tersimpan · ${SyncQueue.pendingCount} tertunda')),
    );
    _locate();
  }

  String _two(int n) => n.toString().padLeft(2, '0');

  /// Label shift dari konfigurasi jam kerja server (fallback: Reguler 08:00–17:00).
  String _shiftLabel() {
    final wh = Repo.I.workHours;
    if (wh == null) return 'WIB · Reguler 08:00–17:00';
    final now = DateTime.now();
    final minutes = now.hour * 60 + now.minute;
    String slotLabel(String key) {
      final slot = wh[key];
      if (slot is! Map) return '';
      final label = (slot['label'] ?? key).toString();
      final start = (slot['start'] ?? '').toString();
      final end = (slot['end'] ?? '').toString();
      return '$label $start–$end';
    }
    bool inSlot(String key) {
      final slot = wh[key];
      if (slot is! Map) return false;
      final start = (slot['start'] ?? '').toString();
      final end = (slot['end'] ?? '').toString();
      final sp = start.split(':');
      final ep = end.split(':');
      if (sp.length < 2 || ep.length < 2) return false;
      final sMin = int.tryParse(sp[0])! * 60 + int.tryParse(sp[1])!;
      final eMin = int.tryParse(ep[0])! * 60 + int.tryParse(ep[1])!;
      if (eMin >= sMin) return minutes >= sMin && minutes <= eMin;
      // shift lewat tengah malam
      return minutes >= sMin || minutes <= eMin;
    }
    for (final key in ['shift1', 'shift2', 'shift3', 'piket1', 'piket2', 'piket3', 'piket', 'reguler']) {
      if (inSlot(key)) return 'WIB · ${slotLabel(key)}';
    }
    return 'WIB · ${slotLabel('reguler')}';
  }

  @override
  Widget build(BuildContext context) {
    final time = '${_two(_now.hour)}:${_two(_now.minute)}:${_two(_now.second)}';
    final inside = _distance != null && _distance! <= _radius;
    final today = '${_now.year}-${_two(_now.month)}-${_two(_now.day)}';
    final todayEvents = Repo.I.attendance.where((a) => (a['date'] ?? '').toString() == today).toList();
    final checkedIn = todayEvents.any((a) => (a['kind'] ?? 'in') == 'in');
    final checkedOut = todayEvents.any((a) => a['kind'] == 'out');

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Absensi')),
      body: ListenableBuilder(
        listenable: Repo.I,
        builder: (context, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    Text(time, style: mono(32, w: FontWeight.w700, c: NK.navy)),
                    const SizedBox(height: 4),
                    Text(_shiftLabel(), style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                    const SizedBox(height: 10),
                    StatusBadge(
                      label: checkedIn ? (checkedOut ? 'Selesai Absen' : 'Sudah Check-in') : 'Belum Absen',
                      fg: checkedIn ? NK.success : NK.warning,
                      bg: checkedIn ? NK.successBg : NK.warningBg,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text('Geofence $_label', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                        const Spacer(),
                        if (_distance != null)
                          StatusBadge(
                            label: inside ? 'Dalam Radius · ${_distance!.round()} m' : 'Di Luar Radius · ${_distance!.round()} m',
                            fg: inside ? NK.success : NK.danger,
                            bg: inside ? NK.successBg : NK.dangerBg,
                          ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    // ponytail: peta digambar CustomPaint tanpa tile; ganti flutter_map bila peta OSM interaktif perlu.
                    AspectRatio(
                      aspectRatio: 1.8,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: CustomPaint(
                          painter: _GeofencePainter(inside: inside, hasFix: _pos != null),
                          child: Center(
                            child: _loading
                                ? const CircularProgressIndicator()
                                : _error != null
                                    ? Padding(
                                        padding: const EdgeInsets.all(12),
                                        child: Text('Lokasi tidak tersedia: $_error', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: NK.danger)),
                                      )
                                    : const SizedBox.shrink(),
                          ),
                        ),
                      ),
                    ),
                    if (_mockDetected) ...[
                      const SizedBox(height: 8),
                      Text('Lokasi palsu (mock GPS) terdeteksi — absensi diblokir.', style: TextStyle(fontSize: 12, color: NK.danger, fontWeight: FontWeight.w600)),
                    ],
                    if (_pos != null) ...[
                      const SizedBox(height: 8),
                      Text('GPS ${_pos!.latitude.toStringAsFixed(5)}, ${_pos!.longitude.toStringAsFixed(5)}',
                          style: mono(11, w: FontWeight.w500, c: NK.textSecondary)),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (_photoB64 == null)
              FilledButton.icon(
                onPressed: _selfie,
                icon: const Icon(Icons.camera_alt_outlined),
                label: const Text('Ambil Selfie'),
              )
            else
              Column(
                children: [
                  Card(
                    clipBehavior: Clip.antiAlias,
                    child: Image.memory(base64Decode(_photoB64!), height: 180, fit: BoxFit.cover),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(onPressed: _selfie, style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)), child: const Text('Ulangi Selfie')),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: FilledButton(
                          onPressed: _submit,
                          child: Text(checkedIn ? 'Check-Out Sekarang' : 'Check-In Sekarang'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            const SizedBox(height: 8),
            TextButton.icon(onPressed: _locate, icon: const Icon(Icons.refresh), label: const Text('Perbarui Lokasi')),
            const SizedBox(height: 8),
            const Text('Riwayat Terakhir', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            if (Repo.I.attendance.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text('Belum ada riwayat absensi.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
              )
            else
              for (final a in Repo.I.attendance.take(10))
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text((a['date'] ?? '-').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                Text('${(a['kind'] == 'out') ? 'Keluar' : 'Masuk'} ${a['clock'] ?? ''} · ${a['locationLabel'] ?? _label}',
                                    style: mono(11, w: FontWeight.w500, c: NK.textSecondary)),
                              ],
                            ),
                          ),
                          StatusBadge(
                            label: a['kind'] == 'out' ? 'Check-out' : 'Check-in',
                            fg: a['kind'] == 'out' ? NK.teal : NK.success,
                            bg: a['kind'] == 'out' ? NK.tealBg : NK.successBg,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

class _GeofencePainter extends CustomPainter {
  final bool inside;
  final bool hasFix;
  _GeofencePainter({required this.inside, required this.hasFix});

  @override
  void paint(Canvas canvas, Size size) {
    final paintBg = Paint()..color = const Color(0xFFEEF3F9);
    canvas.drawRect(Offset.zero & size, paintBg);

    final grid = Paint()
      ..color = const Color(0xFFE2E8F0)
      ..strokeWidth = 1;
    for (double x = 0; x < size.width; x += 28) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), grid);
    }
    for (double y = 0; y < size.height; y += 28) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), grid);
    }

    final center = Offset(size.width / 2, size.height / 2);
    final r = size.height * 0.32;
    canvas.drawCircle(center, r, Paint()..color = NK.navy.withValues(alpha: 0.10));
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..color = NK.navy
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    canvas.drawCircle(center, 4, Paint()..color = NK.navy);
    if (hasFix) {
      final me = center + Offset(r * (inside ? 0.35 : 1.6), -r * 0.2);
      canvas.drawCircle(me, 6, Paint()..color = inside ? NK.success : NK.danger);
      canvas.drawCircle(me, 6, Paint()..color = Colors.white..style = PaintingStyle.stroke..strokeWidth = 2);
    }
  }

  @override
  bool shouldRepaint(_GeofencePainter old) => old.inside != inside || old.hasFix != hasFix;
}
