import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

/// Layar khusus Armada & BBM dengan pencatatan odometer, liter/nominal BBM, & foto struk.
class FleetScreen extends StatefulWidget {
  const FleetScreen({super.key});

  @override
  State<FleetScreen> createState() => _FleetScreenState();
}

class _FleetScreenState extends State<FleetScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final cached = await Repo.I.cachedCollection('fleet_vehicles');
      if (mounted && cached.isNotEmpty) setState(() => _items = cached);
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('fleet_vehicles');
        await Repo.I.cacheCollection('fleet_vehicles', fresh);
        if (mounted) setState(() => _items = fresh);
      }
    } catch (_) {
      // pakai cache
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _logFuel(Map<String, dynamic> vehicle) async {
    final odoCtrl = TextEditingController(text: (vehicle['odometer'] ?? '').toString());
    final litersCtrl = TextEditingController();
    final costCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    String? receiptDataUrl;
    final picker = ImagePicker();

    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surfaceContainer,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Log BBM & Odometer — ${vehicle['plate'] ?? vehicle['name'] ?? ''}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 12),
                TextField(controller: odoCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Odometer Saat Ini (km)')),
                const SizedBox(height: 10),
                TextField(controller: litersCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Jumlah BBM (Liter)')),
                const SizedBox(height: 10),
                TextField(controller: costCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Biaya BBM (Rp)')),
                const SizedBox(height: 10),
                TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan SPBU / Tujuan')),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final shot = await picker.pickImage(source: ImageSource.camera, maxWidth: 960, imageQuality: 72);
                    if (shot == null) return;
                    final bytes = await shot.readAsBytes();
                    setS(() => receiptDataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}');
                  },
                  icon: Icon(receiptDataUrl != null ? Icons.check_circle_outline : Icons.camera_alt_outlined),
                  label: Text(receiptDataUrl != null ? 'Foto Struk Terlampir' : 'Foto Struk BBM'),
                ),
                const SizedBox(height: 16),
                FilledButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Simpan Log')),
              ],
            ),
          ),
        ),
      ),
    );

    if (ok == true) {
      final id = (vehicle['id'] ?? 'veh_${DateTime.now().millisecondsSinceEpoch}').toString();
      final logs = List<dynamic>.from((vehicle['fuelLogs'] as List?) ?? const []);
      logs.insert(0, {
        'date': DateTime.now().toIso8601String().substring(0, 10),
        'odometer': int.tryParse(odoCtrl.text.trim()) ?? 0,
        'liters': double.tryParse(litersCtrl.text.trim()) ?? 0,
        'cost': double.tryParse(costCtrl.text.trim()) ?? 0,
        'note': noteCtrl.text.trim(),
        if (receiptDataUrl != null) 'receiptPhotoDataUrl': receiptDataUrl,
      });
      final updated = <String, dynamic>{
        ...vehicle,
        'id': id,
        'odometer': int.tryParse(odoCtrl.text.trim()) ?? vehicle['odometer'],
        'fuelLogs': logs,
        'updatedAt': DateTime.now().toIso8601String(),
      };
      setState(() {
        _items = [updated, ..._items.where((x) => x['id'] != id)];
      });
      await Repo.I.cacheCollection('fleet_vehicles', _items);
      await SyncQueue.enqueue('doc', {'collection': 'fleet_vehicles', 'id': id, 'doc': updated});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Log BBM & odometer tersimpan.')));
      }
    }
    odoCtrl.dispose();
    litersCtrl.dispose();
    costCtrl.dispose();
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Armada & BBM'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _load)],
      ),
      body: _loading && _items.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _items.isEmpty
              ? Center(child: Text('Belum ada data kendaraan armada.', style: TextStyle(color: NK.textSecondary)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                    itemCount: _items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final v = _items[i];
                      final plate = (v['plate'] ?? v['plateNumber'] ?? v['name'] ?? 'Kendaraan').toString();
                      final type = (v['type'] ?? 'Operasional').toString();
                      final odo = (v['odometer'] ?? 0).toString();
                      final driver = (v['driver'] ?? '-').toString();
                      final logCount = (v['fuelLogs'] as List?)?.length ?? 0;

                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Row(
                            children: [
                              Container(
                                width: 46,
                                height: 46,
                                decoration: BoxDecoration(color: NK.infoBg, borderRadius: BorderRadius.circular(12)),
                                child: Icon(Icons.local_shipping_outlined, color: NK.info),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(plate, style: mono(14, c: NK.navy)),
                                    Text('$type · Pengemudi: $driver', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                    Text('Odometer: $odo km · Log BBM: $logCount', style: TextStyle(fontSize: 11, color: NK.textSecondary)),
                                  ],
                                ),
                              ),
                              OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(64, 38),
                                  padding: const EdgeInsets.symmetric(horizontal: 10),
                                ),
                                onPressed: () => _logFuel(v),
                                icon: const Icon(Icons.local_gas_station_outlined, size: 16),
                                label: const Text('Log BBM', style: TextStyle(fontSize: 12)),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
