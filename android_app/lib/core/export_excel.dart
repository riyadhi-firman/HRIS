import 'dart:io';
import 'package:excel/excel.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

/// Utilitas ekspor Excel (`.xlsx`) native untuk Laporan & Analitik serta modul lainnya.
class ExportExcel {
  static Future<File> buildReport({
    required String fileName,
    required String sheetName,
    required List<List<dynamic>> rows,
  }) async {
    final excel = Excel.createExcel();
    final defaultSheet = excel.getDefaultSheet();
    final sheet = excel[sheetName];
    if (defaultSheet != null && defaultSheet != sheetName) {
      excel.delete(defaultSheet);
    }

    for (final row in rows) {
      sheet.appendRow([
        for (final cell in row) _toCellValue(cell),
      ]);
    }

    final bytes = excel.save();
    if (bytes == null || bytes.isEmpty) {
      throw StateError('Gagal membuat berkas Excel (.xlsx).');
    }
    final dir = await getApplicationSupportDirectory();
    final file = File('${dir.path}/$fileName');
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  static CellValue _toCellValue(dynamic v) {
    if (v == null) return TextCellValue('');
    if (v is int) return IntCellValue(v);
    if (v is double) return DoubleCellValue(v);
    if (v is num) return DoubleCellValue(v.toDouble());
    if (v is bool) return BoolCellValue(v);
    return TextCellValue(v.toString());
  }

  static Future<void> shareFile(File file, String text) async {
    await Share.shareXFiles([XFile(file.path)], text: text);
  }
}
