import 'dart:async';
import 'package:flutter/material.dart';
import '../core/background.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/theme.dart';

class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});

  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen> {
  bool _pmMode = false;
  String _severityFilter = 'Semua';
  Timer? _poll;
  Timer? _clock;

  @override
  void initState() {
    super.initState();
    // Tick tiap detik agar countdown SLA selalu live.
    _clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && !_pmMode) setState(() {});
    });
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
    _clock?.cancel();
    _poll?.cancel();
    super.dispose();
  }

  /// Web menyimpan severity sebagai 'P1 - Kritis'; Android memakai kode 'P1'.
  static String _sevCode(Map<String, dynamic> t) {
    final raw = (t['severity'] ?? 'P3').toString().trim();
    if (raw.isEmpty) return 'P3';
    return raw.split(' ').first;
  }

  void _openFilterSheet() {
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
              const Text('Filter Prioritas Tiket', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final s in ['Semua', 'P1', 'P2', 'P3'])
                    ChoiceChip(
                      label: Text(s == 'Semua' ? 'Semua Prioritas' : s),
                      selected: _severityFilter == s,
                      onSelected: (_) {
                        setState(() => _severityFilter = s);
                        Navigator.of(ctx).pop();
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final tickets = Repo.I.tickets;
        final open = tickets.where((t) => (t['status'] ?? '') != 'Selesai').length;
        final p1 = tickets.where((t) => (t['status'] ?? '') != 'Selesai' && _sevCode(t) == 'P1').length;
        final done = tickets.where((t) => t['status'] == 'Selesai').length;
        final compliance = tickets.isEmpty ? '—' : '${((done / tickets.length) * 100).round()}%';

        final filtered = _severityFilter == 'Semua'
            ? tickets
            : tickets.where((t) => _sevCode(t) == _severityFilter).toList();

        return Scaffold(
          backgroundColor: NK.surface,
          appBar: AppBar(
            title: const Text('Tiket SLA & PM'),
            actions: [
              IconButton(
                icon: Icon(_severityFilter == 'Semua' ? Icons.filter_list_rounded : Icons.filter_alt_rounded),
                tooltip: 'Filter Prioritas',
                onPressed: _openFilterSheet,
              ),
            ],
          ),
          body: RefreshIndicator(
            onRefresh: () => Repo.I.refresh(),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Top 3 solid colored KPI cards (exact mockup 5.4 style)
                Row(
                  children: [
                    Expanded(child: _solidKpi('Kepatuhan', compliance, const Color(0xFF059669))),
                    const SizedBox(width: 10),
                    Expanded(child: _solidKpi('Terbuka', '$open', const Color(0xFFD97706))),
                    const SizedBox(width: 10),
                    Expanded(child: _solidKpi('Kritis P1', '$p1', const Color(0xFFE11D48))),
                  ],
                ),
                const SizedBox(height: 16),
                // Pill Segmented Toggle
                _segmentedToggle(),
                const SizedBox(height: 16),
                if (_pmMode)
                  _pmList()
                else if (filtered.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 48),
                    child: Column(
                      children: [
                        Icon(Icons.confirmation_number_outlined, size: 46, color: NK.textSecondary.withValues(alpha: 0.5)),
                        const SizedBox(height: 10),
                        Text(
                          _severityFilter == 'Semua' ? 'Belum ada tiket SLA.' : 'Tidak ada tiket $_severityFilter.',
                          style: TextStyle(fontSize: 13, color: NK.textSecondary),
                        ),
                      ],
                    ),
                  )
                else
                  for (final t in filtered) _ticketCard(t),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _solidKpi(String label, String value, Color bg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: Colors.white.withValues(alpha: 0.92)),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 4),
          Text(value, style: mono(22, w: FontWeight.w700, c: Colors.white)),
        ],
      ),
    );
  }

  Widget _segmentedToggle() {
    return Container(
      height: 44,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: NK.surfaceContainer,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: NK.outline),
      ),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => setState(() => _pmMode = false),
              child: Container(
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: !_pmMode ? NK.navy : Colors.transparent,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  'Tiket SLA',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: !_pmMode ? Colors.white : NK.textPrimary,
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => setState(() => _pmMode = true),
              child: Container(
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: _pmMode ? NK.navy : Colors.transparent,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  'PM & BAST',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: _pmMode ? Colors.white : NK.textPrimary,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _ticketCard(Map<String, dynamic> t) {
    final sev = _sevCode(t);
    final (fg, bg, sevLabel) = switch (sev) {
      'P1' => (NK.danger, NK.dangerBg, 'P1 - Kritis'),
      'P2' => (NK.warning, NK.warningBg, 'P2 - Tinggi'),
      _ => (NK.success, NK.successBg, 'P3 - Normal'),
    };
    final status = (t['status'] ?? 'Terbuka').toString();
    final isDone = status == 'Selesai';
    final sla = (t['slaTargetMinutes'] as num?)?.toInt() ?? 60;
    final reported = DateTime.tryParse((t['reportedAt'] ?? '').toString());
    final remaining = reported != null
        ? reported.add(Duration(minutes: sla)).difference(DateTime.now())
        : Duration(minutes: sla);
    final overdue = remaining.isNegative && !isDone;
    final h = IdFmt.two(remaining.abs().inHours);
    final m = IdFmt.two(remaining.abs().inMinutes % 60);
    final s = IdFmt.two(remaining.abs().inSeconds % 60);

    final timerText = isDone
        ? 'SLA Tercapai'
        : (overdue ? 'Lewat $h:$m:$s' : 'Sisa $h:$m:$s');
    final timerBorder = isDone
        ? NK.success.withValues(alpha: 0.45)
        : (sev == 'P1' || overdue ? NK.danger.withValues(alpha: 0.5) : NK.outline);
    final timerBg = isDone
        ? NK.successBg
        : (sev == 'P1' || overdue ? NK.dangerBg.withValues(alpha: 0.5) : NK.surfaceMuted);
    final timerColor = isDone
        ? NK.success
        : (sev == 'P1' || overdue ? NK.danger : NK.textPrimary);

    final customer = (t['customerName'] ?? '').toString();
    final div = (t['divisionId'] ?? '').toString();
    final metaParts = <String>[
      if (div.isNotEmpty) 'Divisi $div',
      if (customer.isNotEmpty) customer,
    ];
    final metaText = isDone ? 'Selesai' : (metaParts.isEmpty ? 'Status: $status' : metaParts.join(' · '));

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _openDetailSheet(t),
          child: IntrinsicHeight(
            child: Row(
              children: [
                Container(width: 6, color: fg),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            StatusBadge(
                              label: sevLabel,
                              fg: fg,
                              bg: bg,
                              icon: sev == 'P1' && !isDone ? Icons.sensors_rounded : null,
                              pulse: sev == 'P1' && !isDone,
                              pill: true,
                            ),
                            const Spacer(),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: timerBg,
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(color: timerBorder),
                              ),
                              child: Text(
                                timerText,
                                style: mono(11, w: FontWeight.w700, c: timerColor),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          (t['title'] ?? '-').toString(),
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          metaText,
                          style: TextStyle(fontSize: 12, color: NK.textSecondary),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        if (!isDone) ...[
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              if (status == 'Terbuka' || status == 'Menunggu')
                                TextButton(
                                  onPressed: () => _updateStatus(t, 'Ditangani'),
                                  style: TextButton.styleFrom(
                                    minimumSize: const Size(0, 36),
                                    padding: const EdgeInsets.symmetric(horizontal: 14),
                                  ),
                                  child: const Text('Respon'),
                                ),
                              TextButton(
                                onPressed: () => _openDetailSheet(t),
                                style: TextButton.styleFrom(
                                  minimumSize: const Size(0, 36),
                                  padding: const EdgeInsets.symmetric(horizontal: 14),
                                ),
                                child: const Text('Detail'),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openDetailSheet(Map<String, dynamic> t) {
    final status = (t['status'] ?? 'Terbuka').toString();
    final isDone = status == 'Selesai';
    final sev = _sevCode(t);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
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
              Row(
                children: [
                  Expanded(
                    child: Text((t['title'] ?? '-').toString(), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                  ),
                  IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(ctx).pop()),
                ],
              ),
              Text(
                '${t['ticketNumber'] ?? t['id'] ?? '-'} · $sev · $status',
                style: mono(12, w: FontWeight.w600, c: NK.textSecondary),
              ),
              const SizedBox(height: 12),
              if ((t['description'] ?? '').toString().isNotEmpty) ...[
                Text(t['description'].toString(), style: TextStyle(fontSize: 13, color: NK.textPrimary, height: 1.45)),
                const SizedBox(height: 12),
              ],
              _detailRow('Divisi', (t['divisionId'] ?? '-').toString()),
              _detailRow('Pelanggan', (t['customerName'] ?? '-').toString()),
              _detailRow('Target SLA', '${t['slaTargetMinutes'] ?? 60} menit'),
              const SizedBox(height: 16),
              if (!isDone)
                Row(
                  children: [
                    if (status == 'Terbuka' || status == 'Menunggu') ...[
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () {
                            Navigator.of(ctx).pop();
                            _updateStatus(t, 'Ditangani');
                          },
                          child: const Text('Respon'),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _updateStatus(t, 'Dieskalasi');
                        },
                        style: OutlinedButton.styleFrom(foregroundColor: NK.warning),
                        child: const Text('Eskalasi'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _updateStatus(t, 'Selesai');
                        },
                        style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669)),
                        child: const Text('Selesai'),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detailRow(String k, String v) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(
          children: [
            SizedBox(width: 100, child: Text(k, style: TextStyle(fontSize: 12, color: NK.textSecondary))),
            Expanded(child: Text(v, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600))),
          ],
        ),
      );

  Future<void> _updateStatus(Map<String, dynamic> t, String status) async {
    final updated = Map<String, dynamic>.from(t)
      ..['status'] = status
      ..[status == 'Selesai' ? 'resolvedAt' : 'respondedAt'] = DateTime.now().toIso8601String();
    await Repo.I.saveTicket(updated);
  }

  Widget _pmList() {
    final items = Repo.I.pmRecords;
    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 48),
        child: Column(
          children: [
            Icon(Icons.fact_check_outlined, size: 46, color: NK.textSecondary.withValues(alpha: 0.5)),
            const SizedBox(height: 10),
            Text('Belum ada jadwal PM & BAST.', style: TextStyle(fontSize: 13, color: NK.textSecondary)),
          ],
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
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(color: NK.tealBg, borderRadius: BorderRadius.circular(12)),
                      child: Icon(Icons.fact_check_outlined, color: NK.teal, size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (it['templateName'] ?? it['docNumber'] ?? 'PM').toString(),
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            [
                              if ((it['customerName'] ?? '').toString().isNotEmpty) it['customerName'].toString(),
                              if ((it['date'] ?? '').toString().isNotEmpty) IdFmt.formatIsoDate(it['date'].toString()),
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
                      pill: true,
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
