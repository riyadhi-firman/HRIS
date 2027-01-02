import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/spk_pdf.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'signature_page.dart';

class TasksScreen extends StatefulWidget {
  const TasksScreen({super.key});

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  String _filter = 'Semua';
  String _query = '';
  static const _filters = ['Semua', 'Belum Mulai', 'Berjalan', 'Menunggu Review', 'Selesai', 'Ditunda'];

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final all = Repo.I.tasks;
        final q = _query.trim().toLowerCase();
        final items = all.where((t) {
          final st = (t['status'] ?? '').toString();
          if (_filter != 'Semua') {
            if (_filter == 'Menunggu Review') {
              if (st != 'Menunggu Review' && st != 'Review') return false;
            } else if (st != _filter) {
              return false;
            }
          }
          if (q.isEmpty) return true;
          return t.values.any((v) => v != null && v.toString().toLowerCase().contains(q));
        }).toList();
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
                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('SN $code dipindai · pilih SPK untuk menautkan')));
              }
            },
            backgroundColor: NK.navy,
            foregroundColor: Colors.white,
            icon: const Icon(Icons.qr_code_scanner),
            label: const Text('Scan Alat'),
          ),
          body: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: TextField(
                  onChanged: (v) => setState(() => _query = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari tugas, pelanggan, lokasi...',
                    prefixIcon: Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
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
                child: RefreshIndicator(
                  onRefresh: () => Repo.I.refresh(),
                  child: items.isEmpty
                      ? ListView(
                          children: [
                            const SizedBox(height: 120),
                            Center(child: Text('Belum ada tugas.', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                          ],
                        )
                      : ListView.separated(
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
      'Menunggu Review' || 'Review' => (NK.warning, NK.warningBg),
      'Ditunda' || 'Belum Mulai' => (NK.textSecondary, NK.navyContainer),
      _ => (NK.success, NK.successBg),
    };
    final progress = (t['progress'] as num?)?.toDouble() ?? 0.0;
    final photos = (t['evidencePhotos'] as List?)?.length ?? 0;
    final hasSig = ((t['customerSignatureDataUrl'] ?? '') as String).isNotEmpty;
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
                Text((t['customerName'] ?? '-').toString(), style: TextStyle(fontSize: 12, color: NK.textSecondary)),
              ],
            ),
            const SizedBox(height: 8),
            Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            if (photos > 0 || hasSig) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                children: [
                  if (photos > 0) StatusBadge(label: '$photos foto', fg: NK.teal, bg: NK.tealBg),
                  if (hasSig) StatusBadge(label: 'TTD ada', fg: NK.success, bg: NK.successBg),
                ],
              ),
            ],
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
                  onPressed: () => _generatePdf(t, 'SPK'),
                  icon: const Icon(Icons.share_outlined, size: 18),
                  label: const Text('PDF'),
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

  Future<void> _generatePdf(Map<String, dynamic> t, String kind) async {
    try {
      final file = await SpkPdf.build(task: t, kind: kind);
      await SpkPdf.share(file, '$kind ${t['id'] ?? ''}');
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Gagal membuat PDF: $e')));
    }
  }

  Future<void> _openTaskSheet(BuildContext context, Map<String, dynamic> t) async {
    var newStatus = (t['status'] ?? 'Berjalan').toString();
    var newProgress = (t['progress'] as num?)?.toDouble() ?? 0.0;
    var newTitle = (t['title'] ?? '').toString();
    final photos = List<Map<String, dynamic>>.from(
      ((t['evidencePhotos'] as List?) ?? const []).whereType<Map>().map((m) => m.cast<String, dynamic>()),
    );
    var techSig = (t['techSignatureDataUrl'] ?? '').toString();
    var custSig = (t['customerSignatureDataUrl'] ?? '').toString();
    final checklist = List<Map<String, dynamic>>.from(
      ((t['checklist'] as List?) ?? const []).whereType<Map>().map((m) => m.cast<String, dynamic>()),
    );
    final serials = List<Map<String, dynamic>>.from(
      ((t['usedSerialNumbers'] as List?) ?? const []).whereType<Map>().map((m) => m.cast<String, dynamic>()),
    );

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSt) => Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
          child: DraggableScrollableSheet(
            initialChildSize: 0.85,
            minChildSize: 0.5,
            maxChildSize: 0.95,
            expand: false,
            builder: (_, scrollCtrl) => ListView(
              controller: scrollCtrl,
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                Row(
                  children: [
                    Expanded(child: Text(newTitle, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                    IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(ctx).pop()),
                  ],
                ),
                Text('${t['customerName'] ?? '-'} · SPK ${t['id']}', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                const SizedBox(height: 16),
                const Text('Status', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final s in ['Belum Mulai', 'Berjalan', 'Menunggu Review', 'Selesai', 'Ditunda'])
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
                const SizedBox(height: 18),
                Row(
                  children: [
                    const Text('Checklist Pekerjaan', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                    const Spacer(),
                    TextButton.icon(
                      onPressed: () async {
                        final ctl = TextEditingController();
                        final label = await showDialog<String>(
                          context: ctx,
                          builder: (d) => AlertDialog(
                            title: const Text('Tambah Item Checklist'),
                            content: TextField(controller: ctl, autofocus: true, decoration: const InputDecoration(labelText: 'Nama pekerjaan')),
                            actions: [
                              TextButton(onPressed: () => Navigator.of(d).pop(), child: const Text('Batal')),
                              FilledButton(onPressed: () => Navigator.of(d).pop(ctl.text.trim()), child: const Text('Tambah')),
                            ],
                          ),
                        );
                        if (label != null && label.isNotEmpty) {
                          setSt(() => checklist.add({
                                'id': 'ck_${DateTime.now().microsecondsSinceEpoch}',
                                'label': label,
                                'done': false,
                              }));
                        }
                      },
                      icon: const Icon(Icons.add, size: 16),
                      label: const Text('Tambah', style: TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
                if (checklist.isEmpty)
                  Text('Belum ada checklist.', style: TextStyle(fontSize: 12, color: NK.textSecondary))
                else
                  for (var i = 0; i < checklist.length; i++)
                    CheckboxListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      value: checklist[i]['done'] == true,
                      title: Text((checklist[i]['label'] ?? '').toString(), style: const TextStyle(fontSize: 13)),
                      onChanged: (v) => setSt(() => checklist[i]['done'] = v ?? false),
                      secondary: IconButton(
                        icon: const Icon(Icons.close, size: 16),
                        onPressed: () => setSt(() => checklist.removeAt(i)),
                      ),
                    ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Text('Serial Number Terpakai', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                    const Spacer(),
                    TextButton.icon(
                      onPressed: () async {
                        final code = await Navigator.of(ctx).push<String>(
                          MaterialPageRoute<String>(builder: (_) => const _ScanPage()),
                        );
                        if (code != null && code.isNotEmpty) {
                          setSt(() => serials.add({
                                'itemId': '',
                                'itemCode': '',
                                'itemName': 'Alat',
                                'serialNumber': code,
                              }));
                        }
                      },
                      icon: const Icon(Icons.qr_code_scanner, size: 16),
                      label: const Text('Scan', style: TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
                if (serials.isEmpty)
                  Text('Belum ada SN terpakai.', style: TextStyle(fontSize: 12, color: NK.textSecondary))
                else
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (var i = 0; i < serials.length; i++)
                        InputChip(
                          label: Text((serials[i]['serialNumber'] ?? '').toString(), style: mono(11, w: FontWeight.w600)),
                          onDeleted: () => setSt(() => serials.removeAt(i)),
                        ),
                    ],
                  ),
                const SizedBox(height: 18),
                const Text('Foto Bukti', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (var i = 0; i < photos.length; i++)
                      Stack(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: (photos[i]['dataUrl'] ?? '').toString().isNotEmpty
                                ? Image.memory(
                                    base64Decode((photos[i]['dataUrl'] as String).split(',').last),
                                    width: 84,
                                    height: 84,
                                    fit: BoxFit.cover,
                                  )
                                : Image.network(
                                    '${Api.baseUrl}${photos[i]['path'] ?? ''}',
                                    width: 84,
                                    height: 84,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      width: 84,
                                      height: 84,
                                      color: NK.navyContainer,
                                      child: Icon(Icons.image_outlined, color: NK.navy),
                                    ),
                                  ),
                          ),
                          Positioned(
                            right: -6,
                            top: -6,
                            child: IconButton(
                              icon: Icon(Icons.cancel, size: 18, color: NK.danger),
                              onPressed: () => setSt(() => photos.removeAt(i)),
                            ),
                          ),
                        ],
                      ),
                    InkWell(
                      onTap: () async {
                        final picker = ImagePicker();
                        // Kompres agresif: maks 900px, JPEG 65% (target < 150 KB).
                        final x = await picker.pickImage(source: ImageSource.camera, maxWidth: 900, imageQuality: 65);
                        if (x == null) return;
                        final bytes = await x.readAsBytes();
                        final dataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}';
                        String? remotePath;
                        try {
                          remotePath = await Api.uploadImage(dataUrl, name: 'bukti-tugas');
                        } catch (_) {
                          // offline: simpan base64 lokal, diunggah saat sync berikutnya
                        }
                        setSt(() {
                          photos.add({
                            'id': 'ph_${DateTime.now().microsecondsSinceEpoch}',
                            'label': 'Proses',
                            'caption': '',
                            if (remotePath != null) 'path': remotePath,
                            // dataUrl hanya disimpan bila belum terunggah (hemat ukuran dokumen)
                            if (remotePath == null) 'dataUrl': dataUrl,
                            'timestamp': DateTime.now().toIso8601String(),
                          });
                        });
                      },
                      child: Container(
                        width: 84,
                        height: 84,
                        decoration: BoxDecoration(
                          color: NK.navyContainer,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: NK.outline),
                        ),
                        child: Icon(Icons.add_a_photo_outlined, color: NK.navy),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                const Text('Tanda Tangan', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: _sigTile(
                        ctx,
                        'Teknisi',
                        techSig,
                        onTap: () async {
                          final sig = await Navigator.of(ctx).push<String>(
                            MaterialPageRoute<String>(builder: (_) => const SignaturePage(title: 'TTD Teknisi')),
                          );
                          if (sig != null) setSt(() => techSig = sig);
                        },
                        onClear: techSig.isEmpty ? null : () => setSt(() => techSig = ''),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _sigTile(
                        ctx,
                        'Pelanggan',
                        custSig,
                        onTap: () async {
                          final sig = await Navigator.of(ctx).push<String>(
                            MaterialPageRoute<String>(builder: (_) => const SignaturePage(title: 'TTD Pelanggan')),
                          );
                          if (sig != null) setSt(() => custSig = sig);
                        },
                        onClear: custSig.isEmpty ? null : () => setSt(() => custSig = ''),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: () async {
                      final updated = Map<String, dynamic>.from(t)
                        ..['title'] = newTitle
                        ..['status'] = newStatus
                        ..['progress'] = newProgress
                        ..['evidencePhotos'] = photos
                        ..['checklist'] = checklist
                        ..['usedSerialNumbers'] = serials;
                      if (techSig.isNotEmpty) updated['techSignatureDataUrl'] = techSig;
                      if (custSig.isNotEmpty) {
                        updated['customerSignatureDataUrl'] = custSig;
                        updated['signedAt'] = DateTime.now().toIso8601String();
                      }
                      await Repo.I.saveTask(updated);
                      if (ctx.mounted) Navigator.of(ctx).pop();
                    },
                    icon: const Icon(Icons.save_outlined),
                    label: const Text('Simpan Perubahan'),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _generatePdf(t, 'SPK'),
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: const Text('PDF SPK'),
                        style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _generatePdf(t, 'BAST'),
                        icon: const Icon(Icons.description_outlined, size: 18),
                        label: const Text('PDF BAST'),
                        style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text('Tersimpan sebagai ${t['status'] ?? '-'} · pending sync ${SyncQueue.pendingCount}',
                    style: TextStyle(fontSize: 11, color: NK.textSecondary)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _sigTile(BuildContext ctx, String label, String dataUrl, {required VoidCallback onTap, VoidCallback? onClear}) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Container(
        height: 92,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: NK.outline),
        ),
        child: Column(
          children: [
            Expanded(
              child: dataUrl.isEmpty
                  ? Center(child: Text('Tap untuk TTD', style: TextStyle(fontSize: 11, color: NK.textSecondary)))
                  : Image.memory(
                      base64Decode(dataUrl.split(',').last),
                      fit: BoxFit.contain,
                    ),
            ),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 4),
              decoration: BoxDecoration(
                color: NK.navyContainer,
                borderRadius: const BorderRadius.vertical(bottom: Radius.circular(9)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(label, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: NK.navy)),
                  if (onClear != null)
                    GestureDetector(
                      onTap: onClear,
                      child: Padding(
                        padding: const EdgeInsets.only(left: 6),
                        child: Icon(Icons.close, size: 12, color: NK.danger),
                      ),
                    ),
                ],
              ),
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
                      HapticFeedback.mediumImpact();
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
                            Icon(Icons.inventory_2_outlined, color: NK.navy, size: 40),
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
