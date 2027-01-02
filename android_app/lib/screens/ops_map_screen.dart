import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/theme.dart';

/// Peta Operasional interaktif (OpenStreetMap) menampilkan geofence kantor,
/// pin titik tugas lapangan, dan node jaringan POP/ODP.
class OpsMapScreen extends StatefulWidget {
  final List<Map<String, dynamic>>? initialTasks;
  const OpsMapScreen({super.key, this.initialTasks});

  @override
  State<OpsMapScreen> createState() => _OpsMapScreenState();
}

class _OpsMapScreenState extends State<OpsMapScreen> {
  final _mapCtrl = MapController();
  bool _showTasks = true;
  bool _showNodes = true;
  List<Map<String, dynamic>> _nodes = [];
  bool _loadingNodes = false;

  @override
  void initState() {
    super.initState();
    _loadNodes();
  }

  @override
  void dispose() {
    _mapCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadNodes() async {
    setState(() => _loadingNodes = true);
    try {
      final cached = await Repo.I.cachedCollection('network_nodes');
      if (mounted && cached.isNotEmpty) {
        setState(() => _nodes = cached);
      }
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('network_nodes');
        await Repo.I.cacheCollection('network_nodes', fresh);
        if (mounted) setState(() => _nodes = fresh);
      }
    } catch (_) {
      // tetap pakai cache lokal
    } finally {
      if (mounted) setState(() => _loadingNodes = false);
    }
  }

  LatLng? _extractLatLng(Map<String, dynamic> doc) {
    final lat = _parseDouble(doc['lat'] ?? doc['latitude']);
    final lng = _parseDouble(doc['lng'] ?? doc['longitude'] ?? doc['lon']);
    if (lat == null || lng == null) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return LatLng(lat, lng);
  }

  double? _parseDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v.trim());
    return null;
  }

  void _showPinDetail({
    required String title,
    required String subtitle,
    required String status,
    required LatLng point,
    required Color color,
    required IconData icon,
  }) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: NK.surfaceContainer,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(color: NK.outline, borderRadius: BorderRadius.circular(2)),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: color.withValues(alpha: 0.14),
                  child: Icon(icon, color: color, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 2),
                      Text(subtitle, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                    ],
                  ),
                ),
                StatusBadge(label: status, fg: color, bg: color.withValues(alpha: 0.12), pill: true),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              'Koordinat: ${point.latitude.toStringAsFixed(6)}, ${point.longitude.toStringAsFixed(6)}',
              style: mono(12, c: NK.textSecondary),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final g = Repo.I.geofence;
    final officeLat = _parseDouble(g?['lat']) ?? -6.2400;
    final officeLng = _parseDouble(g?['lng']) ?? 106.8600;
    final officeRadius = _parseDouble(g?['radiusMeters']) ?? 100.0;
    final officeLabel = (g?['label'] ?? 'Kantor Pusat').toString();
    final officePoint = LatLng(officeLat, officeLng);

    final tasks = widget.initialTasks ?? Repo.I.tasks;
    final markers = <Marker>[
      Marker(
        point: officePoint,
        width: 44,
        height: 44,
        child: GestureDetector(
          onTap: () => _showPinDetail(
            title: officeLabel,
            subtitle: 'Titik geofence absensi (${officeRadius.round()} m)',
            status: 'Kantor',
            point: officePoint,
            color: NK.navy,
            icon: Icons.business_rounded,
          ),
          child: Container(
            decoration: BoxDecoration(
              color: NK.navy,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2.5),
              boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.25), blurRadius: 6)],
            ),
            child: const Icon(Icons.business_rounded, color: Colors.white, size: 20),
          ),
        ),
      ),
    ];

    var mappedTasks = 0;
    if (_showTasks) {
      for (final t in tasks) {
        final pt = _extractLatLng(t);
        if (pt == null) continue;
        mappedTasks++;
        final st = (t['status'] ?? 'Berjalan').toString();
        final col = st == 'Selesai' ? NK.success : st == 'Ditunda' ? NK.warning : NK.info;
        markers.add(
          Marker(
            point: pt,
            width: 38,
            height: 38,
            child: GestureDetector(
              onTap: () => _showPinDetail(
                title: (t['title'] ?? 'Tugas Lapangan').toString(),
                subtitle: (t['location'] ?? t['customerName'] ?? '-').toString(),
                status: st,
                point: pt,
                color: col,
                icon: Icons.assignment_rounded,
              ),
              child: Container(
                decoration: BoxDecoration(
                  color: col,
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 2),
                ),
                child: const Icon(Icons.build_rounded, color: Colors.white, size: 17),
              ),
            ),
          ),
        );
      }
    }

    var mappedNodes = 0;
    if (_showNodes) {
      for (final n in _nodes) {
        final pt = _extractLatLng(n);
        if (pt == null) continue;
        mappedNodes++;
        final type = (n['type'] ?? 'POP').toString();
        markers.add(
          Marker(
            point: pt,
            width: 38,
            height: 38,
            child: GestureDetector(
              onTap: () => _showPinDetail(
                title: (n['name'] ?? type).toString(),
                subtitle: (n['location'] ?? 'Node jaringan ISP').toString(),
                status: type,
                point: pt,
                color: NK.teal,
                icon: Icons.cell_tower_rounded,
              ),
              child: Container(
                decoration: BoxDecoration(
                  color: NK.teal,
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 2),
                ),
                child: const Icon(Icons.cell_tower_rounded, color: Colors.white, size: 17),
              ),
            ),
          ),
        );
      }
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Peta Operasional'),
        actions: [
          if (_loadingNodes)
            const Padding(
              padding: EdgeInsets.only(right: 12),
              child: Center(child: SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))),
            ),
          IconButton(
            icon: const Icon(Icons.my_location_rounded),
            tooltip: 'Pusatkan ke Kantor',
            onPressed: () => _mapCtrl.move(officePoint, 14),
          ),
        ],
      ),
      body: Stack(
        children: [
          FlutterMap(
            mapController: _mapCtrl,
            options: MapOptions(
              initialCenter: officePoint,
              initialZoom: 13.5,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'id.net.mmd.netkerja',
              ),
              CircleLayer(
                circles: [
                  CircleMarker(
                    point: officePoint,
                    radius: officeRadius,
                    useRadiusInMeter: true,
                    color: NK.navy.withValues(alpha: 0.14),
                    borderColor: NK.navy,
                    borderStrokeWidth: 2,
                  ),
                ],
              ),
              MarkerLayer(markers: markers),
            ],
          ),
          Positioned(
            top: 12,
            left: 12,
            right: 12,
            child: Row(
              children: [
                FilterChip(
                  label: Text('Tugas ($mappedTasks)'),
                  selected: _showTasks,
                  onSelected: (v) => setState(() => _showTasks = v),
                ),
                const SizedBox(width: 8),
                FilterChip(
                  label: Text('POP/ODP ($mappedNodes)'),
                  selected: _showNodes,
                  onSelected: (v) => setState(() => _showNodes = v),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
