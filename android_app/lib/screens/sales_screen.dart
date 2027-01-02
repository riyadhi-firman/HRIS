import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/theme.dart';

/// Layar khusus Sales & Proyek 4 tab: BoQ, Penawaran, PO, dan Invoice/AR Aging.
class SalesScreen extends StatefulWidget {
  const SalesScreen({super.key});

  @override
  State<SalesScreen> createState() => _SalesScreenState();
}

class _SalesScreenState extends State<SalesScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  List<Map<String, dynamic>> _boq = [];
  List<Map<String, dynamic>> _quotes = [];
  List<Map<String, dynamic>> _pos = [];
  List<Map<String, dynamic>> _invoices = [];
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<List<Map<String, dynamic>>> _fetch(String name) async {
    try {
      if (Api.isLoggedIn) {
        final fresh = await Api.collection(name);
        await Repo.I.cacheCollection(name, fresh);
        return fresh;
      }
    } catch (_) {
      // fallback cache
    }
    return Repo.I.cachedCollection(name);
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _fetch('boqRecords'),
        _fetch('quotations'),
        _fetch('customerPos'),
        _fetch('projectInvoices'),
      ]);
      if (!mounted) return;
      setState(() {
        _boq = results[0];
        _quotes = results[1];
        _pos = results[2];
        _invoices = results[3];
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  double _num(dynamic v) {
    if (v is num) return v.toDouble();
    return double.tryParse(v?.toString() ?? '') ?? 0;
  }

  String _rp(num amount) {
    final s = amount.round().toString();
    final buf = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      final posFromEnd = s.length - i;
      buf.write(s[i]);
      if (posFromEnd > 1 && posFromEnd % 3 == 1 && s[i] != '-') buf.write('.');
    }
    return 'Rp $buf';
  }

  Widget _buildTab(List<Map<String, dynamic>> list, String kind) {
    if (_loading && list.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (list.isEmpty) {
      return Center(child: Text('Belum ada data $kind.', style: TextStyle(color: NK.textSecondary)));
    }
    final total = list.fold<double>(0, (acc, it) => acc + _num(it['grandTotal'] ?? it['totalAmount'] ?? it['amount'] ?? it['total']));
    final overdueCount = kind == 'Invoice'
        ? list.where((it) => (it['status'] ?? '').toString().toLowerCase().contains('jatuh tempo') || (it['status'] ?? '').toString().toLowerCase().contains('overdue')).length
        : 0;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          Card(
            color: NK.navyContainer,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Total Nilai $kind (${list.length})', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                        const SizedBox(height: 2),
                        Text(_rp(total), style: mono(16, c: NK.navy)),
                      ],
                    ),
                  ),
                  if (overdueCount > 0)
                    StatusBadge(label: '$overdueCount Jatuh Tempo', fg: NK.danger, bg: NK.dangerBg, pill: true, pulse: true),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          for (final it in list) ...[
            Card(
              child: ListTile(
                contentPadding: const EdgeInsets.all(14),
                title: Row(
                  children: [
                    Expanded(
                      child: Text(
                        (it['number'] ?? it['boqNumber'] ?? it['quotationNumber'] ?? it['invoiceNumber'] ?? it['poNumber'] ?? it['title'] ?? kind).toString(),
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                    ),
                    StatusBadge(
                      label: (it['status'] ?? 'Draft').toString(),
                      fg: (it['status'] ?? '').toString().toLowerCase().contains('lunas') ||
                              (it['status'] ?? '').toString().toLowerCase().contains('disetujui')
                          ? NK.success
                          : (it['status'] ?? '').toString().toLowerCase().contains('tolak')
                              ? NK.danger
                              : NK.info,
                      bg: (it['status'] ?? '').toString().toLowerCase().contains('lunas') ||
                              (it['status'] ?? '').toString().toLowerCase().contains('disetujui')
                          ? NK.successBg
                          : (it['status'] ?? '').toString().toLowerCase().contains('tolak')
                              ? NK.dangerBg
                              : NK.infoBg,
                      pill: true,
                    ),
                  ],
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text((it['customerName'] ?? it['customer'] ?? it['projectName'] ?? '-').toString(), style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                      const SizedBox(height: 2),
                      Text(
                        _rp(_num(it['grandTotal'] ?? it['totalAmount'] ?? it['amount'] ?? it['total'])),
                        style: mono(13, c: NK.navy),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Sales & Proyek'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _load)],
        bottom: TabBar(
          controller: _tabs,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: Colors.white,
          tabs: const [
            Tab(text: 'BoQ'),
            Tab(text: 'Penawaran'),
            Tab(text: 'PO'),
            Tab(text: 'Invoice'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabs,
        children: [
          _buildTab(_boq, 'BoQ'),
          _buildTab(_quotes, 'Penawaran'),
          _buildTab(_pos, 'PO'),
          _buildTab(_invoices, 'Invoice'),
        ],
      ),
    );
  }
}
