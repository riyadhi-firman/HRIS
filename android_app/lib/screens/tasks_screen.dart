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
  bool _showSearch = false;
  static const _filters = ['Semua', 'Berjalan', 'Review', 'Selesai', 'Ditunda'];

  bool _matchesFilter(Map<String, dynamic> t, String f) {
    if (f == 'Semua') return true;
    final st = (t['status'] ?? '').toString();
    if (f == 'Review') return st == 'Menunggu Review' || st == 'Review';
    if (f == 'Ditunda') return st == 'Ditunda' || st == 'Belum Mulai';
    return st == f;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final all = Repo.I.tasks;
        final q = _query.trim().toLowerCase();
        final items = all.where((t) {
          if (!_matchesFilter(t, _filter)) return false;
          if (q.isEmpty) return true;
          return t.values.any((v) => v != null && v.toString().toLowerCase().contains(q));
        }).toList();

        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(
            title: const Text('Jadwal & Tugas Lapangan'),
            actions: [
              IconButton(
                icon: Icon(_showSearch ? Icons.close : Icons.search_rounded),
                tooltip: 'Cari Tugas',
                onPressed: () {
                  setState(() {
                    _showSearch = !_showSearch;
                    if (!_showSearch) _query = '';
                  });
                },
              ),
              IconButton(
                icon: const Icon(Icons.map_outlined),
                tooltip: 'Peta Operasional',
                onPressed: () => _showOpsMap(context, all),
              ),
            ],
          ),
          floatingActionButton: FloatingActionButton.extended(
            onPressed: () async {
              final code = await Navigator.of(context).push<String>(
                MaterialPageRoute<String>(builder: (_) => const ScanQrPage()),
              );
              if (code != null && code.isNotEmpty && context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('SN $code dipindai · buka SPK untuk menautkan')),
                );
              }
            },
            backgroundColor: NK.navy,
            foregroundColor: Colors.white,
            elevation: 3,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            icon: const Icon(Icons.qr_code_scanner_rounded),
            label: const Text('Scan Alat', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
          body: Column(
            children: [
              if (_showSearch)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: TextField(
                    autofocus: true,
                    onChanged: (v) => setState(() => _query = v),
                    decoration: const InputDecoration(
                      hintText: 'Cari tugas, pelanggan, lokasi...',
                      prefixIcon: Icon(Icons.search),
                      isDense: true,
                    ),
                  ),
                ),
              SizedBox(
                height: 54,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  scrollDirection: Axis.horizontal,
                  itemCount: _filters.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final f = _filters[i];
                    final count = all.where((t) => _matchesFilter(t, f)).length;
                    final selected = _filter == f;
                    return InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () => setState(() => _filter = f),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                        decoration: BoxDecoration(
                          color: selected ? NK.navy : NK.surfaceContainer,
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(color: selected ? NK.navy : NK.outline),
                        ),
                        child: Text(
                          '$f ($count)',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: selected ? Colors.white : NK.textPrimary,
                          ),
                        ),
                      ),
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
                            const SizedBox(height: 110),
                            Icon(Icons.assignment_outlined, size: 48, color: NK.textSecondary.withValues(alpha: 0.5)),
                            const SizedBox(height: 12),
                            Center(
                              child: Text('Belum ada tugas pada filter ini.', style: TextStyle(fontSize: 13, color: NK.textSecondary)),
                            ),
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

  void _showOpsMap(BuildContext context, List<Map<String, dynamic>> tasks) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surfaceContainer,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.65,
        maxChildSize: 0.9,
        expand: false,
        builder: (_, ctrl) => Column(
          children: [
            const SizedBox(height: 10),
            Container(width: 36, height: 4, decoration: BoxDecoration(color: NK.outline, borderRadius: BorderRadius.circular(2))),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
              child: Row(
                children: [
                  const Expanded(child: Text('Peta Lokasi Tugas', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                  IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(ctx).pop()),
                ],
              ),
            ),
            const Divider(),
            Expanded(
              child: tasks.isEmpty
                  ? Center(child: Text('Belum ada titik tugas aktif.', style: TextStyle(fontSize: 13, color: NK.textSecondary)))
                  : ListView.separated(
                      controller: ctrl,
                      padding: const EdgeInsets.all(16),
                      itemCount: tasks.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (_, i) {
                        final t = tasks[i];
                        final loc = (t['location'] ?? t['address'] ?? t['customerName'] ?? 'Lokasi belum diatur').toString();
                        final st = (t['status'] ?? 'Berjalan').toString();
                        return Card(
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundColor: NK.navyContainer,
                              child: Icon(Icons.place_rounded, color: NK.navy, size: 20),
                            ),
                            title: Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                            subtitle: Text(loc, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                            trailing: StatusBadge(label: st, fg: NK.info, bg: NK.infoBg, pill: true),
                            onTap: () {
                              Navigator.of(ctx).pop();
                              _openTaskSheet(context, t);
                            },
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _taskCard(Map<String, dynamic> t) {
    final status = (t['status'] ?? 'Berjalan').toString();
    final (badgeBg, badgeFg) = switch (status) {
      'Berjalan' => (const Color(0xFF2563EB), Colors.white),
      'Menunggu Review' || 'Review' => (const Color(0xFFD97706), Colors.white),
      'Selesai' => (const Color(0xFF059669), Colors.white),
      _ => (NK.navyContainer, NK.textSecondary),
    };
    final isReview = status == 'Menunggu Review' || status == 'Review';
    final isDone = status == 'Selesai';
    final checklist = (t['checklist'] as List?) ?? const [];
    final checkedCount = checklist.whereType<Map>().where((m) => m['done'] == true).length;
    final progress = checklist.isNotEmpty
        ? checkedCount / checklist.length
        : ((t['progress'] as num?)?.toDouble() ?? 0.0).clamp(0.0, 1.0);
    final photos = (t['evidencePhotos'] as List?)?.length ?? 0;
    final serials = (t['usedSerialNumbers'] as List?)?.length ?? 0;
    final hasSig = ((t['customerSignatureDataUrl'] ?? '') as String).isNotEmpty;

    final subtitleParts = <String>[
      if ((t['location'] ?? '').toString().isNotEmpty) t['location'].toString(),
      if ((t['customerName'] ?? '').toString().isNotEmpty) t['customerName'].toString(),
      if ((t['scheduledTime'] ?? '').toString().isNotEmpty) '${t['scheduledTime']} WIB',
    ];
    final subtitle = isDone && hasSig
        ? 'BAST Digital Terkirim'
        : (subtitleParts.isEmpty ? 'SPK ${t['id'] ?? '-'}' : subtitleParts.join(' · '));

    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => _openTaskSheet(context, t),
        child: Padding(
          padding: const EdgeInsets.all(15),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              StatusBadge(label: status, fg: badgeFg, bg: badgeBg, pill: true),
              const SizedBox(height: 10),
              Text(
                (t['title'] ?? '-').toString(),
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, letterSpacing: -0.1),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: TextStyle(fontSize: 12, color: NK.textSecondary),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              if (!isDone) ...[
                const SizedBox(height: 12),
                ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(
                    value: progress,
                    minHeight: 6,
                    backgroundColor: NK.surfaceMuted,
                    valueColor: AlwaysStoppedAnimation(NK.navy),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  checklist.isNotEmpty
                      ? 'Checklist $checkedCount/${checklist.length}'
                      : 'Progres ${(progress * 100).round()}%',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: NK.textPrimary),
                ),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        if (!isReview) ...[
                          _metaChip(Icons.camera_alt_outlined, photos > 0 ? 'Foto ($photos)' : 'Foto',
                              onTap: () => _openTaskSheet(context, t)),
                          _metaChip(Icons.inventory_2_outlined, serials > 0 ? 'Material ($serials)' : 'Material',
                              onTap: () => _openTaskSheet(context, t)),
                          _metaChip(Icons.description_outlined, 'SPK', onTap: () => _generatePdf(t, 'SPK')),
                        ],
                        if (isReview && hasSig)
                          _metaChip(Icons.verified_outlined, 'TTD Ada', onTap: () => _openTaskSheet(context, t)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: () => _openTaskSheet(context, t),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 36),
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      side: BorderSide(color: NK.navy),
                      foregroundColor: NK.navy,
                      shape: const StadiumBorder(),
                      textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                    child: Text(isReview ? 'Tanda Tangan BAST' : (isDone ? 'Detail' : 'Buka SPK')),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _metaChip(IconData icon, String label, {VoidCallback? onTap}) {
    return InkWell(
      borderRadius: BorderRadius.circular(999),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
        decoration: BoxDecoration(
          color: NK.navyContainer,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 12, color: NK.textPrimary),
            const SizedBox(width: 4),
            Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: NK.textPrimary)),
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
    final newTitle = (t['title'] ?? '').toString();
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

    Map<String, dynamic> buildDraft() {
      final updated = Map<String, dynamic>.from(t)
        ..['title'] = newTitle
        ..['status'] = newStatus
        ..['progress'] = newProgress
        ..['evidencePhotos'] = photos
        ..['checklist'] = checklist
        ..['usedSerialNumbers'] = serials;
      if (techSig.isNotEmpty) {
        updated['techSignatureDataUrl'] = techSig;
      } else {
        updated.remove('techSignatureDataUrl');
      }
      if (custSig.isNotEmpty) {
        updated['customerSignatureDataUrl'] = custSig;
        updated['signedAt'] = t['signedAt'] ?? DateTime.now().toIso8601String();
      } else {
        updated.remove('customerSignatureDataUrl');
      }
      return updated;
    }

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
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    margin: const EdgeInsets.only(bottom: 10),
                    decoration: BoxDecoration(color: NK.outline, borderRadius: BorderRadius.circular(2)),
                  ),
                ),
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
                          setSt(() {
                            checklist.add({
                              'id': 'ck_${DateTime.now().microsecondsSinceEpoch}',
                              'label': label,
                              'done': false,
                            });
                            final done = checklist.where((m) => m['done'] == true).length;
                            newProgress = done / checklist.length;
                          });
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
                      onChanged: (v) => setSt(() {
                        checklist[i]['done'] = v ?? false;
                        final done = checklist.where((m) => m['done'] == true).length;
                        newProgress = done / checklist.length;
                      }),
                      secondary: IconButton(
                        icon: const Icon(Icons.close, size: 16),
                        onPressed: () => setSt(() {
                          checklist.removeAt(i);
                          if (checklist.isNotEmpty) {
                            final done = checklist.where((m) => m['done'] == true).length;
                            newProgress = done / checklist.length;
                          }
                        }),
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
                          MaterialPageRoute<String>(builder: (_) => const ScanQrPage()),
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
                        final x = await picker.pickImage(source: ImageSource.camera, maxWidth: 900, imageQuality: 65);
                        if (x == null) return;
                        final bytes = await x.readAsBytes();
                        final dataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}';
                        String? remotePath;
                        try {
                          remotePath = await Api.uploadImage(dataUrl, name: 'bukti-tugas');
                        } catch (_) {}
                        setSt(() {
                          photos.add({
                            'id': 'ph_${DateTime.now().microsecondsSinceEpoch}',
                            'label': 'Proses',
                            'caption': '',
                            if (remotePath != null) 'path': remotePath,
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
                      await Repo.I.saveTask(buildDraft());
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
                        onPressed: () => _generatePdf(buildDraft(), 'SPK'),
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: const Text('PDF SPK'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _generatePdf(buildDraft(), 'BAST'),
                        icon: const Icon(Icons.description_outlined, size: 18),
                        label: const Text('PDF BAST'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text('Status saat ini: $newStatus · pending sync ${SyncQueue.pendingCount}',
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
          color: NK.surfaceContainer,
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

class ScanQrPage extends StatefulWidget {
  const ScanQrPage({super.key});

  @override
  State<ScanQrPage> createState() => _ScanQrPageState();
}

class _ScanQrPageState extends State<ScanQrPage> {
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
                // Viewfinder focus overlay matching PRD 5.6
                if (_code == null)
                  Center(
                    child: Container(
                      width: 230,
                      height: 230,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Colors.white.withValues(alpha: 0.9), width: 2.5),
                      ),
                    ),
                  ),
                if (_code != null)
                  Container(
                    color: Colors.black54,
                    alignment: Alignment.center,
                    child: Card(
                      margin: const EdgeInsets.all(28),
                      child: Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 52,
                              height: 52,
                              decoration: BoxDecoration(color: NK.navyContainer, shape: BoxShape.circle),
                              child: Icon(Icons.inventory_2_outlined, color: NK.navy, size: 28),
                            ),
                            const SizedBox(height: 12),
                            const Text('Hasil Scan Serial Number', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 6),
                            Text(_code!, style: mono(16, c: NK.navy), textAlign: TextAlign.center),
                            const SizedBox(height: 16),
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
          Container(
            color: NK.surfaceContainer,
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
