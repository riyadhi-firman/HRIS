import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'signature_page.dart';

/// Layar khusus K3 & Izin Kerja dengan checklist APD interaktif, foto bukti, & TTD digital.
class HsePermitScreen extends StatefulWidget {
  const HsePermitScreen({super.key});

  @override
  State<HsePermitScreen> createState() => _HsePermitScreenState();
}

class _HsePermitScreenState extends State<HsePermitScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = false;

  static const _defaultApd = [
    'Helm Safety',
    'Rompi Reflektif',
    'Sepatu Safety',
    'Full Body Harness',
    'Sarung Tangan Isolasi',
    'Kacamata Pelindung',
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final cached = await Repo.I.cachedCollection('hse_permits');
      if (mounted && cached.isNotEmpty) setState(() => _items = cached);
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('hse_permits');
        await Repo.I.cacheCollection('hse_permits', fresh);
        if (mounted) setState(() => _items = fresh);
      }
    } catch (_) {
      // fallback cache
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openCreateSheet() async {
    final locationCtrl = TextEditingController();
    final workCtrl = TextEditingController();
    final selectedApd = <String>{'Helm Safety', 'Rompi Reflektif', 'Sepatu Safety'};
    String? photoDataUrl;
    String? sigDataUrl;
    final picker = ImagePicker();

    final saved = await showModalBottomSheet<bool>(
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
                const Text('Buat Izin Kerja K3 (PTW)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 12),
                TextField(
                  controller: locationCtrl,
                  decoration: const InputDecoration(labelText: 'Lokasi Kerja / POP / Tiang'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: workCtrl,
                  decoration: const InputDecoration(labelText: 'Jenis Pekerjaan'),
                ),
                const SizedBox(height: 12),
                const Text('Checklist APD Wajib', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                for (final apd in _defaultApd)
                  CheckboxListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    value: selectedApd.contains(apd),
                    title: Text(apd, style: const TextStyle(fontSize: 13)),
                    onChanged: (v) => setS(() {
                      if (v == true) {
                        selectedApd.add(apd);
                      } else {
                        selectedApd.remove(apd);
                      }
                    }),
                  ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () async {
                    final shot = await picker.pickImage(source: ImageSource.camera, maxWidth: 960, imageQuality: 72);
                    if (shot == null) return;
                    final bytes = await shot.readAsBytes();
                    setS(() => photoDataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}');
                  },
                  icon: Icon(photoDataUrl != null ? Icons.check_circle_outline : Icons.camera_alt_outlined),
                  label: Text(photoDataUrl != null ? 'Foto APD Terlampir' : 'Ambil Foto Kesiapan APD'),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () async {
                    final sig = await Navigator.of(ctx).push<String>(
                      MaterialPageRoute<String>(builder: (_) => const SignaturePage(title: 'Tanda Tangan Petugas K3')),
                    );
                    if (sig != null && sig.isNotEmpty) setS(() => sigDataUrl = sig);
                  },
                  icon: Icon(sigDataUrl != null ? Icons.check_circle_outline : Icons.draw_outlined),
                  label: Text(sigDataUrl != null ? 'TTD Digital Tersimpan' : 'Tanda Tangan Digital'),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(true),
                  child: const Text('Simpan Izin Kerja'),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (saved == true) {
      final now = DateTime.now();
      final id = 'hse_${now.millisecondsSinceEpoch}';
      final doc = <String, dynamic>{
        'id': id,
        'number': 'PTW-${now.year}${IdFmt.two(now.month)}${IdFmt.two(now.day)}-${now.millisecondsSinceEpoch % 1000}',
        'date': '${now.year}-${IdFmt.two(now.month)}-${IdFmt.two(now.day)}',
        'location': locationCtrl.text.trim(),
        'workType': workCtrl.text.trim(),
        'apd': selectedApd.join(', '),
        'apdList': selectedApd.toList(),
        'status': sigDataUrl != null ? 'Aktif' : 'Draft',
        if (photoDataUrl != null) 'photoDataUrl': photoDataUrl,
        if (sigDataUrl != null) 'signatureDataUrl': sigDataUrl,
        'updatedAt': now.toIso8601String(),
      };
      setState(() => _items = [doc, ..._items]);
      await Repo.I.cacheCollection('hse_permits', _items);
      await SyncQueue.enqueue('doc', {'collection': 'hse_permits', 'id': id, 'doc': doc});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Izin kerja K3 disimpan & disinkronkan.')));
      }
    }
    locationCtrl.dispose();
    workCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('K3 & Izin Kerja'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _load)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateSheet,
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.health_and_safety_outlined),
        label: const Text('Buat Permit'),
      ),
      body: _loading && _items.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _items.isEmpty
              ? Center(child: Text('Belum ada izin kerja K3.', style: TextStyle(color: NK.textSecondary)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
                    itemCount: _items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final it = _items[i];
                      final st = (it['status'] ?? 'Draft').toString();
                      final (fg, bg) = switch (st) {
                        'Aktif' || 'Selesai' => (NK.success, NK.successBg),
                        'Ditolak' => (NK.danger, NK.dangerBg),
                        _ => (NK.warning, NK.warningBg),
                      };
                      final hasPhoto = (it['photoDataUrl'] ?? '').toString().isNotEmpty;
                      final hasSig = (it['signatureDataUrl'] ?? '').toString().isNotEmpty;
                      return Card(
                        child: ListTile(
                          contentPadding: const EdgeInsets.all(14),
                          leading: CircleAvatar(
                            backgroundColor: bg,
                            child: Icon(Icons.health_and_safety_rounded, color: fg),
                          ),
                          title: Row(
                            children: [
                              Expanded(
                                child: Text((it['number'] ?? 'PTW').toString(), style: mono(13, c: NK.navy)),
                              ),
                              StatusBadge(label: st, fg: fg, bg: bg, pill: true),
                            ],
                          ),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text((it['location'] ?? '-').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                if ((it['apd'] ?? '').toString().isNotEmpty)
                                  Text('APD: ${it['apd']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                Text(
                                  '${IdFmt.formatIsoDate((it['date'] ?? '').toString())}${hasPhoto ? ' · Foto APD' : ''}${hasSig ? ' · TTD' : ''}',
                                  style: TextStyle(fontSize: 11, color: NK.textSecondary),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
