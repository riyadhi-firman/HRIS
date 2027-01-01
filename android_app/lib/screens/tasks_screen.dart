import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../core/data.dart';
import '../core/theme.dart';

class TasksScreen extends StatefulWidget {
  const TasksScreen({super.key});

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  String _filter = 'Semua';
  static const _filters = ['Semua', 'Berjalan', 'Review', 'Selesai'];

  @override
  Widget build(BuildContext context) {
    final items = DemoData.tasks.where((t) => _filter == 'Semua' || t.status == _filter).toList();
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Tugas'),
        actions: [
          IconButton(icon: const Icon(Icons.map_outlined), tooltip: 'Peta Operasional', onPressed: () {}),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => const _ScanPage()),
        ),
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.qr_code_scanner),
        label: const Text('Scan Alat'),
      ),
      body: Column(
        children: [
          SizedBox(
            height: 56,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              scrollDirection: Axis.horizontal,
              itemCount: _filters.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final f = _filters[i];
                return ChoiceChip(
                  label: Text(f),
                  selected: _filter == f,
                  onSelected: (_) => setState(() => _filter = f),
                );
              },
            ),
          ),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (_, i) => _taskCard(items[i]),
            ),
          ),
        ],
      ),
    );
  }

  Widget _taskCard(TaskItem t) {
    final (fg, bg) = switch (t.status) {
      'Berjalan' => (NK.info, NK.infoBg),
      'Review' => (NK.warning, NK.warningBg),
      _ => (NK.success, NK.successBg),
    };
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                StatusBadge(label: t.status, fg: fg, bg: bg),
                const Spacer(),
                Text(t.customer, style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
              ],
            ),
            const SizedBox(height: 8),
            Text(t.title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: t.progress,
                minHeight: 6,
                backgroundColor: NK.outline,
                valueColor: AlwaysStoppedAnimation(fg),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () {},
                    icon: const Icon(Icons.description_outlined, size: 18),
                    label: const Text('Buka SPK'),
                  ),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: () {},
                  icon: const Icon(Icons.draw_outlined, size: 18),
                  label: const Text('BAST'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 48),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ScanPage extends StatefulWidget {
  const _ScanPage();

  @override
  State<_ScanPage> createState() => _ScanPageState();
}

class _ScanPageState extends State<_ScanPage> {
  bool _torch = false;
  String? _code;
  final _manual = TextEditingController();
  final _controller = MobileScannerController();

  @override
  void dispose() {
    _manual.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Scan QR / Barcode Aset')),
      body: Column(
        children: [
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                MobileScanner(
                  controller: _controller,
                  onDetect: (capture) {
                    final raw = capture.barcodes.firstOrNull?.rawValue;
                    if (raw != null && _code == null) {
                      setState(() => _code = raw);
                    }
                  },
                ),
                if (_code != null)
                  Container(
                    color: Colors.black54,
                    alignment: Alignment.center,
                    child: Card(
                      margin: const EdgeInsets.all(32),
                      child: Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.inventory_2_outlined, color: NK.navy, size: 40),
                            const SizedBox(height: 10),
                            const Text('Hasil Scan', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 6),
                            Text(_code!, style: mono(16, c: NK.navy), textAlign: TextAlign.center),
                            const SizedBox(height: 14),
                            Row(
                              children: [
                                Expanded(child: FilledButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Pakai di Tugas'))),
                                const SizedBox(width: 8),
                                OutlinedButton(
                                  onPressed: () => setState(() => _code = null),
                                  style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                                  child: const Text('Scan lagi'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  controller: _manual,
                  decoration: const InputDecoration(labelText: 'Input SN manual'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: () async {
                        await _controller.toggleTorch();
                        setState(() => _torch = !_torch);
                      },
                      icon: Icon(_torch ? Icons.flashlight_on_outlined : Icons.flashlight_off_outlined),
                      label: Text(_torch ? 'Senter Aktif' : 'Senter'),
                      style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
