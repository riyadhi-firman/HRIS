import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

class HomeScreen extends StatelessWidget {
  final VoidCallback onOpenAttendance;
  final VoidCallback onOpenTasks;
  const HomeScreen({super.key, required this.onOpenAttendance, required this.onOpenTasks});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final r = Repo.I;
        final activeTasks = r.tasks.where((t) => t['status'] == 'Berjalan').length;
        final openTickets = r.tickets.where((t) => t['status'] != 'Selesai').length;
        final p1 = r.tickets.where((t) => (t['severity'] ?? '').toString().split(' ').first == 'P1').length;
        final lowStock = r.inventory.where((it) {
          final stock = (it['stock'] as num?)?.toDouble() ?? 0;
          final minStock = (it['minStock'] as num?)?.toDouble() ?? 0;
          return minStock > 0 && stock <= minStock;
        }).length;
        return Scaffold(
          backgroundColor: NK.surface,
          body: RefreshIndicator(
            onRefresh: () => r.refresh(),
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                _header(context),
                if (SyncQueue.pendingCount > 0) _offlineBanner(),
                if (r.error != null) _errorBanner(r.error!),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _kpiGrid(activeTasks, openTickets, p1, lowStock),
                      const SizedBox(height: 16),
                      _quickActions(),
                      const SizedBox(height: 16),
                      _trendCard(r),
                      const SizedBox(height: 16),
                      _announcement(r),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _offlineBanner() {
    return StreamBuilder<int>(
      stream: SyncQueue.pendingStream,
      initialData: SyncQueue.pendingCount,
      builder: (_, snap) {
        final n = snap.data ?? 0;
        if (n == 0) return const SizedBox.shrink();
        return Container(
          width: double.infinity,
          color: NK.warningBg,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Text('$n data tertunda · menunggu sinkron', style: TextStyle(fontSize: 12, color: NK.warning, fontWeight: FontWeight.w600)),
        );
      },
    );
  }

  Widget _errorBanner(String msg) {
    return Container(
      width: double.infinity,
      color: NK.dangerBg,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Text('Gagal memuat: $msg', style: TextStyle(fontSize: 12, color: NK.danger)),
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
      decoration: BoxDecoration(
        color: NK.navy,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Halo, ${Api.displayName ?? 'Pengguna'}',
                    style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(8)),
                  child: Text(Api.role ?? 'Karyawan',
                      style: TextStyle(color: NK.navy, fontSize: 11, fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
          IconButton(icon: const Icon(Icons.notifications_outlined, color: Colors.white), onPressed: () {}),
        ],
      ),
    );
  }

  Widget _kpiGrid(int activeTasks, int openTickets, int p1, int lowStock) {
    final att = Repo.I.attendance;
    final today = DateTime.now().toIso8601String().substring(0, 10);
    final todayEvents = att.where((a) => (a['date'] ?? '').toString().startsWith(today)).length;
    final kpi = {
      'Absensi Hari Ini': todayEvents > 0 ? '$todayEvents' : '—',
      'Tugas Berjalan': '$activeTasks',
      'Tiket SLA Aktif': '$openTickets',
      'Stok Menipis': '$lowStock',
    };
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 12,
      crossAxisSpacing: 12,
      childAspectRatio: 1.7,
      children: [
        for (final e in kpi.entries)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(e.key, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  Text(e.value, style: mono(22, w: FontWeight.w700, c: e.key == 'Stok Menipis' && lowStock > 0 ? NK.danger : NK.navy)),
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

  Widget _trendCard(Repo r) {
    // Tren kehadiran 6 hari dari data absensi server (fallback 0 kalau kosong)
    final now = DateTime.now();
    final counts = List<int>.filled(6, 0);
    for (final a in r.attendance) {
      final d = DateTime.tryParse((a['date'] ?? '').toString());
      if (d == null) continue;
      final diff = now.difference(d).inDays;
      if (diff >= 0 && diff < 6) counts[5 - diff] += 1;
    }
    final maxY = counts.fold<int>(1, (a, b) => b > a ? b : a).toDouble() + 1;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Tren Absensi 6 Hari', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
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
                          final i = v.toInt();
                          final d = now.subtract(Duration(days: 5 - i));
                          return Text('${d.day}', style: TextStyle(fontSize: 10, color: NK.textSecondary));
                        },
                      ),
                    ),
                  ),
                  borderData: FlBorderData(show: false),
                  lineBarsData: [
                    LineChartBarData(
                      spots: [for (var i = 0; i < 6; i++) FlSpot(i.toDouble(), counts[i].toDouble())],
                      color: NK.navy,
                      barWidth: 3,
                      isCurved: true,
                      dotData: const FlDotData(show: true),
                      belowBarData: BarAreaData(show: true, color: NK.navyContainer.withValues(alpha: 0.6)),
                    ),
                  ],
                  minY: 0,
                  maxY: maxY,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _announcement(Repo r) {
    final list = r.announcements;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(color: NK.infoBg, borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.campaign_outlined, color: NK.info),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Pengumuman Internal', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 2),
                  Text(
                    list.isEmpty ? 'Belum ada pengumuman.' : list.first,
                    style: TextStyle(fontSize: 12, color: NK.textSecondary),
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
