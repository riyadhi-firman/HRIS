import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/modules.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'module_screen.dart';
import 'tasks_screen.dart';

class HomeScreen extends StatelessWidget {
  final VoidCallback onOpenAttendance;
  final VoidCallback onOpenTasks;
  final VoidCallback onOpenTickets;
  final VoidCallback onOpenMore;

  const HomeScreen({
    super.key,
    required this.onOpenAttendance,
    required this.onOpenTasks,
    required this.onOpenTickets,
    required this.onOpenMore,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final r = Repo.I;
        final activeTasks = r.tasks.where((t) => t['status'] == 'Berjalan').length;
        final openTickets = r.tickets.where((t) => t['status'] != 'Selesai').length;
        final p1 = r.tickets
            .where((t) => t['status'] != 'Selesai' && (t['severity'] ?? '').toString().split(' ').first == 'P1')
            .length;
        final lowStock = r.inventory.where((it) {
          final stock = (it['stock'] as num?)?.toDouble() ?? 0;
          final minStock = (it['minStock'] as num?)?.toDouble() ?? 0;
          return minStock > 0 && stock <= minStock;
        }).length;

        final today = DateTime.now().toIso8601String().substring(0, 10);
        final todayCheckIns = r.attendance
            .where((a) => (a['date'] ?? '').toString().startsWith(today) && (a['kind'] ?? 'in') == 'in')
            .length;
        final attValue = todayCheckIns > 0 ? '$todayCheckIns' : '—';
        final attFraction = todayCheckIns > 0 ? 1.0 : 0.0;

        return Scaffold(
          backgroundColor: NK.surface,
          body: RefreshIndicator(
            onRefresh: () => r.refresh(),
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                _header(context, openTickets, p1, r.announcements),
                if (SyncQueue.pendingCount > 0) _offlineBanner(),
                if (r.error != null) _errorBanner(r.error!),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _kpiGrid(context, attValue, attFraction, activeTasks, openTickets, lowStock),
                      const SizedBox(height: 18),
                      _quickActions(context),
                      const SizedBox(height: 18),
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
          child: Row(
            children: [
              Icon(Icons.cloud_upload_outlined, size: 15, color: NK.warning),
              const SizedBox(width: 8),
              Text(
                '$n data tertunda · menunggu sinkronisasi',
                style: TextStyle(fontSize: 12, color: NK.warning, fontWeight: FontWeight.w600),
              ),
            ],
          ),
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

  Widget _header(BuildContext context, int openTickets, int p1, List<String> announcements) {
    final name = (Api.displayName ?? 'Pengguna').trim();
    final role = Api.rolesLabel.trim();
    return Container(
      padding: EdgeInsets.only(
        top: MediaQuery.of(context).padding.top + 16,
        bottom: 24,
        left: 20,
        right: 12,
      ),
      decoration: BoxDecoration(
        color: NK.headerBg,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                RichText(
                  text: TextSpan(
                    style: const TextStyle(color: Colors.white, fontSize: 20, height: 1.25),
                    children: [
                      const TextSpan(text: 'Halo, ', style: TextStyle(fontWeight: FontWeight.w400)),
                      TextSpan(text: name, style: const TextStyle(fontWeight: FontWeight.w700)),
                    ],
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    role,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
          Stack(
            children: [
              IconButton(
                icon: const Icon(Icons.notifications_outlined, color: Colors.white, size: 24),
                onPressed: () => _showNotifications(context, openTickets, p1, announcements),
              ),
              if (openTickets > 0 || announcements.isNotEmpty)
                Positioned(
                  right: 10,
                  top: 10,
                  child: PulseDot(color: p1 > 0 ? const Color(0xFFFB7185) : const Color(0xFFFBBF24), size: 8),
                ),
            ],
          ),
        ],
      ),
    );
  }

  void _showNotifications(BuildContext context, int openTickets, int p1, List<String> announcements) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: NK.surfaceContainer,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 36,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(color: NK.outline, borderRadius: BorderRadius.circular(2)),
                ),
              ),
              const Text('Notifikasi & Pengumuman', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              if (openTickets > 0)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: CircleAvatar(
                    backgroundColor: p1 > 0 ? NK.dangerBg : NK.warningBg,
                    child: Icon(Icons.confirmation_number_outlined, color: p1 > 0 ? NK.danger : NK.warning, size: 20),
                  ),
                  title: Text('$openTickets Tiket SLA Aktif', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                  subtitle: Text(p1 > 0 ? '$p1 tiket prioritas P1 - Kritis perlu segera direspon.' : 'Ketuk untuk memantau SLA.'),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    onOpenTickets();
                  },
                ),
              if (announcements.isNotEmpty)
                for (final msg in announcements.take(3))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: NK.infoBg,
                      child: Icon(Icons.campaign_outlined, color: NK.info, size: 20),
                    ),
                    title: Text(msg, style: const TextStyle(fontSize: 13)),
                  ),
              if (openTickets == 0 && announcements.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  child: Center(
                    child: Text('Tidak ada notifikasi baru.', style: TextStyle(fontSize: 13, color: NK.textSecondary)),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _kpiGrid(
    BuildContext context,
    String attValue,
    double attFraction,
    int activeTasks,
    int openTickets,
    int lowStock,
  ) {
    final allowed = Repo.I.rbacPages;
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: _kpiCard(
                title: 'Kehadiran Hari Ini',
                value: attValue,
                barColor: NK.success,
                progress: attFraction == 0 ? 0.12 : attFraction,
                onTap: onOpenAttendance,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _kpiCard(
                title: 'Tugas Berjalan',
                value: '$activeTasks',
                barColor: NK.info,
                progress: 1.0,
                onTap: onOpenTasks,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _kpiCard(
                title: 'Tiket SLA Aktif',
                value: '$openTickets',
                barColor: NK.warning,
                progress: 1.0,
                showPulseDot: openTickets > 0,
                trailingIcon: Icons.monitor_heart_outlined,
                trailingColor: NK.warning,
                trailingBg: NK.warningBg,
                onTap: onOpenTickets,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _kpiCard(
                title: 'Stok Menipis',
                value: '$lowStock',
                barColor: NK.danger,
                progress: 1.0,
                onTap: () {
                  if (menuAllowed('Inventory & Aset', allowed) && moduleDefs.containsKey('Inventory & Aset')) {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(builder: (_) => ModuleScreen(def: moduleDefs['Inventory & Aset']!)),
                    );
                  } else {
                    onOpenMore();
                  }
                },
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _kpiCard({
    required String title,
    required String value,
    required Color barColor,
    required double progress,
    bool showPulseDot = false,
    IconData? trailingIcon,
    Color? trailingColor,
    Color? trailingBg,
    VoidCallback? onTap,
  }) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: NK.textSecondary),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (showPulseDot) ...[
                        const SizedBox(width: 6),
                        PulseDot(color: NK.warning, size: 8),
                      ],
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(
                        child: Text(
                          value,
                          style: mono(26, w: FontWeight.w700, c: NK.textPrimary),
                        ),
                      ),
                      if (trailingIcon != null)
                        Container(
                          width: 34,
                          height: 34,
                          decoration: BoxDecoration(color: trailingBg, shape: BoxShape.circle),
                          child: Icon(trailingIcon, color: trailingColor, size: 18),
                        ),
                    ],
                  ),
                ],
              ),
            ),
            SizedBox(
              height: 5,
              width: double.infinity,
              child: ColoredBox(
                color: barColor.withValues(alpha: 0.16),
                child: FractionallySizedBox(
                  alignment: Alignment.centerLeft,
                  widthFactor: progress.clamp(0.0, 1.0),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: barColor,
                      borderRadius: const BorderRadius.only(topRight: Radius.circular(3)),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _quickActions(BuildContext context) {
    final allowed = Repo.I.rbacPages;
    final items = <(IconData, String, VoidCallback)>[
      (Icons.location_on_outlined, 'Absen GPS', onOpenAttendance),
      (
        Icons.qr_code_scanner_rounded,
        'Scan QR',
        () async {
          final code = await Navigator.of(context).push<String>(
            MaterialPageRoute<String>(builder: (_) => const ScanQrPage()),
          );
          if (code != null && code.isNotEmpty && context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('SN $code dipindai · buka menu Tugas untuk menautkan')),
            );
          }
        },
      ),
      (Icons.add_task_rounded, 'Buat Tugas', onOpenTasks),
      (
        Icons.work_outline_rounded,
        'Cuti',
        () {
          if (menuAllowed('Cuti', allowed) && moduleDefs.containsKey('Cuti')) {
            Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => ModuleScreen(def: moduleDefs['Cuti']!)),
            );
          } else {
            onOpenMore();
          }
        },
      ),
    ];

    return Row(
      children: [
        for (final it in items)
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: it.$3,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Column(
                  children: [
                    Container(
                      width: 56,
                      height: 56,
                      decoration: BoxDecoration(
                        color: NK.surfaceContainer,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: NK.outline),
                        boxShadow: NK.dark
                            ? null
                            : [
                                BoxShadow(
                                  color: const Color(0xFF0F172A).withValues(alpha: 0.04),
                                  blurRadius: 8,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                      ),
                      child: Icon(it.$1, color: NK.textPrimary, size: 24),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      it.$2,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: NK.textPrimary),
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _trendCard(Repo r) {
    final now = DateTime.now();
    final checkIns = List<int>.filled(7, 0);
    final checkOuts = List<int>.filled(7, 0);
    for (final a in r.attendance) {
      final d = DateTime.tryParse((a['date'] ?? '').toString());
      if (d == null) continue;
      final diff = DateTime(now.year, now.month, now.day).difference(DateTime(d.year, d.month, d.day)).inDays;
      if (diff >= 0 && diff < 7) {
        final idx = 6 - diff;
        if ((a['kind'] ?? 'in') == 'out') {
          checkOuts[idx] += 1;
        } else {
          checkIns[idx] += 1;
        }
      }
    }
    var maxVal = 1;
    for (var i = 0; i < 7; i++) {
      if (checkIns[i] > maxVal) maxVal = checkIns[i];
      if (checkOuts[i] > maxVal) maxVal = checkOuts[i];
    }
    final maxY = maxVal.toDouble() + 1;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('Tren Kehadiran Mingguan', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                ),
                _legendDot(NK.success, 'Masuk'),
                const SizedBox(width: 10),
                _legendDot(NK.navy, 'Pulang'),
              ],
            ),
            const SizedBox(height: 16),
            SizedBox(
              height: 140,
              child: BarChart(
                BarChartData(
                  maxY: maxY,
                  alignment: BarChartAlignment.spaceAround,
                  gridData: const FlGridData(show: false),
                  borderData: FlBorderData(show: false),
                  titlesData: FlTitlesData(
                    leftTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    bottomTitles: AxisTitles(
                      sideTitles: SideTitles(
                        showTitles: true,
                        reservedSize: 24,
                        getTitlesWidget: (v, m) {
                          final i = v.toInt();
                          if (i < 0 || i >= 7) return const SizedBox.shrink();
                          final d = now.subtract(Duration(days: 6 - i));
                          return Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(
                              IdFmt.dayShort(d),
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: NK.textSecondary),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                  barGroups: [
                    for (var i = 0; i < 7; i++)
                      BarChartGroupData(
                        x: i,
                        barsSpace: 4,
                        barRods: [
                          BarChartRodData(
                            toY: checkIns[i].toDouble(),
                            color: NK.success,
                            width: 11,
                            borderRadius: BorderRadius.circular(4),
                            backDrawRodData: BackgroundBarChartRodData(
                              show: true,
                              toY: maxY,
                              color: NK.surfaceMuted,
                            ),
                          ),
                          BarChartRodData(
                            toY: checkOuts[i].toDouble(),
                            color: NK.navy,
                            width: 11,
                            borderRadius: BorderRadius.circular(4),
                            backDrawRodData: BackgroundBarChartRodData(
                              show: true,
                              toY: maxY,
                              color: NK.surfaceMuted,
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
    );
  }

  Widget _legendDot(Color color, String label) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(width: 8, height: 8, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2))),
          const SizedBox(width: 4),
          Text(label, style: TextStyle(fontSize: 11, color: NK.textSecondary)),
        ],
      );

  Widget _announcement(Repo r) {
    final list = r.announcements;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(color: NK.infoBg, borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.campaign_outlined, color: NK.info),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Pengumuman Internal', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 3),
                  Text(
                    list.isEmpty ? 'Belum ada pengumuman terbaru untuk tim Anda.' : list.first,
                    style: TextStyle(fontSize: 12, color: NK.textSecondary, height: 1.35),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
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
