import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/api.dart';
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
  final VoidCallback onOpenProfile;
  const MoreScreen({super.key, required this.onLogout, required this.onToggleTheme, required this.onOpenProfile});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final allowed = Repo.I.rbacPages;
        final menus = AppMenus.quickMenus.where((m) => menuAllowed(m.$1, allowed)).toList();
        return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Lainnya')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (menuAllowed('Pusat Persetujuan', allowed)) ...[
            _cardMenu('Pusat Persetujuan', 'Persetujuan berjenjang', NK.warning, NK.warningBg, Icons.fact_check_outlined, context),
            const SizedBox(height: 10),
          ],
          if (menuAllowed('Laporan & Analitik', allowed)) ...[
            _cardMenu('Laporan & Analitik', 'Tren Absensi, Disiplin & SLA per Divisi', NK.info, NK.infoBg, Icons.bar_chart, context),
            const SizedBox(height: 16),
          ],
          const Text('Menu Aplikasi', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          if (menus.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: Text('Tidak ada menu untuk peran ${Api.role ?? '-'}.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
              ),
            ),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.55,
            ),
            itemCount: menus.length,
            itemBuilder: (_, i) {
              final it = menus[i];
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
                          child: Icon(Icons.grid_view_rounded, size: 16, color: NK.navy),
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
                  leading: const Icon(Icons.badge_outlined),
                  title: const Text('Lengkapi Data Profil'),
                  subtitle: const Text('Foto, KTP, kontak darurat, rekening'),
                  onTap: onOpenProfile,
                ),
                const Divider(height: 1),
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
      },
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
                    Text(sub, style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  ],
                ),
              ),
              Icon(Icons.chevron_right, color: NK.textSecondary),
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
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final r = Repo.I;
        final att = r.attendance;
        final tickets = r.tickets;
        final tasks = r.tasks;

        // Kehadiran: persentase hari dengan minimal 1 event check-in.
        final days = <String>{};
        for (final a in att) {
          final d = (a['date'] ?? '').toString();
          if (d.isNotEmpty) days.add(d);
        }
        final hadir = att.where((a) => (a['kind'] ?? 'in') == 'in').length;
        final attendancePct = days.isEmpty ? 0 : ((hadir / days.length) * 100).clamp(0, 100).round();

        // Kepatuhan SLA: tiket selesai / total tiket.
        final done = tickets.where((t) => (t['status'] ?? '') == 'Selesai').length;
        final slaPct = tickets.isEmpty ? 0 : ((done / tickets.length) * 100).round();

        // Tren 6 hari: jumlah check-in per hari.
        final now = DateTime.now();
        final counts = List<int>.filled(6, 0);
        for (final a in att) {
          if ((a['kind'] ?? 'in') != 'in') continue;
          final d = DateTime.tryParse((a['date'] ?? '').toString());
          if (d == null) continue;
          final diff = now.difference(d).inDays;
          if (diff >= 0 && diff < 6) counts[5 - diff] += 1;
        }
        final maxCount = counts.fold<int>(1, (a, b) => b > a ? b : a).toDouble() + 1;

        // Performa per divisi: jumlah tugas selesai per divisi (top 4).
        final byDiv = <String, int>{};
        for (final t in tasks) {
          final div = (t['divisionId'] ?? t['division'] ?? 'Lainnya').toString();
          final isDone = (t['status'] ?? '') == 'Selesai';
          byDiv[div] = (byDiv[div] ?? 0) + (isDone ? 1 : 0);
        }
        final divEntries = byDiv.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
        final topDiv = divEntries.take(4).toList();
        final maxDiv = topDiv.isEmpty ? 1 : topDiv.map((e) => e.value).fold<int>(1, (a, b) => b > a ? b : a);

        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(title: const Text('Laporan & Analitik')),
          body: RefreshIndicator(
            onRefresh: () => r.refresh(),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const SizedBox(height: 4),
                Row(
                  children: [
                    Expanded(child: _kpi('Kehadiran', '$attendancePct%', NK.success)),
                    const SizedBox(width: 10),
                    Expanded(child: _kpi('Kepatuhan SLA', '$slaPct%', NK.info)),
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
                            const Expanded(child: Text('Tren Absensi 6 Hari', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700))),
                            StatusBadge(
                              label: '${att.length} event',
                              fg: NK.info,
                              bg: NK.infoBg,
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        SizedBox(
                          height: 150,
                          child: LineChart(
                            LineChartData(
                              gridData: const FlGridData(show: true, drawVerticalLine: false),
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
                                      if (i < 0 || i > 5) return const SizedBox.shrink();
                                      final d = now.subtract(Duration(days: 5 - i));
                                      return Text('${d.day}', style: TextStyle(fontSize: 10, color: NK.textSecondary));
                                    },
                                  ),
                                ),
                              ),
                              borderData: FlBorderData(show: false),
                              minY: 0,
                              maxY: maxCount,
                              lineBarsData: [
                                LineChartBarData(
                                  spots: [for (var i = 0; i < 6; i++) FlSpot(i.toDouble(), counts[i].toDouble())],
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
                        const Text('Tugas Selesai per Divisi', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 14),
                        if (topDiv.isEmpty)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 24),
                            child: Center(child: Text('Belum ada data tugas.', style: TextStyle(fontSize: 12, color: NK.textSecondary))),
                          )
                        else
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
                                        final i = v.toInt();
                                        if (i < 0 || i >= topDiv.length) return const SizedBox.shrink();
                                        final label = topDiv[i].key;
                                        return Text(label.length > 6 ? label.substring(0, 6) : label,
                                            style: TextStyle(fontSize: 10, color: NK.textSecondary));
                                      },
                                    ),
                                  ),
                                ),
                                borderData: FlBorderData(show: false),
                                maxY: maxDiv.toDouble() + 1,
                                barGroups: [
                                  for (var i = 0; i < topDiv.length; i++)
                                    BarChartGroupData(x: i, barRods: [
                                      BarChartRodData(
                                        toY: topDiv[i].value.toDouble(),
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
                        onPressed: () => _exportReport(context, 'pdf'),
                        icon: const Icon(Icons.picture_as_pdf_outlined),
                        label: const Text('Export PDF'),
                        style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _exportReport(context, 'csv'),
                        icon: const Icon(Icons.table_chart_outlined),
                        label: const Text('Export Excel'),
                        style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Ringkasan Data', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 10),
                        _row('Total absensi', '${att.length}'),
                        _row('Total tiket', '${tickets.length}'),
                        _row('Tiket selesai', '$done'),
                        _row('Total tugas', '${tasks.length}'),
                        _row('Tugas selesai', '${tasks.where((t) => t['status'] == 'Selesai').length}'),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _exportReport(BuildContext context, String kind) async {
    final r = Repo.I;
    final att = r.attendance;
    final tickets = r.tickets;
    final tasks = r.tasks;
    final days = <String>{};
    for (final a in att) {
      final d = (a['date'] ?? '').toString();
      if (d.isNotEmpty) days.add(d);
    }
    final hadir = att.where((a) => (a['kind'] ?? 'in') == 'in').length;
    final attendancePct = days.isEmpty ? 0 : ((hadir / days.length) * 100).clamp(0, 100).round();
    final done = tickets.where((t) => (t['status'] ?? '') == 'Selesai').length;
    final slaPct = tickets.isEmpty ? 0 : ((done / tickets.length) * 100).round();
    final now = DateTime.now();
    final stamp = '${now.year}${now.month.toString().padLeft(2, '0')}${now.day.toString().padLeft(2, '0')}';

    try {
      if (kind == 'pdf') {
        final doc = pw.Document();
        doc.addPage(pw.Page(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.all(36),
          build: (ctx) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text('Laporan & Analitik NetKerja', style: pw.TextStyle(fontSize: 16, fontWeight: pw.FontWeight.bold)),
              pw.SizedBox(height: 4),
              pw.Text('Dibuat: ${now.toIso8601String().substring(0, 16).replaceAll('T', ' ')}', style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey700)),
              pw.SizedBox(height: 16),
              pw.Text('Kehadiran: $attendancePct%', style: const pw.TextStyle(fontSize: 12)),
              pw.Text('Kepatuhan SLA: $slaPct%', style: const pw.TextStyle(fontSize: 12)),
              pw.SizedBox(height: 12),
              pw.Text('Ringkasan', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold)),
              pw.Text('Total absensi: ${att.length}', style: const pw.TextStyle(fontSize: 11)),
              pw.Text('Total tiket: ${tickets.length} (selesai $done)', style: const pw.TextStyle(fontSize: 11)),
              pw.Text('Total tugas: ${tasks.length} (selesai ${tasks.where((t) => t['status'] == 'Selesai').length})', style: const pw.TextStyle(fontSize: 11)),
            ],
          ),
        ));
        final dir = await getApplicationSupportDirectory();
        final file = File('${dir.path}/laporan-netkerja-$stamp.pdf');
        await file.writeAsBytes(await doc.save());
        await Share.shareXFiles([XFile(file.path)], text: 'Laporan NetKerja $stamp');
      } else {
        final rows = <List<String>>[
          ['Metrik', 'Nilai'],
          ['Kehadiran', '$attendancePct%'],
          ['Kepatuhan SLA', '$slaPct%'],
          ['Total absensi', '${att.length}'],
          ['Total tiket', '${tickets.length}'],
          ['Tiket selesai', '$done'],
          ['Total tugas', '${tasks.length}'],
          ['Tugas selesai', '${tasks.where((t) => t['status'] == 'Selesai').length}'],
        ];
        final csv = rows.map((r) => r.map((c) => '"${c.replaceAll('"', '""')}"').join(',')).join('\n');
        final dir = await getApplicationSupportDirectory();
        final file = File('${dir.path}/laporan-netkerja-$stamp.csv');
        await file.writeAsString(csv);
        await Share.shareXFiles([XFile(file.path)], text: 'Laporan NetKerja $stamp');
      }
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Gagal export: $e')));
    }
  }

  Widget _row(String label, String value) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(
          children: [
            Expanded(child: Text(label, style: TextStyle(fontSize: 12, color: NK.textSecondary))),
            Text(value, style: mono(13, w: FontWeight.w700, c: NK.navy)),
          ],
        ),
      );

  Widget _kpi(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: TextStyle(fontSize: 11, color: NK.textSecondary)),
            Text(value, style: mono(20, w: FontWeight.w700, c: color)),
          ],
        ),
      ),
    );
  }
}
