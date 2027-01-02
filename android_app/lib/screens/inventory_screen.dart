import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'tasks_screen.dart';

/// Layar khusus Inventory & Aset Mobile 4 tab:
/// Katalog & SN, GRN (Penerimaan), Transfer Gudang, dan Stock Opname dengan scanner QR.
class InventoryScreen extends StatefulWidget {
  const InventoryScreen({super.key});

  @override
  State<InventoryScreen> createState() => _InventoryScreenState();
}

class _InventoryScreenState extends State<InventoryScreen> with SingleTickerProviderStateMixin {
  final _searchCtrl = TextEditingController();
  late final TabController _tabs;
  List<Map<String, dynamic>> _items = [];
  bool _loading = false;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final cached = await Repo.I.cachedCollection('inventory_items');
      if (mounted && cached.isNotEmpty) {
        setState(() => _items = cached);
      } else if (mounted && Repo.I.inventory.isNotEmpty) {
        setState(() => _items = Repo.I.inventory);
      }
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('inventory_items');
        await Repo.I.cacheCollection('inventory_items', fresh);
        if (mounted) setState(() => _items = fresh);
      }
    } catch (_) {
      // tetap pakai cache
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _scanLookup() async {
    final code = await Navigator.of(context).push<String>(
      MaterialPageRoute<String>(builder: (_) => const ScanQrPage()),
    );
    if (code == null || code.isEmpty || !mounted) return;
    _searchCtrl.text = code;
    setState(() => _query = code);
  }

  int _toInt(dynamic v) {
    if (v is num) return v.toInt();
    return int.tryParse(v?.toString() ?? '') ?? 0;
  }

  Future<void> _adjustStock(Map<String, dynamic> item, String mode) async {
    final qtyCtrl = TextEditingController(text: '1');
    final targetCtrl = TextEditingController(text: (item['warehouse'] ?? item['location'] ?? '').toString());
    final noteCtrl = TextEditingController();

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('$mode — ${item['name'] ?? item['code'] ?? 'Barang'}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: mode == 'Opname' ? 'Stok Fisik Aktual' : 'Jumlah',
              ),
            ),
            if (mode == 'Transfer') ...[
              const SizedBox(height: 10),
              TextField(
                controller: targetCtrl,
                decoration: const InputDecoration(labelText: 'Gudang / Zone Tujuan'),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(labelText: 'Catatan (PO / Alasan)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Simpan')),
        ],
      ),
    );

    if (ok == true) {
      final qty = int.tryParse(qtyCtrl.text.trim()) ?? 0;
      final currentStock = _toInt(item['stock'] ?? item['qty']);
      final nextStock = switch (mode) {
        'GRN' => currentStock + qty,
        'Opname' => qty,
        _ => currentStock,
      };
      final id = (item['id'] ?? 'inv_${DateTime.now().millisecondsSinceEpoch}').toString();
      final updated = <String, dynamic>{
        ...item,
        'id': id,
        'stock': nextStock,
        if (mode == 'Transfer' && targetCtrl.text.trim().isNotEmpty) 'warehouse': targetCtrl.text.trim(),
        'lastAction': '$mode: ${noteCtrl.text.trim()}',
        'updatedAt': DateTime.now().toIso8601String(),
      };
      setState(() {
        _items = [updated, ..._items.where((x) => x['id'] != id)];
      });
      await Repo.I.cacheCollection('inventory_items', _items);
      await SyncQueue.enqueue('doc', {'collection': 'inventory_items', 'id': id, 'doc': updated});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$mode berhasil disimpan ($nextStock).')));
      }
    }
    qtyCtrl.dispose();
    targetCtrl.dispose();
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final list = _items.where((it) {
      if (q.isEmpty) return true;
      return it.values.any((v) => v != null && v.toString().toLowerCase().contains(q));
    }).toList();

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Inventory & Aset'),
        actions: [
          IconButton(icon: const Icon(Icons.qr_code_scanner_rounded), tooltip: 'Scan SN/QR', onPressed: _scanLookup),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
        bottom: TabBar(
          controller: _tabs,
          isScrollable: true,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: Colors.white,
          tabs: const [
            Tab(text: 'Katalog & SN'),
            Tab(text: 'GRN Masuk'),
            Tab(text: 'Transfer'),
            Tab(text: 'Opname'),
          ],
        ),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: _searchCtrl,
              onChanged: (v) => setState(() => _query = v),
              decoration: InputDecoration(
                hintText: 'Cari nama, kode, gudang, atau Serial Number...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _query.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _query = '');
                        },
                      )
                    : null,
                isDense: true,
              ),
            ),
          ),
          Expanded(
            child: _loading && list.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : TabBarView(
                    controller: _tabs,
                    children: [
                      _buildList(list, null),
                      _buildList(list, 'GRN'),
                      _buildList(list, 'Transfer'),
                      _buildList(list, 'Opname'),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildList(List<Map<String, dynamic>> list, String? mode) {
    if (list.isEmpty) {
      return Center(child: Text('Data barang tidak ditemukan.', style: TextStyle(color: NK.textSecondary)));
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        itemCount: list.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final it = list[i];
          final name = (it['name'] ?? it['code'] ?? 'Item').toString();
          final stock = _toInt(it['stock'] ?? it['qty']);
          final minStock = _toInt(it['minStock']);
          final low = stock <= minStock && minStock > 0;
          final wh = (it['warehouse'] ?? 'Gudang Utama').toString();
          final loc = (it['location'] ?? it['rack'] ?? '-').toString();
          final sn = (it['serial'] ?? it['serialNumber'] ?? '').toString();

          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: low ? NK.dangerBg : NK.navyContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(Icons.inventory_2_outlined, color: low ? NK.danger : NK.navy),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                        Text('$wh · $loc', style: TextStyle(fontSize: 11, color: NK.textSecondary)),
                        if (sn.isNotEmpty) Text('SN: $sn', style: mono(11, c: NK.textSecondary)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (mode == null)
                    StatusBadge(
                      label: 'Stok: $stock',
                      fg: low ? NK.danger : NK.success,
                      bg: low ? NK.dangerBg : NK.successBg,
                      pill: true,
                    )
                  else
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(64, 36),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                      ),
                      onPressed: () => _adjustStock(it, mode),
                      child: Text(mode, style: const TextStyle(fontSize: 12)),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
