import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

/// Layar khusus Reimbursement dengan foto struk kamera langsung & tautan proyek/PO.
class ReimbursementScreen extends StatefulWidget {
  const ReimbursementScreen({super.key});

  @override
  State<ReimbursementScreen> createState() => _ReimbursementScreenState();
}

class _ReimbursementScreenState extends State<ReimbursementScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = false;
  String _filter = 'Semua';
  static const _filters = ['Semua', 'Menunggu', 'Disetujui', 'Dibayar', 'Ditolak'];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final cached = await Repo.I.cachedCollection('expense_claims');
      if (mounted && cached.isNotEmpty) setState(() => _items = cached);
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('expense_claims');
        await Repo.I.cacheCollection('expense_claims', fresh);
        if (mounted) setState(() => _items = fresh);
      }
    } catch (_) {
      // pakai cache
    } finally {
      if (mounted) setState(() => _loading = false);
    }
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

  Future<void> _openCreateSheet() async {
    final amountCtrl = TextEditingController();
    final projectCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    var category = 'Transport';
    var date = IdFmt.monthKey(DateTime.now()) == '' ? '' : '${DateTime.now().year}-${IdFmt.two(DateTime.now().month)}-${IdFmt.two(DateTime.now().day)}';
    String? receiptDataUrl;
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
                const Text('Ajukan Reimbursement', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: category,
                  decoration: const InputDecoration(labelText: 'Kategori'),
                  items: ['Transport', 'BBM', 'Makan', 'Material', 'Akomodasi', 'Lainnya']
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) => setS(() => category = v ?? category),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: amountCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Nominal (Rp)', prefixIcon: Icon(Icons.payments_outlined)),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: projectCtrl,
                  decoration: const InputDecoration(labelText: 'Proyek / PO (opsional)', prefixIcon: Icon(Icons.work_outline)),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: noteCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(labelText: 'Keterangan'),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final shot = await picker.pickImage(source: ImageSource.camera, maxWidth: 960, imageQuality: 72);
                    if (shot == null) return;
                    final bytes = await shot.readAsBytes();
                    setS(() => receiptDataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}');
                  },
                  icon: Icon(receiptDataUrl != null ? Icons.check_circle_outline : Icons.camera_alt_outlined),
                  label: Text(receiptDataUrl != null ? 'Foto Struk Terlampir (Ubah)' : 'Ambil Foto Struk (Kamera)'),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(true),
                  child: const Text('Kirim Pengajuan'),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (saved == true) {
      final amount = double.tryParse(amountCtrl.text.replaceAll(RegExp(r'[^0-9.]'), '')) ?? 0;
      if (amount <= 0) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Nominal harus lebih dari 0.')));
        }
        return;
      }
      final id = 'reimb_${DateTime.now().millisecondsSinceEpoch}';
      final doc = <String, dynamic>{
        'id': id,
        'date': date,
        'category': category,
        'amount': amount,
        'project': projectCtrl.text.trim(),
        'note': noteCtrl.text.trim(),
        'requester': Api.displayName ?? 'Karyawan',
        'status': 'Menunggu',
        if (receiptDataUrl != null) 'receiptPhotoDataUrl': receiptDataUrl,
        'updatedAt': DateTime.now().toIso8601String(),
      };
      setState(() => _items = [doc, ..._items]);
      await Repo.I.cacheCollection('expense_claims', _items);
      await SyncQueue.enqueue('doc', {'collection': 'expense_claims', 'id': id, 'doc': doc});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Pengajuan reimbursement disimpan & disinkronkan.')));
      }
    }
    amountCtrl.dispose();
    projectCtrl.dispose();
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _items.where((it) => _filter == 'Semua' || (it['status'] ?? 'Menunggu').toString() == _filter).toList();
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Reimbursement'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _load)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateSheet,
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_a_photo_outlined),
        label: const Text('Ajukan'),
      ),
      body: Column(
        children: [
          SizedBox(
            height: 52,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              scrollDirection: Axis.horizontal,
              itemCount: _filters.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final f = _filters[i];
                final selected = _filter == f;
                return ChoiceChip(
                  label: Text(f),
                  selected: selected,
                  onSelected: (_) => setState(() => _filter = f),
                );
              },
            ),
          ),
          Expanded(
            child: _loading && filtered.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? Center(child: Text('Belum ada klaim reimbursement.', style: TextStyle(color: NK.textSecondary)))
                    : RefreshIndicator(
                        onRefresh: _load,
                        child: ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                          itemCount: filtered.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final it = filtered[i];
                            final st = (it['status'] ?? 'Menunggu').toString();
                            final (fg, bg) = switch (st) {
                              'Disetujui' || 'Dibayar' => (NK.success, NK.successBg),
                              'Ditolak' => (NK.danger, NK.dangerBg),
                              _ => (NK.warning, NK.warningBg),
                            };
                            final amount = double.tryParse((it['amount'] ?? 0).toString()) ?? 0;
                            final hasReceipt = (it['receiptPhotoDataUrl'] ?? it['receiptUrl'] ?? '').toString().isNotEmpty;
                            return Card(
                              child: ListTile(
                                contentPadding: const EdgeInsets.all(14),
                                leading: CircleAvatar(
                                  backgroundColor: bg,
                                  child: Icon(hasReceipt ? Icons.receipt_long_rounded : Icons.request_quote_outlined, color: fg),
                                ),
                                title: Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        (it['category'] ?? 'Klaim').toString(),
                                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                                      ),
                                    ),
                                    StatusBadge(label: st, fg: fg, bg: bg, pill: true),
                                  ],
                                ),
                                subtitle: Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(_rp(amount), style: mono(14, c: NK.navy)),
                                      if ((it['project'] ?? '').toString().isNotEmpty)
                                        Text('Proyek/PO: ${it['project']}', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                      if ((it['note'] ?? '').toString().isNotEmpty)
                                        Text(it['note'].toString(), maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                      Text(
                                        '${IdFmt.formatIsoDate((it['date'] ?? '').toString())}${hasReceipt ? ' · Struk terlampir' : ''}',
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
          ),
        ],
      ),
    );
  }
}
