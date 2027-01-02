import 'dart:async';
import 'package:flutter/material.dart';
import '../core/background.dart';
import '../core/repo.dart';
import '../core/theme.dart';

class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});

  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen> {
  bool _pmMode = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    // Polling 30 dtk sebagai pengganti FCM: refresh tiket lalu notifikasi lokal P1/P2 baru.
    _poll = Timer.periodic(const Duration(seconds: 30), (_) async {
      if (!mounted) return;
      try {
        final fresh = await Repo.I.refreshQuiet();
        await Notifier.checkHighPriorityTickets(fresh);
      } catch (_) {}
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final tickets = Repo.I.tickets;
        final open = tickets.where((t) => (t['status'] ?? '') != 'Selesai').length;
        final p1 = tickets.where((t) => _sevCode(t) == 'P1').length;
        final done = tickets.where((t) => t['status'] == 'Selesai').length;
        final compliance = tickets.isEmpty ? '—' : '${((done / tickets.length) * 100).round()}%';
        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(title: const Text('Tiket')),
          body: RefreshIndicator(
            onRefresh: () => Repo.I.refresh(),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Row(
                  children: [
                    Expanded(child: _kpi('Kepatuhan', compliance, NK.success)),
                    const SizedBox(width: 10),
                    Expanded(child: _kpi('Terbuka', '$open', NK.info)),
                    const SizedBox(width: 10),
                    Expanded(child: _kpi('Kritis P1', '$p1', p1 > 0 ? NK.danger : NK.success)),
                  ],
                ),
                const SizedBox(height: 14),
                SegmentedButton<bool>(
                  segments: const [
                    ButtonSegment(value: false, label: Text('Tiket SLA')),
                    ButtonSegment(value: true, label: Text('PM & BAST')),
                  ],
                  selected: {_pmMode},
                  onSelectionChanged: (s) => setState(() => _pmMode = s.first),
                ),
                const SizedBox(height: 14),
                if (_pmMode)
                  _pmCard()
                else if (tickets.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 24),
                    child: Center(child: Text('Belum ada tiket.', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                  )
                else
                  for (final t in tickets) _ticketCard(t),
              ],
            ),
          ),
        );
      },
    );
  }

  /// Web menyimpan severity sebagai 'P1 - Kritis'; Android memakai kode 'P1'.
  static String _sevCode(Map<String, dynamic> t) {
    final raw = (t['severity'] ?? 'P3').toString().trim();
    if (raw.isEmpty) return 'P3';
    return raw.split(' ').first;
  }

  Widget _kpi(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        child: Column(
          children: [
            Text(value, style: mono(20, w: FontWeight.w700, c: color)),
            const SizedBox(height: 2),
            Text(label, style: TextStyle(fontSize: 11, color: NK.textSecondary)),
          ],
        ),
      ),
    );
  }

  Widget _ticketCard(Map<String, dynamic> t) {
    final sev = _sevCode(t);
    final (fg, bg) = switch (sev) {
      'P1' => (NK.danger, NK.dangerBg),
      'P2' => (NK.warning, NK.warningBg),
      _ => (NK.success, NK.successBg),
    };
    final sla = (t['slaTargetMinutes'] as num?)?.toInt() ?? 60;
    final reported = DateTime.tryParse((t['reportedAt'] ?? '').toString());
    final status = (t['status'] ?? 'Terbuka').toString();
    Duration remaining;
    if (reported != null) {
      remaining = reported.add(Duration(minutes: sla)).difference(DateTime.now());
    } else {
      remaining = Duration(minutes: sla);
    }
    final overdue = remaining.isNegative;
    final h = remaining.abs().inHours;
    final m = remaining.abs().inMinutes % 60;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: IntrinsicHeight(
          child: Row(
            children: [
              Container(width: 4, color: fg),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          StatusBadge(
                            label: '$sev - ${sev == 'P1' ? 'Kritis' : sev == 'P2' ? 'Tinggi' : 'Normal'}',
                            fg: fg,
                            bg: bg,
                            pulse: sev == 'P1',
                          ),
                          const SizedBox(width: 8),
                          Text((t['ticketNumber'] ?? t['id'] ?? '-').toString(),
                              style: mono(11, w: FontWeight.w500, c: NK.textSecondary)),
                          const Spacer(),
                          Text(
                            overdue ? 'LEWAT ${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}' : 'Sisa ${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}',
                            style: mono(12, w: FontWeight.w700, c: overdue ? NK.danger : fg),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text('Status $status · Divisi ${t['divisionId'] ?? '-'}', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: status == 'Terbuka' || status == 'Menunggu' ? () => _updateStatus(t, 'Ditangani') : null,
                              style: OutlinedButton.styleFrom(minimumSize: const Size(48, 44)),
                              child: const Text('Respon'),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: FilledButton(
                              onPressed: status == 'Selesai' ? null : () => _updateStatus(t, 'Selesai'),
                              child: const Text('Selesai'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _updateStatus(Map<String, dynamic> t, String status) async {
    final updated = Map<String, dynamic>.from(t)
      ..['status'] = status
      ..[status == 'Selesai' ? 'resolvedAt' : 'respondedAt'] = DateTime.now().toIso8601String();
    await Repo.I.saveTicket(updated);
  }

  Widget _pmCard() {
    final items = Repo.I.pmRecords;
    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text('Belum ada data PM & BAST.', style: TextStyle(fontSize: 13, color: NK.textSecondary)),
        ),
      );
    }
    return Column(
      children: [
        for (final it in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (it['templateName'] ?? it['docNumber'] ?? 'PM').toString(),
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            [
                              if ((it['customerName'] ?? '').toString().isNotEmpty) it['customerName'].toString(),
                              if ((it['date'] ?? '').toString().isNotEmpty) it['date'].toString(),
                              if ((it['location'] ?? '').toString().isNotEmpty) it['location'].toString(),
                            ].join(' · '),
                            style: TextStyle(fontSize: 12, color: NK.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    StatusBadge(
                      label: (it['status'] ?? 'Draft').toString(),
                      fg: (it['status'] ?? '') == 'Selesai' ? NK.teal : NK.info,
                      bg: (it['status'] ?? '') == 'Selesai' ? NK.tealBg : NK.infoBg,
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
