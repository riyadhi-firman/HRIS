import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

/// Pengajuan koreksi absensi (jam masuk / keluar / status) beserta daftar pengajuan.
class AttendanceCorrectionPage extends StatefulWidget {
  const AttendanceCorrectionPage({super.key});

  @override
  State<AttendanceCorrectionPage> createState() => _AttendanceCorrectionPageState();
}

class _AttendanceCorrectionPageState extends State<AttendanceCorrectionPage> {
  final _date = TextEditingController(text: _todayIso());
  final _checkIn = TextEditingController();
  final _checkOut = TextEditingController();
  final _reason = TextEditingController();

  String _status = 'Hadir';
  bool _busy = false;
  String? _error;
  List<Map<String, dynamic>> _mine = [];

  static const _statuses = ['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Cuti'];

  static String _todayIso() {
    final n = DateTime.now();
    return '${n.year}-${IdFmt.two(n.month)}-${IdFmt.two(n.day)}';
  }

  @override
  void initState() {
    super.initState();
    _loadMine();
  }

  @override
  void dispose() {
    _date.dispose();
    _checkIn.dispose();
    _checkOut.dispose();
    _reason.dispose();
    super.dispose();
  }

  String get _employeeId => (Repo.I.profile?['id'] ?? '').toString();

  Future<void> _loadMine() async {
    final cached = await Repo.I.cachedCollection('attendanceCorrections');
    if (mounted) {
      setState(() => _mine = _filterMine(cached));
    }
    try {
      final remote = await Api.collection('attendanceCorrections');
      await Repo.I.cacheCollection('attendanceCorrections', remote);
      if (!mounted) return;
      setState(() => _mine = _filterMine(remote));
    } catch (_) {
      // offline: tetap tampil dari cache
    }
  }

  List<Map<String, dynamic>> _filterMine(List<Map<String, dynamic>> all) {
    final emp = _employeeId;
    if (emp.isEmpty) return all;
    final mine = all.where((c) => (c['employeeId'] ?? '').toString() == emp).toList();
    return mine.isEmpty ? all : mine;
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.tryParse(_date.text) ?? now,
      firstDate: DateTime(now.year - 1),
      lastDate: now,
    );
    if (picked == null) return;
    _date.text = '${picked.year}-${IdFmt.two(picked.month)}-${IdFmt.two(picked.day)}';
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    final date = _date.text.trim();
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(date)) {
      setState(() => _error = 'Tanggal harus format YYYY-MM-DD.');
      return;
    }
    String? validTime(String raw) {
      final t = raw.trim();
      if (t.isEmpty) return '';
      return RegExp(r'^\d{2}:\d{2}$').hasMatch(t) ? t : null;
    }

    final cin = validTime(_checkIn.text);
    final cout = validTime(_checkOut.text);
    if (cin == null || cout == null) {
      setState(() => _error = 'Jam harus format HH:mm (mis. 08:15).');
      return;
    }
    if (cin.isEmpty && cout.isEmpty && _status == 'Hadir') {
      setState(() => _error = 'Isi minimal jam masuk atau jam keluar.');
      return;
    }
    if (_reason.text.trim().length < 4) {
      setState(() => _error = 'Alasan wajib diisi (min. 4 karakter).');
      return;
    }

    setState(() => _busy = true);
    try {
      final now = DateTime.now().toIso8601String();
      final id = 'corr_${DateTime.now().microsecondsSinceEpoch}';
      final doc = <String, dynamic>{
        'id': id,
        'employeeId': _employeeId,
        'date': date,
        'requestedStatus': _status,
        'requestedCheckIn': cin,
        'requestedCheckOut': cout,
        'reason': _reason.text.trim(),
        'status': 'Menunggu',
        'createdAt': now,
      };
      final existing = await Repo.I.cachedCollection('attendanceCorrections');
      final next = [doc, ...existing.where((e) => e['id'] != id)];
      await Repo.I.cacheCollection('attendanceCorrections', next);
      await SyncQueue.enqueue('doc', {'collection': 'attendanceCorrections', 'id': id, 'doc': doc});
      if (!mounted) return;
      setState(() {
        _mine = _filterMine(next);
        _checkIn.clear();
        _checkOut.clear();
        _reason.clear();
        _busy = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Koreksi absensi dikirim${SyncQueue.pendingCount > 0 ? ' · ${SyncQueue.pendingCount} tertunda' : ''}')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
      });
    }
  }

  Color _statusColor(String s) {
    if (s == 'Disetujui') return NK.success;
    if (s == 'Ditolak') return NK.danger;
    return NK.warning;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Koreksi Absensi')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Ajukan Koreksi', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  Text('Ajukan bila absensi tidak tercatat / salah jam.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  const SizedBox(height: 12),
                  if (_error != null)
                    Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: NK.dangerBg, borderRadius: BorderRadius.circular(10)),
                      child: Text(_error!, style: TextStyle(fontSize: 12, color: NK.danger)),
                    ),
                  TextField(
                    controller: _date,
                    readOnly: true,
                    onTap: _pickDate,
                    decoration: const InputDecoration(
                      labelText: 'Tanggal',
                      prefixIcon: Icon(Icons.calendar_today_outlined),
                    ),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: _status,
                    decoration: const InputDecoration(labelText: 'Status Yang Diajukan'),
                    items: [for (final s in _statuses) DropdownMenuItem(value: s, child: Text(s))],
                    onChanged: (v) => setState(() => _status = v ?? 'Hadir'),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _checkIn,
                          keyboardType: TextInputType.datetime,
                          decoration: const InputDecoration(labelText: 'Jam Masuk', hintText: 'HH:mm'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _checkOut,
                          keyboardType: TextInputType.datetime,
                          decoration: const InputDecoration(labelText: 'Jam Keluar', hintText: 'HH:mm'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _reason,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Alasan', alignLabelWithHint: true),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _busy ? null : _submit,
                      icon: _busy
                          ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Icon(Icons.send_outlined),
                      label: Text(_busy ? 'Mengirim...' : 'Kirim Pengajuan'),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Text('Pengajuan Saya', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          if (_mine.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Text('Belum ada pengajuan koreksi.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
            )
          else
            for (final c in _mine)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${c['date'] ?? '-'} · ${c['requestedStatus'] ?? '-'}',
                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                              ),
                            ),
                            StatusBadge(
                              label: (c['status'] ?? 'Menunggu').toString(),
                              fg: _statusColor((c['status'] ?? '').toString()),
                              bg: (c['status'] ?? '') == 'Disetujui'
                                  ? NK.successBg
                                  : (c['status'] ?? '') == 'Ditolak'
                                      ? NK.dangerBg
                                      : NK.warningBg,
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          [
                            if ((c['requestedCheckIn'] ?? '').toString().isNotEmpty) 'Masuk ${c['requestedCheckIn']}',
                            if ((c['requestedCheckOut'] ?? '').toString().isNotEmpty) 'Keluar ${c['requestedCheckOut']}',
                          ].join(' · '),
                          style: mono(11, w: FontWeight.w500, c: NK.textSecondary),
                        ),
                        if ((c['reason'] ?? '').toString().isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text((c['reason'] ?? '').toString(), style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
        ],
      ),
    );
  }
}
