import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/data.dart';
import '../core/theme.dart';

class HomeScreen extends StatelessWidget {
  final VoidCallback onOpenAttendance;
  final VoidCallback onOpenTasks;
  const HomeScreen({super.key, required this.onOpenAttendance, required this.onOpenTasks});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      body: RefreshIndicator(
        onRefresh: () async => Future<void>.delayed(const Duration(milliseconds: 600)),
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            _header(context),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _kpiGrid(),
                  const SizedBox(height: 16),
                  _quickActions(),
                  const SizedBox(height: 16),
                  _trendCard(),
                  const SizedBox(height: 16),
                  _announcement(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _header(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(
        top: MediaQuery.of(context).padding.top + 16,
        bottom: 24,
        left: 16,
        right: 16,
      ),
      decoration: const BoxDecoration(
        color: NK.navy,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Selamat pagi, ${DemoData.userName}',
                        style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(8)),
                          child: Text(DemoData.role,
                              style: const TextStyle(color: NK.navy, fontSize: 11, fontWeight: FontWeight.w700)),
                        ),
                        const SizedBox(width: 8),
                        const Text(DemoData.division,
                            style: TextStyle(color: Colors.white70, fontSize: 12)),
                      ],
                    ),
                  ],
                ),
              ),
              Stack(
                children: [
                  IconButton(
                    icon: const Icon(Icons.notifications_outlined, color: Colors.white),
                    onPressed: () {},
                  ),
                  Positioned(
                    right: 10,
                    top: 10,
                    child: Container(
                      width: 9,
                      height: 9,
                      decoration: const BoxDecoration(color: Colors.orange, shape: BoxShape.circle),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _kpiGrid() {
    final entries = DemoData.kpi.entries.toList();
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 12,
      crossAxisSpacing: 12,
      childAspectRatio: 1.7,
      children: [
        for (final e in entries)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(e.key, style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
                  Text(e.value, style: mono(22, w: FontWeight.w700, c: NK.navy)),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _quickActions() {
    final items = <(IconData, String, VoidCallback?)>[
      (Icons.my_location, 'Absen GPS', onOpenAttendance),
      (Icons.qr_code_scanner, 'Scan QR', onOpenTasks),
      (Icons.add_task, 'Buat Tugas', onOpenTasks),
      (Icons.beach_access, 'Cuti', null),
    ];
    return Row(
      children: [
        for (final it in items)
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: it.$3,
              child: Column(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(14)),
                    child: Icon(it.$1, color: NK.navy),
                  ),
                  const SizedBox(height: 6),
                  Text(it.$2, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600), textAlign: TextAlign.center),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _trendCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Tren Kehadiran Mingguan', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            SizedBox(
              height: 120,
              child: LineChart(
                LineChartData(
                  gridData: const FlGridData(show: false),
                  titlesData: FlTitlesData(
                    leftTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    bottomTitles: AxisTitles(
                      sideTitles: SideTitles(
                        showTitles: true,
                        interval: 1,
                        getTitlesWidget: (v, m) {
                          const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
                          final i = v.toInt();
                          return Text(i >= 0 && i < days.length ? days[i] : '',
                              style: const TextStyle(fontSize: 10, color: NK.textSecondary));
                        },
                      ),
                    ),
                  ),
                  borderData: FlBorderData(show: false),
                  lineBarsData: [
                    LineChartBarData(
                      spots: const [
                        FlSpot(0, 92), FlSpot(1, 88), FlSpot(2, 96), FlSpot(3, 91), FlSpot(4, 97), FlSpot(5, 94),
                      ],
                      color: NK.navy,
                      barWidth: 3,
                      isCurved: true,
                      dotData: const FlDotData(show: true),
                      belowBarData: BarAreaData(show: true, color: NK.navyContainer.withValues(alpha: 0.6)),
                    ),
                  ],
                  minY: 80,
                  maxY: 100,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _announcement() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(color: NK.infoBg, borderRadius: BorderRadius.circular(12)),
              child: const Icon(Icons.campaign_outlined, color: NK.info),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Pengumuman Internal', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  SizedBox(height: 2),
                  Text('Gangguan backbone segmen Barat dijadwalkan maintenance 19:00 WIB.',
                      style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
