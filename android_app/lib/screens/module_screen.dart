import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/modules.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

class ModuleScreen extends StatefulWidget {
  final ModuleDef def;
  const ModuleScreen({super.key, required this.def});

  @override
  State<ModuleScreen> createState() => _ModuleScreenState();
}

class _ModuleScreenState extends State<ModuleScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;
  String _query = '';
  String _statusFilter = 'Semua';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final cached = await Repo.I.cachedCollection(widget.def.collection);
    if (mounted) {
      _items = cached;
      _loading = cached.isEmpty;
    }
    try {
      final remote = await Api.collection(widget.def.collection);
      await Repo.I.cacheCollection(widget.def.collection, remote);
      if (!mounted) return;
      setState(() {
        _items = remote;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _openForm({Map<String, dynamic>? existing}) async {
    final result = await Navigator.of(context).push<Map<String, dynamic>>(
      MaterialPageRoute<Map<String, dynamic>>(
        builder: (_) => ModuleFormPage(def: widget.def, existing: existing),
      ),
    );
    if (result == null) return;
    final id = (result['id'] ?? '${widget.def.collection}_${DateTime.now().millisecondsSinceEpoch}').toString();
    result['id'] = id;
    result['updatedAt'] = DateTime.now().toIso8601String();
    setState(() {
      _items = [result, ..._items.where((e) => e['id'] != id)];
    });
    await Repo.I.cacheCollection(widget.def.collection, _items);
    await SyncQueue.enqueue('doc', {'collection': widget.def.collection, 'id': id, 'doc': result});
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('${widget.def.title} tersimpan${SyncQueue.pendingCount > 0 ? ' · ${SyncQueue.pendingCount} tertunda' : ''}')),
    );
  }

  Future<void> _delete(Map<String, dynamic> item) async {
    final id = (item['id'] ?? '').toString();
    if (id.isEmpty) return;
    setState(() => _items = _items.where((e) => e['id'] != id).toList());
    await Repo.I.cacheCollection(widget.def.collection, _items);
    try {
      await Api.deleteDoc(widget.def.collection, id);
    } catch (_) {}
  }

  Future<void> _openDetail(Map<String, dynamic> it) async {
    final def = widget.def;
    if (def.detailFields == null || def.detailFields!.isEmpty) {
      await _openForm(existing: it);
      return;
    }
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) {
        var status = (it['status'] ?? 'Menunggu').toString();
        final reason = TextEditingController(text: (it['reason'] ?? '').toString());
        return StatefulBuilder(
          builder: (ctx, setSt) => Padding(
            padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom, left: 16, right: 16, top: 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(_titleOf(it), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                    IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(ctx).pop()),
                  ],
                ),
                const SizedBox(height: 8),
                Text(_summary(it), style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                const SizedBox(height: 16),
                const Text('Status', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    for (final o in def.detailFields!.firstWhere((f) => f.key == 'status', orElse: () => const ModuleField('status', '', 'select', ['Menunggu'])).options)
                      ChoiceChip(
                        label: Text(o),
                        selected: status == o,
                        onSelected: (_) => setSt(() => status = o),
                      ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: reason,
                  maxLines: 2,
                  decoration: const InputDecoration(labelText: 'Alasan (wajib bila menolak)'),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () async {
                      if (status == 'Ditolak' && reason.text.trim().isEmpty) {
                        ScaffoldMessenger.of(ctx).showSnackBar(const SnackBar(content: Text('Alasan wajib diisi saat menolak.')));
                        return;
                      }
                      final updated = Map<String, dynamic>.from(it)
                        ..['status'] = status
                        ..['reason'] = reason.text.trim()
                        ..['updatedAt'] = DateTime.now().toIso8601String();
                      final id = (updated['id'] ?? '').toString();
                      setState(() => _items = [updated, ..._items.where((e) => e['id'] != id)]);
                      await Repo.I.cacheCollection(def.collection, _items);
                      await SyncQueue.enqueue('doc', {'collection': def.collection, 'id': id, 'doc': updated});
                      if (ctx.mounted) Navigator.of(ctx).pop();
                    },
                    child: const Text('Simpan Keputusan'),
                  ),
                ),
                const SizedBox(height: 12),
              ],
            ),
          ),
        );
      },
    );
  }

  String _titleOf(Map<String, dynamic> it) {
    for (final f in widget.def.fields) {
      final v = it[f.key];
      if (v is String && v.trim().isNotEmpty) return v.trim();
      if (f.type == 'number' && v != null) return '$v';
    }
    return (it['id'] ?? 'Item').toString();
  }

  String _summary(Map<String, dynamic> it) {
    final parts = <String>[];
    for (final f in widget.def.fields.skip(1)) {
      final v = it[f.key];
      if (v == null) continue;
      final s = (f.type == 'number') ? '$v' : v.toString().trim();
      if (s.isNotEmpty) parts.add('${f.label}: $s');
      if (parts.length >= 2) break;
    }
    return parts.join(' · ');
  }

  Color _statusColor(Map<String, dynamic> it) {
    final s = (it['status'] ?? '').toString();
    if (['Disetujui', 'Selesai', 'Lunas', 'Dibayar', 'Diganti', 'Aktif', 'Terpakai'].contains(s)) return NK.success;
    if (['Ditolak', 'Alpha', 'Ditolak'].contains(s)) return NK.danger;
    if (['Menunggu', 'Diproses', 'Draft', 'Reserved'].contains(s)) return NK.warning;
    return NK.info;
  }

  @override
  Widget build(BuildContext context) {
    final def = widget.def;
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: Text(def.title),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openForm(),
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: Text('Tambah'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: Builder(builder: (context) {
          if (_loading && _items.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }
          if (_error != null && _items.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(24),
              children: [
                const SizedBox(height: 80),
                Icon(Icons.cloud_off_outlined, size: 48, color: NK.textSecondary),
                const SizedBox(height: 12),
                Center(child: Text('Tidak dapat memuat data.', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                const SizedBox(height: 4),
                Center(child: Text(_error!, textAlign: TextAlign.center, style: TextStyle(fontSize: 11, color: NK.textSecondary))),
                const SizedBox(height: 12),
                Center(
                  child: OutlinedButton(onPressed: _load, child: const Text('Coba Lagi')),
                ),
              ],
            );
          }
          if (_items.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(24),
              children: [
                const SizedBox(height: 100),
                Center(child: Text('Belum ada data.', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                const SizedBox(height: 8),
                Center(
                  child: FilledButton.icon(
                    onPressed: () => _openForm(),
                    icon: const Icon(Icons.add),
                    label: const Text('Tambah Data'),
                  ),
                ),
              ],
            );
          }
          final statuses = <String>{
            'Semua',
            for (final it in _items)
              if ((it['status'] ?? '').toString().isNotEmpty) (it['status'] ?? '').toString(),
          }.toList();
          final q = _query.trim().toLowerCase();
          final visible = _items.where((it) {
            if (_statusFilter != 'Semua' && (it['status'] ?? '').toString() != _statusFilter) return false;
            if (q.isEmpty) return true;
            return it.values.any((v) => v != null && v.toString().toLowerCase().contains(q));
          }).toList();
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: TextField(
                  onChanged: (v) => setState(() => _query = v),
                  decoration: InputDecoration(
                    hintText: 'Cari ${def.title.toLowerCase()}...',
                    prefixIcon: const Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
              if (statuses.length > 1)
                SizedBox(
                  height: 48,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    scrollDirection: Axis.horizontal,
                    itemCount: statuses.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (_, i) {
                      final st = statuses[i];
                      return ChoiceChip(
                        label: Text(st),
                        selected: _statusFilter == st,
                        onSelected: (_) => setState(() => _statusFilter = st),
                      );
                    },
                  ),
                ),
              Expanded(
                child: visible.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          const SizedBox(height: 60),
                          Center(
                            child: Text(
                              _items.isEmpty ? 'Belum ada data.' : 'Tidak ada hasil untuk filter ini.',
                              style: TextStyle(fontSize: 13, color: NK.textSecondary),
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
            itemCount: visible.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (_, i) {
              final it = visible[i];
              final status = (it['status'] ?? '').toString();
              final color = _statusColor(it);
              return Dismissible(
                key: ValueKey(it['id'] ?? i),
                direction: DismissDirection.endToStart,
                background: Container(
                  alignment: Alignment.centerRight,
                  padding: const EdgeInsets.only(right: 20),
                  decoration: BoxDecoration(color: NK.dangerBg, borderRadius: BorderRadius.circular(14)),
                  child: Icon(Icons.delete_outline, color: NK.danger),
                ),
                confirmDismiss: (_) async {
                  return await showDialog<bool>(
                        context: context,
                        builder: (ctx) => AlertDialog(
                          title: const Text('Hapus item?'),
                          content: Text(_titleOf(it)),
                          actions: [
                            TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Batal')),
                            FilledButton(
                              onPressed: () => Navigator.of(ctx).pop(true),
                              style: FilledButton.styleFrom(backgroundColor: NK.danger),
                              child: const Text('Hapus'),
                            ),
                          ],
                        ),
                      ) ??
                      false;
                },
                onDismissed: (_) => _delete(it),
                child: Card(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: () => _openDetail(it),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(_titleOf(it), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700), maxLines: 1, overflow: TextOverflow.ellipsis),
                              ),
                              if (status.isNotEmpty) StatusBadge(label: status, fg: color, bg: _bgOf(color)),
                            ],
                          ),
                          if (_summary(it).isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(_summary(it), style: TextStyle(fontSize: 12, color: NK.textSecondary), maxLines: 2, overflow: TextOverflow.ellipsis),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
                    ),
              ),
            ],
          );
        }),
      ),
    );
  }

  Color _bgOf(Color c) {
    if (c == NK.success) return NK.successBg;
    if (c == NK.danger) return NK.dangerBg;
    if (c == NK.warning) return NK.warningBg;
    return NK.infoBg;
  }
}

class ModuleFormPage extends StatefulWidget {
  final ModuleDef def;
  final Map<String, dynamic>? existing;
  const ModuleFormPage({super.key, required this.def, this.existing});

  @override
  State<ModuleFormPage> createState() => _ModuleFormPageState();
}

class _ModuleFormPageState extends State<ModuleFormPage> {
  final _controllers = <String, TextEditingController>{};
  final _values = <String, String>{};
  final bool _busy = false;

  @override
  void initState() {
    super.initState();
    for (final f in widget.def.fields) {
      final v = widget.existing?[f.key];
      final s = v == null ? '' : v.toString();
      _values[f.key] = s;
      _controllers[f.key] = TextEditingController(text: s);
    }
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _save() {
    final result = <String, dynamic>{};
    if (widget.existing != null) result.addAll(widget.existing!);
    for (final f in widget.def.fields) {
      final raw = _controllers[f.key]!.text.trim();
      if (raw.isEmpty) {
        result.remove(f.key);
      } else if (f.type == 'number') {
        final n = num.tryParse(raw.replaceAll('.', '').replaceAll(',', '.'));
        result[f.key] = n ?? raw;
      } else {
        result[f.key] = raw;
      }
    }
    Navigator.of(context).pop(result);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: Text(widget.existing == null ? 'Tambah ${widget.def.title}' : 'Ubah ${widget.def.title}')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (final f in widget.def.fields) ...[
            _buildField(f),
            const SizedBox(height: 12),
          ],
          const SizedBox(height: 8),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
  }

  Widget _buildField(ModuleField f) {
    final ctrl = _controllers[f.key]!;
    if (f.type == 'select') {
      final current = _values[f.key] ?? '';
      final options = <String>[...f.options];
      if (current.isNotEmpty && !options.contains(current)) options.insert(0, current);
      return DropdownButtonFormField<String>(
        value: current.isEmpty ? null : current,
        decoration: InputDecoration(labelText: f.label),
        items: [
          const DropdownMenuItem<String>(value: '', child: Text('—')),
          for (final o in options) DropdownMenuItem<String>(value: o, child: Text(o)),
        ],
        onChanged: (v) {
          setState(() {
            _values[f.key] = v ?? '';
            ctrl.text = v ?? '';
          });
        },
      );
    }
    if (f.type == 'multiline') {
      return TextField(
        controller: ctrl,
        maxLines: 3,
        decoration: InputDecoration(labelText: f.label, alignLabelWithHint: true),
      );
    }
    if (f.type == 'date') {
      return TextField(
        controller: ctrl,
        keyboardType: TextInputType.datetime,
        decoration: InputDecoration(
          labelText: f.label,
          hintText: 'YYYY-MM-DD',
          suffixIcon: IconButton(
            icon: const Icon(Icons.calendar_today_outlined),
            onPressed: () async {
              final now = DateTime.now();
              final picked = await showDatePicker(
                context: context,
                initialDate: DateTime.tryParse(ctrl.text) ?? now,
                firstDate: DateTime(now.year - 5),
                lastDate: DateTime(now.year + 5),
              );
              if (picked != null) {
                ctrl.text = '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
              }
            },
          ),
        ),
      );
    }
    return TextField(
      controller: ctrl,
      keyboardType: f.type == 'number' ? const TextInputType.numberWithOptions(decimal: true) : TextInputType.text,
      decoration: InputDecoration(labelText: f.label),
    );
  }
}
