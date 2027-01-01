import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../core/repo.dart';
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
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final all = Repo.I.tasks;
        final items = all.where((t) => _filter == 'Semua' || (t['status'] ?? '') == _filter).toList();
        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(
            title: const Text('Tugas'),
            actions: [
              IconButton(icon: const Icon(Icons.map_outlined), tooltip: 'Peta Operasional', onPressed: () {}),
            ],
          ),
          floatingActionButton: FloatingActionButton.extended(
            onPressed: () async {
              final code = await Navigator.of(context).push<String>(
                MaterialPageRoute<String>(builder: (_) => const _ScanPage()),
              );
              if (code != null && code.isNotEmpty && context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('SN $code dipindai')));
              }
            },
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
                child: items.isEmpty
                    ? RefreshIndicator(
                        onRefresh: () => Repo.I.refresh(),
                        child: ListView(
                          children: const [
                            SizedBox(height: 120),
                            Center(child: Text('Belum ada tugas.', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                          ],
                        ),
                      )
                    : RefreshIndicator(
                        onRefresh: () => Repo.I.refresh(),
                        child: ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                          itemCount: items.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (_, i) => _taskCard(items[i]),
                        ),
                      ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _taskCard(Map<String, dynamic> t) {
    final status = (t['status'] ?? 'Berjalan').toString();
    final (fg, bg) = switch (status) {
      'Berjalan' => (NK.info, NK.infoBg),
      'Review' => (NK.warning, NK.warningBg),
      _ => (NK.success, NK.successBg),
    };
    final progress = (t['progress'] as num?)?.toDouble() ?? 0.0;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                StatusBadge(label: status, fg: fg, bg: bg),
                const Spacer(),
                Text((t['customerName'] ?? '-').toString(), style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
              ],
            ),
            const SizedBox(height: 8),
            Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: progress.clamp(0.0, 1.0),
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
                    onPressed: () => _openTaskSheet(context, t),
                    icon: const Icon(Icons.description_outlined, size: 18),
                    label: const Text('Buka SPK'),
                  ),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: () => _openTaskSheet(context, t, signMode: true),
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

  Future<void> _openTaskSheet(BuildContext context, Map<String, dynamic> t, {bool signMode = false}) async {
    final progressCtl = TextEditingController(text: ((t['progress'] as num?)?.toDouble() ?? 0.0).toStringAsFixed(2));
    final status = (t['status'] ?? 'Berjalan').toString();
    String newStatus = status;
    var newProgress = (t['progress'] as num?)?.toDouble() ?? 0.0;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSt) => Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom, left: 16, right: 16, top: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text('${t['customerName'] ?? '-'} · SPK ${t['id']}', style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
              const SizedBox(height: 16),
              const Text('Status', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  for (final s in ['Berjalan', 'Review', 'Selesai'])
                    ChoiceChip(
                      label: Text(s),
                      selected: newStatus == s,
                      onSelected: (_) => setSt(() => newStatus = s),
                    ),
                ],
              ),
              const SizedBox(height: 14),
              Slider(
                value: newProgress.clamp(0.0, 1.0),
                divisions: 10,
                label: '${(newProgress * 100).round()}%',
                onChanged: (v) => setSt(() => newProgress = v),
              ),
              Text('Progres ${(newProgress * 100).round()}%', style: mono(12, w: FontWeight.w600, c: NK.navy)),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () async {
                    final updated = Map<String, dynamic>.from(t)
                      ..['status'] = newStatus
                      ..['progress'] = newProgress;
                    if (signMode) updated['signedAt'] = DateTime.now().toIso8601String();
                    await Repo.I.saveTask(updated);
                    if (ctx.mounted) Navigator.of(ctx).pop();
                  },
                  child: Text(signMode ? 'Simpan & Tanda Tangan BAST' : 'Simpan Perubahan'),
                ),
              ),
              const SizedBox(height: 12),
            ],
          ),
        ),
      ),
    );
    progressCtl.dispose();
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
                                Expanded(
                                  child: FilledButton(
                                    onPressed: () => Navigator.of(context).pop(_code),
                                    child: const Text('Pakai di Tugas'),
                                  ),
                                ),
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
                  decoration: InputDecoration(
                    labelText: 'Input SN manual',
                    suffixIcon: IconButton(
                      icon: const Icon(Icons.check),
                      onPressed: () {
                        if (_manual.text.trim().isNotEmpty) Navigator.of(context).pop(_manual.text.trim());
                      },
                    ),
                  ),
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
