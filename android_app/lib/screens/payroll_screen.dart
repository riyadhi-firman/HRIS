import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import '../core/api.dart';
import '../core/id_fmt.dart';
import '../core/repo.dart';
import '../core/theme.dart';

/// Layar khusus Payroll dengan rincian komponen gaji & cetak/share Slip Gaji PDF.
class PayrollScreen extends StatefulWidget {
  const PayrollScreen({super.key});

  @override
  State<PayrollScreen> createState() => _PayrollScreenState();
}

class _PayrollScreenState extends State<PayrollScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = false;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final cached = await Repo.I.cachedCollection('payroll_archives');
      if (mounted && cached.isNotEmpty) setState(() => _items = cached);
      if (Api.isLoggedIn) {
        final fresh = await Api.collection('payroll_archives');
        await Repo.I.cacheCollection('payroll_archives', fresh);
        if (mounted) setState(() => _items = fresh);
      }
    } catch (_) {
      // pakai cache
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  double _num(dynamic v) {
    if (v is num) return v.toDouble();
    return double.tryParse(v?.toString() ?? '') ?? 0;
  }

  String _rp(num amount) {
    final s = amount.round().toString();
    final buf = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      final posFromEnd = s.length - i;
      buf.write(s[i]);
      if (posFromEnd > 1 && posFromEnd % 3 == 1 && s[i] != '-') {
        buf.write('.');
      }
    }
    return 'Rp $buf';
  }

  Future<void> _exportSlipPdf(Map<String, dynamic> p) async {
    final employee = (p['employee'] ?? p['employeeName'] ?? Api.displayName ?? 'Karyawan').toString();
    final period = (p['period'] ?? p['monthKey'] ?? '-').toString();
    final base = _num(p['base'] ?? p['baseSalary']);
    final allowance = _num(p['allowance'] ?? p['totalAllowance']);
    final deduction = _num(p['deduction'] ?? p['totalDeduction']);
    final net = _num(p['net'] ?? p['takeHomePay'] ?? (base + allowance - deduction));
    final status = (p['status'] ?? 'Final').toString();

    final doc = pw.Document();
    final navy = PdfColor.fromInt(0xFF163A6C);
    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(36),
        build: (_) => pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Container(
              width: double.infinity,
              padding: const pw.EdgeInsets.all(16),
              decoration: pw.BoxDecoration(color: navy, borderRadius: pw.BorderRadius.circular(8)),
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Text('SLIP GAJI KARYAWAN', style: pw.TextStyle(color: PdfColors.white, fontSize: 18, fontWeight: pw.FontWeight.bold)),
                  pw.SizedBox(height: 4),
                  pw.Text('KelolaKerja — HRIS & Operasional ISP', style: const pw.TextStyle(color: PdfColors.grey200, fontSize: 10)),
                ],
              ),
            ),
            pw.SizedBox(height: 20),
            pw.Text('Nama Karyawan : $employee', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold)),
            pw.Text('Periode       : $period', style: const pw.TextStyle(fontSize: 12)),
            pw.Text('Status        : $status', style: const pw.TextStyle(fontSize: 12)),
            pw.Text('Dicetak       : ${IdFmt.fullDate(DateTime.now())}', style: const pw.TextStyle(fontSize: 10, color: PdfColors.grey700)),
            pw.SizedBox(height: 18),
            pw.Divider(color: PdfColors.grey400),
            _pdfRow('Gaji Pokok', _rp(base)),
            _pdfRow('Tunjangan', _rp(allowance)),
            _pdfRow('Potongan', '- ${_rp(deduction)}'),
            pw.Divider(color: PdfColors.grey400),
            _pdfRow('TAKE HOME PAY', _rp(net), bold: true),
            pw.SizedBox(height: 28),
            pw.Text(
              'Dokumen ini diterbitkan secara elektronik oleh sistem KelolaKerja dan sah tanpa tanda tangan basah.',
              style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey600),
            ),
          ],
        ),
      ),
    );
    final dir = await getApplicationSupportDirectory();
    final safeEmp = employee.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    final safePeriod = period.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    final file = File('${dir.path}/slip-gaji-$safeEmp-$safePeriod.pdf');
    await file.writeAsBytes(await doc.save(), flush: true);
    await Share.shareXFiles([XFile(file.path)], text: 'Slip Gaji $employee ($period)');
  }

  pw.Widget _pdfRow(String label, String value, {bool bold = false}) => pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 6),
        child: pw.Row(
          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
          children: [
            pw.Text(label, style: pw.TextStyle(fontSize: bold ? 13 : 11, fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal)),
            pw.Text(value, style: pw.TextStyle(fontSize: bold ? 13 : 11, fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal)),
          ],
        ),
      );

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final list = _items.where((it) {
      if (q.isEmpty) return true;
      return it.values.any((v) => v != null && v.toString().toLowerCase().contains(q));
    }).toList();

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Payroll & Slip Gaji'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              onChanged: (v) => setState(() => _query = v),
              decoration: const InputDecoration(
                hintText: 'Cari nama karyawan atau periode...',
                prefixIcon: Icon(Icons.search),
                isDense: true,
              ),
            ),
          ),
          Expanded(
            child: _loading && list.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : list.isEmpty
                    ? Center(child: Text('Belum ada arsip payroll.', style: TextStyle(color: NK.textSecondary)))
                    : RefreshIndicator(
                        onRefresh: _load,
                        child: ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                          itemCount: list.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final p = list[i];
                            final emp = (p['employee'] ?? p['employeeName'] ?? '-').toString();
                            final period = (p['period'] ?? p['monthKey'] ?? '-').toString();
                            final base = _num(p['base'] ?? p['baseSalary']);
                            final allowance = _num(p['allowance'] ?? p['totalAllowance']);
                            final deduction = _num(p['deduction'] ?? p['totalDeduction']);
                            final net = _num(p['net'] ?? p['takeHomePay'] ?? (base + allowance - deduction));
                            final st = (p['status'] ?? 'Final').toString();
                            final stColor = st == 'Dibayar' ? NK.success : st == 'Final' ? NK.info : NK.warning;
                            final stBg = st == 'Dibayar' ? NK.successBg : st == 'Final' ? NK.infoBg : NK.warningBg;

                            return Card(
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(emp, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                                              Text('Periode $period', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                            ],
                                          ),
                                        ),
                                        StatusBadge(label: st, fg: stColor, bg: stBg, pill: true),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    const Divider(),
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text('Take Home Pay', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                                        Text(_rp(net), style: mono(15, c: NK.success)),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      'Pokok ${_rp(base)} · Tunj. ${_rp(allowance)} · Pot. ${_rp(deduction)}',
                                      style: TextStyle(fontSize: 11, color: NK.textSecondary),
                                    ),
                                    const SizedBox(height: 10),
                                    SizedBox(
                                      width: double.infinity,
                                      child: OutlinedButton.icon(
                                        onPressed: () async {
                                          try {
                                            await _exportSlipPdf(p);
                                          } catch (e) {
                                            if (!context.mounted) return;
                                            ScaffoldMessenger.of(context).showSnackBar(
                                              SnackBar(content: Text('Gagal membuat PDF slip: $e')),
                                            );
                                          }
                                        },
                                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                                        label: const Text('Unduh / Bagikan Slip Gaji PDF'),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}
