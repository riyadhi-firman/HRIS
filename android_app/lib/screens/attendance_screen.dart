import 'dart:async';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:geolocator/geolocator.dart';
import '../core/data.dart';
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
  bool _checkedIn = false;

  static const _officeLat = -6.2400;
  static const _officeLng = 106.8600;
  static const _radius = 100.0;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    _locate();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _locate() async {
    setState(() {
      _loading = true;
      _error = null;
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
      final d = Geolocator.distanceBetween(_officeLat, _officeLng, p.latitude, p.longitude);
      if (!mounted) return;
      setState(() {
        _pos = p;
        _distance = d;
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
    final picker = ImagePicker();
    final x = await picker.pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front, maxWidth: 480, imageQuality: 72);
    if (x == null) return;
    if (!mounted) return;
    setState(() => _checkedIn = true);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Absensi tersimpan · menunggu sinkron')),
    );
  }

  String _two(int n) => n.toString().padLeft(2, '0');

  @override
  Widget build(BuildContext context) {
    final time = '${_two(_now.hour)}:${_two(_now.minute)}:${_two(_now.second)}';
    final inside = _distance != null && _distance! <= _radius;

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Absensi')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Text(time, style: mono(32, w: FontWeight.w700, c: NK.navy)),
                  const SizedBox(height: 4),
                  const Text('WIB · Shift Pagi 08:00–17:00', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  const SizedBox(height: 10),
                  const StatusBadge(label: 'Shift Aktif', fg: NK.success, bg: NK.successBg),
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
                      const Text('Geofence Kantor', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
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
                                      child: Text('Lokasi tidak tersedia: $_error', textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, color: NK.danger)),
                                    )
                                  : const SizedBox.shrink(),
                        ),
                      ),
                    ),
                  ),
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
          FilledButton.icon(
            onPressed: _selfie,
            icon: const Icon(Icons.camera_alt_outlined),
            label: Text(_checkedIn ? 'Check-Out Sekarang' : 'Check-In Sekarang'),
          ),
          const SizedBox(height: 8),
          TextButton.icon(onPressed: _locate, icon: const Icon(Icons.refresh), label: const Text('Perbarui Lokasi')),
          const SizedBox(height: 8),
          const Text('Riwayat 3 Hari Terakhir', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          for (final a in DemoData.attendance)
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
                            Text(a.date, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                            Text('Masuk ${a.clockIn}', style: mono(11, w: FontWeight.w500, c: NK.textSecondary)),
                          ],
                        ),
                      ),
                      StatusBadge(
                        label: a.status,
                        fg: a.status == 'Hadir' ? NK.success : a.status == 'Terlambat' ? NK.warning : NK.danger,
                        bg: a.status == 'Hadir' ? NK.successBg : a.status == 'Terlambat' ? NK.warningBg : NK.dangerBg,
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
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
