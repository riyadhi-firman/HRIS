import 'dart:async';
import 'dart:ui';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:workmanager/workmanager.dart';
import 'api.dart';
import 'sync.dart';

const _bgTaskName = 'netkerja.sync';
const _bgUniqueName = 'netkerja-periodic-sync';

final _notifications = FlutterLocalNotificationsPlugin();

/// Notifikasi lokal untuk tiket P1/P2 baru (polling, tanpa FCM).
class Notifier {
  static bool _ready = false;
  static final Set<String> _seen = {};

  static Future<void> init() async {
    try {
      const android = AndroidInitializationSettings('@mipmap/ic_launcher');
      await _notifications.initialize(const InitializationSettings(android: android));
      _ready = true;
    } catch (_) {}
  }

  /// Cek tiket baru berprioritas tinggi sejak pengecekan terakhir.
  static Future<void> checkHighPriorityTickets(List<Map<String, dynamic>> tickets) async {
    if (!_ready) return;
    final high = tickets.where((t) {
      final sev = (t['severity'] ?? '').toString();
      final status = (t['status'] ?? '').toString();
      return (sev == 'P1' || sev == 'P2') && status != 'Selesai' && status != 'Ditangani';
    }).toList();
    for (final t in high) {
      final id = (t['id'] ?? t['ticketNumber'] ?? '').toString();
      if (id.isEmpty || _seen.contains(id)) continue;
      _seen.add(id);
      await _notifications.show(
        id.hashCode,
        'Tiket ${t['severity'] ?? 'Prioritas'} — ${t['ticketNumber'] ?? id}',
        '${t['title'] ?? 'Tiket baru'}',
        const NotificationDetails(
          android: AndroidNotificationDetails(
            'netkerja_tickets',
            'Tiket SLA',
            channelDescription: 'Notifikasi tiket P1/P2',
            importance: Importance.high,
            priority: Priority.high,
          ),
        ),
      );
    }
  }

  /// Menampilkan notifikasi lokal umum (mis. dari pesan FCM).
  static Future<void> showAlert({required String title, required String body, int? id}) async {
    if (!_ready) return;
    await _notifications.show(
      id ?? DateTime.now().millisecondsSinceEpoch.remainder(1000000),
      title,
      body,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'netkerja_general',
          'Notifikasi KelolaKerja',
          channelDescription: 'Notifikasi tiket, approval & pengumuman',
          importance: Importance.high,
          priority: Priority.high,
        ),
      ),
    );
  }
}

/// Callback WorkManager: flush outbox + cek tiket P1/P2 di background.
@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    DartPluginRegistrant.ensureInitialized();
    try {
      await Api.loadSession();
      if (!Api.isLoggedIn) return true;
      await SyncQueue.init(fromBackground: true);
      await SyncQueue.flush();
      final tickets = await Api.collection('tickets');
      await Notifier.init();
      await Notifier.checkHighPriorityTickets(tickets);
      return true;
    } catch (_) {
      return false;
    }
  });
}

class BackgroundScheduler {
  static Future<void> start() async {
    try {
      await Workmanager().initialize(callbackDispatcher, isInDebugMode: false);
      await Workmanager().registerPeriodicTask(
        _bgUniqueName,
        _bgTaskName,
        frequency: const Duration(minutes: 15),
        constraints: Constraints(networkType: NetworkType.connected, requiresBatteryNotLow: false),
        existingWorkPolicy: ExistingWorkPolicy.replace,
      );
    } catch (_) {}
  }

  static Future<void> stop() async {
    try {
      await Workmanager().cancelByUniqueName(_bgUniqueName);
    } catch (_) {}
  }
}
