import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/sync.dart';
import '../core/theme.dart';

/// Modul Akuntansi (Double-Entry) untuk aplikasi Android KelolaKerja.
/// Sinkron dengan koleksi `accountingAccounts`, `journalEntries`, dan
/// `accountingClosedPeriods` milik aplikasi web melalui `/api/collections/*`.
class AccountingScreen extends StatefulWidget {
  const AccountingScreen({super.key});

  @override
  State<AccountingScreen> createState() => _AccountingScreenState();
}

class _AccountingScreenState extends State<AccountingScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 4, vsync: this);

  List<Map<String, dynamic>> _accounts = [];
  List<Map<String, dynamic>> _journals = [];
  List<Map<String, dynamic>> _closedPeriods = [];
  bool _loading = true;
  String? _error;
  String _selectedPeriod = 'Semua'; // 'Semua' atau 'YYYY-MM'
  String _query = '';

  static const _defaultAccounts = <Map<String, dynamic>>[
    {'id': 'acc-1101', 'code': '1101', 'name': 'Kas Kecil / Tunai', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1102', 'code': '1102', 'name': 'Bank / Rekening Perusahaan', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1103', 'code': '1103', 'name': 'Piutang Usaha', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1104', 'code': '1104', 'name': 'Persediaan Material & Perangkat', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1105', 'code': '1105', 'name': 'Uang Muka / Kasbon Karyawan', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1106', 'code': '1106', 'name': 'PPN Masukan', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1201', 'code': '1201', 'name': 'Peralatan & Aset Tetap', 'category': 'Aset', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-1202', 'code': '1202', 'name': 'Akumulasi Penyusutan Aset Tetap', 'category': 'Aset', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-2101', 'code': '2101', 'name': 'Utang Usaha / Supplier', 'category': 'Liabilitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-2102', 'code': '2102', 'name': 'PPN Keluaran', 'category': 'Liabilitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-2103', 'code': '2103', 'name': 'Utang Gaji & Payroll', 'category': 'Liabilitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-2104', 'code': '2104', 'name': 'Utang BPJS', 'category': 'Liabilitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-2105', 'code': '2105', 'name': 'Utang PPh 21', 'category': 'Liabilitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-3101', 'code': '3101', 'name': 'Modal Disetor', 'category': 'Ekuitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-3201', 'code': '3201', 'name': 'Laba Ditahan', 'category': 'Ekuitas', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-4101', 'code': '4101', 'name': 'Pendapatan Proyek & Instalasi', 'category': 'Pendapatan', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-4102', 'code': '4102', 'name': 'Pendapatan Layanan & Lainnya', 'category': 'Pendapatan', 'normalBalance': 'Kredit', 'active': true},
    {'id': 'acc-5101', 'code': '5101', 'name': 'HPP / Material & Perangkat', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5102', 'code': '5102', 'name': 'Beban Sewa Link Upstream', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5103', 'code': '5103', 'name': 'Beban Listrik, Air & Utilitas', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5104', 'code': '5104', 'name': 'Beban Sewa Kantor & POP', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5105', 'code': '5105', 'name': 'Beban BBM & Operasional Armada', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5106', 'code': '5106', 'name': 'Beban Gaji & Tunjangan', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5107', 'code': '5107', 'name': 'Beban BPJS Perusahaan', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5108', 'code': '5108', 'name': 'Beban Reimbursement & Lapangan', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5109', 'code': '5109', 'name': 'Beban Penyusutan Aset Tetap', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
    {'id': 'acc-5199', 'code': '5199', 'name': 'Beban Operasional Lainnya', 'category': 'Beban', 'normalBalance': 'Debit', 'active': true},
  ];

  static const _categories = ['Aset', 'Liabilitas', 'Ekuitas', 'Pendapatan', 'Beban'];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _mergeAccounts(List<Map<String, dynamic>> remote) {
    if (remote.isEmpty) {
      return _defaultAccounts.map((e) => Map<String, dynamic>.from(e)).toList();
    }
    final byCode = <String, Map<String, dynamic>>{};
    for (final a in _defaultAccounts) {
      byCode[(a['code'] ?? '').toString()] = Map<String, dynamic>.from(a);
    }
    for (final a in remote) {
      final code = (a['code'] ?? '').toString();
      if (code.isNotEmpty) byCode[code] = Map<String, dynamic>.from(a);
    }
    final list = byCode.values.toList();
    list.sort((a, b) => (a['code'] ?? '').toString().compareTo((b['code'] ?? '').toString()));
    return list;
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final cachedAcc = await Repo.I.cachedCollection('accounting_accounts');
    final cachedJrn = await Repo.I.cachedCollection('journal_entries');
    final cachedCls = await Repo.I.cachedCollection('accounting_closed_periods');
    if (mounted) {
      setState(() {
        _accounts = _mergeAccounts(cachedAcc);
        _journals = _sortJournals(cachedJrn);
        _closedPeriods = cachedCls;
        _loading = cachedJrn.isEmpty && cachedAcc.isEmpty;
      });
    }
    try {
      final results = await Future.wait([
        Api.collection('accounting_accounts'),
        Api.collection('journal_entries'),
        Api.collection('accounting_closed_periods'),
      ]);
      final acc = results[0];
      final jrn = results[1];
      final cls = results[2];
      await Repo.I.cacheCollection('accounting_accounts', acc);
      await Repo.I.cacheCollection('journal_entries', jrn);
      await Repo.I.cacheCollection('accounting_closed_periods', cls);
      if (!mounted) return;
      setState(() {
        _accounts = _mergeAccounts(acc);
        _journals = _sortJournals(jrn);
        _closedPeriods = cls;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  List<Map<String, dynamic>> _sortJournals(List<Map<String, dynamic>> list) {
    final copy = list.map((e) => Map<String, dynamic>.from(e)).toList();
    copy.sort((a, b) {
      final d = (b['date'] ?? '').toString().compareTo((a['date'] ?? '').toString());
      if (d != 0) return d;
      return (b['entryNumber'] ?? '').toString().compareTo((a['entryNumber'] ?? '').toString());
    });
    return copy;
  }

  Set<String> get _lockedKeys {
    final set = <String>{};
    for (final c in _closedPeriods) {
      final k = (c['monthKey'] ?? c['id'] ?? '').toString().trim();
      if (k.length == 7) set.add(k);
    }
    return set;
  }

  bool _isLocked(String date) => date.length >= 7 && _lockedKeys.contains(date.substring(0, 7));

  List<String> get _availablePeriods {
    final keys = <String>{IdFmt.monthKey(DateTime.now())};
    for (final j in _journals) {
      final d = (j['date'] ?? '').toString();
      if (d.length >= 7) keys.add(d.substring(0, 7));
    }
    keys.addAll(_lockedKeys);
    final sorted = keys.toList()..sort((a, b) => b.compareTo(a));
    return ['Semua', ...sorted];
  }

  List<Map<String, dynamic>> get _filteredJournals {
    final q = _query.trim().toLowerCase();
    return _journals.where((j) {
      final d = (j['date'] ?? '').toString();
      if (_selectedPeriod != 'Semua' && !d.startsWith(_selectedPeriod)) return false;
      if (q.isNotEmpty) {
        final hay = '${j['entryNumber'] ?? ''} ${j['description'] ?? ''} ${j['source'] ?? ''} ${j['reference'] ?? ''}'.toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();
  }

  double _num(dynamic v) => v is num ? v.toDouble() : (double.tryParse((v ?? '0').toString()) ?? 0);

  List<Map<String, dynamic>> _linesOf(Map<String, dynamic> j) {
    final raw = j['lines'];
    if (raw is List) {
      return raw.whereType<Map>().map((e) => e.cast<String, dynamic>()).toList();
    }
    return const [];
  }

  double _journalTotal(Map<String, dynamic> j) {
    double debit = 0;
    for (final l in _linesOf(j)) {
      debit += _num(l['debit']);
    }
    return debit;
  }

  /// Hitung saldo berjalan per kode akun sesuai saldo normal (Debit / Kredit).
  Map<String, double> _balances({bool periodOnly = false, bool excludeClosing = false}) {
    final normalByCode = <String, String>{};
    for (final a in _accounts) {
      normalByCode[(a['code'] ?? '').toString()] = (a['normalBalance'] ?? 'Debit').toString();
    }
    final totals = <String, double>{};
    for (final j in _journals) {
      if ((j['status'] ?? 'Posted').toString() != 'Posted') continue;
      if (excludeClosing && (j['source'] ?? '').toString() == 'Tutup Buku') continue;
      final d = (j['date'] ?? '').toString();
      if (periodOnly && _selectedPeriod != 'Semua' && !d.startsWith(_selectedPeriod)) continue;
      if (!periodOnly && _selectedPeriod != 'Semua' && d.length >= 7 && d.substring(0, 7).compareTo(_selectedPeriod) > 0) {
        continue;
      }
      for (final l in _linesOf(j)) {
        final code = (l['accountCode'] ?? '').toString();
        if (code.isEmpty) continue;
        final nb = normalByCode[code] ?? 'Debit';
        final delta = nb == 'Kredit'
            ? _num(l['credit']) - _num(l['debit'])
            : _num(l['debit']) - _num(l['credit']);
        totals[code] = (totals[code] ?? 0) + delta;
      }
    }
    return totals;
  }

  /// Total akun berdasarkan kategori, memperhitungkan kontra-akun (mis. 1202).
  double _categoryTotal(String category, Map<String, double> bals) {
    final defaultNormal = (category == 'Aset' || category == 'Beban') ? 'Debit' : 'Kredit';
    double sum = 0;
    for (final a in _accounts) {
      if ((a['category'] ?? '').toString() != category) continue;
      final code = (a['code'] ?? '').toString();
      final val = bals[code] ?? 0;
      final nb = (a['normalBalance'] ?? defaultNormal).toString();
      sum += nb == defaultNormal ? val : -val;
    }
    return sum;
  }

  String _rp(double value) {
    final neg = value < 0;
    final digits = value.abs().round().toString();
    final buf = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      if (i > 0 && (digits.length - i) % 3 == 0) buf.write('.');
      buf.write(digits[i]);
    }
    return '${neg ? '-Rp ' : 'Rp '}$buf';
  }

  Future<void> _openAddJournal() async {
    final activeAcc = _accounts.where((a) => a['active'] != false).toList();
    if (activeAcc.length < 2) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Minimal 2 akun aktif diperlukan untuk membuat jurnal.')),
      );
      return;
    }
    final result = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      backgroundColor: NK.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _ManualJournalSheet(accounts: activeAcc, isLocked: _isLocked),
    );
    if (result == null) return;
    final id = (result['id'] ?? 'jrn_${DateTime.now().millisecondsSinceEpoch}').toString();
    result['id'] = id;
    result['updatedAt'] = DateTime.now().toIso8601String();
    setState(() {
      _journals = _sortJournals([result, ..._journals.where((e) => e['id'] != id)]);
    });
    await Repo.I.cacheCollection('journal_entries', _journals);
    await SyncQueue.enqueue('doc', {'collection': 'journal_entries', 'id': id, 'doc': result});
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Jurnal ${result['entryNumber'] ?? ''} tersimpan${SyncQueue.pendingCount > 0 ? ' · ${SyncQueue.pendingCount} tertunda' : ''}')),
    );
  }

  Future<void> _deleteJournal(Map<String, dynamic> j) async {
    final date = (j['date'] ?? '').toString();
    if (_isLocked(date)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Periode sudah Tutup Buku & terkunci.')),
      );
      return;
    }
    final id = (j['id'] ?? '').toString();
    if (id.isEmpty) return;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus Jurnal?'),
        content: Text('Hapus jurnal ${j['entryNumber'] ?? ''} (${j['description'] ?? ''})?'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Batal')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: NK.danger),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    setState(() => _journals = _journals.where((e) => e['id'] != id).toList());
    await Repo.I.cacheCollection('journal_entries', _journals);
    try {
      await Api.deleteDoc('journal_entries', id);
    } catch (_) {}
  }

  Future<void> _exportPdf() async {
    try {
      final pnlBals = _balances(periodOnly: true, excludeClosing: true);
      final bsBals = _balances(periodOnly: false);
      final revenue = _categoryTotal('Pendapatan', pnlBals);
      final expense = _categoryTotal('Beban', pnlBals);
      final netIncome = revenue - expense;
      final assets = _categoryTotal('Aset', bsBals);
      final liabilities = _categoryTotal('Liabilitas', bsBals);
      final equityBase = _categoryTotal('Ekuitas', bsBals);
      final currentIncome = _categoryTotal('Pendapatan', bsBals) - _categoryTotal('Beban', bsBals);
      final equityTotal = equityBase + currentIncome;

      final doc = pw.Document();
      doc.addPage(
        pw.MultiPage(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.all(28),
          build: (_) => [
            pw.Text('Laporan Keuangan KelolaKerja', style: pw.TextStyle(fontSize: 18, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 4),
            pw.Text(
              'Periode: $_selectedPeriod · Dicetak: ${IdFmt.fullDate(DateTime.now())}',
              style: const pw.TextStyle(fontSize: 10, color: PdfColors.grey700),
            ),
            pw.SizedBox(height: 16),
            pw.Text('Laba Rugi', style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 6),
            pw.TableHelper.fromTextArray(
              headers: const ['Komponen', 'Nominal'],
              data: [
                ['Total Pendapatan', _rp(revenue)],
                ['Total Beban', _rp(expense)],
                ['Laba / (Rugi) Bersih', _rp(netIncome)],
              ],
            ),
            pw.SizedBox(height: 16),
            pw.Text('Neraca Ringkas', style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 6),
            pw.TableHelper.fromTextArray(
              headers: const ['Pos', 'Nominal'],
              data: [
                ['Total Aset', _rp(assets)],
                ['Total Liabilitas', _rp(liabilities)],
                ['Ekuitas (Modal & Laba Ditahan)', _rp(equityBase)],
                ['Laba / (Rugi) Berjalan', _rp(currentIncome)],
                ['Total Liabilitas + Ekuitas', _rp(liabilities + equityTotal)],
              ],
            ),
            pw.SizedBox(height: 16),
            pw.Text('Daftar Jurnal (${_filteredJournals.length})', style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 6),
            pw.TableHelper.fromTextArray(
              headers: const ['Tanggal', 'No. Jurnal', 'Deskripsi', 'Sumber', 'Nominal'],
              data: [
                for (final j in _filteredJournals.take(60))
                  [
                    (j['date'] ?? '').toString(),
                    (j['entryNumber'] ?? '-').toString(),
                    (j['description'] ?? '-').toString(),
                    (j['source'] ?? 'Manual').toString(),
                    _rp(_journalTotal(j)),
                  ],
              ],
            ),
          ],
        ),
      );

      final dir = await getTemporaryDirectory();
      final suffix = _selectedPeriod == 'Semua' ? 'semua' : _selectedPeriod;
      final file = File('${dir.path}/laporan-keuangan-$suffix.pdf');
      await file.writeAsBytes(await doc.save());
      await Share.shareXFiles([XFile(file.path)], text: 'Laporan Keuangan KelolaKerja ($_selectedPeriod)');
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Gagal ekspor PDF: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final periodLocked = _selectedPeriod != 'Semua' && _lockedKeys.contains(_selectedPeriod);
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Akuntansi'),
        actions: [
          IconButton(
            tooltip: 'Ekspor PDF',
            icon: const Icon(Icons.picture_as_pdf_outlined),
            onPressed: _exportPdf,
          ),
          IconButton(
            tooltip: 'Muat Ulang',
            icon: const Icon(Icons.refresh),
            onPressed: _load,
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: NK.skyAccent,
          tabs: const [
            Tab(text: 'Ringkasan'),
            Tab(text: 'Jurnal'),
            Tab(text: 'Akun'),
            Tab(text: 'Laporan'),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        onPressed: _openAddJournal,
        icon: const Icon(Icons.add),
        label: const Text('Jurnal Manual'),
      ),
      body: Column(
        children: [
          if (_error != null)
            Container(
              width: double.infinity,
              color: NK.warningBg,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Text('Mode offline/cache: $_error', style: TextStyle(fontSize: 11, color: NK.warning)),
            ),
          _periodBar(periodLocked),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : TabBarView(
                    controller: _tabs,
                    children: [
                      _overviewTab(periodLocked),
                      _journalsTab(),
                      _accountsTab(),
                      _reportsTab(),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _periodBar(bool locked) {
    final periods = _availablePeriods;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: BoxDecoration(
        color: NK.surfaceContainer,
        border: Border(bottom: BorderSide(color: NK.outline)),
      ),
      child: Row(
        children: [
          Icon(Icons.calendar_month_outlined, size: 18, color: NK.textSecondary),
          const SizedBox(width: 8),
          Expanded(
            child: SizedBox(
              height: 34,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: periods.length,
                separatorBuilder: (_, __) => const SizedBox(width: 6),
                itemBuilder: (_, i) {
                  final p = periods[i];
                  final active = p == _selectedPeriod;
                  final isCls = p != 'Semua' && _lockedKeys.contains(p);
                  return ChoiceChip(
                    label: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (isCls) ...[
                          Icon(Icons.lock, size: 12, color: active ? Colors.white : NK.warning),
                          const SizedBox(width: 4),
                        ],
                        Text(p, style: const TextStyle(fontSize: 12)),
                      ],
                    ),
                    selected: active,
                    selectedColor: NK.navy,
                    labelStyle: TextStyle(color: active ? Colors.white : NK.textPrimary, fontWeight: FontWeight.w600),
                    onSelected: (_) => setState(() => _selectedPeriod = p),
                  );
                },
              ),
            ),
          ),
          if (locked) ...[
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(color: NK.warningBg, borderRadius: BorderRadius.circular(8)),
              child: Text('Terkunci', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: NK.warning)),
            ),
          ],
        ],
      ),
    );
  }

  Widget _overviewTab(bool periodLocked) {
    final bsBals = _balances(periodOnly: false);
    final pnlBals = _balances(periodOnly: true, excludeClosing: true);
    final cashBank = (bsBals['1101'] ?? 0) + (bsBals['1102'] ?? 0);
    final revenue = _categoryTotal('Pendapatan', pnlBals);
    final expense = _categoryTotal('Beban', pnlBals);
    final netIncome = revenue - expense;
    final recent = _filteredJournals.take(5).toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 92),
        children: [
          if (periodLocked)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: NK.warningBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: NK.warning.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  Icon(Icons.lock_outline, size: 18, color: NK.warning),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Periode $_selectedPeriod sudah Tutup Buku. Penambahan atau penghapusan jurnal pada periode ini dikunci.',
                      style: TextStyle(fontSize: 12, color: NK.textPrimary),
                    ),
                  ),
                ],
              ),
            ),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              _kpi('Kas & Bank', _rp(cashBank), NK.info, NK.infoBg, Icons.account_balance_wallet_outlined),
              _kpi('Pendapatan', _rp(revenue), NK.success, NK.successBg, Icons.trending_up_rounded),
              _kpi('Beban', _rp(expense), NK.warning, NK.warningBg, Icons.trending_down_rounded),
              _kpi(
                'Laba / Rugi Bersih',
                _rp(netIncome),
                netIncome >= 0 ? NK.success : NK.danger,
                netIncome >= 0 ? NK.successBg : NK.dangerBg,
                Icons.analytics_outlined,
              ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Jurnal Terbaru (${_filteredJournals.length})',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: NK.textSecondary),
                ),
              ),
              TextButton(
                onPressed: () => _tabs.animateTo(1),
                child: const Text('Lihat Semua'),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (recent.isEmpty)
            _emptyCard('Belum ada jurnal pada periode ini. Tekan "Jurnal Manual" untuk mencatat transaksi atau sinkron dari web.')
          else
            for (final j in recent) ...[
              _journalCard(j),
              const SizedBox(height: 8),
            ],
        ],
      ),
    );
  }

  Widget _journalsTab() {
    final items = _filteredJournals;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 92),
        children: [
          TextField(
            decoration: const InputDecoration(
              hintText: 'Cari nomor jurnal, deskripsi, atau sumber...',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (v) => setState(() => _query = v),
          ),
          const SizedBox(height: 12),
          if (items.isEmpty)
            _emptyCard('Tidak ada jurnal yang cocok dengan filter.')
          else
            for (final j in items) ...[
              _journalCard(j, allowDelete: true),
              const SizedBox(height: 8),
            ],
        ],
      ),
    );
  }

  Widget _accountsTab() {
    final bals = _balances(periodOnly: false);
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 92),
        children: [
          for (final cat in _categories) ...[
            Builder(builder: (_) {
              final list = _accounts.where((a) => (a['category'] ?? '').toString() == cat).toList();
              if (list.isEmpty) return const SizedBox.shrink();
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 6, bottom: 8),
                    child: Text(cat, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: NK.textSecondary)),
                  ),
                  Card(
                    child: Column(
                      children: [
                        for (var i = 0; i < list.length; i++) ...[
                          if (i > 0) const Divider(height: 1),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            child: Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(8)),
                                  child: Text(
                                    (list[i]['code'] ?? '').toString(),
                                    style: mono(11, c: NK.navy),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        (list[i]['name'] ?? '').toString(),
                                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                                      ),
                                      Text(
                                        'Saldo normal: ${list[i]['normalBalance'] ?? 'Debit'}',
                                        style: TextStyle(fontSize: 11, color: NK.textSecondary),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  _rp(bals[(list[i]['code'] ?? '').toString()] ?? 0),
                                  style: mono(11.5, c: NK.textPrimary),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _reportsTab() {
    final pnlBals = _balances(periodOnly: true, excludeClosing: true);
    final bsBals = _balances(periodOnly: false);
    final revenue = _categoryTotal('Pendapatan', pnlBals);
    final expense = _categoryTotal('Beban', pnlBals);
    final netIncome = revenue - expense;
    final assets = _categoryTotal('Aset', bsBals);
    final liabilities = _categoryTotal('Liabilitas', bsBals);
    final equityBase = _categoryTotal('Ekuitas', bsBals);
    final currentIncome = _categoryTotal('Pendapatan', bsBals) - _categoryTotal('Beban', bsBals);
    final rightTotal = liabilities + equityBase + currentIncome;
    final balanced = (assets - rightTotal).abs() < 1;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 92),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Laba Rugi ($_selectedPeriod)', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 10),
                  _reportRow('Total Pendapatan', _rp(revenue), NK.success),
                  _reportRow('Total Beban', _rp(expense), NK.warning),
                  const Divider(height: 16),
                  _reportRow('Laba / (Rugi) Bersih', _rp(netIncome), netIncome >= 0 ? NK.success : NK.danger, bold: true),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Expanded(
                        child: Text('Neraca Ringkas', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: balanced ? NK.successBg : NK.dangerBg,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          balanced ? 'Seimbang' : 'Selisih ${_rp(assets - rightTotal)}',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: balanced ? NK.success : NK.danger,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  _reportRow('Total Aset', _rp(assets), NK.textPrimary, bold: true),
                  const Divider(height: 16),
                  _reportRow('Total Liabilitas', _rp(liabilities), NK.textPrimary),
                  _reportRow('Ekuitas (Modal & Laba Ditahan)', _rp(equityBase), NK.textPrimary),
                  _reportRow('Laba / (Rugi) Berjalan', _rp(currentIncome), currentIncome >= 0 ? NK.success : NK.danger),
                  const Divider(height: 16),
                  _reportRow('Total Liabilitas + Ekuitas', _rp(rightTotal), NK.navy, bold: true),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: _exportPdf,
            icon: const Icon(Icons.picture_as_pdf_outlined),
            label: const Text('Ekspor Laporan Keuangan PDF'),
          ),
        ],
      ),
    );
  }

  Widget _kpi(String label, String val, Color fg, Color bg, IconData icon) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
              child: Icon(icon, size: 16, color: fg),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: TextStyle(fontSize: 11, color: NK.textSecondary)),
                const SizedBox(height: 2),
                Text(val, maxLines: 1, overflow: TextOverflow.ellipsis, style: mono(13, c: fg)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _reportRow(String label, String val, Color valColor, {bool bold = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                fontSize: bold ? 13 : 12.5,
                fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ),
          Text(val, style: mono(bold ? 13 : 12, w: bold ? FontWeight.w700 : FontWeight.w600, c: valColor)),
        ],
      ),
    );
  }

  Widget _journalCard(Map<String, dynamic> j, {bool allowDelete = false}) {
    final locked = _isLocked((j['date'] ?? '').toString());
    final lines = _linesOf(j);
    final total = _journalTotal(j);
    final isManual = (j['source'] ?? 'Manual').toString() == 'Manual';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    (j['entryNumber'] ?? '-').toString(),
                    style: mono(12, c: NK.navy),
                  ),
                ),
                Text(
                  IdFmt.formatIsoDate((j['date'] ?? '').toString()),
                  style: TextStyle(fontSize: 11, color: NK.textSecondary),
                ),
                if (allowDelete && isManual && !locked) ...[
                  const SizedBox(width: 4),
                  InkWell(
                    onTap: () => _deleteJournal(j),
                    child: Padding(
                      padding: const EdgeInsets.all(2),
                      child: Icon(Icons.delete_outline, size: 17, color: NK.danger),
                    ),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 4),
            Text(
              (j['description'] ?? '-').toString(),
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(6)),
                  child: Text(
                    (j['source'] ?? 'Manual').toString(),
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: NK.navy),
                  ),
                ),
                const SizedBox(width: 6),
                Text('${lines.length} baris', style: TextStyle(fontSize: 11, color: NK.textSecondary)),
                const Spacer(),
                Text(_rp(total), style: mono(12, c: NK.textPrimary)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _emptyCard(String msg) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Text(msg, textAlign: TextAlign.center, style: TextStyle(fontSize: 12.5, color: NK.textSecondary)),
      ),
    );
  }
}

class _ManualJournalSheet extends StatefulWidget {
  final List<Map<String, dynamic>> accounts;
  final bool Function(String date) isLocked;
  const _ManualJournalSheet({required this.accounts, required this.isLocked});

  @override
  State<_ManualJournalSheet> createState() => _ManualJournalSheetState();
}

class _ManualJournalSheetState extends State<_ManualJournalSheet> {
  final _date = TextEditingController(text: DateTime.now().toIso8601String().substring(0, 10));
  final _desc = TextEditingController();
  final _ref = TextEditingController();
  final _amount = TextEditingController();
  late String _debitCode;
  late String _creditCode;
  String? _error;

  @override
  void initState() {
    super.initState();
    _debitCode = (widget.accounts.first['code'] ?? '').toString();
    _creditCode = (widget.accounts.length > 1 ? widget.accounts[1]['code'] : widget.accounts.first['code']).toString();
  }

  @override
  void dispose() {
    _date.dispose();
    _desc.dispose();
    _ref.dispose();
    _amount.dispose();
    super.dispose();
  }

  void _save() {
    final date = _date.text.trim();
    final desc = _desc.text.trim();
    final cleanAmt = _amount.text.replaceAll('.', '').replaceAll(',', '').trim();
    final amt = double.tryParse(cleanAmt) ?? 0;

    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(date)) {
      setState(() => _error = 'Format tanggal harus YYYY-MM-DD.');
      return;
    }
    if (widget.isLocked(date)) {
      setState(() => _error = 'Periode ${date.substring(0, 7)} sudah Tutup Buku & terkunci.');
      return;
    }
    if (desc.isEmpty) {
      setState(() => _error = 'Deskripsi jurnal wajib diisi.');
      return;
    }
    if (amt <= 0) {
      setState(() => _error = 'Nominal harus lebih dari 0.');
      return;
    }
    if (_debitCode == _creditCode) {
      setState(() => _error = 'Akun Debit dan Kredit harus berbeda.');
      return;
    }

    final dAcc = widget.accounts.firstWhere((a) => (a['code'] ?? '').toString() == _debitCode);
    final cAcc = widget.accounts.firstWhere((a) => (a['code'] ?? '').toString() == _creditCode);
    final now = DateTime.now();
    final ym = date.substring(0, 7).replaceAll('-', '');
    final seq = (now.millisecondsSinceEpoch % 900 + 100).toString();
    final id = 'jrn_${now.millisecondsSinceEpoch}';

    Navigator.of(context).pop(<String, dynamic>{
      'id': id,
      'entryNumber': 'JRN-$ym-$seq',
      'date': date,
      'description': desc,
      'reference': _ref.text.trim(),
      'source': 'Manual',
      'status': 'Posted',
      'createdBy': Api.displayName ?? 'Admin',
      'createdAt': now.toIso8601String(),
      'lines': [
        {
          'id': '${id}_d',
          'accountId': dAcc['id'] ?? 'acc-$_debitCode',
          'accountCode': _debitCode,
          'accountName': dAcc['name'] ?? _debitCode,
          'debit': amt,
          'credit': 0,
        },
        {
          'id': '${id}_k',
          'accountId': cAcc['id'] ?? 'acc-$_creditCode',
          'accountCode': _creditCode,
          'accountName': cAcc['name'] ?? _creditCode,
          'debit': 0,
          'credit': amt,
        },
      ],
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 16,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('Tambah Jurnal Manual', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                ),
                IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(context).pop()),
              ],
            ),
            if (_error != null) ...[
              Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: NK.dangerBg, borderRadius: BorderRadius.circular(10)),
                child: Text(_error!, style: TextStyle(fontSize: 12, color: NK.danger)),
              ),
            ],
            TextField(
              controller: _date,
              decoration: const InputDecoration(labelText: 'Tanggal (YYYY-MM-DD)', prefixIcon: Icon(Icons.event_outlined)),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _desc,
              decoration: const InputDecoration(labelText: 'Deskripsi Transaksi'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _amount,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Nominal (Rp)', prefixIcon: Icon(Icons.payments_outlined)),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: _debitCode,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Akun Debit'),
              items: [
                for (final a in widget.accounts)
                  DropdownMenuItem(
                    value: (a['code'] ?? '').toString(),
                    child: Text('${a['code']} · ${a['name']}', overflow: TextOverflow.ellipsis),
                  ),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _debitCode = v);
              },
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: _creditCode,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Akun Kredit'),
              items: [
                for (final a in widget.accounts)
                  DropdownMenuItem(
                    value: (a['code'] ?? '').toString(),
                    child: Text('${a['code']} · ${a['name']}', overflow: TextOverflow.ellipsis),
                  ),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _creditCode = v);
              },
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _ref,
              decoration: const InputDecoration(labelText: 'Referensi / No. Bukti (Opsional)'),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _save,
              child: const Text('Simpan Jurnal Seimbang'),
            ),
          ],
        ),
      ),
    );
  }
}
