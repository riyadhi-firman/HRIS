import 'package:flutter/material.dart';
import '../core/data.dart';
import '../core/theme.dart';

class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});

  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen> {
  bool _pmMode = false;

  @override
  Widget build(BuildContext context) {
    final p1 = DemoData.tickets.where((t) => t.severity == 'P1').length;
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Tiket')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(child: _kpi('Kepatuhan', '94%', NK.success)),
              const SizedBox(width: 10),
              Expanded(child: _kpi('Terbuka', '${DemoData.tickets.length}', NK.info)),
              const SizedBox(width: 10),
              Expanded(child: _kpi('Kritis P1', '$p1', NK.danger)),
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
          else
            for (final t in DemoData.tickets) _ticketCard(t),
        ],
      ),
    );
  }

  Widget _kpi(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        child: Column(
          children: [
            Text(value, style: mono(20, w: FontWeight.w700, c: color)),
            const SizedBox(height: 2),
            Text(label, style: const TextStyle(fontSize: 11, color: NK.textSecondary)),
          ],
        ),
      ),
    );
  }

  Widget _ticketCard(TicketItem t) {
    final (fg, bg) = switch (t.severity) {
      'P1' => (NK.danger, NK.dangerBg),
      'P2' => (NK.warning, NK.warningBg),
      _ => (NK.success, NK.successBg),
    };
    final h = t.remaining.inHours;
    final m = t.remaining.inMinutes % 60;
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
                          StatusBadge(label: '${t.severity} - ${t.severity == 'P1' ? 'Kritis' : t.severity == 'P2' ? 'Tinggi' : 'Normal'}', fg: fg, bg: bg, pulse: t.severity == 'P1'),
                          const SizedBox(width: 8),
                          Text(t.code, style: mono(11, w: FontWeight.w500, c: NK.textSecondary)),
                          const Spacer(),
                          Text('Sisa ${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}', style: mono(12, w: FontWeight.w700, c: fg)),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(t.title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text('Divisi ${t.division}', style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () {},
                              style: OutlinedButton.styleFrom(minimumSize: const Size(48, 44)),
                              child: const Text('Respon'),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: FilledButton(onPressed: () {}, child: const Text('Detail')),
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

  Widget _pmCard() {
    const items = [
      ('PM POP Barat', 'Jadwal 05 Jan 2027', 'Baik'),
      ('PM ODP Cluster Anggrek', 'Jadwal 07 Jan 2027', 'Perlu Perhatian'),
      ('BAST Pelanggan PT Sinar Netindo', 'Menunggu TTD', 'Pending'),
    ];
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
                          Text(it.$1, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                          const SizedBox(height: 2),
                          Text(it.$2, style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
                        ],
                      ),
                    ),
                    StatusBadge(
                      label: it.$3,
                      fg: it.$3 == 'Baik' ? NK.teal : it.$3 == 'Pending' ? NK.info : NK.warning,
                      bg: it.$3 == 'Baik' ? NK.tealBg : it.$3 == 'Pending' ? NK.infoBg : NK.warningBg,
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
