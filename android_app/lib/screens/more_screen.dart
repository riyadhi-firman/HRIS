import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import 'package:fl_chart/fl_chart.dart';
import '../core/app_updater.dart';
import '../core/export_excel.dart';
import '../core/id_fmt.dart';
import '../core/modules.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';
import 'accounting_screen.dart';
import 'fleet_screen.dart';
import 'hse_permit_screen.dart';
import 'inventory_screen.dart';
import 'module_screen.dart';
import 'ops_map_screen.dart';
import 'payroll_screen.dart';
import 'reimbursement_screen.dart';
import 'sales_screen.dart';
import 'settings_pages.dart';

class MoreScreen extends StatefulWidget {
  final VoidCallback onLogout;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenProfile;
  const MoreScreen({
    super.key,
    required this.onLogout,
    required this.onToggleTheme,
    required this.onOpenProfile,
  });

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

class _MoreScreenState extends State<MoreScreen> {
  final _searchCtrl = TextEditingController();
  String _query = '';
  LocalAppVersion _localVersion = const LocalAppVersion(versionCode: 16, versionName: '1.7.1');

  @override
  void initState() {
    super.initState();
    AppUpdater.getLocalVersion().then((v) {
      if (mounted) setState(() => _localVersion = v);
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  static const _groups = <(String, List<String>)>[
    ('Operasional Lapangan', ['Jadwal Shift', 'Pengajuan NOC', 'K3 & Izin Kerja']),
    ('Keuangan & Proyek', ['Akuntansi', 'Kas Operasional', 'Reimbursement', 'Payroll', 'Sales & Proyek', 'Purchase Request']),
    ('Infrastruktur & ISP', ['Aset POP / ODP', 'IPAM & VLAN', 'Vendor Upstream', 'Armada & BBM', 'RMA & Garansi']),
    ('Master & Gudang', ['Inventory & Aset', 'Pelanggan / CMDB', 'Dokumen & SOP']),
    ('SDM', ['Cuti', 'Lembur & Tukar Shift', 'KPI & Kontrak']),
  ];

  static (IconData, Color, Color) _iconFor(String title) {
    return switch (title) {
      'Jadwal Shift' => (Icons.calendar_month_outlined, NK.info, NK.infoBg),
      'Cuti' => (Icons.beach_access_outlined, NK.teal, NK.tealBg),
      'Lembur & Tukar Shift' => (Icons.swap_horiz_rounded, NK.warning, NK.warningBg),
      'KPI & Kontrak' => (Icons.trending_up_rounded, NK.success, NK.successBg),
      'Reimbursement' => (Icons.receipt_long_outlined, NK.warning, NK.warningBg),
      'Payroll' => (Icons.payments_outlined, NK.success, NK.successBg),
      'Akuntansi' => (Icons.account_balance_outlined, NK.navy, NK.navyContainer),
      'Pengajuan NOC' => (Icons.router_outlined, NK.info, NK.infoBg),
      'Sales & Proyek' => (Icons.business_center_outlined, NK.navy, NK.navyContainer),
      'Purchase Request' => (Icons.shopping_cart_outlined, NK.warning, NK.warningBg),
      'Inventory & Aset' => (Icons.inventory_2_outlined, NK.navy, NK.navyContainer),
      'Pelanggan / CMDB' => (Icons.people_outline_rounded, NK.info, NK.infoBg),
      'Dokumen & SOP' => (Icons.menu_book_outlined, NK.teal, NK.tealBg),
      'Armada & BBM' => (Icons.local_shipping_outlined, NK.info, NK.infoBg),
      'Aset POP / ODP' => (Icons.cell_tower_rounded, NK.navy, NK.navyContainer),
      'IPAM & VLAN' => (Icons.lan_outlined, NK.teal, NK.tealBg),
      'RMA & Garansi' => (Icons.build_circle_outlined, NK.danger, NK.dangerBg),
      'Kas Operasional' => (Icons.account_balance_wallet_outlined, NK.success, NK.successBg),
      'Vendor Upstream' => (Icons.cloud_done_outlined, NK.info, NK.infoBg),
      'K3 & Izin Kerja' => (Icons.health_and_safety_outlined, NK.warning, NK.warningBg),
      _ => (Icons.grid_view_rounded, NK.navy, NK.navyContainer),
    };
  }

  bool _matches(String title, [String subtitle = '']) {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return true;
    return title.toLowerCase().contains(q) || subtitle.toLowerCase().contains(q);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final allowed = Repo.I.rbacPages;
        final showApproval = menuAllowed('Pusat Persetujuan', allowed) && _matches('Pusat Persetujuan', 'Persetujuan berjenjang cuti lembur pr');
        final showReports = menuAllowed('Laporan & Analitik', allowed) && _matches('Laporan & Analitik', 'Tren absensi disiplin sla divisi');

        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(title: const Text('Lainnya')),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
            children: [
              TextField(
                controller: _searchCtrl,
                decoration: InputDecoration(
                  hintText: 'Cari modul atau menu...',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _query.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close),
                          onPressed: () {
                            _searchCtrl.clear();
                            setState(() => _query = '');
                          },
                        )
                      : null,
                ),
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 14),
              if (showApproval) ...[
                _cardMenu(
                  'Pusat Persetujuan',
                  'Persetujuan berjenjang (Cuti, Lembur, PR)',
                  NK.warning,
                  NK.warningBg,
                  Icons.fact_check_outlined,
                  context,
                ),
                const SizedBox(height: 10),
              ],
              if (showReports) ...[
                _cardMenu(
                  'Laporan & Analitik',
                  'Tren Absensi, Disiplin & SLA per Divisi',
                  NK.success,
                  NK.successBg,
                  Icons.bar_chart_rounded,
                  context,
                ),
                const SizedBox(height: 10),
              ],
              if (_matches('Peta Operasional', 'OpenStreetMap POP ODP geofence tugas')) ...[
                _cardMenu(
                  'Peta Operasional',
                  'Lokasi tugas, POP/ODP & geofence kantor',
                  NK.info,
                  NK.infoBg,
                  Icons.map_outlined,
                  context,
                ),
                const SizedBox(height: 18),
              ],
              for (final group in _groups) ...[
                Builder(builder: (ctx) {
                  final items = group.$2.where((t) => menuAllowed(t, allowed) && _matches(t, group.$1)).toList();
                  if (items.isEmpty) return const SizedBox.shrink();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        group.$1,
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: NK.textSecondary),
                      ),
                      const SizedBox(height: 10),
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          mainAxisSpacing: 10,
                          crossAxisSpacing: 10,
                          childAspectRatio: 1.7,
                        ),
                        itemCount: items.length,
                        itemBuilder: (_, i) {
                          final title = items[i];
                          final (icon, fg, bg) = _iconFor(title);
                          return Card(
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () => _openMenu(ctx, title),
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(7),
                                      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
                                      child: Icon(icon, size: 18, color: fg),
                                    ),
                                    Text(
                                      title,
                                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 18),
                    ],
                  );
                }),
              ],
              Text(
                'Pengaturan',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: NK.textSecondary),
              ),
              const SizedBox(height: 10),
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.badge_outlined),
                      title: const Text('Lengkapi Data Profil'),
                      subtitle: const Text('Foto selfie, KTP, kontak darurat, rekening'),
                      trailing: Icon(Icons.chevron_right, color: NK.textSecondary),
                      onTap: widget.onOpenProfile,
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.sync),
                      title: const Text('Sinkronisasi Offline'),
                      subtitle: Text(
                        SyncQueue.pendingCount == 0
                            ? 'Semua data tersinkron'
                            : '${SyncQueue.pendingCount} item tertunda · ${SyncQueue.online ? 'online' : 'offline'}',
                      ),
                      trailing: IconButton(
                        icon: const Icon(Icons.refresh),
                        onPressed: () => SyncQueue.flush(),
                      ),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.system_update_outlined),
                      title: const Text('Versi Aplikasi'),
                      subtitle: Text(
                        'Server: ${Repo.I.appVersion['versionName'] ?? '1.0.0'} · APK: ${_localVersion.versionName}'
                        '${((Repo.I.appVersion['versionCode'] as num?)?.toInt() ?? 0) > _localVersion.versionCode ? ' · update tersedia' : ''}',
                      ),
                      trailing: ((Repo.I.appVersion['versionCode'] as num?)?.toInt() ?? 0) > _localVersion.versionCode
                          ? Icon(Icons.arrow_circle_up, color: NK.warning)
                          : null,
                      onTap: () async {
                        await Repo.I.refresh();
                        if (!context.mounted) return;
                        await AppUpdater.checkAndPrompt(context, manual: true);
                      },
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.info_outline),
                      title: const Text('Panduan Aplikasi'),
                      subtitle: const Text('Mulai cepat, panduan modul, FAQ'),
                      trailing: Icon(Icons.chevron_right, color: NK.textSecondary),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const GuidePage())),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.location_on_outlined),
                      title: const Text('Pengaturan Geofence'),
                      subtitle: const Text('Koordinat & radius kantor'),
                      trailing: Icon(Icons.chevron_right, color: NK.textSecondary),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const GeofenceSettingsPage())),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.lock_outline),
                      title: const Text('Ganti Password'),
                      trailing: Icon(Icons.chevron_right, color: NK.textSecondary),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ChangePasswordPage())),
                    ),
                    const Divider(height: 1),
                    SwitchListTile(
                      secondary: const Icon(Icons.dark_mode_outlined),
                      title: const Text('Mode Gelap'),
                      value: NK.dark,
                      onChanged: (_) => widget.onToggleTheme(),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: Icon(Icons.logout, color: NK.danger),
                      title: Text('Keluar', style: TextStyle(color: NK.danger, fontWeight: FontWeight.w600)),
                      onTap: widget.onLogout,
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

  void _openMenu(BuildContext context, String title) {
    final screen = switch (title) {
      'Laporan & Analitik' => const ReportsPage(),
      'Peta Operasional' => const OpsMapScreen(),
      'Akuntansi' => const AccountingScreen(),
      'Payroll' => const PayrollScreen(),
      'Reimbursement' => const ReimbursementScreen(),
      'Inventory & Aset' => const InventoryScreen(),
      'Sales & Proyek' => const SalesScreen(),
      'K3 & Izin Kerja' => const HsePermitScreen(),
      'Armada & BBM' => const FleetScreen(),
      _ => null,
    };
    if (screen != null) {
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
      return;
    }
    final def = moduleDefs[title];
    if (def != null) {
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ModuleScreen(def: def)));
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$title — modul tidak ditemukan')),
      );
    }
  }

  Widget _cardMenu(String title, String sub, Color fg, Color bg, IconData icon, BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => _openMenu(context, title),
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

class ReportsPage extends StatefulWidget {
  const ReportsPage({super.key});

  @override
  State<ReportsPage> createState() => _ReportsPageState();
}

class _ReportsPageState extends State<ReportsPage> {
  String _period = 'Semua';
  bool _showComposition = false;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final r = Repo.I;
        final monthKeys = <String>{
          for (final a in r.attendance)
            if ((a['date'] ?? '').toString().length >= 7) a['date'].toString().substring(0, 7),
        }.toList()
          ..sort((a, b) => b.compareTo(a));
        final periodOptions = ['Semua', ...monthKeys];
        if (!periodOptions.contains(_period)) _period = 'Semua';

        final att = _period == 'Semua'
            ? r.attendance
            : r.attendance.where((a) => (a['date'] ?? '').toString().startsWith(_period)).toList();
        final tickets = _period == 'Semua'
            ? r.tickets
            : r.tickets.where((t) => (t['reportedAt'] ?? '').toString().startsWith(_period)).toList();
        final tasks = r.tasks;

        // Kehadiran (%) berdasarkan check-in dibanding total hari aktif
        final days = <String>{};
        var hadir = 0;
        var terlambat = 0;
        var pulang = 0;
        for (final a in att) {
          final d = (a['date'] ?? '').toString();
          if (d.isNotEmpty) days.add(d);
          if ((a['kind'] ?? 'in') == 'out') {
            pulang++;
          } else {
            final st = (a['status'] ?? '').toString().toLowerCase();
            if (st.contains('terlambat')) {
              terlambat++;
            } else {
              hadir++;
            }
          }
        }
        final totalCheckIn = hadir + terlambat;
        final attendancePct = totalCheckIn == 0
            ? (days.isEmpty ? 0.0 : 100.0)
            : ((hadir * 100 + terlambat * 70) / totalCheckIn);

        final doneTickets = tickets.where((t) => (t['status'] ?? '') == 'Selesai').length;
        final slaPct = tickets.isEmpty ? 0 : ((doneTickets / tickets.length) * 100).round();

        // Tren 7 hari terakhir
        final now = DateTime.now();
        final dailyIn = List<int>.filled(7, 0);
        final dailyOut = List<int>.filled(7, 0);
        final dailyLate = List<int>.filled(7, 0);
        for (final a in att) {
          final d = DateTime.tryParse((a['date'] ?? '').toString());
          if (d == null) continue;
          final diff = DateTime(now.year, now.month, now.day).difference(DateTime(d.year, d.month, d.day)).inDays;
          if (diff >= 0 && diff < 7) {
            final idx = 6 - diff;
            if ((a['kind'] ?? 'in') == 'out') {
              dailyOut[idx]++;
            } else if ((a['status'] ?? '').toString().toLowerCase().contains('terlambat')) {
              dailyLate[idx]++;
            } else {
              dailyIn[idx]++;
            }
          }
        }
        var maxTrend = 1;
        for (var i = 0; i < 7; i++) {
          if (dailyIn[i] > maxTrend) maxTrend = dailyIn[i];
          if (dailyOut[i] > maxTrend) maxTrend = dailyOut[i];
          if (dailyLate[i] > maxTrend) maxTrend = dailyLate[i];
        }

        // Performa per divisi (dari tugas & tiket)
        final divStats = <String, _DivStat>{};
        for (final t in tasks) {
          final div = (t['divisionId'] ?? t['division'] ?? 'Umum').toString().trim();
          if (div.isEmpty) continue;
          final st = divStats.putIfAbsent(div, () => _DivStat(div));
          st.totalTasks++;
          if ((t['status'] ?? '') == 'Selesai') st.doneTasks++;
        }
        for (final tk in tickets) {
          final div = (tk['divisionId'] ?? 'Umum').toString().trim();
          if (div.isEmpty) continue;
          final st = divStats.putIfAbsent(div, () => _DivStat(div));
          st.totalTickets++;
          if ((tk['status'] ?? '') == 'Selesai') st.doneTickets++;
        }
        final rankedDivs = divStats.values.toList()..sort((a, b) => b.score.compareTo(a.score));
        final topDiv = rankedDivs.take(4).toList();
        final bestDiv = rankedDivs.isNotEmpty ? rankedDivs.first : null;

        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(
            title: const Text('Laporan & Analitik'),
            actions: [
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: IconButton(
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: NK.navy,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    minimumSize: const Size(38, 38),
                  ),
                  icon: const Icon(Icons.picture_as_pdf_outlined, size: 20),
                  tooltip: 'Export PDF',
                  onPressed: () => _exportReport(context, 'pdf', attendancePct.round(), slaPct, rankedDivs),
                ),
              ),
            ],
          ),
          body: Column(
            children: [
              Expanded(
                child: RefreshIndicator(
                  onRefresh: () => r.refresh(),
                  child: ListView(
                    padding: EdgeInsets.zero,
                    children: [
                      // Extended Navy band + Period selector + overlapping summary card (Mockup 5.5)
                      Stack(
                        children: [
                          Container(
                            height: 108,
                            width: double.infinity,
                            color: NK.headerBg,
                            padding: const EdgeInsets.fromLTRB(16, 2, 16, 0),
                            alignment: Alignment.topLeft,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.45)),
                              ),
                              child: DropdownButtonHideUnderline(
                                child: DropdownButton<String>(
                                  value: _period,
                                  isDense: true,
                                  dropdownColor: NK.navy,
                                  icon: const Icon(Icons.arrow_drop_down, color: Colors.white, size: 20),
                                  style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                                  items: [
                                    for (final opt in periodOptions)
                                      DropdownMenuItem(
                                        value: opt,
                                        child: Text(opt == 'Semua' ? 'Semua Periode' : _formatPeriod(opt)),
                                      ),
                                  ],
                                  onChanged: (v) {
                                    if (v != null) setState(() => _period = v);
                                  },
                                ),
                              ),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 48, 16, 0),
                            child: Card(
                              elevation: NK.dark ? 0 : 1.5,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                                side: BorderSide(color: NK.outline),
                              ),
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  children: [
                                    Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFF059669),
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          const Icon(Icons.verified_rounded, color: Colors.white, size: 16),
                                          const SizedBox(width: 6),
                                          Flexible(
                                            child: Text(
                                              bestDiv != null
                                                  ? 'Terdisiplin: Divisi ${bestDiv.name} (${bestDiv.score})'
                                                  : 'Belum ada data peringkat divisi',
                                              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(height: 14),
                                    IntrinsicHeight(
                                      child: Row(
                                        children: [
                                          Expanded(
                                            child: Column(
                                              children: [
                                                Text('Kehadiran', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                                const SizedBox(height: 4),
                                                Text(
                                                  '${attendancePct.toStringAsFixed(attendancePct == attendancePct.roundToDouble() ? 0 : 1)}%',
                                                  style: mono(24, w: FontWeight.w700, c: NK.textPrimary),
                                                ),
                                              ],
                                            ),
                                          ),
                                          VerticalDivider(color: NK.outline, width: 1),
                                          Expanded(
                                            child: Column(
                                              children: [
                                                Text('Kepatuhan SLA', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                                const SizedBox(height: 4),
                                                Text('$slaPct%', style: mono(24, w: FontWeight.w700, c: NK.textPrimary)),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          children: [
                            // Tren Absensi & Disiplin Card with Tren % / Komposisi toggle
                            Card(
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        const Expanded(
                                          child: Text(
                                            'Tren Absensi & Disiplin',
                                            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                                          ),
                                        ),
                                        _miniToggle(),
                                      ],
                                    ),
                                    const SizedBox(height: 16),
                                    SizedBox(
                                      height: 150,
                                      child: _showComposition
                                          ? _compositionChart(hadir, terlambat, pulang)
                                          : _trendLineChart(now, dailyIn, dailyOut, dailyLate, maxTrend.toDouble() + 1),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),
                            // Performa per Divisi Card (grouped bars + ranked score pills)
                            Card(
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Performa per Divisi',
                                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                                    ),
                                    const SizedBox(height: 14),
                                    if (topDiv.isEmpty)
                                      Padding(
                                        padding: const EdgeInsets.symmetric(vertical: 24),
                                        child: Center(
                                          child: Text('Belum ada data performa divisi.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                        ),
                                      )
                                    else ...[
                                      SizedBox(
                                        height: 150,
                                        child: BarChart(
                                          BarChartData(
                                            gridData: FlGridData(
                                              show: true,
                                              drawVerticalLine: false,
                                              getDrawingHorizontalLine: (_) => FlLine(color: NK.outline, strokeWidth: 1),
                                            ),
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
                                                    if (i < 0 || i >= topDiv.length) return const SizedBox.shrink();
                                                    final lbl = topDiv[i].name.toUpperCase();
                                                    return Padding(
                                                      padding: const EdgeInsets.only(top: 6),
                                                      child: Text(
                                                        lbl.length > 6 ? lbl.substring(0, 6) : lbl,
                                                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: NK.textSecondary),
                                                      ),
                                                    );
                                                  },
                                                ),
                                              ),
                                            ),
                                            maxY: 100,
                                            barGroups: [
                                              for (var i = 0; i < topDiv.length; i++)
                                                BarChartGroupData(
                                                  x: i,
                                                  barsSpace: 3,
                                                  barRods: [
                                                    BarChartRodData(
                                                      toY: topDiv[i].score.toDouble(),
                                                      color: NK.navy,
                                                      width: 10,
                                                      borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                                    ),
                                                    BarChartRodData(
                                                      toY: topDiv[i].taskRate.toDouble(),
                                                      color: NK.success,
                                                      width: 10,
                                                      borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                                    ),
                                                    BarChartRodData(
                                                      toY: topDiv[i].slaRate.toDouble(),
                                                      color: NK.teal,
                                                      width: 10,
                                                      borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                                    ),
                                                  ],
                                                ),
                                            ],
                                          ),
                                        ),
                                      ),
                                      const SizedBox(height: 12),
                                      for (var i = 0; i < rankedDivs.take(5).length; i++) ...[
                                        if (i > 0) const Divider(height: 14),
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                'Divisi ${rankedDivs[i].name}',
                                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                              ),
                                            ),
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                                              decoration: BoxDecoration(
                                                color: NK.navy,
                                                borderRadius: BorderRadius.circular(999),
                                              ),
                                              child: Text(
                                                '${rankedDivs[i].score}',
                                                style: mono(12, w: FontWeight.w700, c: Colors.white),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ],
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              // Sticky Bottom Export Bar (exact Mockup 5.5 layout)
              Container(
                padding: EdgeInsets.fromLTRB(16, 12, 16, MediaQuery.of(context).padding.bottom + 12),
                decoration: BoxDecoration(
                  color: NK.surfaceContainer,
                  border: Border(top: BorderSide(color: NK.outline)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _exportReport(context, 'pdf', attendancePct.round(), slaPct, rankedDivs),
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: const Text('Export PDF'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: NK.danger,
                          side: BorderSide(color: NK.danger.withValues(alpha: 0.6)),
                          shape: const StadiumBorder(),
                          minimumSize: const Size.fromHeight(46),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _exportReport(context, 'xlsx', attendancePct.round(), slaPct, rankedDivs),
                        icon: const Icon(Icons.table_chart_outlined, size: 18),
                        label: const Text('Export Excel'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: NK.success,
                          side: BorderSide(color: NK.success.withValues(alpha: 0.6)),
                          shape: const StadiumBorder(),
                          minimumSize: const Size.fromHeight(46),
                        ),
                      ),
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

  String _formatPeriod(String ym) {
    final d = DateTime.tryParse('$ym-01');
    return d != null ? IdFmt.monthYear(d) : ym;
  }

  Widget _miniToggle() {
    return Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: NK.surfaceMuted,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: NK.outline),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _toggleChip('Tren %', !_showComposition, () => setState(() => _showComposition = false)),
          _toggleChip('Komposisi', _showComposition, () => setState(() => _showComposition = true)),
        ],
      ),
    );
  }

  Widget _toggleChip(String label, bool active, VoidCallback onTap) {
    return InkWell(
      borderRadius: BorderRadius.circular(999),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: active ? NK.navy : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : NK.textSecondary,
          ),
        ),
      ),
    );
  }

  Widget _trendLineChart(DateTime now, List<int> dailyIn, List<int> dailyOut, List<int> dailyLate, double maxY) {
    return LineChart(
      LineChartData(
        gridData: FlGridData(
          show: true,
          drawVerticalLine: false,
          getDrawingHorizontalLine: (_) => FlLine(color: NK.outline, strokeWidth: 1),
        ),
        titlesData: FlTitlesData(
          leftTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              interval: 1,
              reservedSize: 22,
              getTitlesWidget: (v, m) {
                final i = v.toInt();
                if (i < 0 || i > 6) return const SizedBox.shrink();
                final d = now.subtract(Duration(days: 6 - i));
                return Text(IdFmt.dayShort(d), style: TextStyle(fontSize: 10, color: NK.textSecondary));
              },
            ),
          ),
        ),
        borderData: FlBorderData(show: false),
        minY: 0,
        maxY: maxY,
        lineBarsData: [
          LineChartBarData(
            spots: [for (var i = 0; i < 7; i++) FlSpot(i.toDouble(), dailyIn[i].toDouble())],
            color: NK.navy,
            barWidth: 2.5,
            isCurved: true,
            dotData: const FlDotData(show: false),
          ),
          LineChartBarData(
            spots: [for (var i = 0; i < 7; i++) FlSpot(i.toDouble(), dailyOut[i].toDouble())],
            color: NK.success,
            barWidth: 2.5,
            isCurved: true,
            dotData: const FlDotData(show: false),
          ),
          LineChartBarData(
            spots: [for (var i = 0; i < 7; i++) FlSpot(i.toDouble(), dailyLate[i].toDouble())],
            color: NK.warning,
            barWidth: 2.5,
            isCurved: true,
            dotData: const FlDotData(show: false),
          ),
        ],
      ),
    );
  }

  Widget _compositionChart(int hadir, int terlambat, int pulang) {
    final maxY = [hadir, terlambat, pulang, 1].reduce((a, b) => a > b ? a : b).toDouble() + 1;
    final items = [('Tepat Waktu', hadir, NK.success), ('Terlambat', terlambat, NK.warning), ('Check-out', pulang, NK.navy)];
    return BarChart(
      BarChartData(
        maxY: maxY,
        gridData: FlGridData(
          show: true,
          drawVerticalLine: false,
          getDrawingHorizontalLine: (_) => FlLine(color: NK.outline, strokeWidth: 1),
        ),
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
                if (i < 0 || i >= items.length) return const SizedBox.shrink();
                return Text(items[i].$1, style: TextStyle(fontSize: 11, color: NK.textSecondary));
              },
            ),
          ),
        ),
        barGroups: [
          for (var i = 0; i < items.length; i++)
            BarChartGroupData(
              x: i,
              barRods: [
                BarChartRodData(
                  toY: items[i].$2.toDouble(),
                  color: items[i].$3,
                  width: 32,
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(6)),
                ),
              ],
            ),
        ],
      ),
    );
  }

  Future<void> _exportReport(
    BuildContext context,
    String kind,
    int attendancePct,
    int slaPct,
    List<_DivStat> divs,
  ) async {
    final r = Repo.I;
    final now = DateTime.now();
    final stamp = '${now.year}${IdFmt.two(now.month)}${IdFmt.two(now.day)}';

    try {
      if (kind == 'pdf') {
        final doc = pw.Document();
        doc.addPage(
          pw.Page(
            pageFormat: PdfPageFormat.a4,
            margin: const pw.EdgeInsets.all(36),
            build: (ctx) => pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Text('Laporan & Analitik KelolaKerja', style: pw.TextStyle(fontSize: 16, fontWeight: pw.FontWeight.bold)),
                pw.SizedBox(height: 4),
                pw.Text('Periode: $_period · Dibuat: ${IdFmt.fullDate(now)}', style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey700)),
                pw.SizedBox(height: 16),
                pw.Text('Kehadiran: $attendancePct%', style: const pw.TextStyle(fontSize: 12)),
                pw.Text('Kepatuhan SLA: $slaPct%', style: const pw.TextStyle(fontSize: 12)),
                pw.SizedBox(height: 14),
                pw.Text('Performa per Divisi', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold)),
                pw.SizedBox(height: 6),
                for (final d in divs)
                  pw.Text('Divisi ${d.name}: skor ${d.score} (Tugas ${d.taskRate}% · SLA ${d.slaRate}%)', style: const pw.TextStyle(fontSize: 11)),
                pw.SizedBox(height: 14),
                pw.Text('Ringkasan Data', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold)),
                pw.Text('Total absensi: ${r.attendance.length}', style: const pw.TextStyle(fontSize: 11)),
                pw.Text('Total tiket: ${r.tickets.length}', style: const pw.TextStyle(fontSize: 11)),
                pw.Text('Total tugas: ${r.tasks.length}', style: const pw.TextStyle(fontSize: 11)),
              ],
            ),
          ),
        );
        final dir = await getApplicationSupportDirectory();
        final file = File('${dir.path}/laporan-netkerja-$stamp.pdf');
        await file.writeAsBytes(await doc.save());
        await Share.shareXFiles([XFile(file.path)], text: 'Laporan KelolaKerja $stamp');
      } else if (kind == 'xlsx') {
        final rows = <List<dynamic>>[
          ['Metrik', 'Nilai'],
          ['Periode', _period],
          ['Kehadiran (%)', attendancePct],
          ['Kepatuhan SLA (%)', slaPct],
          ['Total absensi', r.attendance.length],
          ['Total tiket', r.tickets.length],
          ['Total tugas', r.tasks.length],
          ['', ''],
          ['Divisi', 'Skor', 'Tugas Selesai (%)', 'SLA Tercapai (%)'],
          for (final d in divs) [d.name, d.score, d.taskRate, d.slaRate],
        ];
        final file = await ExportExcel.buildReport(
          fileName: 'laporan-kelolakerja-$stamp.xlsx',
          sheetName: 'Laporan',
          rows: rows,
        );
        await ExportExcel.shareFile(file, 'Laporan KelolaKerja $stamp (.xlsx)');
      } else {
        final rows = <List<String>>[
          ['Metrik', 'Nilai'],
          ['Periode', _period],
          ['Kehadiran', '$attendancePct%'],
          ['Kepatuhan SLA', '$slaPct%'],
          ['Total absensi', '${r.attendance.length}'],
          ['Total tiket', '${r.tickets.length}'],
          ['Total tugas', '${r.tasks.length}'],
          ['', ''],
          ['Divisi', 'Skor', 'Tugas Selesai %', 'SLA Tercapai %'],
          for (final d in divs) [d.name, '${d.score}', '${d.taskRate}%', '${d.slaRate}%'],
        ];
        final csv = rows.map((row) => row.map((c) => '"${c.replaceAll('"', '""')}"').join(',')).join('\n');
        final dir = await getApplicationSupportDirectory();
        final file = File('${dir.path}/laporan-netkerja-$stamp.csv');
        await file.writeAsString(csv);
        await Share.shareXFiles([XFile(file.path)], text: 'Laporan KelolaKerja $stamp');
      }
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Gagal export: $e')));
    }
  }
}

class _DivStat {
  final String name;
  int totalTasks = 0;
  int doneTasks = 0;
  int totalTickets = 0;
  int doneTickets = 0;

  _DivStat(this.name);

  int get taskRate => totalTasks == 0 ? 0 : ((doneTasks / totalTasks) * 100).round();
  int get slaRate => totalTickets == 0 ? 0 : ((doneTickets / totalTickets) * 100).round();
  int get score {
    if (totalTasks == 0 && totalTickets == 0) return 0;
    if (totalTasks > 0 && totalTickets > 0) return ((taskRate + slaRate) / 2).round();
    return totalTasks > 0 ? taskRate : slaRate;
  }
}
