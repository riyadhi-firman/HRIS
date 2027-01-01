import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/data.dart';
import '../core/modules.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'module_screen.dart';
import 'settings_pages.dart';

class MoreScreen extends StatelessWidget {
  final VoidCallback onLogout;
  final VoidCallback onToggleTheme;
  const MoreScreen({super.key, required this.onLogout, required this.onToggleTheme});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Lainnya')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _cardMenu('Pusat Persetujuan', 'Persetujuan berjenjang', NK.warning, NK.warningBg, Icons.fact_check_outlined, context),
          const SizedBox(height: 10),
          _cardMenu('Laporan & Analitik', 'Tren Absensi, Disiplin & SLA per Divisi', NK.info, NK.infoBg, Icons.bar_chart, context),
          const SizedBox(height: 16),
          const Text('Menu Aplikasi', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.55,
            ),
            itemCount: DemoData.quickMenus.length,
            itemBuilder: (_, i) {
              final it = DemoData.quickMenus[i];
              return Card(
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: () {
                    if (it.$1 == 'Laporan & Analitik') {
                      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReportsPage()));
                      return;
                    }
                    final def = moduleDefs[it.$1];
                    if (def != null) {
                      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ModuleScreen(def: def)));
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('${it.$1} — modul tidak ditemukan')),
                      );
                    }
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(8)),
                          child: const Icon(Icons.grid_view_rounded, size: 16, color: NK.navy),
                        ),
                        Text(it.$1, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700), maxLines: 2, overflow: TextOverflow.ellipsis),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 16),
          const Text('Pengaturan', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.sync),
                  title: const Text('Sinkronisasi Offline'),
                  subtitle: Text(SyncQueue.pendingCount == 0
                      ? 'Semua data tersinkron'
                      : '${SyncQueue.pendingCount} item tertunda · ${SyncQueue.online ? 'online' : 'offline'}'),
                  trailing: IconButton(
                    icon: const Icon(Icons.refresh),
                    onPressed: () => SyncQueue.flush(),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.system_update_outlined),
                  title: const Text('Versi Aplikasi'),
                  subtitle: Text('Server: ${Repo.I.appVersion['versionName'] ?? '1.0.0'} · APK: 1.0.0'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.info_outline),
                  title: const Text('Panduan Aplikasi'),
                  subtitle: const Text('Mulai cepat, panduan modul, FAQ'),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const GuidePage())),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.location_on_outlined),
                  title: const Text('Pengaturan Geofence'),
                  subtitle: const Text('Koordinat & radius kantor'),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const GeofenceSettingsPage())),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.lock_outline),
                  title: const Text('Ganti Password'),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ChangePasswordPage())),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.dark_mode_outlined),
                  title: const Text('Mode Gelap'),
                  onTap: onToggleTheme,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.logout),
                  title: const Text('Keluar'),
                  onTap: onLogout,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _cardMenu(String title, String sub, Color fg, Color bg, IconData icon, BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () {
          if (title == 'Laporan & Analitik') {
            Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReportsPage()));
            return;
          }
          final def = moduleDefs[title];
          if (def != null) {
            Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ModuleScreen(def: def)));
          }
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
                child: Icon(icon, color: fg),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                    Text(sub, style: const TextStyle(fontSize: 12, color: NK.textSecondary)),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, color: NK.textSecondary),
            ],
          ),
        ),
      ),
    );
  }
}

class ReportsPage extends StatelessWidget {
  const ReportsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Laporan & Analitik')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SizedBox(height: 4),
          Row(
            children: [
              Expanded(child: _kpi('Kehadiran', '96%', NK.success)),
              const SizedBox(width: 10),
              Expanded(child: _kpi('Kepatuhan SLA', '94%', NK.info)),
            ],
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Expanded(child: Text('Tren Absensi & Disiplin', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700))),
                      const StatusBadge(label: 'Terdisiplin: NOC (96)', fg: NK.success, bg: NK.successBg),
                    ],
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    height: 150,
                    child: LineChart(
                      LineChartData(
                        gridData: const FlGridData(show: true, drawVerticalLine: false, horizontalInterval: 20),
                        titlesData: FlTitlesData(
                          leftTitles: const AxisTitles(
                            sideTitles: SideTitles(showTitles: true, reservedSize: 30, interval: 20),
                          ),
                          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              interval: 1,
                              getTitlesWidget: (v, m) {
                                const months = ['Okt', 'Nov', 'Des', 'Jan'];
                                final i = v.toInt();
                                return Text(i >= 0 && i < months.length ? months[i] : '',
                                    style: const TextStyle(fontSize: 10, color: NK.textSecondary));
                              },
                            ),
                          ),
                        ),
                        borderData: FlBorderData(show: false),
                        minY: 60,
                        maxY: 100,
                        lineBarsData: [
                          LineChartBarData(
                            spots: const [FlSpot(0, 88), FlSpot(1, 91), FlSpot(2, 94), FlSpot(3, 96)],
                            color: NK.navy,
                            barWidth: 3,
                            isCurved: true,
                            dotData: const FlDotData(show: true),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Performa per Divisi', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 14),
                  SizedBox(
                    height: 150,
                    child: BarChart(
                      BarChartData(
                        gridData: const FlGridData(show: false),
                        titlesData: FlTitlesData(
                          leftTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              getTitlesWidget: (v, m) {
                                const d = ['NOC', 'TECH', 'OPS', 'SALES'];
                                final i = v.toInt();
                                return Text(i >= 0 && i < d.length ? d[i] : '',
                                    style: const TextStyle(fontSize: 10, color: NK.textSecondary));
                              },
                            ),
                          ),
                        ),
                        borderData: FlBorderData(show: false),
                        maxY: 100,
                        barGroups: [
                          for (var i = 0; i < 4; i++)
                            BarChartGroupData(x: i, barRods: [
                              BarChartRodData(
                                toY: [96.0, 89.0, 84.0, 78.0][i],
                                color: NK.navy,
                                width: 22,
                                borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                              ),
                            ]),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () {},
                  icon: const Icon(Icons.picture_as_pdf_outlined),
                  label: const Text('Export PDF'),
                  style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () {},
                  icon: const Icon(Icons.table_chart_outlined),
                  label: const Text('Export Excel'),
                  style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _kpi(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 11, color: NK.textSecondary)),
            Text(value, style: mono(20, w: FontWeight.w700, c: color)),
          ],
        ),
      ),
    );
  }
}
