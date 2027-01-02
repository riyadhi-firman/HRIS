import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

class SpkPdf {
  static Future<File> build({
    required Map<String, dynamic> task,
    required String kind, // 'SPK' | 'BAST'
  }) async {
    final doc = pw.Document();
    final title = kind == 'BAST' ? 'BERITA ACARA SERAH TERIMA' : 'SURAT PERINTAH KERJA';
    final navy = PdfColor.fromInt(0xFF163A6C);

    pw.MemoryImage? techSig;
    pw.MemoryImage? custSig;
    final tech = task['techSignatureDataUrl']?.toString() ?? '';
    final cust = task['customerSignatureDataUrl']?.toString() ?? '';
    if (tech.startsWith('data:image')) {
      try {
        techSig = pw.MemoryImage(_decodeDataUrl(tech));
      } catch (_) {}
    }
    if (cust.startsWith('data:image')) {
      try {
        custSig = pw.MemoryImage(_decodeDataUrl(cust));
      } catch (_) {}
    }

    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(36),
        build: (ctx) => pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Center(
              child: pw.Text(title, style: pw.TextStyle(fontSize: 16, fontWeight: pw.FontWeight.bold, color: navy)),
            ),
            pw.SizedBox(height: 4),
            pw.Center(
              child: pw.Text(
                '${task['id'] ?? '-'}  ·  ${task['date'] ?? '-'}',
                style: const pw.TextStyle(fontSize: 10, color: PdfColors.grey700),
              ),
            ),
            pw.SizedBox(height: 16),
            pw.Container(
              padding: const pw.EdgeInsets.all(12),
              decoration: pw.BoxDecoration(border: pw.Border.all(color: PdfColors.grey400), borderRadius: pw.BorderRadius.circular(6)),
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  _row('Pelanggan', task['customerName']?.toString() ?? '-'),
                  _row('PIC', task['customerPic']?.toString() ?? '-'),
                  _row('Alamat', task['customerAddress']?.toString() ?? '-'),
                  _row('Layanan', task['customerService']?.toString() ?? '-'),
                  _row('Judul', task['title']?.toString() ?? '-'),
                  _row('Status', task['status']?.toString() ?? '-'),
                  _row('Progres', '${(((task['progress'] as num?)?.toDouble() ?? 0) * 100).round()}%'),
                ],
              ),
            ),
            pw.SizedBox(height: 12),
            if ((task['description']?.toString() ?? '').isNotEmpty) ...[
              pw.Text('Deskripsi Pekerjaan', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold, color: navy)),
              pw.SizedBox(height: 4),
              pw.Text(task['description'].toString(), style: const pw.TextStyle(fontSize: 10)),
              pw.SizedBox(height: 12),
            ],
            if (task['checklist'] is List && (task['checklist'] as List).isNotEmpty) ...[
              pw.Text('Checklist', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold, color: navy)),
              pw.SizedBox(height: 4),
              for (final c in (task['checklist'] as List))
                if (c is Map)
                  pw.Row(
                    children: [
                      pw.Text((c['done'] == true) ? '[x] ' : '[  ] ', style: const pw.TextStyle(fontSize: 10)),
                      pw.Expanded(child: pw.Text(c['label']?.toString() ?? '-', style: const pw.TextStyle(fontSize: 10))),
                    ],
                  ),
              pw.SizedBox(height: 12),
            ],
            if (task['usedSerialNumbers'] is List && (task['usedSerialNumbers'] as List).isNotEmpty) ...[
              pw.Text('Serial Number Terpakai', style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold, color: navy)),
              pw.SizedBox(height: 4),
              for (final s in (task['usedSerialNumbers'] as List))
                if (s is Map)
                  pw.Text('• ${s['itemName'] ?? s['itemCode'] ?? '-'} — SN ${s['serialNumber'] ?? '-'}', style: const pw.TextStyle(fontSize: 10)),
              pw.SizedBox(height: 12),
            ],
            pw.SizedBox(height: 12),
            if (kind == 'BAST') ...[
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  _sigBox('Teknisi', techSig),
                  _sigBox('Pelanggan', custSig),
                ],
              ),
              pw.SizedBox(height: 8),
              if ((task['signedAt']?.toString() ?? '').isNotEmpty)
                pw.Text('Ditandatangani: ${task['signedAt']}', style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey700)),
            ] else ...[
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  _sigBox('Pemberi Tugas', null),
                  _sigBox('Teknisi', techSig),
                ],
              ),
            ],
            pw.Spacer(),
            pw.Divider(color: PdfColors.grey400),
            pw.Text(
              'Dibuat oleh KelolaKerja — HRIS & Operasional ISP · ${DateTime.now().toIso8601String().substring(0, 16).replaceAll('T', ' ')}',
              style: const pw.TextStyle(fontSize: 8, color: PdfColors.grey700),
            ),
          ],
        ),
      ),
    );

    final dir = await getApplicationSupportDirectory();
    final safeId = (task['id'] ?? 'task').toString().replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    final file = File('${dir.path}/$kind-$safeId.pdf');
    await file.writeAsBytes(await doc.save());
    return file;
  }

  static Uint8List _decodeDataUrl(String dataUrl) {
    final idx = dataUrl.indexOf(',');
    final b64 = idx >= 0 ? dataUrl.substring(idx + 1) : dataUrl;
    return base64Decode(b64);
  }

  static pw.Widget _row(String label, String value) => pw.Padding(
        padding: const pw.EdgeInsets.symmetric(vertical: 2),
        child: pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.SizedBox(width: 80, child: pw.Text(label, style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold))),
            pw.Expanded(child: pw.Text(value, style: const pw.TextStyle(fontSize: 10))),
          ],
        ),
      );

  static pw.Widget _sigBox(String label, pw.MemoryImage? img) => pw.Column(
        children: [
          pw.Container(
            width: 150,
            height: 70,
            alignment: pw.Alignment.center,
            decoration: pw.BoxDecoration(border: pw.Border.all(color: PdfColors.grey400), borderRadius: pw.BorderRadius.circular(4)),
            child: img != null ? pw.Image(img, height: 62, fit: pw.BoxFit.contain) : pw.SizedBox(),
          ),
          pw.SizedBox(height: 4),
          pw.Text(label, style: const pw.TextStyle(fontSize: 10)),
        ],
      );

  static Future<void> share(File file, String title) async {
    await Share.shareXFiles([XFile(file.path)], text: title);
  }
}
