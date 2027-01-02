import 'package:flutter/services.dart';

/// Mengirim ringkasan shift, status absensi, serta jumlah tugas & tiket aktif
/// ke Home Screen Widget native Android (`NetKerjaWidgetProvider`).
class WidgetBridge {
  static const _channel = MethodChannel('id.net.mmd.netkerja/widget');

  static Future<void> update({
    required String shift,
    required String status,
    required String badge,
    required int tasksCount,
    required int ticketsCount,
  }) async {
    try {
      await _channel.invokeMethod('updateWidget', {
        'shift': shift,
        'status': status,
        'badge': badge,
        'tasks': tasksCount,
        'tickets': ticketsCount,
      });
    } catch (_) {
      // Abaikan di platform non-Android / unit test
    }
  }
}
